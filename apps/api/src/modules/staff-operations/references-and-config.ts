import { randomUUID } from 'node:crypto';
import { Body, ConflictException, Controller, Get, NotFoundException, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { canonicalId, label, page, pageQuery } from '../../core/commercial';
import { Database } from '../../core/database';
import { validate } from '../../core/validation';
import { commercialWrite } from '../audit/commercial-write';
import { smartBillConfig } from '../catalogue/smartbill-catalogue';
import { requirePermission, SessionGuard, type SessionRequest } from '../identity/session.guard';
import { bnrSource } from '../pricing/bnr-rates';

const kind = z.enum(['oem','manual','certificate','bulletin']);
const base = { title:label, evidence:label, vehicleVariantId:canonicalId };
const revision=z.number().int().positive();
const safeUrl=z.url({protocol:/^https$/}).max(1500).refine(value=>{
  const url=new URL(value);
  return !url.username&&!url.password&&!url.search;
});
export const showroomReferenceCreate=z.discriminatedUnion('kind',[
  z.strictObject({ ...base,kind:z.literal('oem'),productVariantId:canonicalId }),
  z.strictObject({ ...base,kind:z.literal('manual'),url:safeUrl }),
  z.strictObject({ ...base,kind:z.literal('certificate'),url:safeUrl }),
  z.strictObject({ ...base,kind:z.literal('bulletin'),url:safeUrl }),
]);
export const showroomReferenceState=z.strictObject({ expectedRevision:revision,active:z.boolean() });
export const showroomReferenceRow=z.object({
  kind,id:canonicalId,vehicleId:canonicalId,vehicle:z.string(),variant:z.string(),title:z.string(),evidence:z.string(),
  sku:z.string().nullable(),url:z.string().nullable(),revision,active:z.boolean(),
});
export const inventorySettings=z.object({ durationMinutes:z.number().int().min(1).max(10080),revision });
export const inventorySettingsUpdate=inventorySettings.omit({ revision:true }).extend({ expectedRevision:revision }).strict();
const side=z.enum(['buy_eur','sell_eur']);
export const exchangeQuoteWrite=z.strictObject({
  side,effectiveOn:z.iso.date().refine(value=>value.slice(0,4)>='1000'),rate:z.string().regex(/^\d{1,10}(?:\.\d{1,8})?$/).refine(value=>/[1-9]/.test(value)),
  evidence:label,
});
export const exchangeQuoteRow=z.object({ ...exchangeQuoteWrite.shape,id:canonicalId,recordedAt:z.iso.datetime(),operator:z.string() });
export const integrationStatus=z.object({
  supplierSources:z.number().int(),appliedImports:z.number().int(),smartBillConfigured:z.boolean(),smartBillChecks:z.number().int(),
  latestUniCreditQuote:z.iso.date().nullable(),latestBnrReference:z.iso.date().nullable(),
});

@Controller('v1/staff')
@UseGuards(SessionGuard)
export class ReferencesConfigController {
  constructor(private readonly database:Database) {}

  @Get('showroom/references')
  async references(@Req() {staff}:SessionRequest,@Query() query:unknown) {
    requirePermission(staff,'vehicles.read');
    const filter=validate(pageQuery.extend({ type:z.enum(['oem','documents']),q:z.string().trim().max(120).regex(/^[^\x00]*$/).default('') }),query);
    if (filter.type==='oem') requirePermission(staff,'products.read');
    const {rows}=await this.database.pool.query(`SELECT d.id,d.kind,v.id AS "vehicleId",m.name||' '||v.model AS vehicle,w.label AS variant,
      d.title,d.evidence,p.sku,d.url,d.revision,d.active FROM showroom_references d
      JOIN vehicle_variants w ON w.id=d.vehicle_variant_id JOIN vehicles v ON v.id=w.vehicle_id JOIN manufacturers m ON m.id=v.manufacturer_id
      LEFT JOIN product_variants p ON p.id=d.product_variant_id WHERE ((d.kind='oem')=$1)
      AND strpos(lower(concat_ws(' ',v.model,m.name,d.title,d.evidence,p.sku)),lower($2))>0
      ORDER BY d.active DESC,d.created_at DESC,d.id LIMIT $3 OFFSET $4`,[filter.type==='oem',filter.q,filter.limit+1,filter.offset]);
    return page(rows,filter);
  }

  @Post('showroom/references')
  addReference(@Req() {staff}:SessionRequest,@Body() payload:unknown) {
    requirePermission(staff,'vehicles.manage');
    const input=validate(showroomReferenceCreate,payload);
    if (input.kind==='oem') requirePermission(staff,'products.manage');
    const id=randomUUID();
    return commercialWrite(this.database,staff.id,'showroom.reference.create',id,async connection=>{
      if (!(await connection.query(`SELECT 1 FROM vehicle_variants w JOIN vehicles v ON v.id=w.vehicle_id
        JOIN manufacturers m ON m.id=v.manufacturer_id WHERE w.id=$1 AND NOT(w.is_demo OR v.is_demo OR m.is_demo)`,[input.vehicleVariantId])).rowCount)
        throw new NotFoundException('Operational vehicle variant required');
      if (input.kind==='oem' && !(await connection.query(`SELECT 1 FROM product_variants v JOIN products p ON p.id=v.product_id
        WHERE v.id=$1 AND NOT(v.is_demo OR p.is_demo)`,[input.productVariantId])).rowCount) throw new NotFoundException('Operational product variant required');
      await connection.query(`INSERT INTO showroom_references(id,kind,vehicle_variant_id,product_variant_id,title,evidence,url,created_by)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8)`,[id,input.kind,input.vehicleVariantId,input.kind==='oem'?input.productVariantId:null,
      input.title,input.evidence,input.kind==='oem'?null:input.url,staff.id]);
      return {id};
    });
  }

  @Patch('showroom/references/:id')
  referenceState(@Req() {staff}:SessionRequest,@Param('id') raw:unknown,@Body() payload:unknown) {
    requirePermission(staff,'vehicles.manage');
    const id=validate(canonicalId,raw),input=validate(showroomReferenceState,payload);
    return commercialWrite(this.database,staff.id,'showroom.reference.status',id,async connection=>{
      const {rows:[row]}=await connection.query<{kind:string;revision:number;active:boolean}>('SELECT kind,revision,active FROM showroom_references WHERE id=$1 FOR UPDATE',[id]);
      if (!row) throw new NotFoundException('Showroom reference not found');
      if (row.kind==='oem') requirePermission(staff,'products.manage');
      if (row.revision!==input.expectedRevision||row.active===input.active) throw new ConflictException('Showroom reference revision changed');
      await connection.query('UPDATE showroom_references SET active=$2,revision=revision+1 WHERE id=$1',[id,input.active]);
      return {id};
    });
  }

  @Get('inventory-settings')
  async settings(@Req() {staff}:SessionRequest) {
    if (!staff.permissions.includes('inventory.read')) requirePermission(staff,'staff.settings.manage');
    const {rows:[row]}=await this.database.pool.query<{ durationMinutes:number;revision:number }>(
      'SELECT duration_minutes AS "durationMinutes",revision FROM inventory_reservation_settings WHERE singleton');
    return row;
  }

  @Patch('inventory-settings')
  updateSettings(@Req() {staff}:SessionRequest,@Body() payload:unknown) {
    requirePermission(staff,'staff.settings.manage');
    const input=validate(inventorySettingsUpdate,payload);
    return commercialWrite(this.database,staff.id,'system.inventory_settings.update','reservation_defaults',async connection=>{
      const {rows:[row]}=await connection.query<{durationMinutes:number;revision:number}>(`UPDATE inventory_reservation_settings
        SET duration_minutes=$1,revision=revision+1 WHERE singleton AND revision=$2 RETURNING duration_minutes AS "durationMinutes",revision`,
      [input.durationMinutes,input.expectedRevision]);
      if (!row) throw new ConflictException('Settings revision changed');
      return row;
    });
  }

  @Get('pricing/commercial-exchange')
  async rates(@Req() {staff}:SessionRequest,@Query() payload:unknown) {
    requirePermission(staff,'pricing.manage');
    const filter=validate(pageQuery.extend({ side:side.optional() }),payload);
    const {rows}=await this.database.pool.query(`SELECT q.id,q.side,to_char(q.effective_on,'YYYY-MM-DD') AS "effectiveOn",
      q.rate::text,q.evidence,q.recorded_at AS "recordedAt",a.display_name AS operator
      FROM commercial_exchange_quotes q JOIN staff_accounts a ON a.id=q.recorded_by
      WHERE ($1::text IS NULL OR q.side=$1) ORDER BY q.effective_on DESC,q.side LIMIT $2 OFFSET $3`,[filter.side??null,filter.limit+1,filter.offset]);
    return page(rows,filter);
  }

  @Post('pricing/commercial-exchange')
  addRate(@Req() {staff}:SessionRequest,@Body() payload:unknown) {
    requirePermission(staff,'pricing.manage');
    const input=validate(exchangeQuoteWrite,payload);
    const id=randomUUID();
    return commercialWrite(this.database,staff.id,'pricing.unicredit.record',id,async connection=>{
      const added=await connection.query(`INSERT INTO commercial_exchange_quotes(id,side,effective_on,rate,evidence,recorded_by)
        SELECT $1,$2,$3,$4,$5,$6 WHERE $3::date<=(clock_timestamp() AT TIME ZONE 'Europe/Bucharest')::date`,
      [id,input.side,input.effectiveOn,input.rate,input.evidence,staff.id]);
      if (!added.rowCount) throw new ConflictException('Future publication cannot be recorded');
      return {id};
    });
  }

  @Get('integrations')
  async integrations(@Req() {staff}:SessionRequest) {
    requirePermission(staff,'staff.integrations.read');
    const smartBill=smartBillConfig();
    const {rows:[counts]}=await this.database.pool.query(`SELECT
      (SELECT count(*)::int FROM supplier_catalogue_sources) AS "supplierSources",
      (SELECT count(*)::int FROM supplier_import_batches WHERE applied_at IS NOT NULL) AS "appliedImports",
      (SELECT count(*)::int FROM catalogue_smartbill_verifications WHERE company=$2) AS "smartBillChecks",
      (SELECT to_char(max(effective_on),'YYYY-MM-DD') FROM commercial_exchange_quotes) AS "latestUniCreditQuote",
      (SELECT to_char(max(effective_date),'YYYY-MM-DD') FROM exchange_rates WHERE source=$1) AS "latestBnrReference"`,[bnrSource,smartBill?.company??null]);
    return { ...counts,smartBillConfigured:Boolean(smartBill) };
  }
}
