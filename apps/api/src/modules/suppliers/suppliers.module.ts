import { SupplierNewsController } from './news';
import { randomUUID } from 'node:crypto';
import { Body, ConflictException, Controller, Get, Injectable, Module, NotFoundException, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import type { PoolClient, QueryResultRow } from 'pg';
import { z } from 'zod';
import { canonicalId, label, page, pageQuery, slug } from '../../core/commercial';
import { Database } from '../../core/database';
import { validate } from '../../core/validation';
import { commercialWrite } from '../audit/commercial-write';
import { IdentityModule } from '../identity/identity.module';
import { requirePermission, SessionGuard, type SessionRequest } from '../identity/session.guard';
import { supplierProfile } from '../catalogue/directory-profiles';
import { AppliedSupplierOffersController, ImportApplication, ImportApplicationController } from './import-application';
import { stageCsv } from './import-csv';

export const supplierInput = z.strictObject({ code: slug, name: label, profile: supplierProfile.optional() });
const csvText = z.string().min(1).max(70000);
export const csvInput = z.union([
  z.strictObject({ csv: csvText }),
  z.strictObject({ rows: z.array(z.strictObject({
    sku: z.string().max(100), name: z.string().max(120), currency: z.enum(['EUR', 'RON']),
    amountMinor: z.string().regex(/^\d{1,15}$/), supplierQuantity: z.number().int().min(0).max(999999999),
  })).min(1).max(500) }),
]);
function importCsv(input: z.infer<typeof csvInput>) {
  if ('csv' in input) return input.csv;
  const lines = input.rows.map(row => [row.sku, row.name, row.currency, row.amountMinor, row.supplierQuantity]
    .map(value => '"' + String(value).replaceAll('"', '""') + '"').join(','));
  return validate(csvText, ['sku,name,currency,amount_minor,supplier_quantity', ...lines].join('\n'));
}

@Injectable()
class SupplierImports {
  constructor(private readonly database: Database) {}

  async addSupplier(actor: string, input: z.infer<typeof supplierInput>) {
    const id = randomUUID();
    const sourceId = randomUUID();
    await commercialWrite(this.database, actor, 'suppliers.create', id, async connection => {
      await connection.query('INSERT INTO suppliers (id, code, name, profile) VALUES ($1, $2, $3, $4)', [id, input.code, input.name, input.profile ?? {}]);
      await connection.query("INSERT INTO supplier_catalogue_sources (id, supplier_id, format) VALUES ($1, $2, 'csv')", [sourceId, id]);
    });
    return { id, sourceId };
  }

  private async previousRows(connection: PoolClient, sourceId: string) {
    const { rows: [previous] } = await connection.query<QueryResultRow>(
      `SELECT id FROM supplier_import_batches WHERE source_id = $1
       ORDER BY sequence_no DESC LIMIT 1`, [sourceId],
    );
    if (!previous) return new Map();
    const { rows: rows } = await connection.query<QueryResultRow>(
      'SELECT supplier_sku, normalized FROM supplier_import_rows WHERE batch_id = $1 AND normalized IS NOT NULL', [previous.id],
    );
    return new Map(rows.map(row => [row.supplier_sku, row.normalized]));
  }

  async stage(actor: string, sourceId: string, csv: string) {
    const id = randomUUID();
    return commercialWrite(this.database, actor, 'imports.stage', id, async connection => {
      const { rows: [source] } = await connection.query<QueryResultRow>(
        'SELECT id FROM supplier_catalogue_sources WHERE id = $1 FOR UPDATE', [sourceId],
      );
      if (!source) throw new NotFoundException('Supplier source not found');
      const rows = stageCsv(csv, await this.previousRows(connection, sourceId));
      const counts = { new: 0, changed: 0, unchanged: 0, missing: 0, invalid: 0 };
      await connection.query(
        'INSERT INTO supplier_import_batches (id, source_id, raw_csv, staged_at) VALUES ($1, $2, $3, CURRENT_TIMESTAMP)',
        [id, sourceId, csv],
      );
      const values = rows.flatMap((row, index) => {
        counts[row.change]++;
        return [id, index + 1, row.sku, JSON.stringify(row.source), row.normalized ? JSON.stringify(row.normalized) : null,
          row.change, row.error];
      });
      const placeholders = rows.map((_, index) => '(' + Array.from({ length: 7 }, (_, column) => '$' + (index * 7 + column + 1)).join(', ') + ')').join(', ');
      await connection.query(
        `INSERT INTO supplier_import_rows (batch_id, source_row, supplier_sku, source_fields, normalized, change_type, error_message)
         VALUES ${placeholders}`, values,
      );
      return { id, counts };
    });
  }

  async review(actor: string, id: string) {
    return commercialWrite(this.database, actor, 'imports.review', id, async connection => {
      const { rows: [batch] } = await connection.query<QueryResultRow>(
        'SELECT review_status FROM supplier_import_batches WHERE id = $1 FOR UPDATE', [id],
      );
      if (!batch) throw new NotFoundException('Import not found');
      if (batch.review_status !== 'staged') throw new ConflictException('Import already reviewed');
      await connection.query(
        "UPDATE supplier_import_batches SET review_status = 'reviewed', reviewed_at = CURRENT_TIMESTAMP WHERE id = $1", [id],
      );
      return { id, status: 'reviewed' };
    });
  }

  async rows(id: string, query: unknown) {
    const pagination = validate(pageQuery, query);
    const { rows: rows } = await this.database.pool.query<QueryResultRow>(
      `SELECT source_row AS "rowNumber", supplier_sku AS sku, source_fields AS source,
         normalized, change_type AS "changeType", error_message AS "errorMessage"
       FROM supplier_import_rows WHERE batch_id = $1 ORDER BY source_row LIMIT $2 OFFSET $3`,
      [id, pagination.limit + 1, pagination.offset],
    );
    return page(rows, pagination);
  }
}

@Controller('v1/staff')
@UseGuards(SessionGuard)
class SupplierController {
  constructor(private readonly imports: SupplierImports) {}

  @Post('suppliers')
  addSupplier(@Req() { staff }: SessionRequest, @Body() body: unknown) {
    requirePermission(staff, 'suppliers.manage');
    return this.imports.addSupplier(staff.id, validate(supplierInput, body));
  }

  @Post('supplier-sources/:id/imports')
  stage(@Req() { staff }: SessionRequest, @Param('id') id: unknown, @Body() body: unknown) {
    requirePermission(staff, 'imports.create');
    return this.imports.stage(staff.id, validate(canonicalId, id), importCsv(validate(csvInput, body)));
  }

  @Get('imports/:id/rows')
  rows(@Req() { staff }: SessionRequest, @Param('id') id: unknown, @Query() query: unknown) {
    requirePermission(staff, 'imports.read');
    requirePermission(staff, 'pricing.cost.read');
    return this.imports.rows(validate(canonicalId, id), query);
  }

  @Post('imports/:id/review')
  review(@Req() { staff }: SessionRequest, @Param('id') id: unknown) {
    requirePermission(staff, 'imports.review');
    return this.imports.review(staff.id, validate(canonicalId, id));
  }
}

@Module({ imports: [IdentityModule], providers: [SupplierImports, ImportApplication], controllers: [SupplierNewsController, SupplierController, ImportApplicationController, AppliedSupplierOffersController] })
export class SuppliersModule {}
