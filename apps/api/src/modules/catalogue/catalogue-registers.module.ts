import { Body, Controller, ConflictException, ForbiddenException, Get, NotFoundException, Module, Param, Patch, Query, Req, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { canonicalId, label, page, pageQuery } from '../../core/commercial';
import { validate } from '../../core/validation';
import { brandUpdate, supplierUpdate } from './directory-profiles';
import { commercialWrite } from '../audit/commercial-write';
import { convertBrandInput, convertCategoryInput, convertDemoEntry, renameDirectoryEntry, renameInput } from './rename-directory-entry';
import { demoContentEnabled } from '../../core/config';
import { Database } from '../../core/database';
import { searchPage } from '../../core/search-page';
import { IdentityModule } from '../identity/identity.module';
import { requirePermission, SessionGuard, type SessionRequest } from '../identity/session.guard';

// Shared staff directories for the catalogue, supplier and pricing workflows.
@Controller('v1/staff')
@UseGuards(SessionGuard)
class CatalogueRegisters {
  constructor(private readonly database: Database) {}

  @Patch('categories/:id/convert-demo')
  convertCategory(@Req() { staff }: SessionRequest, @Param('id') id: unknown, @Body() body: unknown) {
    requirePermission(staff, 'products.read');
    requirePermission(staff, 'products.manage');
    return convertDemoEntry(this.database, staff.id, validate(canonicalId, id), validate(convertCategoryInput, body));
  }

  @Patch('product-brands/:id/convert-demo')
  convertBrand(@Req() { staff }: SessionRequest, @Param('id') id: unknown, @Body() body: unknown) {
    requirePermission(staff, 'products.read');
    requirePermission(staff, 'products.manage');
    return convertDemoEntry(this.database, staff.id, validate(canonicalId, id), validate(convertBrandInput, body));
  }

  @Patch('categories/:id')
  renameCategory(@Req() { staff }: SessionRequest, @Param('id') id: unknown, @Body() body: unknown) {
    requirePermission(staff, 'products.manage');
    return renameDirectoryEntry(this.database, staff.id, 'category', validate(canonicalId, id), validate(renameInput, body));
  }

  @Patch('product-brands/:id')
  renameBrand(@Req() { staff }: SessionRequest, @Param('id') id: unknown, @Body() body: unknown) {
    requirePermission(staff, 'products.manage');
    const key = validate(canonicalId, id);
    const input = validate(brandUpdate, body);
    return commercialWrite(this.database, staff.id, 'brand.update', key, async connection => {
      const profile = 'expectedVersion' in input ? input : undefined;
      const result = await connection.query(
        `UPDATE product_brands SET name = $2, version = version + 1,
         description = CASE WHEN $4 THEN $5 ELSE description END, logo = CASE WHEN $6 THEN $7 ELSE logo END
         WHERE id = $1 AND name = $3 AND ($8::int IS NULL OR version = $8) AND (NOT is_demo OR $9)`,
        [key, input.name, input.expectedName, profile?.description !== undefined, profile?.description, profile?.logo !== undefined,
          profile?.logo, profile?.expectedVersion, demoContentEnabled()]);
      if (!result.rowCount) throw new ConflictException('Brand unavailable or modified');
      return { id: key };
    });
  }

  @Patch('suppliers/:id')
  renameSupplier(@Req() { staff }: SessionRequest, @Param('id') id: unknown, @Body() body: unknown) {
    requirePermission(staff, 'suppliers.manage');
    const key = validate(canonicalId, id);
    const input = validate(supplierUpdate, body);
    return commercialWrite(this.database, staff.id, 'supplier.update', key, async connection => {
      const profile = 'expectedVersion' in input ? input : undefined;
      const result = await connection.query(
        `UPDATE suppliers SET name = $2, profile = COALESCE($4::jsonb, profile), version = version + 1
         WHERE id = $1 AND name = $3 AND ($5::int IS NULL OR version = $5)`,
        [key, input.name, input.expectedName, profile?.profile, profile?.expectedVersion]);
      if (!result.rowCount) throw new ConflictException('Supplier unavailable or modified');
      return { id: key };
    });
  }

  @Get('product-attributes')
  async attributes(@Req() { staff }: SessionRequest, @Query() query: unknown) {
    requirePermission(staff, 'products.read');
    const filters = validate(pageQuery.extend({ categoryId: canonicalId.optional(), q: z.string().trim().max(120).optional() }), query);
    const { rows } = await this.database.pool.query(
      `WITH scope AS (SELECT id, catalogue_facets FROM products
        WHERE ($1::uuid IS NULL OR category_id = $1) AND (NOT is_demo OR $2)),
      used AS (
        SELECT p.id, 'product' AS level, f.key, t.value FROM scope p
        CROSS JOIN LATERAL jsonb_each(p.catalogue_facets) f
        CROSS JOIN LATERAL jsonb_array_elements_text(CASE WHEN jsonb_typeof(f.value) = 'array' THEN f.value ELSE '[]' END) t(value)
        UNION ALL
        SELECT p.id, 'sku', f.key, f.value FROM scope p JOIN product_variants v ON v.product_id = p.id
        CROSS JOIN LATERAL jsonb_each_text(v.attributes) f WHERE NOT v.is_demo OR $2
        UNION ALL
        SELECT p.id, 'product', a.name, s.value FROM scope p JOIN product_specifications s ON s.product_id=p.id
        JOIN product_attribute_definitions a ON a.id=s.attribute_id
      ) SELECT level, key, value, count(DISTINCT id)::int AS "productCount" FROM used
      WHERE value <> '' AND (strpos(product_attribute_key(value), product_attribute_key($3)) > 0
        OR strpos(product_attribute_key(key), product_attribute_key($3)) > 0) GROUP BY level, key, value
      ORDER BY level, key, value LIMIT $4 OFFSET $5`,
      [filters.categoryId ?? null, demoContentEnabled(), filters.q ?? '', filters.limit + 1, filters.offset]);
    return page(rows, filters);
  }

  @Get('product-brands/:id/logo')
  async brandLogo(@Req() { staff }: SessionRequest, @Param('id') id: unknown) {
    requirePermission(staff, 'products.read');
    const { rows: [row] } = await this.database.pool.query(
      'SELECT logo FROM product_brands WHERE id = $1 AND (NOT is_demo OR $2)', [validate(canonicalId, id), demoContentEnabled()]);
    if (!row) throw new NotFoundException();
    return { logo: row.logo };
  }

  @Get('suppliers')
  supplierDirectory(@Req() { staff }: SessionRequest, @Query() query: unknown) {
    requirePermission(staff, 'suppliers.manage');
    return searchPage(this.database, query,
      `SELECT s.id, s.name, s.code, s.version, s.profile, c.id AS "sourceId"
       FROM suppliers s JOIN supplier_catalogue_sources c ON c.supplier_id = s.id
       WHERE strpos(lower(concat_ws(' ', s.name, s.code)), lower($1)) > 0 OR s.id::text = $1
       ORDER BY s.name, s.id`);
  }

  @Get('supplier-sources')
  supplierSources(@Req() { staff }: SessionRequest, @Query() query: unknown) {
    requirePermission(staff, 'imports.create');
    return searchPage(this.database, query,
      `SELECT c.id, s.name || ' · ' || s.code AS label FROM supplier_catalogue_sources c
       JOIN suppliers s ON c.supplier_id = s.id WHERE strpos(lower(concat_ws(' ', s.name, s.code)), lower($1)) > 0 OR c.id::text = $1
       ORDER BY s.name, c.id`);
  }

  @Get('imports')
  importDirectory(@Req() { staff }: SessionRequest, @Query() query: unknown) {
    requirePermission(staff, 'imports.read');
    requirePermission(staff, 'pricing.cost.read');
    const { supplierId, sourceId, q, limit, offset } = validate(pageQuery.extend({
      q: z.string().trim().max(120).optional(), supplierId: canonicalId.optional(), sourceId: canonicalId.optional(),
    }), query);
    return searchPage(this.database, { q: q ?? '', limit: String(limit), offset: String(offset) },
      `SELECT b.id, s.name AS supplier, b.staged_at AS "stagedAt", b.review_status AS status, b.applied_at AS "appliedAt",
         (SELECT count(*)::int FROM supplier_import_rows r WHERE r.batch_id = b.id) AS "rowCount"
       FROM supplier_import_batches b JOIN supplier_catalogue_sources c ON b.source_id = c.id
       JOIN suppliers s ON c.supplier_id = s.id
       WHERE ($4::uuid IS NULL OR s.id = $4) AND ($5::uuid IS NULL OR c.id = $5)
         AND (strpos(lower(concat_ws(' ', s.name, s.code)), lower($1)) > 0 OR b.id::text = $1)
       ORDER BY b.sequence_no DESC`, [supplierId ?? null, sourceId ?? null]);
  }

  @Get('pricing/exchange-rates')
  exchangeRates(@Req() { staff }: SessionRequest, @Query() query: unknown) {
    requirePermission(staff, 'pricing.manage');
    const { source, ...search } = validate(pageQuery.extend({
      q: z.string().trim().max(120).optional(), source: label.optional(),
    }), query);
    return searchPage(this.database, {
      q: search.q ?? '', limit: String(search.limit), offset: String(search.offset),
    }, `SELECT id, base_currency AS "baseCurrency", quote_currency AS "quoteCurrency", rate::text,
         effective_date::text AS "effectiveDate", source FROM exchange_rates
       WHERE ($4::text IS NULL OR source = $4)
         AND strpos(lower(concat_ws(' ', base_currency, quote_currency, source)), lower($1)) > 0
       ORDER BY effective_date DESC, id`, [source ?? null]);
  }

  @Get('pricing/rules')
  pricingRules(@Req() { staff }: SessionRequest, @Query() query: unknown) {
    requirePermission(staff, 'pricing.read');
    return searchPage(this.database, query,
      `SELECT id, code, rule_type AS type, basis_points AS "basisPoints" FROM pricing_rules
       WHERE strpos(lower(code), lower($1)) > 0 ORDER BY code, id`);
  }

  @Get('compatibility')
  compatibilityReviews(@Req() { staff }: SessionRequest, @Query() query: unknown) {
    requirePermission(staff, 'compatibility.review');
    return searchPage(this.database, query,
      `SELECT a.id, pv.sku, p.name AS product, concat_ws(' · ', m.name, v.model, vv.label, vv.model_year) AS vehicle,
         a.verdict, a.evidence, a.reviewed_at AS "reviewedAt" FROM compatibility_assertions a
       JOIN product_variants pv ON pv.id = a.product_variant_id JOIN products p ON pv.product_id = p.id
       JOIN vehicle_variants vv ON vv.id = a.vehicle_variant_id JOIN vehicles v ON vv.vehicle_id = v.id
       JOIN manufacturers m ON m.id = v.manufacturer_id
       WHERE ($4::boolean OR NOT (p.is_demo OR pv.is_demo OR v.is_demo OR vv.is_demo OR m.is_demo))
         AND strpos(lower(concat_ws(' ', pv.sku, p.name, m.name, v.model, vv.label)), lower($1)) > 0
       ORDER BY a.sequence_no DESC`, [demoContentEnabled()]);
  }

  @Get('catalogue-options/skus')
  skuOptions(@Req() { staff }: SessionRequest, @Query() query: unknown) {
    if (!['inventory.adjust', 'pricing.read', 'compatibility.review', 'products.manage'].some(grant => staff.permissions.includes(grant)) &&
        !['imports.review','suppliers.manage'].every(grant => staff.permissions.includes(grant))) {
      throw new ForbiddenException('SKU selection permission required');
    }
    return searchPage(this.database, query,
      `SELECT v.id, concat_ws(' · ', v.sku, p.name, v.label) AS label
       FROM product_variants v JOIN products p ON v.product_id = p.id WHERE ($4::boolean OR NOT (p.is_demo OR v.is_demo))
         AND (strpos(lower(concat_ws(' ', v.sku, p.name, v.label)), lower($1)) > 0 OR v.id::text = $1)
       ORDER BY v.sku, v.id`, [demoContentEnabled()]);
  }

  @Get('catalogue-options/vehicle-variants')
  vehicleOptions(@Req() { staff }: SessionRequest, @Query() query: unknown) {
    if (!staff.permissions.includes('vehicles.manage')) requirePermission(staff, 'compatibility.review');
    return searchPage(this.database, query,
      `SELECT vv.id, concat_ws(' · ', m.name, v.model, vv.label, vv.code, vv.model_year) AS label
       FROM vehicle_variants vv JOIN vehicles v ON vv.vehicle_id = v.id JOIN manufacturers m ON m.id = v.manufacturer_id
       WHERE ($4::boolean OR NOT (v.is_demo OR vv.is_demo OR m.is_demo))
         AND strpos(lower(concat_ws(' ', m.name, v.model, vv.label, vv.code, vv.model_year)), lower($1)) > 0
       ORDER BY m.name, v.model, vv.label, vv.id`, [demoContentEnabled()]);
  }

  @Get('pricing/variants')
  skuPrices(@Req() { staff }: SessionRequest, @Query() query: unknown) {
    requirePermission(staff, 'pricing.read');
    return searchPage(this.database, query,
      `SELECT v.id, v.sku, p.name, v.label, price.currency, price.amount_minor::text AS "amountMinor", price.recorded_at AS "recordedAt"
       FROM product_variants v JOIN products p ON v.product_id = p.id
       LEFT JOIN LATERAL (SELECT currency, amount_minor, recorded_at FROM product_price_history ph WHERE ph.variant_id = v.id
         ORDER BY recorded_at DESC, id DESC LIMIT 1) price ON TRUE
       WHERE ($4::boolean OR NOT (p.is_demo OR v.is_demo))
         AND strpos(lower(concat_ws(' ', v.sku, p.name, v.label)), lower($1)) > 0
       ORDER BY p.name, v.sku, v.id`, [demoContentEnabled()]);
  }
}

@Module({ imports: [IdentityModule], controllers: [CatalogueRegisters] })
export class CatalogueRegistersModule {}
