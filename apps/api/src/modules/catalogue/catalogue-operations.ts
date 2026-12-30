import { createHash, randomUUID } from 'node:crypto';
import { BadRequestException, Body, ConflictException, Controller, Get, NotFoundException, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import type { Pool, PoolClient } from 'pg';
import { z } from 'zod';
import { canonicalId, page, pageQuery } from '../../core/commercial';
import { demoContentEnabled } from '../../core/config';
import { Database } from '../../core/database';
import { validate } from '../../core/validation';
import { writeAudit } from '../audit/audit';
import { requirePermission, SessionGuard, type SessionRequest, type StaffPrincipal } from '../identity/session.guard';
import { catalogueBulk, catalogueBulkExecute, catalogueExport, catalogueIdentity, cataloguePreferenceWrite, catalogueQuery, smartBillVerify, supplierMapping } from './catalogue-operations-contract';
import { publishWithinTransaction } from './product-publication';
import { smartBillConfig, verifySmartBillGtin } from './smartbill-catalogue';
import { CatalogueOperationsRepository } from './catalogue-operations-repository';

type Bulk = z.infer<typeof catalogueBulk>;
type ReadRequest = Pick<SessionRequest, 'staff'>;
const identityConflict = (error: unknown) => typeof error === 'object' && error !== null &&
  'code' in error && error.code === '23505' && 'constraint' in error && error.constraint === 'product_variants_gtin_key';

function csvField(value: string | number | boolean | null) {
  const plain = String(value ?? '');
  const safe = /^\s*[=+\-@\t\r\n]/u.test(plain) ? "'" + plain : plain;
  return '"' + safe.replaceAll('"', '""') + '"';
}

function requireBulk(staff: StaffPrincipal, change?: Bulk['change']) {
  requirePermission(staff, 'products.read');
  requirePermission(staff, 'catalogue.bulk');
  if (!change) return;
  requirePermission(staff, change.type === 'publish' || change.type === 'unpublish' ? 'products.publish' : 'products.manage');
}

function bulkSignature(input: Bulk) {
  return createHash('sha256').update(JSON.stringify({ targets: input.targets, change: input.change })).digest('hex');
}

async function bulkItems(connection: Pool | PoolClient, input: Bulk, lock: boolean) {
  const ids = input.targets.map(item => item.id);
  const { rows } = await connection.query<{
    id: string; name: string; version: number; published_at: string | null; is_demo: boolean; has_sku: boolean;
  }>(`SELECT id,name,version,published_at,is_demo,
       EXISTS(SELECT 1 FROM product_variants v WHERE v.product_id=products.id AND NOT v.is_demo) AS has_sku
     FROM products WHERE id=ANY($1::uuid[]) AND (NOT is_demo OR $2) ORDER BY id ${lock ? 'FOR UPDATE' : ''}`,
  [ids, demoContentEnabled()]);
  const change = input.change;
  let targetName: string | undefined;
  if (change.type === 'brand' || change.type === 'category') {
    const target = change.type === 'brand'
      ? await connection.query<{ name: string }>(`SELECT name FROM product_brands WHERE id=$1 AND NOT is_demo${lock ? ' FOR KEY SHARE' : ''}`, [change.brandId])
      : await connection.query<{ name: string }>(`SELECT name FROM product_categories WHERE id=$1 AND NOT is_demo${lock ? ' FOR KEY SHARE' : ''}`, [change.categoryId]);
    targetName = target.rows[0]?.name;
  }
  const conversionIssues = new Map<string, string>();
  if (change.type === 'convertDemo') {
    const checks = await connection.query(`
      SELECT p.id, CASE
        WHEN c.id IS NULL THEN 'Alege o categorie reală pentru categoria demo'
        WHEN p.brand_id IS NOT NULL AND b.id IS NULL THEN 'Alege o marcă reală pentru marca demo'
        WHEN EXISTS (SELECT 1 FROM product_variants v WHERE v.product_id=p.id AND
          (EXISTS (SELECT 1 FROM stock_records s WHERE s.variant_id=v.id)
            OR EXISTS (SELECT 1 FROM product_price_history h WHERE h.variant_id=v.id)))
          THEN 'Verifică separat stocul sau istoricul de preț existent'
      END AS issue
      FROM products p
      JOIN product_categories original ON original.id=p.category_id
      LEFT JOIN product_brands brand ON brand.id=p.brand_id
      LEFT JOIN product_categories c ON c.id=CASE WHEN original.is_demo THEN $2::uuid ELSE p.category_id END AND NOT c.is_demo
      LEFT JOIN product_brands b ON b.id=CASE WHEN brand.is_demo THEN $3::uuid ELSE p.brand_id END AND NOT b.is_demo
      WHERE p.id=ANY($1::uuid[]) AND p.is_demo`, [rows.map(row => row.id), change.categoryId, change.brandId]);
    for (const check of checks.rows) if (check.issue) conversionIssues.set(check.id, check.issue);
  }
  const found = new Map(rows.map(row => [row.id, row]));
  const items = input.targets.map(target => {
    const row = found.get(target.id);
    let issue: string | null = null;
    if (!row) issue = 'Produs indisponibil';
    else if (row.version !== target.version) issue = 'Versiune modificată';
    else if (change.type === 'convertDemo') issue = !row.is_demo ? 'Produs deja real' : conversionIssues.get(row.id) ?? null;
    else if (row.is_demo) issue = 'Produs demonstrativ';
    else if (change.type === 'publish' && !row.has_sku) issue = 'Produs fără SKU comercial';
    else if ((change.type === 'brand' || change.type === 'category') && !targetName) issue = 'Destinație indisponibilă';
    return { id: target.id, name: row?.name ?? 'Produs indisponibil', issue };
  });
  return { items, count: items.length, eligible: items.every(item => item.issue === null) };
}

async function applyBulk(connection: PoolClient, actor: string, input: Bulk) {
  const { change, targets } = input;
  const ids = targets.map(item => item.id);
  if (change.type === 'convertDemo') {
    await connection.query(`UPDATE products p SET is_demo=false, published_at=NULL, version=version+1,
      demo_price_minor=NULL, demo_currency=NULL, demo_stock_quantity=NULL,
      category_id=CASE WHEN EXISTS (SELECT 1 FROM product_categories c WHERE c.id=p.category_id AND c.is_demo)
        THEN $2::uuid ELSE p.category_id END,
      brand_id=CASE WHEN EXISTS (SELECT 1 FROM product_brands b WHERE b.id=p.brand_id AND b.is_demo)
        THEN $3::uuid ELSE p.brand_id END
      WHERE p.id=ANY($1::uuid[]) AND p.is_demo`, [ids, change.categoryId, change.brandId]);
    const variants = await connection.query(`UPDATE product_variants SET is_demo=false,
      demo_price_minor=NULL, demo_stock_quantity=NULL WHERE product_id=ANY($1::uuid[]) RETURNING id`, [ids]);
    for (const variant of variants.rows) await writeAudit(connection, actor, 'catalogue.variant.convertDemo', variant.id);
  } else if (change.type === 'brand') {
    await connection.query('UPDATE products SET brand_id=$2,version=version+1 WHERE id=ANY($1::uuid[])', [ids, change.brandId]);
  } else if (change.type === 'category') {
    await connection.query('UPDATE products SET category_id=$2,version=version+1 WHERE id=ANY($1::uuid[])', [ids, change.categoryId]);
  } else if (change.type === 'universes') {
    await connection.query(`UPDATE products SET catalogue_facets=jsonb_set(catalogue_facets,'{universeIds}',$2::jsonb,true),
      version=version+1 WHERE id=ANY($1::uuid[])`, [ids, JSON.stringify(change.universeIds)]);
  } else {
    for (const target of targets) await publishWithinTransaction(connection, target.id, actor, change.type === 'publish', target.version);
    return;
  }
  for (const id of ids) await writeAudit(connection, actor, 'catalogue.bulk.' + change.type, id);
}

@Controller('v1/staff/catalogue')
@UseGuards(SessionGuard)
export class CatalogueOperationsController {
  private readonly repository: CatalogueOperationsRepository;
  constructor(private readonly db: Database) {
    this.repository = new CatalogueOperationsRepository(db);
  }

  @Get('products')
  products(@Req() { staff }: ReadRequest, @Query() raw: unknown) {
    requirePermission(staff, 'products.read');
    return this.repository.products(staff, validate(catalogueQuery, raw));
  }

  @Get('variants')
  variants(@Req() { staff }: ReadRequest, @Query() raw: unknown) {
    requirePermission(staff, 'products.read');
    return this.repository.variants(staff, validate(catalogueQuery, raw));
  }

  @Get('smartbill')
  smartBill(@Req() { staff }: ReadRequest) {
    requirePermission(staff, 'products.read');
    return smartBillConfig() && staff.permissions.includes('catalogue.smartbill.verify')
      ? { status: 'available', reason: null, identity: 'gtin' } as const
      : { status: 'unavailable', reason: 'provider_not_configured', identity: 'gtin' } as const;
  }

  @Post('smartbill/variants/:id/verify')
  async verifySmartBill(@Req() { staff }: ReadRequest, @Param('id') value: unknown, @Body() raw: unknown) {
    requirePermission(staff, 'products.read');
    requirePermission(staff, 'catalogue.smartbill.verify');
    const config = smartBillConfig();
    if (!config) throw new ConflictException('SmartBill catalogue verification is not configured');
    const id = validate(canonicalId, value);
    const { expectedVersion } = validate(smartBillVerify, raw);
    const { rows: [variant] } = await this.db.pool.query<{ gtin: string | null; version: number }>(
      `SELECT v.gtin,p.version FROM product_variants v JOIN products p ON p.id=v.product_id
      WHERE v.id=$1 AND NOT (p.is_demo OR v.is_demo)`, [id]);
    if (!variant) throw new NotFoundException('Variant not found');
    if (!variant.gtin || variant.version !== expectedVersion) throw new ConflictException('Variant GTIN or revision changed');
    const result = await verifySmartBillGtin(config, variant.gtin);
    return this.db.transaction(async connection => {
      const locked = await connection.query(
        `SELECT 1 FROM product_variants v JOIN products p ON p.id=v.product_id
        WHERE v.id=$1 AND v.gtin=$2 AND p.version=$3 FOR UPDATE OF p`, [id, variant.gtin, expectedVersion]);
      if (!locked.rowCount) throw new ConflictException('Variant GTIN or revision changed');
      await connection.query(`INSERT INTO catalogue_smartbill_verifications (company,variant_id,gtin,status,external_reference)
        VALUES ($1,$2,$3,$4,$5) ON CONFLICT (company,variant_id) DO UPDATE
        SET gtin=excluded.gtin,status=excluded.status,external_reference=excluded.external_reference,verified_at=current_timestamp`,
      [config.company, id, variant.gtin, result.status, result.externalReference]);
      await writeAudit(connection, staff.id, 'catalogue.smartbill.verify', id);
      return result;
    });
  }

  @Get('summary')
  summary(@Req() { staff }: ReadRequest) {
    requirePermission(staff, 'products.read');
    return this.repository.metrics();
  }

  @Patch('variants/:id/identity')
  async identity(@Req() { staff }: ReadRequest, @Param('id') value: unknown, @Body() raw: unknown) {
    requirePermission(staff, 'products.manage');
    const id = validate(canonicalId, value);
    const input = validate(catalogueIdentity, raw);
    try {
      return await this.db.transaction(async connection => {
        const { rows: [parent] } = await connection.query<{ id: string; version: number; isDemo: boolean }>(
          `SELECT p.id,p.version,(p.is_demo OR v.is_demo) AS "isDemo" FROM products p JOIN product_variants v ON v.product_id=p.id
           WHERE v.id=$1 AND (NOT (p.is_demo OR v.is_demo) OR $2) FOR UPDATE OF p`, [id, demoContentEnabled()]);
        if (!parent) throw new NotFoundException('Variant not found');
        if (parent.isDemo) throw new ConflictException('Demo variant identity is read-only');
        if (parent.version !== input.expectedVersion) throw new ConflictException('Product version changed');
        await connection.query('UPDATE product_variants SET gtin=$2,manufacturer_part_number=$3 WHERE id=$1', [id, input.gtin, input.mpn]);
        await connection.query('UPDATE products SET version=version+1 WHERE id=$1', [parent.id]);
        await writeAudit(connection, staff.id, 'catalogue.variant.identity', id);
        return { id, productId: parent.id, version: parent.version + 1 };
      });
    } catch (error) {
      if (identityConflict(error)) throw new ConflictException('GTIN already assigned to a variant');
      throw error;
    }
  }

  @Post('variants/:id/suppliers')
  async linkSupplier(@Req() { staff }: ReadRequest, @Param('id') value: unknown, @Body() raw: unknown) {
    requirePermission(staff, 'products.read');
    requirePermission(staff, 'suppliers.manage');
    const id = validate(canonicalId, value);
    const input = validate(supplierMapping, raw);
    try {
      return await this.db.transaction(async connection => {
        const { rows: [parent] } = await connection.query<{ id: string; version: number }>(
          `SELECT p.id,p.version FROM products p JOIN product_variants v ON v.product_id=p.id
           WHERE v.id=$1 AND NOT (p.is_demo OR v.is_demo) FOR UPDATE OF p`, [id]);
        if (!parent) throw new NotFoundException('Variant not found');
        if (parent.version !== input.expectedVersion) throw new ConflictException('Product version changed');
        const supplier = await connection.query('SELECT 1 FROM suppliers WHERE id=$1', [input.supplierId]);
        if (!supplier.rowCount) throw new NotFoundException('Supplier not found');
        await connection.query(`INSERT INTO catalogue_supplier_mappings (supplier_id,variant_id,supplier_sku,supplier_reference)
          VALUES ($1,$2,$3,$4) ON CONFLICT (supplier_id,variant_id)
          DO UPDATE SET supplier_sku=excluded.supplier_sku,supplier_reference=excluded.supplier_reference`,
        [input.supplierId, id, input.supplierSku, input.supplierReference]);
        await connection.query('UPDATE products SET version=version+1 WHERE id=$1', [parent.id]);
        await writeAudit(connection, staff.id, 'catalogue.variant.supplier', id);
        return { id, productId: parent.id, version: parent.version + 1 };
      });
    } catch (error) {
      if (typeof error === 'object' && error !== null && 'code' in error && error.code === '23505')
        throw new ConflictException('Supplier reference already assigned to a variant');
      throw error;
    }
  }

  @Post('export')
  async exportPage(@Req() { staff }: ReadRequest, @Body() raw: unknown) {
    requirePermission(staff, 'products.read');
    requirePermission(staff, 'catalogue.export');
    const input = validate(catalogueExport, raw);
    const ids = input.scope === 'selection' ? [...new Set(input.ids)] : undefined;
    const filters = ids ? { limit: ids.length, offset: 0 } : input.filters;
    let rows: (string | number | boolean | null)[][];
    let count: number;
    if (input.view === 'products') {
      const list = await this.repository.products(staff, filters, ids);
      rows = [['Cod produs', 'Produs', 'Marcă', 'Categorie', 'Variante', 'Stare', 'Demo'],
        ...list.items.map(item => [item.code, item.name, item.brand, item.category, item.skuCount, item.status, item.isDemo])];
      count = list.items.length;
    } else {
      const list = await this.repository.variants(staff, filters, ids);
      rows = [['SKU', 'GTIN', 'MPN', 'Produs', 'Variantă', 'Marcă', 'Demo'],
        ...list.items.map(item => [item.sku, item.gtin, item.mpn, item.product, item.label, item.brand, item.isDemo])];
      count = list.items.length;
    }
    if (ids && count !== ids.length) throw new ConflictException('Some selected records are no longer available');
    return { filename: 'km0-' + input.view + '.csv', csv: '\ufeff' + rows.map(row => row.map(csvField).join(',')).join('\r\n'), count };
  }

  @Post('bulk-preview')
  async bulkPreview(@Req() { staff }: ReadRequest, @Body() raw: unknown) {
    const input = validate(catalogueBulk, raw);
    requireBulk(staff, input.change);
    const result = await bulkItems(this.db.pool, input, false);
    if (!result.eligible) return { ...result, previewId: null };
    const previewId = randomUUID();
    await this.db.pool.query(`DELETE FROM catalogue_bulk_previews WHERE expires_at <= current_timestamp`);
    await this.db.pool.query(`INSERT INTO catalogue_bulk_previews (id,actor_id,signature,expires_at)
      VALUES ($1,$2,$3,current_timestamp + interval '10 minutes')`, [previewId, staff.id, bulkSignature(input)]);
    return { ...result, previewId };
  }

  @Get('bulk')
  async bulkHistory(@Req() { staff }: ReadRequest, @Query() raw: unknown) {
    requireBulk(staff);
    const filters = validate(pageQuery, raw);
    const result = await this.db.pool.query(
      `SELECT r.id,a.display_name AS actor,r.operation,r.item_count AS count,r.created_at AS "createdAt"
       FROM catalogue_bulk_runs r JOIN staff_accounts a ON a.id=r.actor_id
       WHERE r.actor_id=$1 ORDER BY r.created_at DESC,r.id DESC LIMIT $2 OFFSET $3`,
      [staff.id, filters.limit + 1, filters.offset]);
    return page(result.rows, filters);
  }

  @Post('bulk')
  async bulk(@Req() { staff }: ReadRequest, @Body() raw: unknown) {
    const input = validate(catalogueBulkExecute, raw);
    requireBulk(staff, input.change);
    const signature = bulkSignature(input);
    return this.db.transaction(async connection => {
      const inserted = await connection.query(
        `INSERT INTO catalogue_bulk_runs (id,actor_id,signature,operation,item_count)
        VALUES ($1,$2,$3,$4,$5) ON CONFLICT (id) DO NOTHING`,
        [input.requestId, staff.id, signature, input.change.type, input.targets.length]);
      if (!inserted.rowCount) {
        const previous = await connection.query('SELECT 1 FROM catalogue_bulk_runs WHERE id=$1 AND actor_id=$2 AND signature=$3',
          [input.requestId, staff.id, signature]);
        if (!previous.rowCount) throw new ConflictException('Request already used');
      } else {
        const prior = await connection.query(`DELETE FROM catalogue_bulk_previews WHERE id=$1 AND actor_id=$2
          AND signature=$3 AND expires_at>current_timestamp RETURNING id`, [input.requestId, staff.id, signature]);
        if (!prior.rowCount) throw new ConflictException('Bulk preview missing or expired');
        const preview = await bulkItems(connection, input, true);
        if (!preview.eligible) throw new ConflictException('Bulk preview has changed');
        await applyBulk(connection, staff.id, input);
        await writeAudit(connection, staff.id, 'catalogue.bulk.execute', input.requestId);
      }
      return { id: input.requestId, count: input.targets.length };
    });
  }

  @Get('views')
  async views(@Req() { staff }: ReadRequest) {
    requirePermission(staff, 'products.read');
    const { rows: [row] } = await this.db.pool.query('SELECT revision,configuration FROM staff_catalogue_preferences WHERE staff_id=$1', [staff.id]);
    return row ?? { revision: 0, configuration: {} };
  }

  @Post('views')
  async saveViews(@Req() { staff }: ReadRequest, @Body() raw: unknown) {
    requirePermission(staff, 'products.read');
    const input = validate(cataloguePreferenceWrite, raw);
    const views = input.configuration.views ?? [];
    const unique = new Set(views.map(item => item.id));
    if (unique.size !== views.length || (input.configuration.defaultView && !unique.has(input.configuration.defaultView)))
      throw new BadRequestException('Invalid catalogue views');
    const config = JSON.stringify(input.configuration);
    const { rows: [saved] } = input.revision
      ? await this.db.pool.query(`UPDATE staff_catalogue_preferences SET revision=revision+1,configuration=$3
          WHERE staff_id=$1 AND revision=$2 RETURNING revision,configuration`, [staff.id, input.revision, config])
      : await this.db.pool.query(`INSERT INTO staff_catalogue_preferences (staff_id,revision,configuration) VALUES ($1,1,$2)
          ON CONFLICT DO NOTHING RETURNING revision,configuration`, [staff.id, config]);
    if (!saved) throw new ConflictException('Catalogue preferences changed');
    return saved;
  }
}
