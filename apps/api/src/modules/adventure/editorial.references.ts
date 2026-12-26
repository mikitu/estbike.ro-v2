import type { Pool, PoolClient } from 'pg';
import type { z } from 'zod';
import { eventContentSource } from './public-events';
import { paged } from './content.repository';
import { geometry, position } from './contracts';
import type * as contract from './editorial.contract';

type Connection = Pool | PoolClient;
type Ref = z.infer<typeof contract.target>;
type Option = z.infer<typeof contract.refOption>;
type Media = z.infer<typeof contract.asset>;
type Filters = z.infer<typeof contract.refQuery>;

const productKey = "concat_ws(' ',p.name,p.source_sku,(SELECT string_agg(concat_ws(' ',sku,gtin),' ') FROM product_variants WHERE product_id=p.id AND ($1 OR NOT is_demo)))";
const productImage = `(SELECT CASE WHEN src LIKE '/assets/%' THEN src
    WHEN src ~ '^(managed/[0-9a-f-]+|[a-z0-9_-]+/[a-zA-Z0-9_./-]+)$' AND src NOT LIKE '%..%' THEN '/assets/'||src END
    FROM (SELECT coalesce(p.presentation->'media'->0->>'src',route.image) AS src) selected)`;
const storefrontProduct = `LEFT JOIN LATERAL (
  SELECT wp.path,d.payload->>'catalogueOnly'='true' AS preview,d.payload->>'primaryImage' AS image FROM website_demo_bindings b
  JOIN website_demo_pages wp ON wp.path=b.path
  JOIN frontend_demo_records d ON d.collection=b.collection AND d.source_key=b.source_key
  WHERE $1 AND p.is_demo AND d.canonical_id=p.id AND d.collection='products'
  AND wp.path='/produse/'||p.slug AND b.section='detail'
  AND wp.page_data->>'hiddenFromStorefront' IS DISTINCT FROM 'true'
  ORDER BY b.position LIMIT 1
) route ON true`;
const productHref = `CASE WHEN p.is_demo AND (p.first_published_at IS NULL OR p.published_at IS NOT NULL) THEN route.path
  WHEN NOT p.is_demo AND p.published_at IS NOT NULL THEN '/produse/'||p.slug END`;
// Only expose fields and photos visible in the current product presentation.
// Demo prices, supplier offers and simulated stock are never review data.
const productFields = (variant=false) => `p.id AS "productId",p.category_id AS "categoryId",coalesce(route.preview,false) AS "catalogueOnly",
  CASE WHEN p.specifications_initialized THEN (
    SELECT jsonb_agg(jsonb_build_object('attributeId',a.id,'label',a.name,'value',s.value) ORDER BY s.position)
    FROM product_specifications s JOIN product_attribute_definitions a ON a.id=s.attribute_id
    WHERE s.product_id=p.id AND s.visible_on_website AND nullif(trim(s.value),'') IS NOT NULL
      ${variant?"AND (a.name !~* 'mărimea ' OR lower(substring(a.name from 'mărimea ([^ )]+)'))=lower(v.attributes->>'size'))":''}
  ) END AS specifications,
  (SELECT jsonb_agg(jsonb_build_object('photoId',u.id,'href','/assets/'||(m->>'src'),'alt',coalesce(nullif(m->>'alt',''),p.name)) ORDER BY pos)
    FROM jsonb_array_elements(p.presentation->'media') WITH ORDINALITY AS entry(m,pos)
    JOIN product_media_uploads u ON u.product_id=p.id AND 'managed/'||u.id=m->>'src' AND u.completed_at IS NOT NULL
    WHERE m->>'role' IN ('product','colour') ${variant?"AND (jsonb_array_length(m->'colours')=0 OR (m->'colours') ? (v.attributes->>'colour'))":''}) AS photos,
  CASE WHEN NOT p.is_demo THEN (
    SELECT min(current_price.amount_minor)::int FROM product_variants pv
    JOIN LATERAL (SELECT amount_minor FROM product_price_history WHERE variant_id=pv.id AND currency='RON'
      ORDER BY recorded_at DESC,id DESC LIMIT 1) current_price ON true
    WHERE pv.product_id=p.id AND NOT pv.is_demo ${variant?'AND pv.id=v.id':''}
  ) END AS "priceMinor",
  CASE WHEN NOT p.is_demo THEN (
    SELECT sum(sr.physical_quantity)>0 FROM product_variants pv JOIN stock_records sr ON sr.variant_id=pv.id
    JOIN business_locations l ON l.id=sr.location_id AND l.active AND NOT l.is_demo AND l.capabilities @> '["warehouse"]'::jsonb
    WHERE pv.product_id=p.id AND NOT pv.is_demo ${variant?'AND pv.id=v.id':''}
  ) END AS available`;
const projectionFor = (kind:Ref['kind']) => kind==='product'||kind==='variant'
  ? ',"productId","categoryId","catalogueOnly",specifications,photos,"priceMinor",available' : '';
const showroomVehicle = `LEFT JOIN LATERAL (
  SELECT b.path,d.payload->>'id' AS definition FROM website_demo_bindings b
  JOIN frontend_demo_records d ON d.collection=b.collection AND d.source_key=b.source_key
  JOIN website_demo_pages page ON page.path=b.path
  WHERE $1 AND v.is_demo AND d.collection='vehicles' AND d.canonical_id=v.id AND b.section='detail'
  AND b.path='/vehicule/'||m.slug||'/'||v.slug
  AND page.page_data->>'hiddenFromStorefront' IS DISTINCT FROM 'true'
  ORDER BY b.position LIMIT 1
) showroom ON true`;
const vehicleHref = `CASE WHEN v.archived_at IS NOT NULL THEN NULL
  WHEN v.is_demo THEN coalesce(showroom.path,CASE WHEN $1 AND m.is_demo AND m.archived_at IS NULL
    AND v.profile->>'editorialOnly'='true' AND v.published_at IS NOT NULL AND m.published_at IS NOT NULL
    THEN '/vehicule?univers='||v.universe END)
  WHEN v.published_at IS NOT NULL AND m.published_at IS NOT NULL THEN '/vehicule/'||m.slug||'/'||v.slug END`;
const configurationHref = `CASE WHEN v.is_demo AND w.is_demo AND w.specifications->>'editorialOnly'='true'
    THEN CASE WHEN w.publication_state='published' THEN ${vehicleHref} END
  WHEN v.is_demo AND showroom.path IS NULL THEN
  CASE WHEN w.is_demo AND w.publication_state='published' THEN ${vehicleHref} END
  WHEN w.publication_state IS DISTINCT FROM 'archived'
  AND (w.is_demo OR w.publication_state='published') THEN (${vehicleHref})||'?an='||w.model_year
  ||CASE WHEN w.is_demo AND w.code ~ '^[A-Za-z0-9_-]+$' THEN '&varianta='||w.code ELSE '' END||'#specificatii' END`;
const textSpecs=['roti','cadru','marimeCadru','suspensie','asistenta','massBasis','tipMotor','transmisie',
  'alimentare','platforma','suspensieFata','suspensieSpate','senila','profilSenila','schiuri','carena','propulsie','afisaj'];
const vehicleSpecifications = `jsonb_strip_nulls(jsonb_build_object(
  'modelYear',w.model_year,'configuration',w.label,
  ${[...textSpecs,'cilindree','putere','cuplu','greutate','rezervor','putereHp','depozitare','sarcina'].map(key=>{
    const type=textSpecs.includes(key)?'string':'number';
    const value=`(v.technical_specs || w.specifications)->'${key}'`;
    return `'${key}',CASE WHEN jsonb_typeof(${value})='${type}' AND length(trim(${value}#>>'{}')) BETWEEN 1 AND 240 THEN ${value} END`;
  }).join(',')},
  'seats',CASE WHEN jsonb_typeof(w.specifications->'locuri')='number' AND w.specifications->>'locuri' ~ '^[1-9][0-9]?$'
    THEN (w.specifications->>'locuri')::int END,
  'drive',CASE WHEN jsonb_typeof(w.specifications->'tractiune')='string'
    THEN left(w.specifications->>'tractiune',160) END
))`;
// The article's demo scope is passed as $1 at query time. Its approved local
// references can use the seeded dataset independently of public WEB browsing.
const editorialEventSource = eventContentSource('$1', true);
const experience = (kind: 'destination' | 'route' | 'experience' | 'event') => {
  const contentKind = kind === 'event' ? 'experience' : kind;
  const path = { destination:'destinatii',route:'trasee',experience:'experiente',event:'ride-together' }[kind];
  // Public destination and event routes already admit approved local demonstrations.
  const publicSource = kind === 'destination' || kind === 'event' ? editorialEventSource : 'adventure_public_content';
  const geography = kind === 'route' ? `,CASE WHEN visible.id IS NOT NULL AND NOT c.is_demo THEN
      '/adventure-map?traseu='||c.slug END AS "mapHref",
    CASE WHEN visible.id IS NOT NULL AND NOT c.is_demo AND v.id IS NOT NULL THEN jsonb_build_object(
      'universes',ARRAY(SELECT u.universe FROM adventure_universes u WHERE u.content_id=c.id),
      'geometry',v.geometry,'version',v.version_number,'activity',v.activity,'approvedAt',v.approved_at,
      'expiresAt',a.expires_at,'gpxMediaId',v.gpx_media_id
    ) || CASE WHEN c.details->>'activity'=v.activity AND c.details->>'assessmentSource'=v.source_reference
      AND v.approved_at>=c.updated_at THEN jsonb_strip_nulls(jsonb_build_object(
      'difficulty',c.details->'difficulty','durationMinutes',c.details->'durationMinutes',
      'maximumElevationMeters',c.details->'maximumElevationMeters','elevationGainMeters',c.details->'elevationGainMeters'))
      ELSE '{}'::jsonb END END AS route` : kind === 'destination' ? `,
    CASE WHEN visible.id IS NOT NULL THEN '/adventure-map?destinatie='||c.slug END AS "mapHref",
    CASE WHEN visible.id IS NOT NULL THEN c.details->'position' END AS position,
    CASE WHEN visible.id IS NOT NULL THEN c.details->>'geographyType' END AS "geographyType",
    CASE WHEN visible.id IS NOT NULL AND c.details->>'geographySource' LIKE 'https://%' AND c.details->>'surfaceHectares' ~ '^[1-9][0-9]{0,7}$'
      THEN (c.details->>'surfaceHectares')::int END AS "surfaceHectares" ` : '';
  const routeJoin = kind === 'route'
    ? 'LEFT JOIN adventure_route_access a ON a.id=c.id LEFT JOIN adventure_route_versions v ON v.id=a.version_id' : '';
  return `SELECT c.id,c.title,c.slug AS search,CASE WHEN visible.id IS NOT NULL THEN '/adventure-hub/${path}/'||c.slug END AS href,
    ${kind==='route'?`concat_ws(' · ',c.details->>'region',v.activity,CASE WHEN a.id IS NOT NULL AND visible.id IS NOT NULL THEN 'Acces verificat' ELSE 'Fără acces public verificat' END)`:"c.details->>'region'"} AS staffDetail,c.details->>'region' AS detail,null::text AS image${geography}
    FROM adventure_content c LEFT JOIN ${publicSource} visible ON visible.id=c.id ${routeJoin}
    WHERE c.kind='${contentKind}' AND ($1 OR NOT c.is_demo)`;
};
const sources: Record<Ref['kind'],string> = {
  product:`SELECT p.id,p.name AS title,${productKey} AS search,${productHref} AS href,
    p.source_sku AS detail,${productImage} AS image,${productFields()} FROM products p ${storefrontProduct} WHERE ($1 OR NOT p.is_demo)`,
  variant:`SELECT v.id,p.name||' · '||v.label AS title,concat_ws(' ',p.name,v.sku,v.gtin) AS search,
    (${productHref})||'?varianta='||v.id AS href,v.sku AS detail,${productImage} AS image,${productFields(true)}
    FROM product_variants v JOIN products p ON p.id=v.product_id ${storefrontProduct} WHERE ($1 OR (NOT v.is_demo AND NOT p.is_demo))`,
  category:`SELECT id,name AS title,slug AS search,'/echipamente/'||slug AS href,null::text AS detail,null::text AS image
    FROM product_categories WHERE ($1 OR NOT is_demo)`,
  vehicle:`SELECT v.id,m.name||' '||v.model AS title,concat_ws(' ',m.name,v.model,v.slug) AS search,
    ${vehicleHref} AS href,
    v.universe AS detail,null::text AS image,CASE WHEN showroom.definition ~ '^[a-z0-9]+(-[a-z0-9]+)*$' THEN showroom.definition END AS "definitionId" FROM vehicles v JOIN manufacturers m ON m.id=v.manufacturer_id ${showroomVehicle}
    WHERE ($1 OR (NOT v.is_demo AND NOT m.is_demo))`,
  configuration:`SELECT w.id,m.name||' '||v.model||' · '||w.label AS title,concat_ws(' ',m.name,v.model,w.code,w.label) AS search,
    ${configurationHref} AS href,
    w.model_year::text AS detail,null::text AS image,${vehicleSpecifications} AS "vehicleSpecifications" FROM vehicle_variants w JOIN vehicles v ON v.id=w.vehicle_id
    JOIN manufacturers m ON m.id=v.manufacturer_id ${showroomVehicle} WHERE ($1 OR (NOT w.is_demo AND NOT v.is_demo AND NOT m.is_demo))`,
  article:`SELECT a.id,r.document->>'title' AS title,a.slug AS search,
    CASE WHEN a.published_revision IS NOT NULL AND a.archived_at IS NULL THEN '/adventure-hub/articole/'||a.slug END AS href,
    r.document->>'primaryUniverse' AS detail,null::text AS image FROM adventure_articles a
    JOIN adventure_article_revisions r ON r.article_id=a.id AND r.number=coalesce(a.published_revision,a.working_revision)
    WHERE ($1 OR NOT a.is_demo)`,
  destination:experience('destination'),
  route:experience('route'),
  experience:experience('experience'),
  event:experience('event'),
  session:`SELECT s.id,c.title AS title,to_char(s.starts_at,'DD.MM.YYYY') AS search,
    CASE WHEN visible.id IS NOT NULL AND s.status NOT IN ('cancelled','postponed')
      AND (s.organiser_id IS NULL OR (o.verified AND o.relationship='active' AND ($1 OR NOT o.is_demo)))
      THEN '/adventure-hub/ride-together/'||c.slug END AS href,
    to_char(s.starts_at AT TIME ZONE 'Europe/Bucharest','DD.MM.YYYY HH24:MI') AS detail,null::text AS image
    FROM adventure_sessions s JOIN adventure_content c ON c.id=s.experience_id
    LEFT JOIN adventure_organisers o ON o.id=s.organiser_id
    LEFT JOIN ${editorialEventSource} visible ON visible.id=c.id WHERE ($1 OR NOT c.is_demo)`,
  organiser:`SELECT id,name AS title,name AS search,null::text AS href,
    CASE WHEN verified THEN 'Verificat' END AS detail,null::text AS image FROM adventure_organisers WHERE ($1 OR NOT is_demo)`,
  media:`SELECT m.id,coalesce(m.alt,m.caption,m.reference,m.id::text) AS title,m.provenance AS search,
    CASE WHEN m.rights='cleared' THEN coalesce(m.reference,'/adventure-media/'||m.id) END AS href,m.rights AS detail,
    coalesce(m.reference,'/adventure-media/'||m.id) AS image FROM adventure_media m
    LEFT JOIN adventure_content c ON c.id=m.content_id LEFT JOIN adventure_articles a ON a.id=m.article_id
    WHERE m.role IN ('hero','gallery') AND ($1 OR NOT coalesce(c.is_demo,a.is_demo))`,
};

function clean(row: Option) {
  return Object.fromEntries(Object.entries(row).filter(([,value])=>value !== null)) as Option;
}

export async function referenceSearch(db: Pool, filter: Filters, demo: boolean) {
  const page = await paged<Option>(db,`SELECT id,title,href,${filter.kind==='route'?'staffDetail':'detail'} AS detail,image${projectionFor(filter.kind)},$2::text AS kind FROM (${sources[filter.kind]}) lookup
    WHERE $3::text IS NULL OR strpos(lower(concat_ws(' ',title,search,detail,id)),lower($3))>0`,
  [demo,filter.kind,filter.q ?? null],filter,'title');
  if (filter.kind==='category' && page.items.length===1 && filter.q===page.items[0].id) {
    const {rows}=await db.query<{id:string;label:string}>(`SELECT DISTINCT a.id,a.name AS label
      FROM product_attribute_definitions a JOIN product_specifications s ON s.attribute_id=a.id
      JOIN products p ON p.id=s.product_id WHERE p.category_id=$1 AND (NOT p.is_demo OR $2)
      AND a.is_demo=p.is_demo ORDER BY label`,[filter.q,demo]);
    page.items[0].categoryAttributes=rows;
  }
  return { ...page, items:page.items.map(clean) };
}

type DbOption = Omit<Option,'route'|'position'> & {position?:unknown;route?:{
  geometry:unknown;version:number;activity:string;approvedAt:string;expiresAt:string|null;gpxMediaId:string|null;
} | null};

function routeDistance(segments:number[][][]) {
  const rad = Math.PI/180;
  let metres = 0;
  for (const segment of segments) {
    for (let i=1;i<segment.length;i++) {
      const [lon1,lat1] = segment[i-1];
      const [lon2,lat2] = segment[i];
      const a = Math.sin((lat2-lat1)*rad/2)**2+Math.cos(lat1*rad)*Math.cos(lat2*rad)*Math.sin((lon2-lon1)*rad/2)**2;
      metres += 12_742_000*Math.asin(Math.sqrt(Math.min(1,a)));
    }
  }
  return Math.round(metres);
}

function projectReference({route,position:rawPosition,...row}:DbOption):Option {
  const point = position.safeParse(rawPosition);
  const track = geometry.safeParse(route?.geometry);
  return {
    ...clean(row),
    ...(row.priceMinor ? {currency:'RON'} : {}),
    ...(row.kind==='variant' ? {image:row.photos?.[0]?.href} : {}),
    ...(point.success ? {position:point.data} : {}),
    ...(route && track.success ? {route:{...route,geometry:track.data,gpxMediaId:route.gpxMediaId??undefined,
      distanceMeters:routeDistance(track.data.coordinates)}} : {}),
  };
}

export async function resolveReferences(db: Connection, refs: Ref[], demo: boolean) {
  const groups = new Map<Ref['kind'],Ref[]>();
  for (const ref of refs) {
    const group = groups.get(ref.kind) ?? [];
    group.push(ref);
    groups.set(ref.kind,group);
  }
  const results:Option[] = [];
  for (const [kind,group] of groups) {
    const projection = kind==='vehicle' ? ',"definitionId"' : kind === 'configuration' ? ',"vehicleSpecifications"' :
      kind === 'route' ? ',route,"mapHref"' : kind === 'destination' ? ',position,"mapHref","geographyType","surfaceHectares"' : projectionFor(kind);
    const { rows } = await db.query<DbOption>(`SELECT id,title,href,detail,image${projection},$2::text AS kind FROM (${sources[kind]}) lookup
      WHERE id=ANY($3::uuid[])`,[demo,kind,group.map(ref=>ref.id)]);
    results.push(...rows.map(projectReference));
  }
  return results;
}

const mediaFields = `m.id AS "mediaRef",coalesce(m.reference,'/adventure-media/'||m.id) AS href,
  m.alt,m.caption,m.credit,m.illustrative`;
export const publicArticleHero = `(SELECT jsonb_strip_nulls(to_jsonb(hero)) FROM (
  SELECT ${mediaFields} FROM adventure_media m WHERE m.id=nullif(r.document#>>'{hero,mediaRef}','')::uuid AND m.rights='cleared'
  AND m.role IN ('hero','gallery')) hero)`;

export async function resolveMedia(db: Connection, refs: Ref[], demo: boolean, preview: boolean, articleId: string | null = null) {
  const ids = refs.filter(ref=>ref.kind === 'media').map(ref=>ref.id);
  if (!ids.length) return [];
  const { rows } = await db.query<Media>(`SELECT jsonb_strip_nulls(to_jsonb(asset)) AS asset FROM (
    SELECT ${mediaFields} FROM adventure_media m LEFT JOIN adventure_content c ON c.id=m.content_id
    LEFT JOIN adventure_articles a ON a.id=m.article_id WHERE m.id=ANY($1::uuid[]) AND m.role IN ('hero','gallery')
      AND ($2 OR NOT coalesce(c.is_demo,a.is_demo) OR (NOT $3 AND EXISTS (
        SELECT 1 FROM adventure_article_references rel JOIN adventure_articles article ON article.id=rel.article_id
        WHERE rel.article_id=$4 AND rel.kind='media' AND rel.target_id=m.id AND rel.revision=article.published_revision
          AND article.archived_at IS NULL AND NOT article.is_demo
      ))) AND ($3 OR m.rights='cleared')
    ) asset`,[ids,demo,preview,articleId]);
  return rows.map(row=>(row as unknown as {asset:Media}).asset);
}

// Only an approved version can establish access. The selection may narrow it,
// but an operator cannot extend it to a second vehicle or another universe.
export function collectionAccess(universe:string, selected:string|undefined, route:Option['route']) {
  if (!route?.universes?.some(value=>value===universe)) return false;
  if (universe==='snow' || route.activity==='Snowmobile')
    return universe==='snow' && selected==='Snowmobile' && route.activity===selected;
  if (universe==='atv-ssv') {
    if (!selected || !['ATV','SSV','ATV / SSV'].includes(selected)) return false;
    return route.activity===selected || route.activity==='ATV / SSV';
  }
  if (['ATV','SSV','ATV / SSV'].includes(route.activity)) return false;
  if ((route.activity==='Moto touring' && universe!=='moto') || (route.activity==='Cicloturism' && universe!=='velo')) return false;
  return !selected || selected===route.activity;
}
