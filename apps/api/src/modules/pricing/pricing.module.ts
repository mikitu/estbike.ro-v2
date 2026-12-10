import { VariantMarginController } from './variant-margin';
import { currency } from './product-prices';
import { demoContentEnabled } from '../../core/config';
import { BnrRates, bnrSource } from './bnr-rates';
import { randomUUID } from 'node:crypto';
import { Body, ConflictException, Controller, Get, Module, NotFoundException, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import type { QueryResultRow } from 'pg';
import { z } from 'zod';
import { canonicalId, label, page, pageQuery, slug } from '../../core/commercial';
import { Database } from '../../core/database';
import { validate } from '../../core/validation';
import { commercialWrite } from '../audit/commercial-write';
import { IdentityModule } from '../identity/identity.module';
import { requirePermission, SessionGuard, type SessionRequest } from '../identity/session.guard';

export const rateInput = z.strictObject({
  baseCurrency: currency,
  quoteCurrency: currency,
  rate: z.string().regex(/^\d{1,10}(?:\.\d{1,8})?$/).refine(value => /[1-9]/.test(value)),
  effectiveDate: z.iso.date().refine(value => value.slice(0, 4) >= '1000'),
  source: label.refine(value => value !== bnrSource),
}).refine(value => value.baseCurrency !== value.quoteCurrency, 'Currencies must differ');
export const ruleInput = z.discriminatedUnion('type', [
  z.strictObject({ code: slug, type: z.literal('markup'), basisPoints: z.number().int().min(0).max(2147483647) }),
  z.strictObject({ code: slug, type: z.literal('gross_margin'), basisPoints: z.number().int().min(0).max(9999) }),
]);
const priceHistoryQuery = pageQuery.extend({ currency: currency.optional() });
const minorAmount = z.string().regex(/^(?:0|[1-9]\d{0,14})$/);
export const priceInput = z.strictObject({ currency, amountMinor: minorAmount, compareAtMinor: minorAmount.optional(), expectedPriceId: canonicalId.nullable().optional() })
  .refine(value => value.compareAtMinor === undefined || BigInt(value.compareAtMinor) > BigInt(value.amountMinor),
    { path: ['compareAtMinor'], message: 'Reference price must be above sale price' });

@Controller('v1/staff/pricing')
@UseGuards(SessionGuard)
class PricingController {
  constructor(private readonly database: Database) {}

  @Post('exchange-rates')
  async addRate(@Req() { staff }: SessionRequest, @Body() body: unknown) {
    requirePermission(staff, 'pricing.manage');
    const rate = validate(rateInput, body);
    const id = randomUUID();
    await commercialWrite(this.database, staff.id, 'pricing.exchange_rate.create', id, connection =>
      connection.query(
        `INSERT INTO exchange_rates (id, base_currency, quote_currency, rate, effective_date, source)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [id, rate.baseCurrency, rate.quoteCurrency, rate.rate, rate.effectiveDate, rate.source],
      ));
    return { id };
  }

  @Post('rules')
  async addRule(@Req() { staff }: SessionRequest, @Body() body: unknown) {
    requirePermission(staff, 'pricing.manage');
    const rule = validate(ruleInput, body);
    const id = randomUUID();
    await commercialWrite(this.database, staff.id, 'pricing.rule.create', id, connection =>
      connection.query('INSERT INTO pricing_rules (id, code, rule_type, basis_points) VALUES ($1, $2, $3, $4)',
        [id, rule.code, rule.type, rule.basisPoints]));
    return { id };
  }

  @Post('variants/:id/history')
  async recordPrice(@Req() { staff }: SessionRequest, @Param('id') raw: unknown, @Body() body: unknown) {
    requirePermission(staff, 'pricing.manage');
    const variantId = validate(canonicalId, raw);
    const price = validate(priceInput, body);
    const id = randomUUID();
    await commercialWrite(this.database, staff.id, 'pricing.price.record', id, async connection => {
      const { rows: [variant] } = await connection.query(
        `SELECT v.id FROM product_variants v JOIN products p ON p.id=v.product_id
         WHERE v.id=$1 AND ($2 OR NOT (p.is_demo OR v.is_demo)) FOR UPDATE OF v`,
        [variantId, demoContentEnabled()]);
      if (!variant) throw new NotFoundException('Variant not found');
      if (price.expectedPriceId !== undefined) {
        const { rows: [current] } = await connection.query(
          `SELECT id FROM product_price_history WHERE variant_id=$1 AND currency=$2
           ORDER BY recorded_at DESC, id DESC LIMIT 1`, [variantId, price.currency]);
        if ((current?.id ?? null) !== price.expectedPriceId) throw new ConflictException('Variant price changed');
      }
      await connection.query(
        `INSERT INTO product_price_history (id, variant_id, currency, amount_minor, compare_at_minor, recorded_by, recorded_at)
         VALUES ($1, $2, $3, $4, $5, $6, GREATEST(clock_timestamp(), COALESCE((
           SELECT max(recorded_at) + interval '1 millisecond'
           FROM product_price_history WHERE variant_id=$2 AND currency=$3
         ), '-infinity'::timestamptz)))`,
        [id, variantId, price.currency, price.amountMinor, price.compareAtMinor ?? null, staff.id]);
    });
    return { id };
  }

  @Get('variants/:id/history')
  async priceHistory(@Req() { staff }: SessionRequest, @Param('id') raw: unknown, @Query() query: unknown) {
    requirePermission(staff, 'pricing.read');
    const variantId = validate(canonicalId, raw);
    const pagination = validate(priceHistoryQuery, query);
    const { rows: rows } = await this.database.pool.query<QueryResultRow>(
      `SELECT h.id, h.currency, h.amount_minor::text AS "amountMinor", h.compare_at_minor::text AS "compareAtMinor",
         h.recorded_at AS "recordedAt", staff.display_name AS operator
       FROM product_price_history h JOIN staff_accounts staff ON staff.id=h.recorded_by
       JOIN product_variants v ON v.id=h.variant_id JOIN products p ON p.id=v.product_id
       WHERE h.variant_id=$1 AND ($4 OR NOT (p.is_demo OR v.is_demo))
         AND ($5::text IS NULL OR h.currency = $5)
       ORDER BY h.recorded_at DESC,h.id DESC LIMIT $2 OFFSET $3`,
      [variantId, pagination.limit + 1, pagination.offset, demoContentEnabled(), pagination.currency ?? null],
    );
    return page(rows, pagination);
  }
}

@Module({ imports: [IdentityModule], providers: [BnrRates], controllers: [PricingController, VariantMarginController] })
export class PricingModule {}
