import { currentVariantPrice } from '../pricing/product-prices';
import { CatalogueOperationsController } from "./catalogue-operations";
import { changePublication, publicationInput } from "./product-publication";
import { ensureProductSlug, type ProductUrlState } from "./product-seo";
import { syncLinkedSpecifications } from './product-attribute-roles';
import { ColourComponentsController, optionComponents } from './colour-components';
import { WorkspaceController } from './product-workspace';
import { PublicMediaController, ProductMediaController } from './product-storage';
import { brandFields } from './directory-profiles';
import { createSlug } from '../../core/catalogue-slug';
import { randomUUID } from 'node:crypto';
import {
  Body, ConflictException, Controller, Get, Injectable, Module, NotFoundException, Param, Patch, Post, Query, Req, UseGuards,
} from '@nestjs/common';
import type { QueryResultRow } from 'pg';
import { z } from 'zod';
import { attributes, canonicalId, description, label, page, pageQuery, slug, type PageQuery } from '../../core/commercial';
import { demoContentEnabled } from '../../core/config';
import { Database } from '../../core/database';
import { validate } from '../../core/validation';
import { writeAudit } from '../audit/audit';
import { requireNewCombinations, skuCode, variantBatchInput, variantDimensions } from './variant-combinations';
import { commercialWrite } from '../audit/commercial-write';
import { IdentityModule } from '../identity/identity.module';
import { requirePermission, SessionGuard, type SessionRequest } from '../identity/session.guard';
import { catalogueAvailability, storefrontFields, storefrontFieldsOf } from './storefront';

export const categoryInput = z.strictObject({ slug: slug.optional(), name: label, parentId: canonicalId.optional() });
export const productBrandInput = brandFields.extend({ slug: slug.optional(), name: label });
export const productInput = z.strictObject({
  slug: slug.optional(), name: label, categoryId: canonicalId, description,
  brandId: canonicalId.nullable().optional(),
  storefront: storefrontFields.optional(),
});
export const productUpdate = productInput.extend({
  expectedVersion: z.number().int().min(1).max(2147483647),
});
export const productFilters = pageQuery.extend({
  q: z.string().trim().max(120).regex(/^[^\x00]*$/).optional(),
  categoryId: canonicalId.optional(),
  brandId: canonicalId.optional(),
  status: z.enum(['draft', 'published', 'demo']).optional(),
});
type ProductFilters = z.infer<typeof productFilters>;
export const variantOptionsInput = z.strictObject({
  size: label.nullable(), colour: label.nullable(),
  expectedVersion: productUpdate.shape.expectedVersion,
});
export const skuInput = z.strictObject({
  sku: skuCode,
  label,
  attributes,
});

export const variantCreation = z.union([variantBatchInput, skuInput]);

@Injectable()
class ProductCatalogue {
  constructor(private readonly database: Database) {}

  async categories(pagination: PageQuery, published: boolean) {
    const { rows: rows } = await this.database.pool.query<QueryResultRow>(
      `WITH RECURSIVE public_categories (id) AS (
         SELECT category_id FROM products WHERE (NOT is_demo AND published_at IS NOT NULL) OR (is_demo AND $4::boolean)
         UNION DISTINCT
         SELECT c.parent_id FROM product_categories c JOIN public_categories pc ON c.id = pc.id WHERE c.parent_id IS NOT NULL
       ) SELECT id, slug, name, parent_id AS "parentId", is_demo AS "isDemo"
       FROM product_categories WHERE (NOT is_demo OR $4::boolean) AND ($1 = 0 OR id IN (SELECT id FROM public_categories) OR (is_demo AND $4::boolean))
       ORDER BY name, id LIMIT $2 OFFSET $3`,
      [Number(published), pagination.limit + 1, pagination.offset, demoContentEnabled()],
    );
    return page(rows, pagination);
  }

  async products(pagination: ProductFilters, published: boolean) {
    const term = pagination.q?.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '') || null;
    const { rows } = await this.database.pool.query<QueryResultRow>(
      `SELECT p.id, p.slug, p.name, p.category_id AS "categoryId", c.name AS "categoryName",
         p.description, p.published_at AS "publishedAt", p.version, p.is_demo AS "isDemo", p.brand_id AS "brandId",
         p.source_sku AS sku, p.demo_price_minor::text AS "demoPriceMinor", p.demo_currency AS "demoCurrency",
         p.demo_stock_quantity AS "demoStockQuantity"
       FROM products p JOIN product_categories c ON c.id = p.category_id
       WHERE ((NOT p.is_demo AND (NOT $1::boolean OR p.published_at IS NOT NULL)) OR (p.is_demo AND $4::boolean))
         AND ($5::text IS NULL OR
           strpos(translate(lower(p.name), 'ăâîșşțţ', 'aaisstt'), $5) > 0
           OR strpos(lower(p.slug), $5) > 0
           OR strpos(lower(p.source_sku), $5) > 0
           OR EXISTS (SELECT 1 FROM product_variants v WHERE v.product_id = p.id AND strpos(lower(v.sku), $5) > 0))
         AND ($8::uuid IS NULL OR p.brand_id = $8)
         AND ($6::uuid IS NULL OR p.category_id = $6)
         AND ($7::text IS NULL OR ($7 = 'demo' AND p.is_demo)
           OR ($7 = 'draft' AND NOT p.is_demo AND p.published_at IS NULL)
           OR ($7 = 'published' AND NOT p.is_demo AND p.published_at IS NOT NULL))
       ORDER BY p.name, p.id LIMIT $2 OFFSET $3`,
      [published, pagination.limit + 1, pagination.offset, demoContentEnabled(), term, pagination.categoryId ?? null, pagination.status ?? null, pagination.brandId ?? null],
    );
    return page(rows, pagination);
  }

  async product(id: string, published: boolean) {
    const { rows: rows } = await this.database.pool.query<QueryResultRow>(
      `SELECT p.id, p.slug, p.name, p.category_id AS "categoryId", p.description, p.published_at AS "publishedAt",
         c.name AS "categoryName", p.version, p.is_demo AS "isDemo", p.brand_id AS "brandId", p.source_sku AS "baseSku",
         p.demo_price_minor::text AS "demoPriceMinor", p.demo_currency AS "demoCurrency",
         p.demo_stock_quantity AS "demoStockQuantity", b.name AS "brandName", p.catalogue_facets AS "catalogueFacets", p.colour_components AS "colourComponents",
         a.id AS "variantId", a.sku, a.label, a.attributes,
         a.demo_price_minor::text AS "variantDemoPriceMinor", a.demo_stock_quantity AS "variantDemoStockQuantity"
       FROM products p JOIN product_categories c ON c.id = p.category_id LEFT JOIN product_brands b ON b.id = p.brand_id LEFT JOIN product_variants a ON a.product_id = p.id
       WHERE p.id = $1 AND ((NOT p.is_demo AND ($2 = 0 OR p.published_at IS NOT NULL)) OR (p.is_demo AND $3::boolean))
       ORDER BY a.sku`,
      [id, Number(published), demoContentEnabled()],
    );
    if (!rows.length) throw new NotFoundException('Product not found');
    const { slug, name, categoryId, categoryName, description, publishedAt, version, isDemo, brandId, brandName, baseSku, demoPriceMinor, demoCurrency, demoStockQuantity, catalogueFacets } = rows[0];
    const variants = rows.filter(row => row.variantId).map(row => ({
      id: row.variantId, sku: row.sku, label: row.label, attributes: row.attributes,
      demoPriceMinor: row.variantDemoPriceMinor, demoStockQuantity: row.variantDemoStockQuantity,
    }));
    const storefront = storefrontFieldsOf(catalogueFacets);
    const choices = (key: string) => [...new Set<string>(variants.flatMap(({ attributes: entries }) =>
      typeof entries[key] === 'string' && entries[key] ? [entries[key]] : []))];
    const facts = await this.storefrontFacts(id, isDemo, storefront.allowPreorder);
    return { id, slug, name, categoryId, categoryName, description, publishedAt, version, isDemo, brandId, brandName,
      sku: baseSku, demoPriceMinor, demoCurrency, demoStockQuantity, variants, storefront,
      filterFacts: { sizes: choices('size'), colours: choices('colour'), colourComponents: optionComponents(choices('colour'), rows[0].colourComponents),
        variantDimensions: variantDimensions(variants.map(v => v.attributes)), ...facts } };
  }

  private async storefrontFacts(id: string, isDemo: boolean, preorder: boolean) {
    const { rows: [row] } = await this.database.pool.query<QueryResultRow>(
      `WITH variants AS (SELECT id FROM product_variants WHERE product_id = $1),
       price AS (
         SELECT priced.amount_minor, priced.compare_at_minor FROM variants v
         CROSS JOIN LATERAL (
           ${currentVariantPrice('v.id', "'RON'")}
         ) priced ORDER BY priced.amount_minor, v.id LIMIT 1
       ), stock AS (
         SELECT SUM(s.physical_quantity) AS quantity FROM variants v JOIN stock_records s ON s.variant_id = v.id
         JOIN business_locations l ON l.id = s.location_id WHERE l.active AND l.capabilities @> '["warehouse"]'::jsonb
       ), matches AS (
         SELECT DISTINCT ON (a.vehicle_variant_id, v.id) a.vehicle_variant_id,
           CASE WHEN a.verdict='compatible' AND a.conditions IS NOT NULL THEN 'unknown' ELSE a.verdict END AS verdict
         FROM current_compatibility_rules a JOIN variants v ON a.product_variant_id IS NULL OR a.product_variant_id=v.id
         JOIN products p ON p.id=a.product_id
         WHERE a.product_id=$1 AND p.compatibility_mode IS DISTINCT FROM 'not_applicable'
         ORDER BY a.vehicle_variant_id, v.id, (a.product_variant_id IS NOT NULL) DESC
       )
       SELECT (SELECT amount_minor::text FROM price) AS "priceMinor",
         (SELECT compare_at_minor::text FROM price) AS "compareAtMinor",
         (SELECT quantity FROM stock) AS quantity,
         ARRAY(SELECT DISTINCT m.name || ' ' || v.model FROM matches a JOIN vehicle_variants vv ON vv.id = a.vehicle_variant_id
           JOIN vehicles v ON v.id = vv.vehicle_id JOIN manufacturers m ON m.id = v.manufacturer_id
           WHERE a.verdict = 'compatible' AND v.published_at IS NOT NULL AND m.published_at IS NOT NULL
           AND NOT v.is_demo AND NOT m.is_demo ORDER BY 1) AS compatibility,
         (SELECT payload FROM frontend_demo_records WHERE $2::boolean AND collection = 'products' AND canonical_id = $1 LIMIT 1) AS demo`,
      [id, isDemo],
    );
    const demo = row.demo;
    const priceMinor = row.priceMinor ?? (typeof demo?.price === 'number' ? String(demo.price) : null);
    const compareAtMinor = row.priceMinor !== null ? row.compareAtMinor
      : typeof demo?.originalPrice === 'number' && demo.originalPrice > Number(priceMinor) ? String(demo.originalPrice) : null;
    const availability = row.quantity !== null ? catalogueAvailability(Number(row.quantity), preorder)
      : typeof demo?.stockQuantity === 'number' ? catalogueAvailability(demo.stockQuantity, preorder)
      : preorder ? 'preorder' : null;
    return {
      priceMinor, compareAtMinor, availability,
      discounted: priceMinor === null ? null : compareAtMinor !== null && Number(compareAtMinor) > Number(priceMinor),
      averageRating: typeof demo?.averageRating === 'number' && demo.reviewCount > 0 ? demo.averageRating : null,
      compatibleVehicles: [...new Set<string>([
        ...row.compatibility,
        ...(Array.isArray(demo?.compatibility) ? demo.compatibility.map((entry: {manufacturer: string; model: string}) =>
          entry.manufacturer + ' ' + entry.model) : []),
      ])],
    };
  }

  async brands(pagination: PageQuery) {
    const { rows } = await this.database.pool.query<QueryResultRow>(
      'SELECT id, slug, name, description, logo IS NOT NULL AS "hasLogo", version, is_demo AS "isDemo" FROM product_brands WHERE NOT is_demo OR $3::boolean ORDER BY name, id LIMIT $1 OFFSET $2',
      [pagination.limit + 1, pagination.offset, demoContentEnabled()],
    );
    return page(rows, pagination);
  }

  async addBrand(actor: string, input: z.infer<typeof productBrandInput>) {
    const id = randomUUID();
    await commercialWrite(this.database, actor, 'catalogue.brand.create', id, async connection =>
      connection.query('INSERT INTO product_brands (id, slug, name, description, logo) VALUES ($1, $2, $3, $4, $5)', [id, await createSlug(connection, 'product_brands', input.name, input.slug), input.name, input.description ?? null, input.logo ?? null]));
    return { id };
  }

  async addCategory(actor: string, input: z.infer<typeof categoryInput>) {
    const id = randomUUID();
    await commercialWrite(this.database, actor, 'catalogue.category.create', id, async connection =>
      connection.query('INSERT INTO product_categories (id, slug, name, parent_id) VALUES ($1, $2, $3, $4)',
        [id, await createSlug(connection, 'product_categories', input.name, input.slug), input.name, input.parentId ?? null]));
    return { id };
  }

  async addProduct(actor: string, input: z.infer<typeof productInput>) {
    const id = randomUUID();
    await commercialWrite(this.database, actor, 'catalogue.product.create', id, async connection =>
      connection.query('INSERT INTO products (id, slug, name, category_id, description, brand_id, catalogue_facets) VALUES ($1, $2, $3, $4, $5, $6, $7)',
        [id, await createSlug(connection, 'products', input.name, input.slug), input.name, input.categoryId, input.description ?? null, input.brandId ?? null, JSON.stringify(input.storefront ?? {})]));
    return { id };
  }

  async updateProduct(actor: string, id: string, input: z.infer<typeof productUpdate>) {
    const version = await commercialWrite(this.database, actor, 'catalogue.product.update', id, async connection => {
      const { rows: [current] } = await connection.query<ProductUrlState & { version: number }>(
        'SELECT version,slug,is_demo AS "isDemo",published_at AS "publishedAt",first_published_at AS "firstPublishedAt" FROM products WHERE id=$1 AND (NOT is_demo OR $2) FOR UPDATE',
        [id, demoContentEnabled()],
      );
      if (!current) throw new NotFoundException('Product not found');
      if (current.version !== input.expectedVersion) throw new ConflictException('Product version changed');
      await ensureProductSlug(connection, current, input.slug);
      const { rows: [updated] } = await connection.query<QueryResultRow>(
        `UPDATE products SET name = $2, slug = $3, category_id = $4, description = $5,
         brand_id = CASE WHEN $6::boolean THEN $7::uuid ELSE brand_id END,
         catalogue_facets = COALESCE($8::jsonb, catalogue_facets), version = version + 1 WHERE id = $1 RETURNING version`,
        [id, input.name, input.slug ?? current.slug, input.categoryId, input.description ?? null, input.brandId !== undefined, input.brandId ?? null,
          input.storefront ? JSON.stringify(input.storefront) : null],
      );
      if (input.storefront) await syncLinkedSpecifications(connection,id,input.storefront);
      return Number(updated.version);
    });
    return { id, version };
  }

  async addVariant(actor: string, productId: string, input: z.infer<typeof skuInput>) {
    const id = randomUUID();
    await commercialWrite(this.database, actor, 'catalogue.variant.create', id, async connection => {
      const { rows: [product] } = await connection.query<QueryResultRow>(
        'SELECT published_at FROM products WHERE id = $1 FOR UPDATE', [productId],
      );
      if (!product) throw new NotFoundException('Product not found');
      if (product.published_at) throw new ConflictException('Variants can only be added before publication');
      await connection.query('INSERT INTO product_variants (id, product_id, sku, label, attributes) VALUES ($1, $2, $3, $4, $5)',
        [id, productId, input.sku, input.label, JSON.stringify(input.attributes)]);
    });
    return { id };
  }

  async addVariants(actor: string, productId: string, input: z.infer<typeof variantBatchInput>) {
    return commercialWrite(this.database, actor, 'catalogue.variant.batch', productId, async connection => {
      const { rows: [product] } = await connection.query(
        'SELECT name, version, published_at, is_demo FROM products WHERE id=$1 AND (NOT is_demo OR $2) FOR UPDATE',
        [productId, demoContentEnabled()],
      );
      if (!product) throw new NotFoundException('Product not found');
      if (product.published_at) throw new ConflictException('Variants can only be added before publication');
      if (product.version !== input.expectedVersion) throw new ConflictException('Product version changed');

      const { rows: existing } = await connection.query<{ attributes: z.infer<typeof attributes> }>(
        'SELECT attributes FROM product_variants WHERE product_id=$1', [productId]);
      requireNewCombinations(existing.map(v => v.attributes), input.variants.map(v => v.attributes));
      const variants = input.variants.map(({sku, attributes}) => ({
        id: randomUUID(), sku, attributes,
        label: [product.name, ...Object.values(attributes)].join(' — ').slice(0, 120),
      }));
      await connection.query(`
        INSERT INTO product_variants (id,product_id,sku,label,attributes,is_demo)
        SELECT id,$1,sku,label,attributes,$3
        FROM jsonb_to_recordset($2) AS v(id uuid,sku text,label text,attributes jsonb)
        ORDER BY sku`, [productId,JSON.stringify(variants),product.is_demo]);
      for (const variant of variants) await writeAudit(connection,actor,'catalogue.variant.create',variant.id);
      const { rows: [result] } = await connection.query(
        'UPDATE products SET version=version+1 WHERE id=$1 RETURNING id,version',[productId]);
      return { ...result, variants: variants.map(({id, sku}) => ({id,sku})) };
    });
  }

  async updateVariantOptions(actor: string, id: string, variantId: string, input: z.infer<typeof variantOptionsInput>) {
    const version = await commercialWrite(this.database, actor, 'catalogue.variant.options', variantId, async connection => {
      const { rows: [current] } = await connection.query<QueryResultRow>(
        'SELECT version FROM products WHERE id = $1 AND (NOT is_demo OR $2::boolean) FOR UPDATE', [id, demoContentEnabled()],
      );
      if (!current) throw new NotFoundException('Product not found');
      if (current.version !== input.expectedVersion) throw new ConflictException('Product version changed');
      const {rows: variants} = await connection.query<{ id: string; attributes: z.infer<typeof attributes> }>(
        'SELECT id,attributes FROM product_variants WHERE product_id=$1',[id]);
      const variant = variants.find(v => v.id === variantId);
      if (!variant) throw new NotFoundException('Product variant not found');
      const next = {...variant.attributes};
      if (input.size === null) delete next.size; else next.size = input.size;
      if (input.colour === null) delete next.colour; else next.colour = input.colour;
      if (next.size !== variant.attributes.size || next.colour !== variant.attributes.colour) {
        requireNewCombinations(variants.filter(v=>v.id!==variantId).map(v=>v.attributes),[next]);
      }
      const updated = await connection.query(
        `UPDATE product_variants SET attributes = (attributes - 'size' - 'colour')
           || jsonb_strip_nulls(jsonb_build_object('size', $3::text, 'colour', $4::text))
         WHERE id = $1 AND product_id = $2`, [variantId, id, input.size, input.colour],
      );
      if (!updated.rowCount) throw new NotFoundException('Product variant not found');
      const { rows: [saved] } = await connection.query<QueryResultRow>(
        'UPDATE products SET version = version + 1 WHERE id = $1 RETURNING version', [id],
      );
      return Number(saved.version);
    });
    return { id, version };
  }

  publication(actor: string, id: string, publish: boolean, expectedVersion?: number) {
    return changePublication(this.database, id, actor, publish, expectedVersion);
  }

}

@Controller('v1/public')
class PublicCatalogueController {
  constructor(private readonly catalogue: ProductCatalogue) {}

  @Get('categories')
  categories(@Query() query: unknown) {
    return this.catalogue.categories(validate(pageQuery, query), true);
  }

  @Get('products')
  products(@Query() query: unknown) {
    return this.catalogue.products(validate(pageQuery, query), true);
  }

  @Get('products/:id')
  product(@Param('id') id: unknown) {
    return this.catalogue.product(validate(canonicalId, id), true);
  }
}

@Controller('v1/staff')
@UseGuards(SessionGuard)
class StaffCatalogueController {
  constructor(private readonly catalogue: ProductCatalogue) {}

  @Get('categories')
  categories(@Req() { staff }: SessionRequest, @Query() query: unknown) {
    requirePermission(staff, 'products.read');
    return this.catalogue.categories(validate(pageQuery, query), false);
  }

  @Post('categories')
  addCategory(@Req() { staff }: SessionRequest, @Body() body: unknown) {
    requirePermission(staff, 'products.manage');
    return this.catalogue.addCategory(staff.id, validate(categoryInput, body));
  }

  @Get('product-brands')
  brands(@Req() { staff }: SessionRequest, @Query() query: unknown) {
    requirePermission(staff, 'products.read');
    return this.catalogue.brands(validate(pageQuery, query));
  }

  @Post('product-brands')
  addBrand(@Req() { staff }: SessionRequest, @Body() body: unknown) {
    requirePermission(staff, 'products.manage');
    return this.catalogue.addBrand(staff.id, validate(productBrandInput, body));
  }

  @Get('products')
  products(@Req() { staff }: SessionRequest, @Query() query: unknown) {
    requirePermission(staff, 'products.read');
    return this.catalogue.products(validate(productFilters, query), false);
  }

  @Get('products/:id')
  product(@Req() { staff }: SessionRequest, @Param('id') id: unknown) {
    requirePermission(staff, 'products.read');
    return this.catalogue.product(validate(canonicalId, id), false);
  }

  @Post('products')
  addProduct(@Req() { staff }: SessionRequest, @Body() body: unknown) {
    requirePermission(staff, 'products.manage');
    return this.catalogue.addProduct(staff.id, validate(productInput, body));
  }

  @Patch('products/:id')
  updateProduct(@Req() { staff }: SessionRequest, @Param('id') id: unknown, @Body() body: unknown) {
    requirePermission(staff, 'products.manage');
    return this.catalogue.updateProduct(staff.id, validate(canonicalId, id), validate(productUpdate, body));
  }

  @Post('products/:id/variants')
  addVariant(@Req() { staff }: SessionRequest, @Param('id') id: unknown, @Body() body: unknown) {
    requirePermission(staff, 'products.manage');
    const product = validate(canonicalId, id);
    const input = validate(variantCreation, body);
    return 'variants' in input ? this.catalogue.addVariants(staff.id, product, input) : this.catalogue.addVariant(staff.id, product, input);
  }

  @Patch('products/:id/variants/:variantId')
  updateVariantOptions(@Req() { staff }: SessionRequest, @Param('id') id: unknown, @Param('variantId') variantId: unknown, @Body() body: unknown) {
    requirePermission(staff, 'products.manage');
    return this.catalogue.updateVariantOptions(staff.id, validate(canonicalId, id), validate(canonicalId, variantId), validate(variantOptionsInput, body));
  }

  @Post('products/:id/publish')
  publish(@Req() { staff }: SessionRequest, @Param('id') id: unknown, @Body() body: unknown) {
    requirePermission(staff, 'products.publish');
    return this.catalogue.publication(staff.id, validate(canonicalId, id), true, validate(publicationInput, body ?? {}).expectedVersion);
  }

  @Post('products/:id/unpublish')
  unpublish(@Req() { staff }: SessionRequest, @Param('id') id: unknown, @Body() body: unknown) {
    requirePermission(staff, 'products.publish');
    return this.catalogue.publication(staff.id, validate(canonicalId, id), false, validate(publicationInput, body ?? {}).expectedVersion);
  }
}

@Module({ imports: [IdentityModule], providers: [ProductCatalogue], controllers: [CatalogueOperationsController, ColourComponentsController, WorkspaceController, ProductMediaController, PublicMediaController, PublicCatalogueController, StaffCatalogueController] })
export class CatalogueModule {}
