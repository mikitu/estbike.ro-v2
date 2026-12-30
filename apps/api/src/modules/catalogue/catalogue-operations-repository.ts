import { ForbiddenException } from '@nestjs/common';
import { z } from 'zod';
import type { Database } from '../../core/database';
import { smartBillConfig } from './smartbill-catalogue';
import { demoContentEnabled } from '../../core/config';
import type { StaffPrincipal } from '../identity/session.guard';
import {
  catalogueMetrics, catalogueQuery, catalogueRecord, catalogueTradeItem, validGtin,
} from './catalogue-operations-contract';

type Filters = z.infer<typeof catalogueQuery>;
type Product = z.infer<typeof catalogueRecord>;
type Variant = z.infer<typeof catalogueTradeItem>;
type Metrics = z.infer<typeof catalogueMetrics>;

const mainPhoto = `CASE WHEN p.presentation ? 'media' THEN (
  SELECT image->>'src' FROM jsonb_array_elements(p.presentation->'media') image WHERE image->>'role'='product' LIMIT 1
) ELSE d.payload->>'primaryImage' END`;
const publication = "CASE WHEN p.published_at IS NOT NULL THEN 'published' WHEN p.first_published_at IS NOT NULL THEN 'unpublished' ELSE 'draft' END";
const sortOrder = {
  name: 'name, id', 'name-desc': 'name DESC, id', code: 'code NULLS LAST, name, id',
  brand: 'brand NULLS LAST, name, id', category: 'category, name, id', status: 'status, name, id',
} as const;

class Parameters {
  readonly values: unknown[] = [];
  add(value: unknown) {
    return '$' + this.values.push(value);
  }
}

function resultPage<T>(result: { items: T[]; total: number }, filters: Filters) {
  const { offset, limit } = filters;
  return { ...result, offset, limit, hasMore: offset + result.items.length < result.total };
}


export class CatalogueOperationsRepository {
  constructor(private readonly db: Database) {}

  async metrics(): Promise<Metrics> {
    const { rows: [metrics] } = await this.db.pool.query<Metrics>(`
      WITH media AS (
        SELECT p.id, p.published_at, p.first_published_at, p.is_demo, ${mainPhoto} AS image
        FROM products p LEFT JOIN frontend_demo_records d ON p.is_demo AND d.collection='products' AND d.canonical_id=p.id
        WHERE NOT p.is_demo OR $1
      ), variants AS (
        SELECT v.gtin, v.is_demo, m.is_demo AS product_demo FROM product_variants v JOIN media m ON m.id=v.product_id
        WHERE NOT v.is_demo OR $1
      )
      SELECT (SELECT count(*)::int FROM media WHERE NOT is_demo) AS products,
        (SELECT count(*)::int FROM media WHERE NOT is_demo AND published_at IS NOT NULL) AS published,
        (SELECT count(*)::int FROM media WHERE NOT is_demo AND first_published_at IS NULL AND published_at IS NULL) AS drafts,
        (SELECT count(*)::int FROM media WHERE NOT is_demo AND first_published_at IS NOT NULL AND published_at IS NULL) AS withdrawn,
        (SELECT count(*)::int FROM media WHERE is_demo) AS "demoProducts",
        (SELECT count(*)::int FROM variants WHERE NOT is_demo AND NOT product_demo) AS variants,
        (SELECT count(*)::int FROM variants WHERE NOT is_demo AND NOT product_demo AND gtin IS NULL) AS "withoutGtin",
        (SELECT count(*)::int FROM media WHERE NOT is_demo AND coalesce(image,'')='') AS "withoutPhoto",
        (SELECT count(*)::int FROM media m WHERE NOT m.is_demo AND NOT EXISTS (
          SELECT 1 FROM product_variants v WHERE v.product_id=m.id AND NOT v.is_demo
        )) AS "withoutSku",
        jsonb_build_object(
          'products', (SELECT count(*)::int FROM media),
          'published', (SELECT count(*)::int FROM media WHERE published_at IS NOT NULL),
          'drafts', (SELECT count(*)::int FROM media WHERE first_published_at IS NULL AND published_at IS NULL),
          'variants', (SELECT count(*)::int FROM variants),
          'withoutGtin', (SELECT count(*)::int FROM variants WHERE gtin IS NULL)
        ) AS visible
    `, [demoContentEnabled()]);
    return metrics;
  }

  async products(staff: StaffPrincipal, filters: Filters, ids?: string[]) {
    return this.list<Product>(staff, filters, false, ids);
  }
  async variants(staff: StaffPrincipal, filters: Filters, ids?: string[]) {
    return this.list<Variant>(staff, filters, true, ids);
  }

  private async list<T>(staff: StaffPrincipal, filters: Filters, variantView: boolean, ids?: string[]) {
    const binds = new Parameters();
    const demo = binds.add(demoContentEnabled());
    const canPrice = staff.permissions.includes('pricing.read');
    const canStock = staff.permissions.includes('inventory.read') && staff.permissions.includes('locations.read');
    const company = variantView && staff.permissions.includes('catalogue.smartbill.verify') ? smartBillConfig()?.company : undefined;
    const companyParam = company ? binds.add(company) : undefined;
    if (filters.smartBill && !companyParam) throw new ForbiddenException('SmartBill verification unavailable');
    const canSupplier = staff.permissions.includes('suppliers.manage');
    if (filters.stock && !canStock || filters.supplierId && !canSupplier) throw new ForbiddenException('Permission required for this filter');
    const actor = canStock && !staff.permissions.includes('locations.all') ? binds.add(staff.id) : undefined;
    const allowedLocation = actor ? `AND EXISTS (SELECT 1 FROM staff_location_assignments a WHERE a.staff_id=${actor} AND a.location_id=l.id)` : '';
    const stock = (predicate: string) => `(SELECT sum(s.physical_quantity) FROM product_variants pv
      JOIN stock_records s ON s.variant_id=pv.id JOIN business_locations l ON l.id=s.location_id
      WHERE l.active AND l.capabilities @> '["warehouse"]'::jsonb AND (${demo} OR NOT (l.is_demo OR pv.is_demo)) ${allowedLocation} AND ${predicate})`;
    const conditions = [`(${demo}::boolean OR NOT p.is_demo)`];
    if (variantView) conditions.push(`(${demo}::boolean OR NOT v.is_demo)`);
    if (filters.status === 'demo' || filters.scope === 'demo') conditions.push(variantView ? '(p.is_demo OR v.is_demo)' : 'p.is_demo');
    if (filters.scope === 'operational') {
      conditions.push('NOT p.is_demo');
      if (variantView) conditions.push('NOT v.is_demo');
    }
    if (filters.status && filters.status !== 'demo') {
      if (!filters.scope) conditions.push('NOT p.is_demo');
      conditions.push(`${publication} = ${binds.add(filters.status)}`);
    }
    if (filters.productId) conditions.push(`p.id = ${binds.add(filters.productId)}::uuid`);
    if (filters.categoryId) conditions.push(filters.descendants
      ? `p.category_id IN (SELECT id FROM children)` : `p.category_id = ${binds.add(filters.categoryId)}::uuid`);
    if (filters.brandId) conditions.push(`p.brand_id = ${binds.add(filters.brandId)}::uuid`);
    if (filters.universe) conditions.push(`(p.catalogue_facets->'universeIds') ? ${binds.add(filters.universe)}`);
    if (filters.stock) {
      const relation = variantView ? 'pv.id=v.id' : 'pv.product_id=p.id';
      const comparator = filters.stock === 'positive' ? '>0' : filters.stock === 'zero' ? '=0' : 'IS NULL';
      conditions.push(stock(relation) + ' ' + comparator);
    }
    if (filters.supplierId) {
      const supplier = binds.add(filters.supplierId);
      const relation = variantView ? 'sv.id=v.id' : 'sv.product_id=p.id';
      conditions.push(`EXISTS(SELECT 1 FROM catalogue_supplier_mappings m JOIN product_variants sv ON sv.id=m.variant_id
        WHERE m.supplier_id=${supplier} AND ${relation})`);
    }
    const smartBillJoin = companyParam ? `LEFT JOIN catalogue_smartbill_verifications sb
      ON sb.variant_id=v.id AND sb.company=${companyParam} AND sb.gtin=v.gtin` : '';
    if (filters.smartBill) conditions.push(filters.smartBill === 'unchecked' ? 'sb.status IS NULL' : 'sb.status=' + binds.add(filters.smartBill));
    if (ids) conditions.push(`${variantView ? 'v' : 'p'}.id = ANY(${binds.add(ids)}::uuid[])`);
    const term = filters.q ? binds.add(filters.q.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '')) : undefined;
    const gtin = filters.q && validGtin(filters.q) ? binds.add(filters.q.padStart(14, '0')) : undefined;
    if (term) {
      const skuMatch = `(strpos(lower(concat_ws(' ', v.sku, v.label, v.manufacturer_part_number)), ${term})>0
        ${canSupplier ? `OR EXISTS(SELECT 1 FROM catalogue_supplier_mappings sm WHERE sm.variant_id=v.id
          AND strpos(lower(concat_ws(' ',sm.supplier_sku,sm.supplier_reference)),${term})>0)` : ''})`;
      const textMatch = `(strpos(translate(lower(concat_ws(' ',p.name,p.slug,p.source_sku,p.presentation->>'manufacturerPartNumber')), 'ăâîșşțţ','aaisstt'), ${term})>0 OR
        ${variantView ? skuMatch : `EXISTS (SELECT 1 FROM product_variants v WHERE v.product_id=p.id AND (${demo} OR NOT v.is_demo) AND ${skuMatch})`})`;
      if (gtin) {
        const findGtin = `gv.gtin IS NOT NULL AND lpad(gv.gtin,14,'0')=${gtin} AND (${demo} OR NOT gv.is_demo)`;
        const itemMatch = variantView ? findGtin.replaceAll('gv.', 'v.')
          : `EXISTS(SELECT 1 FROM product_variants gv WHERE gv.product_id=p.id AND ${findGtin})`;
        const anyMatch = `EXISTS(SELECT 1 FROM product_variants gv JOIN products gp ON gp.id=gv.product_id
          WHERE ${findGtin} AND (${demo} OR NOT gp.is_demo))`;
        conditions.push(`(${itemMatch} OR (NOT ${anyMatch} AND ${textMatch}))`);
      } else conditions.push(textMatch);
    }
    if (filters.gtin) {
      const gtin = filters.gtin === 'missing' ? 'v.gtin IS NULL' : 'v.gtin IS NOT NULL';
      conditions.push(variantView ? gtin : `EXISTS (SELECT 1 FROM product_variants v WHERE v.product_id=p.id AND (${demo} OR NOT v.is_demo) AND ${gtin})`);
    }
    if (filters.issue) conditions.push(`${binds.add(filters.issue)} = ANY(facts.issues)`);
    const tree = filters.categoryId && filters.descendants ? `SELECT id FROM product_categories WHERE id=${binds.add(filters.categoryId)}::uuid
      UNION SELECT c.id FROM product_categories c JOIN children parent ON c.parent_id=parent.id` : 'SELECT NULL::uuid WHERE false';
    const selectedSort = filters.sort ?? 'name';
    const order = variantView && (selectedSort === 'name' || selectedSort === 'name-desc')
      ? (selectedSort === 'name' ? 'name, code, id' : 'name DESC, code, id') : sortOrder[selectedSort];
    const limit = binds.add(filters.limit);
    const offset = binds.add(filters.offset);
    const productVariantJoin = variantView ? 'JOIN product_variants v ON v.product_id=p.id' : '';
    const metadata = `LEFT JOIN frontend_demo_records d ON p.is_demo AND d.collection='products' AND d.canonical_id=p.id
      CROSS JOIN LATERAL (SELECT ${mainPhoto} AS image) media`;
    const quality = `CROSS JOIN LATERAL (SELECT count(*)::int AS count FROM product_variants pv WHERE pv.product_id=p.id AND (${demo} OR NOT pv.is_demo)) stats
      CROSS JOIN LATERAL (SELECT array_remove(ARRAY[
        CASE WHEN coalesce(media.image,'')='' THEN 'missing-photo' END,
        CASE WHEN coalesce(nullif(trim(p.description),''),nullif(trim(p.presentation->>'shortDescription'),''),nullif(trim(d.payload->>'shortDescription'),'')) IS NULL THEN 'missing-description' END,
        CASE WHEN stats.count=0 THEN 'missing-sku' END
      ],NULL) AS issues) facts`;
    const variantPhoto = `coalesce((
      SELECT m->>'src' FROM jsonb_array_elements(coalesce(p.presentation->'media','[]'::jsonb)) m
      WHERE m->>'role' IN ('product','colour') AND (m->'colours') ? (v.attributes->>'colour') LIMIT 1
    ),d.payload->'variantImages'->>(v.attributes->>'colour'),media.image)`;
    const preview = `EXISTS (SELECT 1 FROM website_demo_bindings wb WHERE wb.collection=d.collection AND wb.source_key=d.source_key
      AND wb.section='detail' AND wb.path='/produse/'||p.slug)`;
    const matchedVariant = term ? `(SELECT jsonb_build_object('id',m.id,'sku',m.sku)
      FROM product_variants m WHERE m.product_id=p.id AND (${demo} OR NOT m.is_demo)
      AND (lower(m.sku)=${term} OR lower(m.manufacturer_part_number)=${term}${gtin ? ` OR lpad(m.gtin,14,'0')=${gtin}` : ''})
      ORDER BY ${gtin ? `(lpad(m.gtin,14,'0')=${gtin}) DESC NULLS LAST,` : ''} (lower(m.sku)=${term}) DESC,m.id LIMIT 1)` : 'NULL::jsonb';
    const projection = variantView
      ? `i.id,i."productId",p.version,i.name AS product,v.label,v.sku,v.gtin,v.manufacturer_part_number AS mpn,
        v.attributes->>'size' AS size,v.attributes->>'colour' AS colour,i.brand,${variantPhoto} AS image,i.status,(p.is_demo OR v.is_demo) AS "isDemo"`
      : `i.id,p.version,i.name,p.slug,i.code,i.brand,i.category,i."demoBrand",i."demoCategory",i.status,p.is_demo AS "isDemo",stats.count AS "skuCount",media.image,facts.issues,${matchedVariant} AS "matchedVariant",${preview} AS preview`;
    const pricing = canPrice ? `coalesce((
      SELECT jsonb_agg(pr) FROM (
        SELECT currency,min(amount)::text AS min,max(amount)::text AS max FROM (
          SELECT DISTINCT ON (pv.id, pr.currency) pr.currency,pr.amount_minor AS amount
          FROM product_variants pv JOIN LATERAL (
            SELECT h.currency,h.amount_minor,1 AS priority,h.recorded_at,h.id FROM product_price_history h WHERE h.variant_id=pv.id
            UNION ALL SELECT p.demo_currency,pv.demo_price_minor,0,NULL,NULL
              FROM products p WHERE p.id=pv.product_id AND p.is_demo AND pv.demo_price_minor IS NOT NULL AND p.demo_currency IS NOT NULL
          ) pr ON true
          WHERE pv.product_id=i."productId" AND (${demo} OR NOT pv.is_demo) ${variantView ? 'AND pv.id=i.id' : ''}
          ORDER BY pv.id,pr.currency,pr.priority DESC,pr.recorded_at DESC,pr.id DESC
        ) prices GROUP BY currency
      ) pr
    ),'[]'::jsonb)` : 'NULL::jsonb';
    const smartBillProjection = variantView && companyParam ? `CASE WHEN sb.status IS NOT NULL THEN jsonb_build_object(
      'status',sb.status,'externalReference',sb.external_reference,'verifiedAt',sb.verified_at) END AS "smartBill"` : 'NULL::jsonb AS "smartBill"';
    const physical = canStock ? stock(variantView ? 'pv.id=i.id' : 'pv.product_id=i."productId"') + '::text' : 'NULL::text';
    const supplierProjection = variantView ? (canSupplier ? `(SELECT coalesce(array_agg(concat_ws(' · ',s.name,m.supplier_sku,m.supplier_reference)
      ORDER BY s.name,s.id),'{}'::text[]) FROM catalogue_supplier_mappings m JOIN suppliers s ON s.id=m.supplier_id WHERE m.variant_id=i.id) AS suppliers` : 'NULL::text[] AS suppliers')
      : (canSupplier ? `(SELECT count(DISTINCT m.supplier_id)::int FROM catalogue_supplier_mappings m JOIN product_variants pv ON pv.id=m.variant_id
        WHERE pv.product_id=i.id AND (${demo} OR NOT pv.is_demo)) AS "supplierCount"` : 'NULL::integer AS "supplierCount"');

    const { rows: [result] } = await this.db.pool.query<{ items: T[]; total: number }>(`
      WITH RECURSIVE children AS (${tree}),
      matches AS MATERIALIZED (
        SELECT ${variantView ? 'v.sku' : 'p.source_sku'} AS code,
          ${variantView ? 'v.id' : 'p.id'} AS id,
          p.id AS "productId",p.name,${publication} AS status,b.name AS brand,c.name AS category,coalesce(b.is_demo,false) AS "demoBrand",c.is_demo AS "demoCategory"
        FROM products p ${productVariantJoin} JOIN product_categories c ON c.id=p.category_id
        LEFT JOIN product_brands b ON b.id=p.brand_id
        ${filters.smartBill ? smartBillJoin : ''} ${filters.issue ? metadata + ' ' + quality : ''}
        WHERE ${conditions.join(' AND ')}
      ), selected AS (SELECT * FROM matches ORDER BY ${order} LIMIT ${limit} OFFSET ${offset}),
      hydrated AS (SELECT ${projection}, ${pricing} AS prices, ${physical} AS physical, ${supplierProjection}, ${smartBillProjection},
        row_number() OVER (ORDER BY ${order.replaceAll(/\b(name|id|code|brand|category|status)\b/g, 'i.$1')}) AS row_index
        FROM selected i JOIN products p ON p.id=i."productId"
        ${variantView ? 'JOIN product_variants v ON v.id=i.id' : ''} ${smartBillJoin} ${metadata} ${variantView ? '' : quality})
      SELECT (SELECT count(*)::int FROM matches) AS total,
        COALESCE((SELECT jsonb_agg(to_jsonb(h)-'row_index' ORDER BY row_index) FROM hydrated h),'[]'::jsonb) AS items
    `, binds.values);
    return resultPage(result, filters);
  }
}
