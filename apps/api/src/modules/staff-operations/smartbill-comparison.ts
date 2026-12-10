import { randomUUID } from 'node:crypto';
import { BadRequestException, Body, Controller, Get, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { canonicalId, label, page, pageQuery } from '../../core/commercial';
import { Database } from '../../core/database';
import { validate } from '../../core/validation';
import { commercialWrite } from '../audit/commercial-write';
import { validGtin } from '../catalogue/catalogue-operations-contract';
import { requireWarehouse } from '../inventory/warehouse-stock';
import { requirePermission, SessionGuard, type SessionRequest } from '../identity/session.guard';

const gtin=z.string().refine(validGtin);
const rows=z.array(z.strictObject({ gtin,quantity:z.number().int().min(0).max(2147483647) })).min(1).max(200)
  .refine(value=>new Set(value.map(item=>item.gtin.padStart(14,'0'))).size===value.length,'Duplicate GTIN');
export const stockSnapshot=z.strictObject({ externalWarehouse:label,reference:label,capturedAt:z.iso.datetime(),items:rows });
const comparisonRow=z.object({
  gtin:z.string(),externalQuantity:z.number().int(),sku:z.string().nullable(),physical:z.number().int().nullable(),
  difference:z.number().int().nullable(),status:z.enum(['match','difference','unmapped','no_balance']),
});
export const comparisonRun=z.object({
  id:canonicalId,externalWarehouse:z.string(),reference:z.string(),capturedAt:z.iso.datetime(),comparedAt:z.iso.datetime(),
  operator:z.string(),rows:z.array(comparisonRow),
});

@Controller('v1/staff/inventory/:locationId/reconciliation')
@UseGuards(SessionGuard)
export class SmartBillComparisonController {
  constructor(private readonly database:Database) {}

  @Get()
  async list(@Req() {staff}:SessionRequest,@Param('locationId') raw:unknown,@Query() query:unknown) {
    const location=validate(canonicalId,raw);
    await this.access(staff,location);
    const filter=validate(pageQuery.extend({ runId:canonicalId.optional() }),query);
    const {rows}=await this.database.pool.query(`SELECT r.id,r.external_warehouse AS "externalWarehouse",
      r.snapshot_reference AS reference,r.captured_at AS "capturedAt",r.compared_at AS "comparedAt",a.display_name AS operator,r.rows
      FROM stock_reconciliation_runs r JOIN staff_accounts a ON a.id=r.compared_by
      WHERE r.location_id=$1 AND ($4::uuid IS NULL OR r.id=$4) ORDER BY r.compared_at DESC,r.id LIMIT $2 OFFSET $3`,
    [location,filter.limit+1,filter.offset,filter.runId??null]);
    return page(rows,filter);
  }

  @Post()
  async compare(@Req() {staff}:SessionRequest,@Param('locationId') raw:unknown,@Body() body:unknown) {
    const location=validate(canonicalId,raw);
    await this.access(staff,location);
    const input=validate(stockSnapshot,body);
    if (Date.parse(input.capturedAt)>Date.now()) throw new BadRequestException('Snapshot timestamp is in the future');
    const id=randomUUID();
    return commercialWrite(this.database,staff.id,'inventory.reconciliation.compare',id,async connection=>{
      const {rows}=await connection.query<{gtin:string;externalQuantity:number;sku:string|null;physical:number|null}>(
        `SELECT i.gtin,i.quantity AS "externalQuantity",p.sku,s.physical_quantity AS physical
        FROM jsonb_to_recordset($2::jsonb) AS i(gtin text,quantity integer)
        LEFT JOIN (SELECT v.id,v.gtin,v.sku FROM product_variants v JOIN products parent ON parent.id=v.product_id
          WHERE NOT (v.is_demo OR parent.is_demo)) p ON lpad(p.gtin,14,'0')=lpad(i.gtin,14,'0')
        LEFT JOIN stock_records s ON s.location_id=$1 AND s.variant_id=p.id ORDER BY i.gtin`,[location,JSON.stringify(input.items)]);
      const results=rows.map(row=>({ ...row,difference:row.physical===null?null:row.externalQuantity-row.physical,
        status:!row.sku?'unmapped':row.physical===null?'no_balance':row.externalQuantity===row.physical?'match':'difference',
      }));
      await connection.query(`INSERT INTO stock_reconciliation_runs(id,location_id,external_warehouse,snapshot_reference,captured_at,compared_by,rows)
        VALUES($1,$2,$3,$4,$5,$6,$7)`,[id,location,input.externalWarehouse,input.reference,input.capturedAt,staff.id,JSON.stringify(results)]);
      return {id};
    });
  }

  private async access(staff:SessionRequest['staff'],location:string) {
    requirePermission(staff,'staff.integrations.read');
    requirePermission(staff,'inventory.read');
    await requireWarehouse(this.database,staff,location);
  }
}
