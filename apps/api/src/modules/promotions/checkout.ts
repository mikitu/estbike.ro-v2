import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { PoolClient } from 'pg';
import { z } from 'zod';
import { canonicalId } from '../../core/commercial';
import { Database } from '../../core/database';
import { validate } from '../../core/validation';
import { writeAudit } from '../audit/audit';
import { cartInput } from './contracts';
import { PromotionQuotes } from './quotes';
import { candidate, databaseNow, digest, verifiedCustomerExists } from './repository';

const reservationInput = z.strictObject({
  cart: cartInput, checkoutKey: canonicalId, verifiedCustomerId: canonicalId.optional(),
  acceptedCalculationId: z.string().regex(/^[a-f0-9]{64}$/),
});
type ReservationRequest = z.infer<typeof reservationInput>;
type State = 'reserved' | 'confirmed' | 'released';
const reservationColumns = `id, campaign_id AS "campaignId", status, order_id AS "orderId", expires_at AS "expiresAt",
  fingerprint, snapshot, release_reason AS "releaseReason"`;
type Reservation = {
  id: string; campaignId: string; status: State; orderId: string | null; expiresAt: Date; fingerprint: string;
  snapshot: Awaited<ReturnType<PromotionQuotes['evaluate']>>['evidence'] & { calculation: Awaited<ReturnType<PromotionQuotes['quote']>> };
  releaseReason: 'payment_failed' | 'cancelled' | 'expired' | null;
};

function view(row: Reservation, now: Date) {
  return {
    id: row.id, status: row.status === 'reserved' && row.expiresAt <= now ? 'expired' as const : row.status,
    orderId: row.orderId, expiresAt: row.expiresAt, snapshot: row.snapshot, releaseReason: row.releaseReason,
  };
}

async function lockCampaign(connection: PoolClient, id: string) {
  await connection.query('SELECT id FROM promotion_campaigns WHERE id=$1 FOR UPDATE', [id]);
}

/** The order/payment domain calls this provider with its authenticated customer and trusted lifecycle events. */
@Injectable()
export class PromotionCheckout {
  constructor(private readonly database: Database, private readonly quotes: PromotionQuotes) {}

  async reserve(raw: ReservationRequest) {
    const input = validate(reservationInput, raw);
    const { cart, checkoutKey, verifiedCustomerId, acceptedCalculationId } = input;
    const fingerprint = digest(JSON.stringify(input));
    return this.database.transaction(async connection => {
      await connection.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', ['promotion_checkout:' + checkoutKey]);
      const { rows: [prior] } = await connection.query<Reservation>(
        `SELECT ${reservationColumns} FROM promotion_redemptions WHERE checkout_key=$1`, [checkoutKey],
      );
      if (prior) {
        if (prior.fingerprint !== fingerprint) throw new ConflictException('Checkout key already used for a different confirmation');
        return { kind: 'reservation' as const, reservation: view(prior, await databaseNow(connection)) };
      }
      if (verifiedCustomerId) await verifiedCustomerExists(connection, verifiedCustomerId);
      let offer = cart.code ? await candidate(connection, cart.code) : undefined;
      if (offer && cart.code) {
        await lockCampaign(connection, offer.id);
        offer = await candidate(connection, cart.code);
      }
      const quote = await this.quotes.evaluate(connection, cart, verifiedCustomerId, offer ?? null);
      if (quote.result.calculationId !== acceptedCalculationId) return { kind: 'reconfirm' as const, quote: quote.result };
      if (!quote.offer) return { kind: 'no_promotion' as const, quote: quote.result };
      const id = randomUUID();
      const snapshot = { ...quote.evidence, calculation: quote.result };
      const { rows: [row] } = await connection.query<Reservation>(
        `INSERT INTO promotion_redemptions (id,checkout_key,campaign_id,code_id,customer_id,partner_id,
           fingerprint,status,expires_at,snapshot)
         VALUES ($1,$2,$3,$4,$5,$6,$7,'reserved',$8::timestamptz + interval '15 minutes',$9) RETURNING ${reservationColumns}`,
        [id, checkoutKey, quote.offer.id, quote.offer.codeId, verifiedCustomerId ?? null, quote.offer.partnerId, fingerprint, quote.now, snapshot],
      );
      await writeAudit(connection, null, 'promotions.redemption.reserve', id, 'checkout');
      return { kind: 'reservation' as const, reservation: view(row, quote.now) };
    });
  }

  confirm(id: string, orderId: string) {
    return this.transition(validate(canonicalId, id), { orderId: validate(canonicalId, orderId) });
  }

  release(id: string, cause: 'payment_failed' | 'cancelled' | 'expired') {
    return this.transition(validate(canonicalId, id), { cause });
  }

  private transition(id: string, command: { orderId: string } | { cause: NonNullable<Reservation['releaseReason']> }) {
    return this.database.transaction(async connection => {
      const { rows: [current] } = await connection.query<{ campaign_id: string }>(
        'SELECT campaign_id FROM promotion_redemptions WHERE id=$1', [id],
      );
      if (!current) throw new NotFoundException('Redemption not found');
      await lockCampaign(connection, current.campaign_id);
      const { rows: [row] } = await connection.query<Reservation>(
        `SELECT ${reservationColumns} FROM promotion_redemptions WHERE id=$1 FOR UPDATE`, [id],
      );
      const now = await databaseNow(connection);
      if ('orderId' in command && row.status === 'confirmed' && row.orderId === command.orderId) return view(row, now);
      if ('cause' in command && row.status === 'released' && row.releaseReason === command.cause) return view(row, now);
      if (row.status !== 'reserved') throw new ConflictException('Redemption already settled');
      if ('orderId' in command && row.expiresAt <= now) throw new ConflictException('Redemption reservation expired');
      if ('cause' in command && command.cause === 'expired' && row.expiresAt > now) throw new ConflictException('Redemption still reserved');
      try {
        const confirm = 'orderId' in command;
        const { rows: [updated] } = confirm
          ? await connection.query<Reservation>(
            `UPDATE promotion_redemptions SET status='confirmed',order_id=$2,confirmed_at=$3 WHERE id=$1 RETURNING ${reservationColumns}`,
            [id, command.orderId, now],
          )
          : await connection.query<Reservation>(
            `UPDATE promotion_redemptions SET status='released',release_reason=$2,released_at=$3 WHERE id=$1 RETURNING ${reservationColumns}`,
            [id, command.cause, now],
          );
        await writeAudit(connection, null, confirm ? 'promotions.redemption.confirm' : 'promotions.redemption.release', id, 'checkout');
        if (confirm && updated.snapshot.partnerId) await writeAudit(connection, null, 'promotions.attribution.record', id, 'checkout');
        return view(updated, now);
      } catch (error) {
        if (error instanceof Error && 'code' in error && error.code === '23505') {
          throw new ConflictException('Order already has a redemption');
        }
        throw error;
      }
    });
  }
}
