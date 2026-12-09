import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { randomBytes, randomUUID } from 'node:crypto';
import type { PoolClient } from 'pg';
import { z } from 'zod';
import { page, type PageQuery } from '../../core/commercial';
import { Database } from '../../core/database';
import { commercialWrite } from '../audit/commercial-write';
import type { campaignEdit, campaignQuery, campaignState, campaignWrite, codeWrite, partnerWrite, policyEdit, policyWrite } from './contracts';
import { campaignColumns, type CampaignRow, codeColumns, databaseNow, digest, policyColumns, replaceTargets } from './repository';

function present(row: CampaignRow, now: Date) {
  const { startsAt, endsAt } = row.configuration;
  let effectiveStatus: CampaignRow['status'] | 'expired' = row.status;
  if (row.status === 'active' || row.status === 'scheduled') {
    effectiveStatus = endsAt && new Date(endsAt) <= now ? 'expired'
      : startsAt && new Date(startsAt) > now ? 'scheduled' : 'active';
  }
  return { ...row, effectiveStatus };
}

async function lockedCampaign(connection: PoolClient, id: string) {
  const { rows: [row] } = await connection.query<CampaignRow>(
    `SELECT ${campaignColumns} FROM promotion_campaigns WHERE id=$1 FOR UPDATE`, [id]);
  if (!row) throw new NotFoundException('Campaign not found');
  return row;
}

@Injectable()
export class PromotionAdministration {
  constructor(private readonly database: Database) {}

  async list({ status, ...pagination }: z.infer<typeof campaignQuery>) {
    const now = await databaseNow(this.database.pool);
    const { rows } = await this.database.pool.query<CampaignRow>(
      `SELECT ${campaignColumns} FROM promotion_campaigns WHERE ($1::text IS NULL OR status=$1)
        ORDER BY created_at DESC,id LIMIT $2 OFFSET $3`, [status ?? null, pagination.limit + 1, pagination.offset]);
    return page(rows.map(row => present(row, now)), pagination);
  }

  async get(id: string) {
    const { rows: [row] } = await this.database.pool.query<CampaignRow>(
      `SELECT ${campaignColumns} FROM promotion_campaigns WHERE id=$1`, [id]);
    if (!row) throw new NotFoundException('Campaign not found');
    return present(row, await databaseNow(this.database.pool));
  }

  create(actor: string, input: z.infer<typeof campaignWrite>) {
    const id = randomUUID();
    return commercialWrite(this.database, actor, 'promotions.campaign.create', id, async connection => {
      const { rows: [row] } = await connection.query<CampaignRow>(
        `INSERT INTO promotion_campaigns (id,name,status,configuration,created_by)
          VALUES ($1,$2,'draft',$3,$4) RETURNING ${campaignColumns}`, [id, input.name, input.configuration, actor]);
      await replaceTargets(connection, id, input.configuration.targets);
      return present(row, await databaseNow(connection));
    });
  }

  revise(actor: string, id: string, input: z.infer<typeof campaignEdit>) {
    return commercialWrite(this.database, actor, 'promotions.campaign.update', id, async connection => {
      const row = await lockedCampaign(connection, id);
      if (row.version !== input.expectedVersion || !['draft', 'paused'].includes(row.status)) {
        throw new ConflictException('Current draft or paused version required');
      }
      await replaceTargets(connection, id, input.configuration.targets);
      const { rows: [updated] } = await connection.query<CampaignRow>(
        `UPDATE promotion_campaigns SET name=$2,configuration=$3,version=version+1,updated_at=clock_timestamp()
         WHERE id=$1 RETURNING ${campaignColumns}`, [id, input.name, input.configuration]);
      return present(updated, await databaseNow(connection));
    });
  }

  changeState(actor: string, id: string, { state, expectedVersion }: z.infer<typeof campaignState>) {
    return commercialWrite(this.database, actor, 'promotions.campaign.' + state, id, async connection => {
      const row = await lockedCampaign(connection, id);
      const now = await databaseNow(connection);
      if (row.version !== expectedVersion || row.status === 'archived' || row.status === state) {
        throw new ConflictException('Campaign version or lifecycle changed');
      }
      if (state === 'active' || state === 'scheduled') {
        const { commercialApprovalReference, startsAt, endsAt } = row.configuration;
        const future = startsAt && new Date(startsAt) > now;
        if (!commercialApprovalReference || (endsAt && new Date(endsAt) <= now)
            || (state === 'scheduled' && !future) || (state === 'active' && future)) {
          throw new ConflictException('Approved campaign and valid activation window required');
        }
      } else if (state === 'paused' && !['active', 'scheduled'].includes(row.status)) {
        throw new ConflictException('Only active or scheduled campaigns may be paused');
      }
      const { rows: [updated] } = await connection.query<CampaignRow>(
        `UPDATE promotion_campaigns SET status=$2,version=version+1,updated_at=clock_timestamp()
         WHERE id=$1 RETURNING ${campaignColumns}`, [id, state]);
      return present(updated, now);
    });
  }

  async codes(id: string, pagination: PageQuery) {
    await this.get(id);
    const { rows } = await this.database.pool.query(
      `SELECT ${codeColumns} FROM promotion_codes WHERE campaign_id=$1 ORDER BY created_at DESC,id LIMIT $2 OFFSET $3`,
      [id, pagination.limit + 1, pagination.offset],
    );
    return page(rows, pagination);
  }

  addCode(actor: string, campaignId: string, input: z.infer<typeof codeWrite>) {
    const id = randomUUID();
    const code = input.code ?? randomBytes(18).toString('hex').toUpperCase();
    return commercialWrite(this.database, actor, 'promotions.code.create', id, async connection => {
      const campaign = await lockedCampaign(connection, campaignId);
      if (campaign.status === 'archived') throw new ConflictException('Campaign archived');
      await connection.query(
        `INSERT INTO promotion_codes (id,campaign_id,code_hash,hint,customer_id,partner_id,starts_at,ends_at,max_redemptions,per_customer,created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
        [id, campaignId, digest(code), code.slice(-4), input.customerId ?? null, input.partnerId ?? null,
          input.startsAt ?? null, input.endsAt ?? null, input.maxRedemptions, input.perCustomer ?? null, actor]);
      return { id, code };
    });
  }

  setCodeStatus(actor: string, campaignId: string, codeId: string, active: boolean) {
    return commercialWrite(this.database, actor, active ? 'promotions.code.enable' : 'promotions.code.disable', codeId, async connection => {
      const campaign = await lockedCampaign(connection, campaignId);
      if (active && campaign.status === 'archived') throw new ConflictException('Campaign archived');
      const { rows: [updated] } = await connection.query(
        `UPDATE promotion_codes SET active=$3 WHERE id=$1 AND campaign_id=$2 RETURNING ${codeColumns}`,
        [codeId, campaignId, active],
      );
      if (!updated) throw new NotFoundException('Code not found');
      return updated;
    });
  }

  async policies(pagination: PageQuery) {
    const { rows } = await this.database.pool.query(
      `SELECT ${policyColumns} FROM promotion_policies ORDER BY updated_at DESC,id LIMIT $1 OFFSET $2`,
      [pagination.limit + 1, pagination.offset]);
    return page(rows.map(({ configuration, ...row }) => ({ ...configuration, ...row })), pagination);
  }

  createPolicy(actor: string, { scope, targetId, ...configuration }: z.infer<typeof policyWrite>) {
    const id = randomUUID();
    return commercialWrite(this.database, actor, 'promotions.policy.create', id, async connection => {
      const { rows: [{ configuration: saved, ...row }] } = await connection.query(
        `INSERT INTO promotion_policies (id,brand_id,product_id,variant_id,configuration,approved_by)
          VALUES ($1,$2,$3,$4,$5,$6) RETURNING ${policyColumns}`,
        [id, scope === 'brand' ? targetId : null, scope === 'product' ? targetId : null,
          scope === 'variant' ? targetId : null, configuration, actor],
      );
      return { ...saved, ...row };
    });
  }

  revisePolicy(actor: string, id: string, { expectedVersion, ...configuration }: z.infer<typeof policyEdit>) {
    return commercialWrite(this.database, actor, 'promotions.policy.update', id, async connection => {
      const { rows: [updated] } = await connection.query(
        `UPDATE promotion_policies SET configuration=$3,approved_by=$4,version=version+1,updated_at=clock_timestamp()
          WHERE id=$1 AND version=$2 RETURNING ${policyColumns}`, [id, expectedVersion, configuration, actor],
      );
      if (!updated) throw new ConflictException('Current policy version required');
      const { configuration: saved, ...row } = updated;
      return { ...saved, ...row };
    });
  }

  createPartner(actor: string, partner: z.infer<typeof partnerWrite>) {
    const id = randomUUID();
    return commercialWrite(this.database, actor, 'promotions.partner.create', id, async connection => {
      const { rows: [row] } = await connection.query(
        'INSERT INTO promotion_partners (id,name,kind,created_by) VALUES ($1,$2,$3,$4) RETURNING id,name,kind,created_at AS "createdAt"',
        [id, partner.name, partner.kind, actor]);
      return row;
    });
  }

  async partners(pagination: PageQuery) {
    const { rows } = await this.database.pool.query(
      'SELECT id,name,kind,created_at AS "createdAt" FROM promotion_partners ORDER BY name,id LIMIT $1 OFFSET $2',
      [pagination.limit + 1, pagination.offset]);
    return page(rows, pagination);
  }

  async history(id: string, pagination: PageQuery) {
    await this.get(id);
    const { rows } = await this.database.pool.query(
      `SELECT e.action,e.resource_id AS "resourceId",e.actor_id AS "actorId",e.source,
         e.recorded_at AS "recordedAt",e.request_id AS "requestId"
       FROM audit_events e WHERE (
         e.resource_id=$1::uuid::text OR e.resource_id IN (
           SELECT id::text FROM promotion_codes WHERE campaign_id=$1
           UNION ALL SELECT id::text FROM promotion_redemptions WHERE campaign_id=$1
         )) AND e.action LIKE 'promotions.%'
       ORDER BY e.recorded_at DESC,e.id LIMIT $2 OFFSET $3`,
      [id, pagination.limit + 1, pagination.offset]);
    return page(rows, pagination);
  }

  async report(id: string, scope: 'campaign' | 'partner') {
    const { rows: [entity] } = await this.database.pool.query(
      scope === 'campaign' ? 'SELECT id FROM promotion_campaigns WHERE id=$1' : 'SELECT id FROM promotion_partners WHERE id=$1', [id]);
    if (!entity) throw new NotFoundException('Promotion reporting entity not found');
    const filter = scope === 'campaign' ? 'campaign_id' : 'partner_id';
    const { rows: [metrics] } = await this.database.pool.query(
      `WITH usage AS MATERIALIZED (SELECT status, snapshot, expires_at FROM promotion_redemptions WHERE ${filter}=$1),
         reference AS MATERIALIZED (SELECT clock_timestamp() AS now)
       SELECT count(*) FILTER (WHERE status='confirmed')::integer AS confirmed,
         count(*) FILTER (WHERE status='reserved' AND expires_at>reference.now)::integer AS reserved,
         count(*) FILTER (WHERE status='released' OR (status='reserved' AND expires_at<=reference.now))::integer AS released,
         COALESCE((SELECT jsonb_agg(jsonb_build_object('currency',currency,'confirmedDiscountMinor',discount))
           FROM (SELECT snapshot->'calculation'->>'currency' AS currency,
             sum((snapshot->'calculation'->>'discountMinor')::numeric)::text AS discount
             FROM usage WHERE status='confirmed' GROUP BY 1 ORDER BY 1) totals), '[]') AS currencies
       FROM usage CROSS JOIN reference`, [id],
    );
    return { id, ...metrics };
  }
}
