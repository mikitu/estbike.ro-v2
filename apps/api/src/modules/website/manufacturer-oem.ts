import type {Pool} from 'pg';
import type {VehicleEntry} from './models';

export async function finderModels(db:Pool,entries:VehicleEntry[]){
  const ids=entries.map(e=>e.definition.id);
  const {rows:models}=await db.query(`
    SELECT v.id,v.slug,v.model AS name,
      ARRAY(SELECT y.model_year FROM vehicle_model_years y WHERE y.vehicle_id=v.id) AS years,
      coalesce((SELECT jsonb_agg(jsonb_build_object('id',w.id,'label',w.label,'year',w.model_year)
        ORDER BY w.model_year DESC,w.label) FROM vehicle_variants w
        WHERE w.vehicle_id=v.id AND NOT w.is_demo AND w.publication_state='published'),'[]') AS variants
    FROM vehicles v JOIN manufacturers m ON m.id=v.manufacturer_id
    WHERE v.id=ANY($1::uuid[]) AND NOT(v.is_demo OR m.is_demo) AND v.published_at IS NOT NULL
      AND m.published_at IS NOT NULL AND v.archived_at IS NULL AND m.archived_at IS NULL ORDER BY v.model`,[ids]);
  return models;
}

export async function manufacturerOem(db:Pool,entries:VehicleEntry[]){
  const ids=entries.map(e=>e.definition.id);
  const models=await finderModels(db,entries);
  const {rows:items}=await db.query(`
    SELECT w.id AS "variantId",p.slug,p.name,p.description,r.oem_reference AS reference,
      c.slug AS category,c.name AS "categoryName",r.oem_conditions AS conditions,
      CASE WHEN rule.verdict IS NOT NULL AND (rule.verdict IS DISTINCT FROM r.oem_verdict OR
        coalesce(rule.conditions,'')<>coalesce(r.oem_conditions,'')) THEN 'unknown' ELSE coalesce(r.oem_verdict,'unknown') END AS verdict,
      'managed/'||photo.id AS photo
    FROM showroom_references r JOIN vehicle_variants w ON w.id=r.vehicle_variant_id
    JOIN vehicles v ON v.id=w.vehicle_id JOIN manufacturers m ON m.id=v.manufacturer_id
    JOIN product_variants s ON s.id=r.product_variant_id JOIN products p ON p.id=s.product_id
    JOIN product_categories c ON c.id=p.category_id
    LEFT JOIN product_media_uploads photo ON photo.product_id=p.id AND photo.completed_at IS NOT NULL
      AND 'managed/'||photo.id=p.presentation#>>'{media,0,src}'
    LEFT JOIN LATERAL (SELECT verdict,conditions FROM current_compatibility_rules f
      WHERE f.vehicle_variant_id=w.id AND f.product_id=p.id AND (f.product_variant_id=s.id OR f.product_variant_id IS NULL)
      ORDER BY (f.product_variant_id IS NOT NULL) DESC LIMIT 1) rule ON true
    WHERE v.id=ANY($1::uuid[]) AND r.kind='oem' AND r.active AND r.oem_status='verified'
      AND r.oem_published_at IS NOT NULL AND r.reviewed_at IS NOT NULL AND r.oem_reference IS NOT NULL
      AND NOT(w.is_demo OR v.is_demo OR m.is_demo OR s.is_demo OR p.is_demo OR c.is_demo)
      AND w.publication_state='published' AND p.published_at IS NOT NULL
      AND m.published_at IS NOT NULL AND v.published_at IS NOT NULL AND m.archived_at IS NULL AND v.archived_at IS NULL
      AND (r.evidence_document_id IS NULL OR EXISTS (SELECT 1 FROM showroom_assets d WHERE d.id=r.evidence_document_id
        AND d.archived_at IS NULL AND d.superseded_at IS NULL)) ORDER BY p.name`,[ids]);
  return {models,items};
}
