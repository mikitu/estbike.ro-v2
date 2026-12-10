import { Body, ConflictException, Controller, Get, Injectable, NotFoundException, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import type { PoolClient } from 'pg';
import { z } from 'zod';
import { canonicalId, label } from '../../core/commercial';
import { Database } from '../../core/database';
import { searchPage } from '../../core/search-page';
import { validate } from '../../core/validation';
import { commercialWrite } from '../audit/commercial-write';
import { requirePermission, SessionGuard, type SessionRequest } from '../identity/session.guard';

export const applyImport = z.strictObject({ expectedRevision: z.number().int().positive() });
export const resolveImport = applyImport.extend({
  row: z.number().int().positive(), variantId: canonicalId.nullable(), reason: label,
});
export const appliedSupplierOffer = z.object({ batchId:canonicalId, variantId:canonicalId, sku:z.string(), name:z.string(),
  supplierSku:z.string(), currency:z.enum(['EUR','RON']), amountMinor:z.string(), quantity:z.number().int(), appliedAt:z.iso.datetime() });
const offer = z.object({
  currency: z.enum(['RON','EUR']), amountMinor: z.string().regex(/^\d{1,15}$/), supplierQuantity: z.number().int().nonnegative(),
});
export const importPlan = z.object({
  revision: z.number().int(), reviewed: z.boolean(), appliedAt: z.iso.datetime().nullable(),
  rows: z.array(z.object({
    row: z.number().int(), sku: z.string().nullable(), variantId: canonicalId.nullable(), status: z.enum(['ready','conflict','skip']),
    reason: z.string().nullable(),
    comparison:z.object({before:offer.nullable(),after:offer,previousBatchId:canonicalId.nullable()}).optional(),
  })),
});
type Decision = z.infer<typeof resolveImport>;
type Batch = { id: string; sourceId: string; supplier: string; revision: number; reviewed: boolean; appliedAt: Date | null; applicationRows: PlanRow[] | null };
type PlanRow = z.infer<typeof importPlan>['rows'][number];
type ImportRow = {
  row: number; sku: string | null; normalized: unknown; type: string; decided: boolean; variantId: string | null;
  reason: string | null; bySku: string | null; assignedSku: string | null; canonical: string | null; duplicate: boolean;
  before:z.infer<typeof offer>|null; previousBatchId:string|null;
};

@Injectable()
class ImportApplication {
  constructor(private readonly database: Database) {}

  private async batch(connection: PoolClient, id: string, lock = false) {
    const { rows: [batch] } = await connection.query<Batch>(
      `SELECT b.id,b.source_id AS "sourceId",s.supplier_id AS supplier, b.application_revision AS revision,
         b.review_status='reviewed' AS reviewed,b.applied_at AS "appliedAt",b.application_rows AS "applicationRows"
       FROM supplier_import_batches b JOIN supplier_catalogue_sources s ON s.id=b.source_id
       WHERE b.id=$1 ${lock ? 'FOR UPDATE OF s,b' : ''}`, [id]);
    if (!batch) throw new NotFoundException('Import not found');
    return batch;
  }

  private async rows(connection: PoolClient, batch: Batch) {
    const { rows } = await connection.query<ImportRow>(
      `SELECT r.source_row AS row,r.supplier_sku AS sku,r.normalized,r.change_type AS type,
         d.batch_id IS NOT NULL AS decided,d.variant_id AS "variantId",d.reason,
         m.variant_id AS "bySku",CASE WHEN NOT p.is_demo THEN v.id END AS canonical,a.supplier_sku AS "assignedSku",
         prior.batch_id AS "previousBatchId",CASE WHEN prior.batch_id IS NOT NULL THEN jsonb_build_object(
           'currency',prior.currency,'amountMinor',prior.amount_minor::text,'supplierQuantity',prior.supplier_quantity) END AS before,
         count(*) FILTER (WHERE r.normalized IS NOT NULL AND NOT (d.batch_id IS NOT NULL AND d.variant_id IS NULL)) OVER (PARTITION BY lower(r.supplier_sku)) > 1 AS duplicate
       FROM supplier_import_rows r
       LEFT JOIN supplier_import_decisions d USING (batch_id,source_row)
       LEFT JOIN catalogue_supplier_mappings m ON m.supplier_id=$2 AND lower(m.supplier_sku)=lower(r.supplier_sku)
       LEFT JOIN product_variants v ON v.id=COALESCE(d.variant_id,m.variant_id) AND NOT v.is_demo
       LEFT JOIN products p ON p.id=v.product_id
       LEFT JOIN catalogue_supplier_mappings a ON a.supplier_id=$2 AND a.variant_id=v.id
       LEFT JOIN supplier_offers prior ON prior.source_id=$3 AND prior.variant_id=v.id
       WHERE r.batch_id=$1 ORDER BY r.source_row`, [batch.id,batch.supplier,batch.sourceId]);
    return rows.map(row => {
      const value = offer.safeParse(row.normalized);
      const variantId = row.decided ? row.variantId : row.bySku;
      let status: PlanRow['status'] = 'conflict';
      let reason = row.reason;
      if (row.decided && !row.variantId) status = 'skip';
      else if (!row.decided && row.type === 'missing') {
        status = 'skip';
        reason = 'missing_from_feed';
      } else if (!value.success || !row.sku) reason = 'invalid_supplier_row';
      else if (row.duplicate) reason = 'duplicate_supplier_sku';
      else if (!variantId) reason = 'canonical_variant_required';
      else if (!row.canonical) reason = 'canonical_variant_unavailable';
      else if ((row.bySku && row.bySku !== variantId) ||
          (row.assignedSku && row.assignedSku.toLowerCase() !== row.sku.toLowerCase())) reason = 'supplier_mapping_conflict';
      else status = 'ready';
      return { sku:row.sku,row:row.row,variantId,status,reason,value:value.success?value.data:null,
        before:row.before,previousBatchId:row.previousBatchId };
    });
  }

  private async plan(connection: PoolClient, batch: Batch) {
    const rows = await this.rows(connection, batch);
    const count = new Map<string, number>();
    for (const row of rows) if (row.status === 'ready' && row.variantId) count.set(row.variantId, (count.get(row.variantId) ?? 0) + 1);
    for (const row of rows) if (row.status === 'ready' && row.variantId && count.get(row.variantId)! > 1) {
      row.status = 'conflict';
      row.reason = 'duplicate_canonical_variant';
    }
    return rows;
  }

  private snapshots(rows:Awaited<ReturnType<ImportApplication['plan']>>):PlanRow[] {
    return rows.map(({row,sku,variantId,status,reason,value,before,previousBatchId})=>({
      row,sku,variantId,status,reason,
      ...(status==='ready'&&value?{comparison:{before,after:value,previousBatchId}}:{}),
    }));
  }

  async read(id: string) {
    return this.database.transaction(async connection => {
      const batch = await this.batch(connection,id);
      return { revision: batch.revision, reviewed: batch.reviewed, appliedAt: batch.appliedAt?.toISOString() ?? null,
        rows: batch.applicationRows ?? this.snapshots(await this.plan(connection,batch)) };
    });
  }

  resolve(actor: string,id: string,input: Decision) {
    return commercialWrite(this.database,actor,'imports.row.resolve',id,async connection => {
      const batch = await this.batch(connection,id,true);
      if (batch.appliedAt || batch.revision !== input.expectedRevision) throw new ConflictException('Import revision changed');
      const row = (await this.plan(connection,batch)).find(item => item.row === input.row);
      if (!row) throw new NotFoundException('Import row not found');
      if (input.variantId) {
        const variant = await connection.query(`SELECT 1 FROM product_variants v JOIN products p ON p.id=v.product_id
          WHERE v.id=$1 AND NOT (v.is_demo OR p.is_demo)`,[input.variantId]);
        if (!variant.rowCount || !row.value) throw new ConflictException('Canonical variant or valid offer required');
      }
      await connection.query(`INSERT INTO supplier_import_decisions (batch_id,source_row,variant_id,reason,decided_by)
        VALUES($1,$2,$3,$4,$5) ON CONFLICT (batch_id,source_row)
        DO UPDATE SET variant_id=excluded.variant_id,reason=excluded.reason,decided_by=excluded.decided_by`,
      [id,input.row,input.variantId,input.reason,actor]);
      await connection.query('UPDATE supplier_import_batches SET application_revision=application_revision+1 WHERE id=$1',[id]);
      return { id };
    });
  }

  apply(actor: string,id: string,expectedRevision: number) {
    return commercialWrite(this.database,actor,'imports.batch.apply',id,async connection => {
      const batch = await this.batch(connection,id,true);
      if (batch.appliedAt || batch.revision !== expectedRevision || !batch.reviewed)
        throw new ConflictException('A reviewed current import revision is required');
      const newer = await connection.query(`SELECT 1 FROM supplier_import_batches old JOIN supplier_import_batches recent
        ON recent.source_id=old.source_id AND recent.sequence_no>old.sequence_no
        WHERE old.id=$1 AND recent.applied_at IS NOT NULL`,[id]);
      if (newer.rowCount) throw new ConflictException('A newer batch has already been applied');
      const draft = await this.plan(connection,batch);
      const variants = draft.flatMap(row=>row.variantId?[row.variantId]:[]);
      if (variants.length) await connection.query(`SELECT p.id FROM products p WHERE p.id IN (
        SELECT product_id FROM product_variants WHERE id=ANY($1::uuid[])
      ) ORDER BY p.id FOR UPDATE`,[variants]);
      const rows = await this.plan(connection,batch);
      if (rows.some(row => row.status === 'conflict' || (row.status==='ready' && row.variantId && !variants.includes(row.variantId))))
        throw new ConflictException('Resolve import conflicts before applying');
      for (const row of rows) {
        if (row.status !== 'ready' || !row.variantId || !row.sku || !row.value) continue;
        const mapping = await connection.query(`INSERT INTO catalogue_supplier_mappings (supplier_id,variant_id,supplier_sku)
          VALUES ($1,$2,$3) ON CONFLICT(supplier_id,variant_id) DO UPDATE
          SET supplier_sku=COALESCE(catalogue_supplier_mappings.supplier_sku,excluded.supplier_sku)
          WHERE catalogue_supplier_mappings.supplier_sku IS NULL OR lower(catalogue_supplier_mappings.supplier_sku)=lower(excluded.supplier_sku)`,
        [batch.supplier,row.variantId,row.sku]);
        if (!mapping.rowCount) throw new ConflictException('Supplier mapping changed');
        await connection.query(`INSERT INTO supplier_offers (source_id,variant_id,batch_id,source_row,supplier_sku,currency,amount_minor,supplier_quantity)
          VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT(source_id,variant_id) DO UPDATE SET
          batch_id=excluded.batch_id,source_row=excluded.source_row,supplier_sku=excluded.supplier_sku,
          currency=excluded.currency,amount_minor=excluded.amount_minor,supplier_quantity=excluded.supplier_quantity`,
        [batch.sourceId,row.variantId,id,row.row,row.sku,row.value.currency,row.value.amountMinor,row.value.supplierQuantity]);
      }
      if (variants.length) await connection.query(`UPDATE products SET version=version+1 WHERE id IN (
        SELECT product_id FROM product_variants WHERE id=ANY($1::uuid[])
      )`,[variants]);
      await connection.query(`UPDATE supplier_import_batches SET applied_at=clock_timestamp(),applied_by=$2,
         application_revision=application_revision+1,application_rows=$3 WHERE id=$1`,[id,actor,
        JSON.stringify(this.snapshots(rows))]);
      return { id };
    });
  }
}

@Controller('v1/staff')
@UseGuards(SessionGuard)
export class AppliedSupplierOffersController {
  constructor(private readonly database:Database) {}

  @Get('suppliers/:id/offers')
  offers(@Req() {staff}:SessionRequest,@Param('id') raw:unknown,@Query() query:unknown) {
    for (const grant of ['suppliers.manage','imports.read','pricing.cost.read']) requirePermission(staff,grant);
    const id=validate(canonicalId,raw);
    return searchPage(this.database,query,`SELECT o.batch_id AS "batchId",o.variant_id AS "variantId",v.sku,p.name,
      o.supplier_sku AS "supplierSku",o.currency,o.amount_minor::text AS "amountMinor",o.supplier_quantity AS quantity,b.applied_at AS "appliedAt"
      FROM supplier_offers o JOIN supplier_catalogue_sources s ON s.id=o.source_id JOIN supplier_import_batches b ON b.id=o.batch_id
      JOIN product_variants v ON v.id=o.variant_id JOIN products p ON p.id=v.product_id
      WHERE s.supplier_id=$4 AND strpos(lower(concat_ws(' ',v.sku,p.name,o.supplier_sku)),lower($1))>0
      ORDER BY b.applied_at DESC,o.variant_id,o.source_id`,[id]);
  }
}

@Controller('v1/staff/imports/:id')
@UseGuards(SessionGuard)
class ImportApplicationController {
  constructor(private readonly application: ImportApplication) {}

  @Get('application')
  plan(@Req() { staff }: SessionRequest,@Param('id') id: unknown) {
    requirePermission(staff,'imports.read');
    requirePermission(staff,'pricing.cost.read');
    return this.application.read(validate(canonicalId,id));
  }

  @Patch('application')
  resolve(@Req() { staff }: SessionRequest,@Param('id') id: unknown,@Body() body: unknown) {
    for (const grant of ['imports.review','imports.read','pricing.cost.read','suppliers.manage']) requirePermission(staff,grant);
    return this.application.resolve(staff.id,validate(canonicalId,id),validate(resolveImport,body));
  }

  @Post('application')
  apply(@Req() { staff }: SessionRequest,@Param('id') id: unknown,@Body() body: unknown) {
    for (const grant of ['imports.review','imports.read','pricing.cost.read','suppliers.manage']) requirePermission(staff,grant);
    return this.application.apply(staff.id,validate(canonicalId,id),validate(applyImport,body).expectedRevision);
  }
}
export { ImportApplication, ImportApplicationController };
