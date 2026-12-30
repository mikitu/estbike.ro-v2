import type {Pool} from 'pg';
import {isIP} from 'node:net';

export function externalResource(raw:string|null) {
  if(!raw||!URL.canParse(raw))return;
  const url=new URL(raw);
  if(url.protocol!=='https:'||url.username||url.password||url.port||isIP(url.hostname)||
    !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(url.hostname)||/(^|\.)(localhost|internal|local|test)$/i.test(url.hostname))return;
  return url.href;
}

/** One result per document, one complete scope per association. Never combine different years and models. */
export async function manufacturerDocuments(db:Pool,brand:string,universe:string){
  const {rows}=await db.query(`
    WITH targets AS (
      SELECT document_id,manufacturer_id,vehicle_id,variant_id,generation_id,model_year FROM showroom_document_applicability
      WHERE product_variant_id IS NULL
      UNION SELECT id,manufacturer_id,vehicle_id,variant_id,NULL,NULL FROM showroom_assets WHERE kind='document'
    )
    SELECT a.title,a.reference,a.description,a.document_type AS type,a.language,a.version_label AS version,
      a.original_date::text AS date,a.external_url AS external,
      CASE WHEN a.object_key IS NOT NULL AND a.mime='application/pdf' THEN a.id END AS file,
      CASE WHEN a.object_key IS NOT NULL THEN a.bytes::int END AS bytes,
      jsonb_agg(DISTINCT jsonb_build_object('model',v.slug,'name',v.model,'year',coalesce(w.model_year,t.model_year),
        'generation',g.name,'variant',w.id,'label',w.label)) AS scopes
    FROM targets t JOIN showroom_assets a ON a.id=t.document_id
    LEFT JOIN vehicle_variants w ON w.id=t.variant_id
    LEFT JOIN vehicles v ON v.id=coalesce(w.vehicle_id,t.vehicle_id)
    LEFT JOIN vehicle_generations g ON g.id=t.generation_id AND g.vehicle_id=v.id
    JOIN manufacturers m ON m.id=coalesce(v.manufacturer_id,t.manufacturer_id)
    WHERE m.slug=$1 AND m.published_at IS NOT NULL AND NOT m.is_demo AND m.archived_at IS NULL
      AND (t.variant_id IS NULL OR (w.publication_state='published' AND NOT w.is_demo))
      AND (v.id IS NULL OR (v.universe=$2 AND NOT v.is_demo AND v.published_at IS NOT NULL AND v.archived_at IS NULL))
      AND (t.generation_id IS NULL OR g.id IS NOT NULL)
      AND a.kind='document' AND a.visibility='public' AND a.publication_state='published'
      AND a.document_type NOT IN ('agreement','price_list') AND a.completed_at IS NOT NULL
      AND a.archived_at IS NULL AND a.superseded_at IS NULL AND nullif(btrim(a.rights_reference),'') IS NOT NULL
    GROUP BY a.id ORDER BY a.title,a.id`,[brand,universe]);
  return rows.flatMap(({external,...doc})=>{
    const url=externalResource(external);
    return url||doc.file?[{...doc,external:url}]:[];
  });
}
