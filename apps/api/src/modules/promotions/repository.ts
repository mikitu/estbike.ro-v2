import { createHash, randomUUID } from 'node:crypto';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { Pool, PoolClient } from 'pg';
import { demoContentEnabled } from '../../core/config';
import { currentVariantPrice } from '../pricing/product-prices';
import type { ApplicablePolicy, PricedLine } from './calculation';
import type { Cart, Configuration, Target } from './contracts';

export type Connection = Pool | PoolClient;
export const digest = (value: string) => createHash('sha256').update(value).digest('hex');
export type CampaignRow = {
  id: string; name: string; status: 'draft' | 'scheduled' | 'active' | 'paused' | 'archived';
  version: number; configuration: Configuration; createdAt: Date; updatedAt: Date;
};
export const campaignColumns = 'id, name, status, version, configuration, created_at AS "createdAt", updated_at AS "updatedAt"';
export const codeColumns = `id, hint, customer_id AS "customerId", partner_id AS "partnerId", starts_at AS "startsAt",
  ends_at AS "endsAt", max_redemptions AS "maxRedemptions", per_customer AS "perCustomer", active, created_at AS "createdAt"`;
export const policyColumns = `id, version, updated_at AS "updatedAt", configuration,
  COALESCE(brand_id, product_id, variant_id) AS "targetId",
  CASE WHEN brand_id IS NOT NULL THEN 'brand' WHEN product_id IS NOT NULL THEN 'product' ELSE 'variant' END AS scope`;

const targetColumn = { brand: 'brand_id', category: 'category_id', product: 'product_id', variant: 'variant_id', customer: 'customer_id' };
export async function replaceTargets(connection: PoolClient, campaignId: string, targets: Target[]) {
  await connection.query('DELETE FROM promotion_targets WHERE campaign_id=$1', [campaignId]);
  for (const item of targets) {
    await connection.query(
      `INSERT INTO promotion_targets (id,campaign_id,mode,descendants,${targetColumn[item.kind]}) VALUES ($1,$2,$3,$4,$5)`,
      [randomUUID(), campaignId, item.mode, item.descendants ?? false, item.id],
    );
  }
}

export type Candidate = CampaignRow & {
  codeId: string; customerId: string | null; partnerId: string | null; codeActive: boolean;
  codeStartsAt: Date | null; codeEndsAt: Date | null; codeLimit: number | null; codeCustomerLimit: number | null;
};

export async function candidate(connection: Connection, code: string) {
  const { rows } = await connection.query<Candidate>(
    `SELECT c.id,c.name,c.status,c.version,c.configuration,c.created_at AS "createdAt",c.updated_at AS "updatedAt",
      k.id AS "codeId", k.customer_id AS "customerId", k.partner_id AS "partnerId", k.active AS "codeActive",
      k.starts_at AS "codeStartsAt",k.ends_at AS "codeEndsAt",k.max_redemptions AS "codeLimit",k.per_customer AS "codeCustomerLimit"
     FROM promotion_codes k JOIN promotion_campaigns c ON c.id=k.campaign_id WHERE k.code_hash=$1`, [digest(code)],
  );
  return rows[0];
}

export async function priceLines(connection: Connection, cart: Cart) {
  const { rows } = await connection.query<Omit<PricedLine, 'quantity'>>(
    `SELECT v.id AS "variantId", p.id AS "productId", p.brand_id AS "brandId",
       COALESCE(registry.amount_minor, demo.amount_minor)::text AS "unitMinor", registry.id AS "priceId",
       COALESCE(registry.compare_at_minor IS NOT NULL OR demo.reference_minor > demo.amount_minor, false) AS "publicPromotion",
       ARRAY(WITH RECURSIVE ancestors(id,parent_id,depth) AS (
         SELECT id,parent_id,0 FROM product_categories WHERE id=p.category_id
         UNION ALL
         SELECT next.id,next.parent_id,ancestors.depth+1 FROM product_categories next JOIN ancestors ON ancestors.parent_id=next.id
       ) CYCLE id SET cycle USING traversal SELECT id FROM ancestors WHERE NOT cycle ORDER BY depth) AS "categoryIds"
     FROM product_variants v JOIN products p ON p.id=v.product_id
     LEFT JOIN LATERAL (${currentVariantPrice('v.id', '$2')}) registry ON true
     LEFT JOIN LATERAL (
       SELECT v.demo_price_minor AS amount_minor,
         CASE WHEN d.payload->>'originalPrice' ~ '^[0-9]{1,15}$' THEN (d.payload->>'originalPrice')::bigint END AS reference_minor
       FROM (SELECT 1) base LEFT JOIN frontend_demo_records d ON d.collection='products' AND d.canonical_id=p.id
       WHERE $3 AND (p.is_demo OR v.is_demo) AND p.demo_currency=$2 AND registry.id IS NULL LIMIT 1
     ) demo ON true
     WHERE v.id=ANY($1::uuid[]) AND NOT EXISTS (
       SELECT 1 FROM frontend_demo_links link
       JOIN frontend_demo_records vehicle_product ON vehicle_product.collection=link.to_collection AND vehicle_product.source_key=link.to_key
       WHERE link.from_collection='vehicle-listings' AND link.relationship='shop-product'
         AND vehicle_product.collection='products' AND vehicle_product.canonical_id=p.id
     ) AND p.published_at IS NOT NULL AND p.published_at <= CURRENT_TIMESTAMP AND ($3 OR NOT (p.is_demo OR v.is_demo))`,
    [cart.lines.map(line => line.variantId), cart.currency, demoContentEnabled()],
  );
  const byId = new Map(rows.map(row => [row.variantId, row]));
  return cart.lines.map(line => {
    const priced = byId.get(line.variantId);
    if (!priced || priced.unitMinor === null) throw new BadRequestException('A basket line is unavailable in this currency');
    return { ...priced, quantity: line.quantity };
  });
}

export async function applicablePolicies(connection: Connection, lines: PricedLine[]) {
  const { rows } = await connection.query<Pick<ApplicablePolicy, 'id' | 'version'> &
    { targetId: string; scope: ApplicablePolicy['scope']; configuration: Omit<ApplicablePolicy, 'id' | 'version' | 'scope' | 'targetId'> }>(
    `SELECT ${policyColumns} FROM promotion_policies
      WHERE brand_id=ANY($1::uuid[]) OR product_id=ANY($2::uuid[]) OR variant_id=ANY($3::uuid[]) ORDER BY id`,
    [lines.flatMap(line => line.brandId ? [line.brandId] : []), lines.map(line => line.productId), lines.map(line => line.variantId)],
  );
  return rows.map(({ configuration, id, version, targetId, scope }) => ({ ...configuration, id, version, targetId, scope }));
}

export async function verifiedCustomerExists(connection: Connection, id: string) {
  const result = await connection.query('SELECT id FROM customers WHERE id=$1', [id]);
  if (!result.rowCount) throw new NotFoundException('Customer not found');
}

export async function usage(connection: Connection, offer: Candidate, customerId: string | undefined, now: Date) {
  const { rows: [counts] } = await connection.query<{ campaign: string; code: string; customer: string; codeCustomer: string }>(
    `SELECT COUNT(*) AS campaign, COUNT(*) FILTER (WHERE code_id=$2) AS code,
      COUNT(*) FILTER (WHERE customer_id=$3) AS customer, COUNT(*) FILTER (WHERE customer_id=$3 AND code_id=$2) AS "codeCustomer"
     FROM promotion_redemptions WHERE campaign_id=$1 AND (status='confirmed' OR (status='reserved' AND expires_at>$4))`,
    [offer.id, offer.codeId, customerId ?? null, now],
  );
  return counts;
}

export async function databaseNow(connection: Connection) {
  const { rows: [row] } = await connection.query<{ now: Date }>('SELECT clock_timestamp() AS now');
  return row.now;
}
