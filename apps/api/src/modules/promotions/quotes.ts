import { Injectable } from '@nestjs/common';
import { Database } from '../../core/database';
import { calculate, eligibleCustomer, validAt } from './calculation';
import { type Cart, type Outcome } from './contracts';
import { applicablePolicies, candidate, type Candidate, type Connection, databaseNow, digest, priceLines, usage } from './repository';

function windowOutcome(starts: Date | string | null | undefined, ends: Date | string | null | undefined, now: Date): Outcome | undefined {
  if (ends && new Date(ends) <= now) return 'expired';
  if (starts && new Date(starts) > now) return 'not_started';
}

async function rejection(connection: Connection, cart: Cart, offer: Candidate | undefined, customerId: string | undefined, now: Date) {
  if (!offer || (offer.customerId && offer.customerId !== customerId)) return 'invalid_code';
  if (!offer.codeActive || ['draft', 'paused', 'archived'].includes(offer.status)) return 'unavailable';
  const config = offer.configuration;
  const campaignWindow = windowOutcome(config.startsAt, config.endsAt, now);
  const codeWindow = windowOutcome(offer.codeStartsAt, offer.codeEndsAt, now);
  if (campaignWindow === 'expired' || codeWindow === 'expired') return 'expired';
  if (campaignWindow || codeWindow) return 'not_started';
  if (cart.currency !== config.currency) return 'currency_mismatch';
  if (!eligibleCustomer(config, customerId) || (!customerId && (config.perCustomer || offer.codeCustomerLimit))) return 'customer_not_eligible';
  const counts = await usage(connection, offer, customerId, now);
  if ((config.maxRedemptions !== null && Number(counts.campaign) >= config.maxRedemptions)
      || (offer.codeLimit !== null && Number(counts.code) >= offer.codeLimit)
      || (config.perCustomer && Number(counts.customer) >= config.perCustomer)
      || (offer.codeCustomerLimit && Number(counts.codeCustomer) >= offer.codeCustomerLimit)) return 'limit_reached';
}

@Injectable()
export class PromotionQuotes {
  constructor(private readonly database: Database) {}

  async quote(cart: Cart, verifiedCustomerId?: string) {
    return (await this.evaluate(this.database.pool, cart, verifiedCustomerId)).result;
  }

  async evaluate(connection: Connection, cart: Cart, verifiedCustomerId?: string, lockedOffer?: Candidate | null, asOf?: Date) {
    const now = asOf ?? await databaseNow(connection);
    const lines = await priceLines(connection, cart);
    const offer = cart.code ? (lockedOffer === undefined ? await candidate(connection, cart.code) : lockedOffer ?? undefined) : undefined;
    const denied = cart.code ? await rejection(connection, cart, offer, verifiedCustomerId, now) : undefined;
    const policies = offer && !denied
      ? (await applicablePolicies(connection, lines)).filter(policy => validAt(policy, now)) : [];
    const calculated = calculate(lines, offer?.configuration, policies, denied);
    const applied = calculated.outcome === 'accepted' ? offer : undefined;
    const promotion = applied && cart.code
      ? { code: cart.code, description: applied.configuration.publicDescription ?? null } : null;
    const evidence = {
      campaignId: applied?.id, campaignVersion: applied?.version, campaignName: applied?.name,
      discountType: applied?.configuration.discount.type, codeId: applied?.codeId, partnerId: applied?.partnerId ?? null,
      policyVersions: policies.map(({ id, version }) => ({ id, version })), priceIds: lines.map(line => line.priceId),
    };
    const input = { currency: cart.currency, ...calculated, promotion };
    const calculationId = digest(JSON.stringify([input, evidence, verifiedCustomerId ?? null]));
    return { result: { ...input, calculationId }, offer: applied, evidence, now };
  }
}
