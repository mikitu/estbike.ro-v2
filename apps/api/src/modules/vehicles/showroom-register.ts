import { NotFoundException } from '@nestjs/common';
import type { QueryResultRow } from 'pg';
import type { z } from 'zod';
import type { Database } from '../../core/database';
import { demoImage } from './showroom-contract';
import type { configurationFilters, listingFilters, manufacturerFilters, modelFilters, showroomOptionKind, showroomOptionQuery } from './showroom-contract';
import { vehicleSpecifications,type VehicleUniverse } from './showroom-specifications';

// Legacy children inherit public visibility. New children have their own lifecycle.
export const visibleModel = 'm.published_at IS NOT NULL AND m.archived_at IS NULL AND v.published_at IS NOT NULL AND v.archived_at IS NULL';
export const visibleVariant = '('+visibleModel+") AND (w.publication_state IS NULL OR w.publication_state='published')";
export const visibleListing = '('+visibleVariant+") AND (l.publication_state IS NULL OR l.publication_state='published') AND (l.valid_until IS NULL OR l.valid_until >= (clock_timestamp() AT TIME ZONE 'Europe/Bucharest')::date)";
export const manufacturerState = "CASE WHEN m.archived_at IS NOT NULL THEN 'archived' WHEN m.published_at IS NOT NULL THEN 'published' ELSE 'draft' END";
export const modelState = "CASE WHEN v.archived_at IS NOT NULL THEN 'archived' WHEN v.published_at IS NOT NULL THEN 'published' ELSE 'draft' END";
const image = (owner: 'm'|'v'|'w', key: 'manufacturer_id'|'vehicle_id'|'variant_id') => `(SELECT a.id FROM showroom_assets a
  WHERE a.${key}=${owner}.id AND a.kind IN ('logo','image') AND a.completed_at IS NOT NULL
  AND a.archived_at IS NULL AND a.id=a_primary.${owner}_image LIMIT 1)`;
const documentCount=(direct:string,associated:string)=>`(SELECT count(*)::int FROM showroom_assets d
  WHERE d.kind='document' AND d.archived_at IS NULL AND d.superseded_at IS NULL AND ($2 OR d.visibility='public')
    AND ((${direct}) OR EXISTS(SELECT 1 FROM showroom_document_applicability a
      LEFT JOIN vehicle_variants cv ON cv.id=a.variant_id LEFT JOIN vehicles cm ON cm.id=coalesce(a.vehicle_id,cv.vehicle_id)
      WHERE a.document_id=d.id AND (${associated}))))`;

const manufacturerRows = `SELECT m.id,coalesce(nullif(m.profile->>'displayName',''),m.name) AS name,m.name AS "officialName",m.slug,
  m.published_at AS "publishedAt",m.updated_at AS "updatedAt",m.is_demo AS "isDemo",m.revision,${manufacturerState} AS status,
  m.universes AS "configuredUniverses",
  ARRAY(SELECT DISTINCT u FROM unnest(m.universes || ARRAY(SELECT v.universe FROM vehicles v WHERE v.manufacturer_id=m.id AND ($1 OR NOT v.is_demo))) u ORDER BY u) AS universes,
  COALESCE(m.relationship->>'status','unknown') AS "relationshipStatus",
  m.profile->>'website' AS website,m.profile->>'country' AS country,${image('m','manufacturer_id')} AS "assetId",
  jsonb_build_object('description',m.description)||(m.profile - 'formerIds' - 'formerSlugs') AS profile,
  CASE WHEN $2 THEN m.relationship ELSE NULL END AS relationship,m.slug_locked AS "slugLocked",
  counts.*, (SELECT count(*)::int FROM showroom_references d JOIN vehicle_variants w ON w.id=d.vehicle_variant_id
    JOIN vehicles v ON v.id=w.vehicle_id WHERE v.manufacturer_id=m.id AND d.kind<>'oem' AND d.active AND ($1 OR NOT(v.is_demo OR w.is_demo)))
  + ${documentCount(`d.manufacturer_id=m.id OR EXISTS(SELECT 1 FROM vehicles dv WHERE dv.manufacturer_id=m.id
      AND ($1 OR NOT dv.is_demo) AND dv.id=coalesce(d.vehicle_id,(SELECT dw.vehicle_id FROM vehicle_variants dw WHERE dw.id=d.variant_id AND ($1 OR NOT dw.is_demo))))`,
    'coalesce(a.manufacturer_id,cm.manufacturer_id)=m.id AND ($1 OR NOT(coalesce(cm.is_demo,false) OR coalesce(cv.is_demo,false)))')} AS "documentCount"
  FROM manufacturers m
  CROSS JOIN LATERAL (SELECT CASE WHEN m.profile->>'assetId' IS NOT NULL THEN (m.profile->>'assetId')::uuid END AS m_image) a_primary
  CROSS JOIN LATERAL (SELECT count(DISTINCT v.id)::int AS models,count(DISTINCT w.id)::int AS variants,
    count(l.id)::int AS listings,count(l.id) FILTER(WHERE ${visibleListing})::int AS "activeListings"
    FROM vehicles v LEFT JOIN vehicle_variants w ON w.vehicle_id=v.id AND ($1 OR NOT w.is_demo)
    LEFT JOIN vehicle_listings l ON l.variant_id=w.id AND ($1 OR NOT l.is_demo)
    WHERE v.manufacturer_id=m.id AND ($1 OR NOT v.is_demo)) counts
  WHERE ($1 OR NOT m.is_demo)`;

const years = `ARRAY(SELECT DISTINCT year FROM (
  SELECT y.model_year AS year FROM vehicle_model_years y WHERE y.vehicle_id=v.id
  UNION SELECT w.model_year FROM vehicle_variants w WHERE w.vehicle_id=v.id AND ($1 OR NOT w.is_demo)
  ) years ORDER BY year)`;
// Document applicability is expensive and never participates in model filters.
const modelDocuments = (id:"records.id"|"v.id") => `(SELECT count(*)::int FROM showroom_references d JOIN vehicle_variants w ON w.id=d.vehicle_variant_id
    WHERE w.vehicle_id=${id} AND d.kind<>'oem' AND d.active AND ($1 OR NOT w.is_demo))
  + ${documentCount(`${id}=coalesce(d.vehicle_id,(SELECT dw.vehicle_id FROM vehicle_variants dw WHERE dw.id=d.variant_id AND ($1 OR NOT dw.is_demo)))`,
    `cm.id=${id} AND ($1 OR NOT coalesce(cv.is_demo,false))`)}`;
const modelRows = (documents:boolean) => `SELECT v.id,v.model AS name,v.slug,v.published_at AS "publishedAt",v.updated_at AS "updatedAt",
  CASE WHEN m.is_demo THEN 'manufacturers' END AS "demoParent",
  (v.is_demo OR m.is_demo) AS "isDemo",v.revision,${modelState} AS status,v.slug_locked AS "slugLocked",
  m.id AS "manufacturerId",coalesce(nullif(m.profile->>'displayName',''),m.name) AS manufacturer,
  v.universe,CASE WHEN $1 AND v.is_demo AND v.discipline IS NULL AND NOT(v.profile ? 'description') THEN (
    SELECT canonical_vehicle_discipline(payload->>'segment') FROM frontend_demo_records
    WHERE collection='vehicles' AND canonical_id=v.id AND length(payload->>'segment')<=120 ORDER BY ordinal,source_key LIMIT 1
  ) ELSE v.discipline END AS discipline,${image('v','vehicle_id')} AS "assetId",${image('m','manufacturer_id')} AS "logoId",
  ${years} AS years, ARRAY(SELECT g.name FROM vehicle_generations g WHERE g.vehicle_id=v.id ORDER BY g.production_start NULLS LAST,g.name) AS generations,
  v.profile,v.technical_specs AS specifications,m.published_at IS NOT NULL AND m.archived_at IS NULL AS "manufacturerPublished",
  m.archived_at IS NOT NULL AS "manufacturerArchived",
  1 AS models,counts.*,
  ${documents ? modelDocuments("v.id") : "NULL::integer"} AS "documentCount"
  FROM vehicles v JOIN manufacturers m ON m.id=v.manufacturer_id
  CROSS JOIN LATERAL (SELECT (v.profile->>'assetId')::uuid AS v_image,(m.profile->>'assetId')::uuid AS m_image) a_primary
  CROSS JOIN LATERAL (SELECT count(w.id)::int AS variants,count(l.id)::int AS listings,
    count(l.id) FILTER(WHERE ${visibleListing})::int AS "activeListings"
    FROM vehicle_variants w LEFT JOIN vehicle_listings l ON l.variant_id=w.id AND ($1 OR NOT l.is_demo)
    WHERE w.vehicle_id=v.id AND ($1 OR NOT w.is_demo)) counts
  WHERE ($1 OR NOT(v.is_demo OR m.is_demo))`;

const childFrom = `FROM vehicle_variants w JOIN vehicles v ON v.id=w.vehicle_id JOIN manufacturers m ON m.id=v.manufacturer_id
  LEFT JOIN vehicle_model_years y ON y.vehicle_id=v.id AND y.model_year=w.model_year
  LEFT JOIN vehicle_generations g ON g.id=y.generation_id
  LEFT JOIN vehicle_listings l ON l.variant_id=w.id AND ($1 OR NOT l.is_demo)
  LEFT JOIN business_locations loc ON loc.id=l.location_id
  CROSS JOIN LATERAL (SELECT (v.profile->>'assetId')::uuid AS v_image,(m.profile->>'assetId')::uuid AS m_image,w.asset_id AS w_image) a_primary`;
const childCommon = `v.id AS "modelId",v.model,m.id AS "manufacturerId",m.name AS manufacturer,v.universe,v.discipline,
  g.name AS generation,w.model_year AS "modelYear",w.code,w.label,
  COALESCE(${image('w','variant_id')},${image('v','vehicle_id')}) AS "assetId",${image('m','manufacturer_id')} AS "logoId"`;
const configStatus = `COALESCE(w.publication_state,CASE WHEN ${visibleModel} THEN 'published' ELSE 'draft' END)`;
const listingStatus = `COALESCE(l.publication_state,CASE WHEN ${visibleVariant} THEN 'published' ELSE 'draft' END)`;
const configRows = `SELECT w.id,${childCommon},${configStatus} AS status,(${visibleModel}) AS "parentPublished",
  CASE WHEN m.is_demo THEN 'manufacturers' WHEN v.is_demo THEN 'models' END AS "demoParent",
  (m.is_demo OR v.is_demo OR w.is_demo) AS "isDemo",w.revision,w.updated_at AS "updatedAt",w.publication_state IS NULL AS legacy,
  w.specifications,v.technical_specs AS "inheritedSpecifications",${years} AS years,
  l.id AS "listingId",CASE WHEN l.id IS NOT NULL THEN ${listingStatus} END AS "listingStatus",
  l.id IS NOT NULL AND (${visibleListing}) AS "activeListing",${image('v','vehicle_id')} AS "modelAssetId",
  nullif(coalesce(w.specifications->>'colour',w.specifications->>'culoare',fixture.variant->>'colour'),'') AS colour,
  fixture.variant->>'image' AS "demoImage"
  ${childFrom} LEFT JOIN LATERAL (
    SELECT payload->'variant' AS variant FROM frontend_demo_records
    WHERE $1 AND w.is_demo AND collection='vehicle-variants' AND canonical_id=w.id
    ORDER BY ordinal,source_key LIMIT 1
  ) fixture ON true WHERE ($1 OR NOT(m.is_demo OR v.is_demo OR w.is_demo)) AND $2::boolean IS NOT NULL`;
const listingRows = `SELECT l.id,${childCommon},w.id AS "variantId",${listingStatus} AS status,(${visibleVariant}) AS "parentPublished",
  (m.is_demo OR v.is_demo OR w.is_demo OR l.is_demo) AS "isDemo",l.revision,l.updated_at AS "updatedAt",l.publication_state IS NULL AS legacy,
  l.commercial_reference AS reference,l.sale_mode AS "saleMode",l.amount_minor::text AS "amountMinor",l.currency,
  l.price_visibility AS "priceVisibility",l.location_id AS "locationId",loc.name AS location,l.availability,
  l.availability_at AS "availabilityAt",to_char(l.valid_until,'YYYY-MM-DD') AS "validUntil",coalesce(l.conditions,'') AS conditions,
  l.vehicle_condition AS "vehicleCondition",coalesce(l.public_title,'') AS "publicTitle",
  coalesce(l.public_description,'') AS "publicDescription",coalesce(l.availability_evidence,'') AS "availabilityEvidence",(${visibleListing}) AS active,
  array_remove(ARRAY[
    CASE WHEN m.is_demo OR v.is_demo OR w.is_demo OR l.is_demo THEN 'demo' END,
    CASE WHEN NOT(${visibleVariant}) THEN 'configuration' END,
    CASE WHEN l.publication_state='archived' THEN 'archived' END,
    CASE WHEN l.sale_mode='direct_purchase' THEN 'legacy_sale_mode' END,
    CASE WHEN l.valid_until < (clock_timestamp() AT TIME ZONE 'Europe/Bucharest')::date THEN 'expired' END
  ],NULL) AS blocking,
  CASE WHEN $2 THEN (SELECT count(*)::int FROM commercial_offers o WHERE o.listing_id=l.id) ELSE 0 END AS "quotationCount",
  CASE WHEN $2 THEN (SELECT count(*)::int FROM commercial_offers o WHERE o.listing_id=l.id AND o.status IN ('draft','issued')) ELSE 0 END AS "activeQuotationCount"
  ${childFrom} WHERE l.id IS NOT NULL AND ($1 OR NOT(m.is_demo OR v.is_demo OR w.is_demo OR l.is_demo))`;

type Filters = z.infer<typeof manufacturerFilters> | z.infer<typeof modelFilters> | z.infer<typeof configurationFilters> | z.infer<typeof listingFilters>;
export type Register = 'manufacturers'|'models'|'configurations'|'listings';
const rowsByRegister = { manufacturers:manufacturerRows,models:modelRows(true),configurations:configRows,listings:listingRows };
const totals = {
  manufacturers:`count(*)::int AS total,count(*) FILTER(WHERE status='published')::int AS published,
    count(*) FILTER(WHERE status='draft')::int AS draft,count(*) FILTER(WHERE "relationshipStatus"='active')::int AS active,
    count(*) FILTER(WHERE "relationshipStatus"='inactive')::int AS inactive,
    count(*) FILTER(WHERE "relationshipStatus"='unknown')::int AS attention,
    coalesce(sum(models),0)::int AS models`,
  models:`count(*)::int AS total,count(*) FILTER(WHERE status='published')::int AS published,
    count(*) FILTER(WHERE status='draft')::int AS draft,count(*) FILTER(WHERE "activeListings">0)::int AS listed,
    coalesce(sum(variants),0)::int AS variants`,
  configurations:`count(*)::int AS total,count(DISTINCT "modelId")::int AS models,
    count(*) FILTER(WHERE status='published' AND "parentPublished")::int AS published,
    count(*) FILTER(WHERE "activeListing")::int AS listed,count(*) FILTER(WHERE (specifications||"inheritedSpecifications") - 'colour' - 'culoare'='{}'::jsonb)::int AS incomplete`,
  listings:`count(*)::int AS total,count(*) FILTER(WHERE active)::int AS active,count(*) FILTER(WHERE status='draft')::int AS draft,
    count(*) FILTER(WHERE "availabilityAt" IS NOT NULL AND availability IS NOT NULL)::int AS confirmed,
    count(*) FILTER(WHERE cardinality(blocking)>0 OR availability IS NULL)::int AS attention`,
};
const identityName = { manufacturers:"concat_ws(' ',name,\"officialName\",slug)",models:"concat_ws(' ',name,manufacturer,slug)",
  configurations:"concat_ws(' ',model,manufacturer,label,code)",listings:"concat_ws(' ',model,manufacturer,label,code,reference)" };
const ordering = { name:'name COLLATE "C"',manufacturer:'manufacturer COLLATE "C",name COLLATE "C"',updated:'"updatedAt" DESC NULLS LAST',
  year:'years[array_length(years,1)] DESC NULLS LAST' };
const manufacturerOrdering={name:ordering.name,updated:ordering.updated,models:'models DESC',listings:'"activeListings" DESC'};
const childOrdering = { name:'model COLLATE "C",label COLLATE "C"',manufacturer:'manufacturer COLLATE "C",model COLLATE "C"',
  updated:'"updatedAt" DESC NULLS LAST',year:'"modelYear" DESC' };

export async function showroomPage(db:Database,register:Register,filters:Filters,demo:boolean,privateAccess:boolean) {
  const values:unknown[]=[demo&&filters.scope!=='operational',privateAccess];
  const sqlFilters:string[]=[];
  function add(expression:string,value:unknown) {
    if (value===undefined || value==='') return;
    values.push(value);
    sqlFilters.push(expression.replaceAll('@','$'+values.length));
  }
  const manufacturer=register==='manufacturers', models=register==='models', config=register==='configurations';
  const identity=config?`concat_ws(' ',${identityName.configurations},colour)`:identityName[register];
  add(`strpos(lower(${identity}),lower(@))>0`,filters.q);
  add(manufacturer?'@ = ANY(universes)':'universe=@',filters.universe);
  add('status=@',filters.status);
  add(config?'("listingId" IS NOT NULL)=(@=\'yes\')':'(listings>0)=(@=\'yes\')',register==='listings'?undefined:filters.listings);
  if ('relationship' in filters) add('"relationshipStatus"=@',filters.relationship);
  if ('country' in filters) add("lower(country)=lower(@)",filters.country);
  if ('models' in filters) add("(models>0)=(@='yes')",filters.models);
  if ('manufacturerId' in filters) add('"manufacturerId"=@',filters.manufacturerId);
  if ('modelId' in filters) add('"modelId"=@',filters.modelId);
  // Imported models use discipline for the type. Demo models keep the riding segment separately.
  if ('vehicleType' in filters) add(`universe='atv-ssv' AND
    CASE WHEN lower(btrim(discipline)) IN ('atv','ssv','utv') THEN lower(btrim(discipline))
      WHEN "isDemo" THEN (SELECT lower(btrim(payload->>'typeId')) FROM frontend_demo_records
        WHERE collection='vehicles' AND canonical_id=source.id ORDER BY ordinal,source_key LIMIT 1)
    END = @`,filters.vehicleType);
  if ('excludeDiscipline' in filters) add("strpos(lower(coalesce(discipline,'')),lower(@))=0",filters.excludeDiscipline);
  if ('generation' in filters) add(models?'EXISTS(SELECT 1 FROM unnest(generations) g WHERE strpos(lower(g),lower(@))>0)':
    'strpos(lower(coalesce(generation,\'\')),lower(@))>0',filters.generation);
  if ('year' in filters && filters.year && filters.year!=='all') add(models?'@::smallint=ANY(years)':'"modelYear"=@::smallint',filters.year);
  if (filters.scope==='demo') sqlFilters.push('"isDemo"');
  if ('variantId' in filters) add('"variantId"=@',filters.variantId);
  if ('saleMode' in filters) add('"saleMode"=@',filters.saleMode);
  if ('currency' in filters) add('currency=@',filters.currency);
  if ('locationId' in filters) add('"locationId"=@',filters.locationId);
  if ('availability' in filters) add("coalesce(availability,'unknown')=@",filters.availability);
  if ('attention' in filters) add("(cardinality(blocking)>0 OR availability IS NULL)=(@='yes')",filters.attention);

  // Offer alternatives from the full result set before applying the selected discipline.
  const disciplineScope=sqlFilters.join(' AND ');
  if ('discipline' in filters) add(models
    ? "lower(btrim(discipline))=lower(btrim(@))"
    : "strpos(lower(coalesce(discipline,'')),lower(@))>0",filters.discipline);

  const sort=filters.sort??'name';
  const order=(manufacturer
    ? manufacturerOrdering[sort as keyof typeof manufacturerOrdering]
    : (models?ordering:childOrdering)[sort as keyof typeof ordering])+',id';
  const {limit,offset}=filters;
  const where=sqlFilters.length?'WHERE '+sqlFilters.join(' AND '):'';
  const {rows:[data]}=await db.pool.query(`WITH source AS MATERIALIZED (${models?modelRows(false):rowsByRegister[register]}),
    filtered AS (SELECT * FROM source ${where}),
    records AS (SELECT * FROM filtered ORDER BY ${order} LIMIT $${values.length+1} OFFSET $${values.length+2})
    SELECT (SELECT to_jsonb(s) FROM (SELECT ${totals[register]} FROM filtered) s)${models?`
      || jsonb_build_object('disciplines',ARRAY(
        SELECT min(btrim(discipline) COLLATE "C") FROM source
        WHERE nullif(btrim(discipline),'') IS NOT NULL${disciplineScope?' AND '+disciplineScope:''}
        GROUP BY lower(btrim(discipline)) ORDER BY lower(btrim(discipline))),
        'generations',ARRAY(SELECT DISTINCT g.name FROM source CROSS JOIN LATERAL unnest(generations) AS g(name)
        ${filters.scope==='demo'?'WHERE "isDemo"':''} ORDER BY g.name))`:''} AS summary,
      (SELECT count(*)::int FROM filtered) AS total,
      coalesce((SELECT jsonb_agg(to_jsonb(records)${models?` || jsonb_build_object('documentCount',${modelDocuments('records.id')},'demoImage',
        CASE WHEN $1 AND "isDemo" AND "assetId" IS NULL THEN (
          SELECT payload #>> '{gallery,0}' FROM frontend_demo_records
          WHERE collection='vehicles' AND canonical_id=records.id ORDER BY ordinal,source_key LIMIT 1
        ) END)`:''} ORDER BY ${order}) FROM records),'[]') AS items`,[...values,limit,offset]);
  // Internal projection fields are only consumed by getShowroomRecord and mutations.
  const {items,total,summary}=data;
  return { items:items.map((row:QueryResultRow)=>publicRow(register,row)),total,summary,limit,offset,hasMore:offset+limit<total };
}

const optionSources={
  manufacturers:`SELECT m.id,coalesce(nullif(m.profile->>'displayName',''),m.name) AS label,
    concat_ws(' ',m.name,m.profile->>'displayName',m.slug) AS search,m.is_demo AS "isDemo",
    m.archived_at IS NOT NULL AS archived,false AS listed FROM manufacturers m`,
  models:`SELECT v.id,concat_ws(' · ',m.name,v.model,v.universe) AS label,
    concat_ws(' ',v.model,v.slug,m.name,v.universe) AS search,(m.is_demo OR v.is_demo) AS "isDemo",
    (m.archived_at IS NOT NULL OR v.archived_at IS NOT NULL) AS archived,false AS listed
    FROM vehicles v JOIN manufacturers m ON m.id=v.manufacturer_id`,
  configurations:`SELECT w.id,concat_ws(' · ',m.name,v.model,w.label,w.code,w.model_year) AS label,
    concat_ws(' ',m.name,v.model,w.label,w.code,w.model_year) AS search,(m.is_demo OR v.is_demo OR w.is_demo) AS "isDemo",
    (m.archived_at IS NOT NULL OR v.archived_at IS NOT NULL OR w.publication_state='archived') AS archived,
    EXISTS(SELECT 1 FROM vehicle_listings l WHERE l.variant_id=w.id) AS listed
    FROM vehicle_variants w JOIN vehicles v ON v.id=w.vehicle_id JOIN manufacturers m ON m.id=v.manufacturer_id`,
} as const;

export async function showroomOptions(db:Database,kind:z.infer<typeof showroomOptionKind>,
    {q,scope,usage,selectedId,limit,offset}:z.infer<typeof showroomOptionQuery>,demo:boolean) {
  const allowDemoAssociation=demo&&kind==='models'&&usage==='configuration';
  const manufacturerLogos=kind==='manufacturers'?`,
    (SELECT a.id FROM manufacturers m
      JOIN showroom_assets a ON a.id=(m.profile->>'assetId')::uuid AND a.manufacturer_id=m.id
      WHERE m.id=entry.id AND a.kind='logo' AND a.completed_at IS NOT NULL AND a.archived_at IS NULL) AS "logoId",
    CASE WHEN $1 AND entry."isDemo" THEN (SELECT payload->>'logo' FROM frontend_demo_records
      WHERE collection='manufacturers' AND canonical_id=entry.id ORDER BY ordinal,source_key LIMIT 1) END AS "demoLogo"`:'';
  const {rows:[data]}=await db.pool.query(`WITH source AS (
      SELECT id,label,search,"isDemo",CASE WHEN $4='browse' THEN NULL
        ${allowDemoAssociation?'':`WHEN "isDemo" THEN 'demo'`} WHEN archived THEN 'archived'
        WHEN $4='listing' AND listed THEN 'listing_exists' END AS reason
      FROM (${optionSources[kind]}) options WHERE ($1 OR NOT "isDemo")
    ), matches AS (
      SELECT id,label,"isDemo",reason FROM source
      WHERE ($2='all' OR "isDemo"=($2='demo')) AND strpos(lower(search),lower($3))>0
      ORDER BY (reason IS NOT NULL),label COLLATE "C",id LIMIT $6 OFFSET $7
    ) SELECT
      coalesce((SELECT jsonb_agg(to_jsonb(projected) ORDER BY (reason IS NOT NULL),label COLLATE "C",id) FROM (SELECT entry.*${manufacturerLogos} FROM matches entry) projected),'[]') AS items,
      (SELECT to_jsonb(s) FROM (SELECT entry.id,entry.label,entry."isDemo",entry.reason${manufacturerLogos} FROM source entry WHERE entry.id=$5) s) AS selected`,
    [demo,scope??'all',q??'',usage,selectedId??null,limit+1,offset]);
  const withLogo=(row:QueryResultRow)=>{
    const {logoId,demoLogo,...entry}=row;
    return {...entry,logoId:logoId??undefined,demoLogo:demoImage.safeParse(demoLogo).data};
  };
  return {items:data.items.slice(0,limit).map(withLogo),selected:data.selected?withLogo(data.selected):null,
    limit,offset,hasMore:data.items.length>limit};
}

export async function getShowroomRecord(db:Database,register:Register,id:string,demo:boolean,privateAccess:boolean) {
  const {rows:[record]}=await db.pool.query(`SELECT * FROM (${rowsByRegister[register]}) records WHERE id=$3`,[demo,privateAccess,id]);
  if (!record) throw new NotFoundException('Showroom record not found');
  return record;
}

export function publicRow(register:Register,row:QueryResultRow) {
  if (register==='manufacturers') {
    const { relationship,profile,officialName,configuredUniverses,slugLocked,...entry }=row;
    void relationship;void profile;void officialName;void configuredUniverses;void slugLocked;
    return entry;
  }
  if (register==='models') {
    const { profile,specifications,manufacturerPublished,manufacturerArchived,slugLocked,demoImage:preview,...entry }=row;
    void profile;void specifications;void manufacturerPublished;void manufacturerArchived;void slugLocked;
    return { ...entry,demoImage:demoImage.safeParse(preview).data };
  }
  if (register==='configurations') {
    const {activeListing,years,demoImage:preview,...entry}=row;
    void activeListing;void years;
    const blocking=[...(row.isDemo?['demo']:[]),...(row.status==='archived'?['archived']:[]),...(!row.parentPublished?['model']:[])];
    return {...entry,demoImage:demoImage.safeParse(preview).data,specificationDefinitions:vehicleSpecifications[row.universe as VehicleUniverse],readiness:{eligible:!blocking.length,blocking}};
  }
  return {...row,ready:row.blocking.length===0,attention:row.blocking.length>0||row.availability===null};
}
