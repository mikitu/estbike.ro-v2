import { NotFoundException } from '@nestjs/common';
import type { QueryResultRow } from 'pg';
import type { z } from 'zod';
import type { Database } from '../../core/database';
import type { configurationFilters, listingFilters, manufacturerFilters, modelFilters } from './showroom-contract';

// Legacy children inherit public visibility. New children have their own lifecycle.
export const visibleModel = 'm.published_at IS NOT NULL AND m.archived_at IS NULL AND v.published_at IS NOT NULL AND v.archived_at IS NULL';
export const visibleVariant = '('+visibleModel+") AND (w.publication_state IS NULL OR w.publication_state='published')";
export const visibleListing = '('+visibleVariant+") AND (l.publication_state IS NULL OR l.publication_state='published') AND (l.valid_until IS NULL OR l.valid_until >= (clock_timestamp() AT TIME ZONE 'Europe/Bucharest')::date)";
export const manufacturerState = "CASE WHEN m.archived_at IS NOT NULL THEN 'archived' WHEN m.published_at IS NOT NULL THEN 'published' ELSE 'draft' END";
export const modelState = "CASE WHEN v.archived_at IS NOT NULL THEN 'archived' WHEN v.published_at IS NOT NULL THEN 'published' ELSE 'draft' END";
const image = (owner: 'm'|'v'|'w', key: 'manufacturer_id'|'vehicle_id'|'variant_id') => `(SELECT a.id FROM showroom_assets a
  WHERE a.${key}=${owner}.id AND a.kind IN ('logo','image') AND a.completed_at IS NOT NULL
  AND a.archived_at IS NULL AND a.id=a_primary.${owner}_image LIMIT 1)`;

const manufacturerRows = `SELECT m.id,coalesce(nullif(m.profile->>'displayName',''),m.name) AS name,m.name AS "officialName",m.slug,
  m.published_at AS "publishedAt",m.updated_at AS "updatedAt",m.is_demo AS "isDemo",m.revision,${manufacturerState} AS status,
  m.universes AS "configuredUniverses",
  ARRAY(SELECT DISTINCT u FROM unnest(m.universes || ARRAY(SELECT v.universe FROM vehicles v WHERE v.manufacturer_id=m.id AND ($1 OR NOT v.is_demo))) u ORDER BY u) AS universes,
  COALESCE(m.relationship->>'status','unknown') AS "relationshipStatus",
  m.profile->>'website' AS website,${image('m','manufacturer_id')} AS "assetId",
  jsonb_build_object('description',m.description)||m.profile AS profile,
  CASE WHEN $2 THEN m.relationship ELSE NULL END AS relationship,m.slug_locked AS "slugLocked",
  counts.*, (SELECT count(*)::int FROM showroom_references d JOIN vehicle_variants w ON w.id=d.vehicle_variant_id
    JOIN vehicles v ON v.id=w.vehicle_id WHERE v.manufacturer_id=m.id AND d.kind<>'oem' AND d.active AND ($1 OR NOT(v.is_demo OR w.is_demo)))
  + (SELECT count(*)::int FROM showroom_assets d WHERE d.manufacturer_id=m.id AND d.kind='document'
    AND d.completed_at IS NOT NULL AND d.archived_at IS NULL AND d.superseded_at IS NULL
    AND ($2 OR d.visibility='public')) AS "documentCount"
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
const modelRows = `SELECT v.id,v.model AS name,v.slug,v.published_at AS "publishedAt",v.updated_at AS "updatedAt",
  (v.is_demo OR m.is_demo) AS "isDemo",v.revision,${modelState} AS status,v.slug_locked AS "slugLocked",
  m.id AS "manufacturerId",coalesce(nullif(m.profile->>'displayName',''),m.name) AS manufacturer,
  v.universe,v.discipline,${image('v','vehicle_id')} AS "assetId",${image('m','manufacturer_id')} AS "logoId",
  ${years} AS years, ARRAY(SELECT g.name FROM vehicle_generations g WHERE g.vehicle_id=v.id ORDER BY g.production_start NULLS LAST,g.name) AS generations,
  v.profile,v.technical_specs AS specifications,m.published_at IS NOT NULL AND m.archived_at IS NULL AS "manufacturerPublished",
  m.archived_at IS NOT NULL AS "manufacturerArchived",
  1 AS models,counts.*,
  (SELECT count(*)::int FROM showroom_references d JOIN vehicle_variants w ON w.id=d.vehicle_variant_id
    WHERE w.vehicle_id=v.id AND d.kind<>'oem' AND d.active AND ($1 OR NOT w.is_demo))
  + (SELECT count(*)::int FROM showroom_assets d WHERE d.vehicle_id=v.id AND d.kind='document'
    AND d.completed_at IS NOT NULL AND d.archived_at IS NULL AND d.superseded_at IS NULL
    AND ($2 OR d.visibility='public')) AS "documentCount"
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
  (m.is_demo OR v.is_demo OR w.is_demo) AS "isDemo",w.revision,w.updated_at AS "updatedAt",w.publication_state IS NULL AS legacy,
  w.specifications,l.id AS "listingId",CASE WHEN l.id IS NOT NULL THEN ${listingStatus} END AS "listingStatus",
  l.id IS NOT NULL AND (${visibleListing}) AS "activeListing",${image('v','vehicle_id')} AS "modelAssetId"
  ${childFrom} WHERE ($1 OR NOT(m.is_demo OR v.is_demo OR w.is_demo)) AND $2::boolean IS NOT NULL`;
const listingRows = `SELECT l.id,${childCommon},w.id AS "variantId",${listingStatus} AS status,(${visibleVariant}) AS "parentPublished",
  (m.is_demo OR v.is_demo OR w.is_demo OR l.is_demo) AS "isDemo",l.revision,l.updated_at AS "updatedAt",l.publication_state IS NULL AS legacy,
  l.commercial_reference AS reference,l.sale_mode AS "saleMode",l.amount_minor::text AS "amountMinor",l.currency,
  l.price_visibility AS "priceVisibility",l.location_id AS "locationId",loc.name AS location,l.availability,
  l.availability_at AS "availabilityAt",to_char(l.valid_until,'YYYY-MM-DD') AS "validUntil",coalesce(l.conditions,'') AS conditions,
  l.vehicle_condition AS "vehicleCondition",coalesce(l.public_title,'') AS "publicTitle",
  coalesce(l.public_description,'') AS "publicDescription",coalesce(l.availability_evidence,'') AS "availabilityEvidence",(${visibleListing}) AS active,
  NOT(m.is_demo OR v.is_demo OR w.is_demo OR l.is_demo) AND (${visibleVariant})
    AND (l.sale_mode<>'direct_purchase' OR coalesce(l.amount_minor>0 AND l.price_visibility='fixed',false))
    AND (l.valid_until IS NULL OR l.valid_until >= (clock_timestamp() AT TIME ZONE 'Europe/Bucharest')::date) AS ready,
  CASE WHEN $2 THEN (SELECT count(*)::int FROM commercial_offers o WHERE o.listing_id=l.id) ELSE 0 END AS "quotationCount",
  CASE WHEN $2 THEN (SELECT count(*)::int FROM commercial_offers o WHERE o.listing_id=l.id AND o.status IN ('draft','issued')) ELSE 0 END AS "activeQuotationCount"
  ${childFrom} WHERE l.id IS NOT NULL AND ($1 OR NOT(m.is_demo OR v.is_demo OR w.is_demo OR l.is_demo))`;

type Filters = z.infer<typeof manufacturerFilters> | z.infer<typeof modelFilters> | z.infer<typeof configurationFilters> | z.infer<typeof listingFilters>;
export type Register = 'manufacturers'|'models'|'configurations'|'listings';
const rowsByRegister = { manufacturers:manufacturerRows,models:modelRows,configurations:configRows,listings:listingRows };
const totals = {
  manufacturers:`count(*)::int AS total,count(*) FILTER(WHERE status='published')::int AS published,
    count(*) FILTER(WHERE status='draft')::int AS draft,count(*) FILTER(WHERE "relationshipStatus"='active')::int AS active,
    coalesce(sum(models),0)::int AS models`,
  models:`count(*)::int AS total,count(*) FILTER(WHERE status='published')::int AS published,
    count(*) FILTER(WHERE status='draft')::int AS draft,count(*) FILTER(WHERE "activeListings">0)::int AS listed,
    coalesce(sum(variants),0)::int AS variants`,
  configurations:`count(*)::int AS total,count(DISTINCT "modelId")::int AS models,
    count(*) FILTER(WHERE status='published' AND "parentPublished")::int AS published,
    count(*) FILTER(WHERE "activeListing")::int AS listed,count(*) FILTER(WHERE specifications='{}'::jsonb)::int AS incomplete`,
  listings:`count(*)::int AS total,count(*) FILTER(WHERE active)::int AS active,count(*) FILTER(WHERE status='draft')::int AS draft,
    count(*) FILTER(WHERE "availabilityAt" IS NOT NULL AND availability IS NOT NULL)::int AS confirmed,
    count(*) FILTER(WHERE NOT coalesce(ready,false) OR availability IS NULL)::int AS attention`,
};
const identityName = { manufacturers:"concat_ws(' ',name,\"officialName\",slug)",models:"concat_ws(' ',name,manufacturer,slug)",
  configurations:"concat_ws(' ',model,manufacturer,label,code)",listings:"concat_ws(' ',model,manufacturer,label,code,reference)" };
const ordering = { name:'name COLLATE "C"',manufacturer:'manufacturer COLLATE "C",name COLLATE "C"',updated:'"updatedAt" DESC NULLS LAST',
  year:'years[array_length(years,1)] DESC NULLS LAST' };
const childOrdering = { name:'model COLLATE "C",label COLLATE "C"',manufacturer:'manufacturer COLLATE "C",model COLLATE "C"',
  updated:'"updatedAt" DESC NULLS LAST',year:'"modelYear" DESC' };

export async function showroomPage(db:Database,register:Register,filters:Filters,demo:boolean,privateAccess:boolean) {
  const values:unknown[]=[demo,privateAccess];
  const sqlFilters:string[]=[];
  function add(expression:string,value:unknown) {
    if (value===undefined || value==='') return;
    values.push(value);
    sqlFilters.push(expression.replaceAll('@','$'+values.length));
  }
  const manufacturer=register==='manufacturers', models=register==='models', config=register==='configurations';
  add(`strpos(lower(${identityName[register]}),lower(@))>0`,filters.q);
  add(manufacturer?'@ = ANY(universes)':'universe=@',filters.universe);
  add('status=@',filters.status);
  add(config?'("listingId" IS NOT NULL)=(@=\'yes\')':'(listings>0)=(@=\'yes\')',register==='listings'?undefined:filters.listings);
  if ('relationship' in filters) add('"relationshipStatus"=@',filters.relationship);
  if ('models' in filters) add("(models>0)=(@='yes')",filters.models);
  if ('manufacturerId' in filters) add('"manufacturerId"=@',filters.manufacturerId);
  if ('modelId' in filters) add('"modelId"=@',filters.modelId);
  if ('discipline' in filters) add('strpos(lower(coalesce(discipline,\'\')),lower(@))>0',filters.discipline);
  if ('generation' in filters) add(models?'EXISTS(SELECT 1 FROM unnest(generations) g WHERE strpos(lower(g),lower(@))>0)':
    'strpos(lower(coalesce(generation,\'\')),lower(@))>0',filters.generation);
  if ('year' in filters && filters.year && filters.year!=='all') add(models?'@::smallint=ANY(years)':'"modelYear"=@::smallint',filters.year);
  if ('scope' in filters && filters.scope && filters.scope!=='all') add('"isDemo"=(@=\'demo\')',filters.scope);
  if ('variantId' in filters) add('"variantId"=@',filters.variantId);
  if ('saleMode' in filters) add('"saleMode"=@',filters.saleMode);
  if ('currency' in filters) add('currency=@',filters.currency);
  if ('locationId' in filters) add('"locationId"=@',filters.locationId);
  if ('availability' in filters) add("coalesce(availability,'unknown')=@",filters.availability);

  const sort='sort' in filters ? filters.sort??'name' : 'name';
  const order=(manufacturer?ordering.name:models?ordering[sort]:childOrdering[sort])+',id';
  const {limit,offset}=filters;
  const where=sqlFilters.length?'WHERE '+sqlFilters.join(' AND '):'';
  const {rows:[data]}=await db.pool.query(`WITH source AS MATERIALIZED (${rowsByRegister[register]}),
    filtered AS (SELECT * FROM source ${where}),
    records AS (SELECT * FROM filtered ORDER BY ${order} LIMIT $${values.length+1} OFFSET $${values.length+2})
    SELECT (SELECT to_jsonb(s) FROM (SELECT ${totals[register]} FROM source) s) AS summary,
      (SELECT count(*)::int FROM filtered) AS total,
      coalesce((SELECT jsonb_agg(to_jsonb(records) ORDER BY ${order}) FROM records),'[]') AS items`,[...values,limit,offset]);
  // Internal projection fields are only consumed by getShowroomRecord and mutations.
  const {items,total,summary}=data;
  return { items:items.map((row:QueryResultRow)=>publicRow(register,row)),total,summary,limit,offset,hasMore:offset+limit<total };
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
    const { profile,specifications,manufacturerPublished,manufacturerArchived,slugLocked,...entry }=row;
    void profile;void specifications;void manufacturerPublished;void manufacturerArchived;void slugLocked;
    return entry;
  }
  const {active,activeListing,...entry}=row;
  void active;void activeListing;
  return entry;
}
