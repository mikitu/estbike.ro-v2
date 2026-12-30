import type { z } from 'zod';
import type { Database } from '../../core/database';
import { page } from '../../core/commercial';
import { awsDemoCatalogueEnabled, localDemoDatabaseEnabled } from '../../core/config';
import { currentVariantPrice } from '../pricing/product-prices';
import { visibleVariant } from '../vehicles/showroom-register';
import type { FitmentQuery, fitmentOptionsQuery, origin } from './vehicle-fitment-contract';

const productFields = `p.id AS "productId", s.id AS "productVariantId", p.name AS product, p.slug,
  coalesce(s.sku,p.source_sku) AS sku, s.gtin AS ean, b.name AS brand, c.id AS "categoryId",c.name AS category,
  (p.is_demo OR coalesce(s.is_demo,false)) AS demo,
  coalesce((SELECT img->>'src' FROM jsonb_array_elements(p.presentation->'media') img
    WHERE img->>'role'='product' LIMIT 1), demo_product.payload->>'primaryImage') AS image`;
const productJoins = `JOIN product_categories c ON c.id=p.category_id
  LEFT JOIN product_brands b ON b.id=p.brand_id
  LEFT JOIN frontend_demo_records demo_product ON p.is_demo AND demo_product.collection='products' AND demo_product.canonical_id=p.id`;
const searchMatch = `strpos(translate(lower(concat_ws(' ',p.name,p.slug,p.source_sku,s.sku,s.gtin,s.manufacturer_part_number)),
  'ăâîșşțţ','aaisstt'),translate(lower($2),'ăâîșşțţ','aaisstt'))>0`;
const confirmedOem = `SELECT min(r.oem_reference) AS reference, count(r.oem_reference)>0 AS confirmed FROM showroom_references r
  WHERE r.kind='oem' AND r.active AND r.oem_status='verified' AND r.vehicle_variant_id=w.id AND r.product_variant_id=s.id`;
const configurationName = `concat_ws(' · ',w.label,coalesce(
  nullif(coalesce(w.specifications->>'colour',w.specifications->>'culoare',fixture.colour),''),w.code
))`;
const configurationFixture = `LEFT JOIN LATERAL (
  SELECT payload->'variant'->>'colour' AS colour FROM frontend_demo_records
  WHERE w.is_demo AND collection='vehicle-variants' AND canonical_id=w.id ORDER BY ordinal,source_key LIMIT 1
) fixture ON true`;
const configurationOptions = `SELECT w.id,${configurationName} AS name,w.model_year AS year
  FROM vehicle_variants w ${configurationFixture}
  WHERE w.vehicle_id=$1 AND w.publication_state IS DISTINCT FROM 'archived' AND ($3 OR NOT w.is_demo)`;

export async function fitmentOptions(db: Database, query: z.infer<typeof fitmentOptionsQuery>, demo: boolean) {
  const { rows } = await db.pool.query(`
    SELECT ${productFields},s.label AS "variantLabel",p.compatibility_mode AS mode
    FROM products p
    LEFT JOIN product_variants s ON $4 AND s.product_id=p.id AND ($5 OR NOT s.is_demo)
    ${productJoins}
    WHERE ($5 OR NOT p.is_demo) AND p.compatibility_mode IS DISTINCT FROM 'not_applicable'
      AND ($1::uuid IS NULL OR p.id=$1) AND (NOT $4 OR s.id IS NOT NULL)
      AND (${searchMatch} OR (NOT $4 AND $2<>'' AND EXISTS(SELECT 1 FROM product_variants pv WHERE pv.product_id=p.id AND ($5 OR NOT pv.is_demo)
          AND strpos(lower(concat_ws(' ',pv.sku,pv.gtin,pv.manufacturer_part_number)),lower($2))>0)))
    ORDER BY p.name,p.id,s.sku LIMIT $3 OFFSET $6`,
    [query.productId ?? null,query.q ?? '',query.limit+1,Boolean(query.variants),demo,query.offset]);
  return page(rows, query);
}

export async function readFitment(db: Database, model: string, query: FitmentQuery, demo: boolean, privateDocuments: boolean, selection?: string) {
  const { rows: [data] } = await db.pool.query(`WITH targets AS MATERIALIZED (
    SELECT coalesce(a.association_id,a.id) AS "groupId",a.id AS revision, a.sequence_no AS sequence,
      ${productFields}, w.id AS configuration, ${configurationName} AS variant, w.model_year AS year,
      CASE WHEN a.verdict='compatible' AND a.conditions IS NOT NULL THEN 'conditional' ELSE a.verdict END AS verdict,
      a.conditions,a.evidence,a.verification_status AS verification,
      a.reviewed_at AS "reviewedAt",staff.display_name AS reviewer,
      a.fitment_details AS details,
      d.id AS "documentId",nullif(concat_ws(' · ',d.title,d.version_label),'') AS "documentTitle",oem.reference AS "oemReference",oem.confirmed AS "oemConfirmed",
      (w.is_demo OR v.is_demo OR m.is_demo) AS "vehicleDemo",
      (${searchMatch} OR strpos(lower(concat_ws(' ',oem.reference,a.fitment_details->'demoScenario'->>'reference')),lower($2))>0) AS matched
    FROM latest_compatibility_rules a
    JOIN vehicle_variants w ON w.id=a.vehicle_variant_id JOIN products p ON p.id=a.product_id
    JOIN vehicles v ON v.id=w.vehicle_id JOIN manufacturers m ON m.id=v.manufacturer_id
    ${configurationFixture}
    LEFT JOIN product_variants s ON s.id=a.product_variant_id
    ${productJoins}
    JOIN staff_accounts staff ON staff.id=a.reviewed_by
    LEFT JOIN showroom_assets d ON d.id=a.evidence_document_id AND ($10 OR d.visibility='public')
    CROSS JOIN LATERAL (${confirmedOem}) oem
    WHERE w.vehicle_id=$1 AND NOT a.archived
      AND ($3 OR NOT(w.is_demo OR v.is_demo OR m.is_demo OR p.is_demo OR coalesce(s.is_demo,false) OR coalesce(a.fitment_details ? 'demoScenario',false)))
      AND ($11::uuid IS NULL OR coalesce(a.association_id,a.id)=$11)
  ), groups AS (
    SELECT "groupId", jsonb_agg(jsonb_build_object('id',configuration,'name',variant,'year',year) ORDER BY year,variant,configuration) AS configurations,
      bool_or(configuration=$4) AS configuration_match, bool_or(matched) AS matches,
      CASE WHEN bool_and("oemConfirmed") THEN 'oem' END AS "verifiedOrigin",
      min("oemReference") AS "oemReference"
    FROM targets GROUP BY "groupId"
  ), heads AS (
    SELECT DISTINCT ON ("groupId") * FROM targets ORDER BY "groupId",sequence DESC
  ), associations AS (
    SELECT t."groupId" AS id,t.revision,t."productId",t."productVariantId",t.product,t.slug,t.sku,t.ean,t.brand,
      t."categoryId",t.category,t.image,(t.demo OR t."vehicleDemo" OR coalesce(t.details ? 'demoScenario',false)) AS demo,
      g.configurations,t.verdict,t.verification,t.conditions,t.evidence,
      coalesce(g."verifiedOrigin", CASE WHEN t.details->>'origin'='aftermarket' THEN 'aftermarket'
        WHEN t."vehicleDemo" AND t.details ? 'demoScenario' AND t.details->>'origin'='oem' THEN 'oem' ELSE 'unconfirmed' END) AS origin,
      coalesce(t.details->>'origin','unconfirmed') AS "declaredOrigin",coalesce(t.details->>'usage','accessory') AS usage,
      coalesce(t.details->>'applicability','configurations') AS applicability,
      (t.details->>'fromYear')::int AS "fromYear",(t.details->>'toYear')::int AS "toYear",
      coalesce(t.details->'excludedConfigurationIds','[]') AS "excludedConfigurationIds",
      coalesce(t.details->'requiredComponentIds','[]') AS "requiredComponentIds",
      coalesce((SELECT jsonb_agg(jsonb_build_object('id',sku.id,'label',concat_ws(' · ',p.name,sku.sku)) ORDER BY p.name,sku.sku)
        FROM product_variants sku JOIN products p ON p.id=sku.product_id
        WHERE sku.id IN (SELECT value::uuid FROM jsonb_array_elements_text(t.details->'requiredComponentIds'))),'[]') AS "requiredComponents",
      t.details->>'exclusions' AS exclusions,t.details->>'notes' AS notes,t.details->>'reviewReason' AS "reviewReason",
      coalesce(t.details->>'evidenceType','other') AS "evidenceType",t."documentId",t."documentTitle",
      CASE WHEN t."documentId" IS NOT NULL THEN (t.details->>'documentPage')::int END AS "documentPage",
      t."reviewedAt",t.reviewer,
      coalesce(g."oemReference",CASE WHEN t."vehicleDemo" AND t.details->>'origin'='oem' THEN t.details->'demoScenario'->>'reference' END) AS "oemReference",
      CASE WHEN t."vehicleDemo" THEN t.details->'demoScenario'->>'conflictEvidence' END AS "conflictEvidence",
      ($13::boolean AND t."vehicleDemo" AND coalesce(t.details ? 'demoScenario',false)) AS "demoReview",
      false AS archived,g.configuration_match,g.matches
    FROM groups g JOIN heads t ON t."groupId"=g."groupId"
  ), records AS MATERIALIZED (
    SELECT * FROM associations WHERE $14::boolean IS NULL OR demo=$14
  ), filtered AS (
    SELECT * FROM records WHERE matches AND ($4::uuid IS NULL OR configuration_match)
      AND ($5::uuid IS NULL OR "categoryId"=$5) AND ($6::text IS NULL OR verdict=$6)
      AND ($7::text IS NULL OR verification=$7)
      AND CASE $8::text WHEN 'oem' THEN origin='oem' WHEN 'aftermarket' THEN origin='aftermarket'
        WHEN 'consumable' THEN usage='consumable' WHEN 'review' THEN verification='pending' ELSE true END
  ), results AS (
    SELECT * FROM filtered ORDER BY product,sku,id LIMIT $9 OFFSET $12
  )
  SELECT (SELECT count(*)::int FROM filtered) AS total,
    (SELECT jsonb_build_object('products',count(DISTINCT "productId"),'total',count(*),
      'oem',count(*) FILTER(WHERE origin='oem'),
      'aftermarket',count(*) FILTER(WHERE origin='aftermarket'),'consumable',count(*) FILTER(WHERE usage='consumable'),
      'review',count(*) FILTER(WHERE verification='pending')) FROM records) AS summary,
    coalesce((SELECT jsonb_agg(to_jsonb(results)-'configuration_match'-'matches' ORDER BY product,sku,id) FROM results),'[]') AS items,
    coalesce((SELECT jsonb_agg(row_to_json(config) ORDER BY year,name,id) FROM (${configurationOptions}) config),'[]') AS configurations,
    coalesce((SELECT jsonb_agg(row_to_json(category) ORDER BY name,id)
      FROM (SELECT DISTINCT "categoryId" AS id,category AS name FROM records) category),'[]') AS categories`,
    [model, query.q??'', demo, query.configurationId??null, query.categoryId??null, query.verdict??null,
      query.verification??null, query.view??null, query.limit, privateDocuments, selection??null, query.offset,
      localDemoDatabaseEnabled() || awsDemoCatalogueEnabled(), query.demo??null]);
  return {...data, offset: query.offset, limit: query.limit, hasMore: query.offset+query.limit<data.total};
}

export async function publicFitment(db: Database, model: string, configuration: string, query: {limit: number; offset: number}, filterOrigin?: z.infer<typeof origin>) {
  const {rows}=await db.pool.query(`
    WITH effective AS (
      SELECT DISTINCT ON (s.id) p.id AS "productId",s.id AS "productVariantId",p.name AS product,p.slug,s.sku,c.name AS category,
        CASE WHEN oem.confirmed THEN 'oem' WHEN a.fitment_details->>'origin'='aftermarket' THEN 'aftermarket'
          ELSE 'unconfirmed' END AS origin, a.verdict AS stored_verdict,
        CASE WHEN a.conditions IS NULL THEN 'compatible' ELSE 'conditional' END AS verdict,
        a.conditions,a.fitment_details->>'exclusions' AS exclusions,
        coalesce(a.fitment_details->'requiredComponentIds','[]') AS "requiredComponentIds",
        oem.reference AS "oemReference",price.amount_minor::text AS "amountMinor",
        CASE WHEN price.id IS NOT NULL THEN 'RON' END AS currency, stock.quantity AS "availableQuantity"
      FROM vehicle_variants w JOIN vehicles v ON v.id=w.vehicle_id JOIN manufacturers m ON m.id=v.manufacturer_id
      JOIN current_compatibility_rules a ON a.vehicle_variant_id=w.id JOIN products p ON p.id=a.product_id
      JOIN product_variants s ON s.product_id=p.id AND (a.product_variant_id IS NULL OR a.product_variant_id=s.id)
      JOIN product_categories c ON c.id=p.category_id
      CROSS JOIN LATERAL (${confirmedOem}) oem
      LEFT JOIN LATERAL (${currentVariantPrice('s.id',"'RON'")}) price ON true
      LEFT JOIN LATERAL (
        SELECT sum(greatest(sr.physical_quantity-coalesce(holds.amount,0),0))::int AS quantity
        FROM stock_records sr JOIN business_locations l ON l.id=sr.location_id
        LEFT JOIN LATERAL (SELECT sum(r.quantity) AS amount FROM stock_reservations r
          WHERE r.location_id=sr.location_id AND r.variant_id=sr.variant_id AND r.status='held'
            AND r.expires_at>statement_timestamp()) holds ON true
        WHERE sr.variant_id=s.id AND l.active AND NOT l.is_demo AND l.capabilities @> '["warehouse"]'::jsonb
      ) stock ON true
      WHERE v.id=$1 AND w.id=$2 AND ${visibleVariant} AND p.published_at IS NOT NULL
        AND p.compatibility_mode IS DISTINCT FROM 'not_applicable' AND NOT(m.is_demo OR v.is_demo OR w.is_demo OR p.is_demo OR s.is_demo)
      ORDER BY s.id,(a.product_variant_id IS NOT NULL) DESC,a.sequence_no DESC
    )
    SELECT to_jsonb(effective)-'stored_verdict' AS entry FROM effective WHERE stored_verdict='compatible' AND ($5::text IS NULL OR origin=$5)
      AND NOT EXISTS (
        SELECT 1 FROM jsonb_array_elements_text("requiredComponentIds") k(id)
        WHERE NOT EXISTS (SELECT 1 FROM product_variants kit JOIN products p ON p.id=kit.product_id
          WHERE kit.id=k.id::uuid AND p.published_at IS NOT NULL AND NOT(kit.is_demo OR p.is_demo))
      )
    ORDER BY product,sku LIMIT $3 OFFSET $4`,[model,configuration,query.limit+1,query.offset,filterOrigin??null]);
  return page(rows.map(row=>row.entry),query);
}
