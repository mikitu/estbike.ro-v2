import { randomUUID } from 'node:crypto';
import { Body, ConflictException, Controller, Get, NotFoundException, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import type { PoolClient } from 'pg';
import { z } from 'zod';
import { canonicalId, label } from '../../core/commercial';
import { Database } from '../../core/database';
import { validate } from '../../core/validation';
import { commercialWrite } from '../audit/commercial-write';
import { requirePermission, SessionGuard, type SessionRequest } from '../identity/session.guard';
import { currency } from './product-prices';

const amount = z.string().regex(/^(?:0|[1-9]\d{0,14})$/);
const basis = z.enum(['net','gross']);
const revision = { currency, expectedId: canonicalId.nullable(), reference: label };
export const costInput = z.strictObject({ ...revision, amountMinor: amount });
export const taxInput = z.strictObject({ ...revision, vatBasisPoints: z.number().int().min(0).max(10000), priceBasis: basis });
const meta = { id: canonicalId, reference: z.string(), recordedAt: z.iso.datetime(), operator: z.string() };
export const marginView = z.object({
  currency, saleMinor: amount.nullable(),
  cost: z.object({ ...meta, amountMinor: amount }).nullable(),
  tax: z.object({ ...meta, vatBasisPoints: z.number().int(), priceBasis: basis }).nullable(),
  netSaleMinor: amount.nullable(), marginMinor: z.string().nullable(), marginBasisPoints: z.string().nullable(),
});

type Cost = z.infer<typeof costInput>;
type Tax = z.infer<typeof taxInput>;
type Margin = z.infer<typeof marginView>;

function divideRounded(value: bigint, denominator: bigint): bigint {
  return value < 0n ? -divideRounded(-value, denominator) : (value + denominator / 2n) / denominator;
}

export function effectiveMargin(saleMinor: string | null, cost: Margin['cost'], tax: Margin['tax']) {
  const sale = saleMinor === null || !tax ? null : BigInt(saleMinor);
  const net = sale !== null && tax?.priceBasis === 'gross' ? divideRounded(sale * 10000n, 10000n + BigInt(tax.vatBasisPoints)) : sale;
  const difference = net !== null && cost ? net - BigInt(cost.amountMinor) : null;
  return {
    netSaleMinor: net?.toString() ?? null,
    marginMinor: difference?.toString() ?? null,
    marginBasisPoints: difference !== null && net !== null && net > 0n ? divideRounded(difference * 10000n,net).toString() : null,
  };
}

@Controller('v1/staff/pricing/variants/:id')
@UseGuards(SessionGuard)
export class VariantMarginController {
  constructor(private readonly database: Database) {}

  @Get('commercial-basis')
  async read(@Req() { staff }: SessionRequest,@Param('id') raw: unknown,@Query() query: unknown): Promise<Margin> {
    requirePermission(staff,'pricing.read');
    requirePermission(staff,'pricing.cost.read');
    const id = validate(canonicalId,raw);
    const { currency: configured } = validate(z.strictObject({ currency }),query);
    const { rows: [data] } = await this.database.pool.query<Pick<Margin,'saleMinor'|'cost'|'tax'>>(
      `SELECT price.amount_minor::text AS "saleMinor",c.value AS cost,t.value AS tax
       FROM product_variants v JOIN products p ON p.id=v.product_id
       LEFT JOIN LATERAL (SELECT amount_minor FROM product_price_history
         WHERE variant_id=v.id AND currency=$2 ORDER BY recorded_at DESC,id DESC LIMIT 1) price ON true
       LEFT JOIN LATERAL (SELECT jsonb_build_object('id',r.id,'amountMinor',r.amount_minor::text,'reference',r.reference,
         'recordedAt',to_char(r.recorded_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),'operator',a.display_name) AS value
         FROM pricing_cost_records r JOIN staff_accounts a ON a.id=r.recorded_by
         WHERE r.variant_id=v.id AND r.currency=$2 ORDER BY r.recorded_at DESC,r.id DESC LIMIT 1) c ON true
       LEFT JOIN LATERAL (SELECT jsonb_build_object('id',r.id,'priceBasis',r.price_basis,'vatBasisPoints',r.vat_basis_points,'reference',r.reference,
         'recordedAt',to_char(r.recorded_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),'operator',a.display_name) AS value
         FROM pricing_tax_records r JOIN staff_accounts a ON a.id=r.recorded_by
         WHERE r.variant_id=v.id AND r.currency=$2 ORDER BY r.recorded_at DESC,r.id DESC LIMIT 1) t ON true
       WHERE v.id=$1 AND NOT (v.is_demo OR p.is_demo)`,[id,configured]);
    if (!data) throw new NotFoundException('Operational variant not found');
    return { currency: configured,...data,...effectiveMargin(data.saleMinor,data.cost,data.tax) };
  }

  @Post('costs')
  cost(@Req() { staff }: SessionRequest,@Param('id') id: unknown,@Body() raw: unknown) {
    this.authorizeWrite(staff);
    return this.record(staff.id,validate(canonicalId,id),validate(costInput,raw));
  }

  @Post('tax')
  tax(@Req() { staff }: SessionRequest,@Param('id') id: unknown,@Body() raw: unknown) {
    this.authorizeWrite(staff);
    return this.record(staff.id,validate(canonicalId,id),validate(taxInput,raw));
  }

  private authorizeWrite(staff: SessionRequest['staff']) {
    requirePermission(staff,'pricing.read');
    requirePermission(staff,'pricing.cost.read');
    requirePermission(staff,'pricing.manage');
  }

  private record(actor: string,variant: string,input: Cost | Tax) {
    const id = randomUUID();
    return commercialWrite(this.database,actor,'amountMinor' in input ? 'pricing.cost.record' : 'pricing.tax.record',id,async connection => {
      const variantRow = await connection.query(`SELECT v.id FROM product_variants v JOIN products p ON p.id=v.product_id
        WHERE v.id=$1 AND NOT (v.is_demo OR p.is_demo) FOR UPDATE OF v`,[variant]);
      if (!variantRow.rowCount) throw new NotFoundException('Operational variant not found');
      if ('amountMinor' in input) {
        const time = await this.nextTime(connection,'pricing_cost_records',variant,input);
        await connection.query(`INSERT INTO pricing_cost_records (id,variant_id,currency,amount_minor,reference,recorded_by,recorded_at)
          VALUES($1,$2,$3,$4,$5,$6,$7)`,[id,variant,input.currency,input.amountMinor,input.reference,actor,time]);
      } else {
        const time = await this.nextTime(connection,'pricing_tax_records',variant,input);
        await connection.query(`INSERT INTO pricing_tax_records (id,variant_id,currency,vat_basis_points,price_basis,reference,recorded_by,recorded_at)
          VALUES($1,$2,$3,$4,$5,$6,$7,$8)`,[id,variant,input.currency,input.vatBasisPoints,input.priceBasis,input.reference,actor,time]);
      }
      return { id };
    });
  }

  private async nextTime(connection: PoolClient,table: 'pricing_cost_records'|'pricing_tax_records',variant: string,input: Cost | Tax) {
    const { rows: [previous] } = await connection.query<{ id: string; next: Date }>(
      `SELECT id,GREATEST(clock_timestamp(),recorded_at+interval '1 millisecond') AS next
       FROM ${table} WHERE variant_id=$1 AND currency=$2 ORDER BY recorded_at DESC,id DESC LIMIT 1`,[variant,input.currency]);
    if ((previous?.id ?? null) !== input.expectedId) throw new ConflictException('Commercial basis revision changed');
    return previous?.next ?? new Date();
  }
}
