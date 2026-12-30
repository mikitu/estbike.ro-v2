import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Pool, PoolClient } from 'pg';
import type { z } from 'zod';
import { Database } from '../../core/database';
import { adventureWebDemoEnabled, demoContentEnabled, developmentDemoContentEnabled, localDemoDatabaseEnabled } from '../../core/config';
import { commercialWrite } from '../audit/commercial-write';
import * as contract from './contracts';
import { publicArticleHero } from './article-media';
import { eventContentSource } from './public-events';
import { recordDestinationVerification, saveDestinationRelations, validateDestinationMedia } from './destination-record';

type Kind = z.infer<typeof contract.kind>;
type Content = z.infer<typeof contract.contentInput>;
type Filters = z.infer<typeof contract.contentQuery>;
type Row = z.infer<typeof contract.contentRow>;

const authorityProjection = `CASE WHEN authority.route_id IS NOT NULL THEN
  jsonb_build_object('institution',authority.institution,'phone',authority.phone,'website',authority.website) END`;

const contentFields = `c.id, c.kind, c.slug, c.title, c.summary, c.publication, c.featured, c.revision, c.details,
  c.is_demo AS "isDemo", c.editorial_concept AS "editorialConcept", c.updated_at AS "updatedAt", c.organiser_id AS "organiserId", o.name AS organiser,
  a.access, a.verification, a.version_id AS "versionId",
  (SELECT jsonb_build_object('id',m.id,'reference',m.reference,'alt',m.alt) FROM adventure_media m
    WHERE m.content_id=c.id AND m.role='hero' AND m.detached_at IS NULL) AS hero,
  ARRAY(SELECT universe FROM adventure_universes WHERE content_id=c.id ORDER BY universe) AS universes,
  (SELECT count(*)::int FROM adventure_links l JOIN adventure_content target ON target.id=l.source_id
   WHERE l.target_id=c.id AND l.role='destination' AND l.source_kind='route' AND (NOT target.is_demo OR $1)) AS "routeCount",
  (SELECT count(*)::int FROM adventure_links l JOIN adventure_content target ON target.id=l.source_id
   WHERE l.target_id=c.id AND l.role='destination' AND l.source_kind='experience' AND (NOT target.is_demo OR $1)) AS "experienceCount",
  (SELECT min(starts_at) FROM adventure_sessions WHERE experience_id=c.id
    AND status IN ('scheduled','open') AND starts_at >= now()) AS "nextSession"`;
const joins = `LEFT JOIN adventure_organisers o ON o.id=c.organiser_id LEFT JOIN adventure_route_access a ON a.id=c.id`;
export function publicPosition(demoParameter: string) {
  return `coalesce(c.details->'position', (SELECT d.details->'position'
    FROM adventure_links l JOIN adventure_web_content(${demoParameter}) d ON d.id=l.target_id
    WHERE l.source_id=c.id AND l.role='destination' AND d.details ? 'position'
    ORDER BY d.slug LIMIT 1))`;
}

const mediaAttribution = `'sourceUrl',CASE WHEN m.provenance LIKE 'https://%' THEN m.provenance END,'licenseUrl',m.license_url`;
export const publicEditorialImage = (asset: string) => `${asset}.rights='cleared' AND ${asset}.detached_at IS NULL
  AND (${asset}.mime IS NULL OR ${asset}.mime LIKE 'image/%')`;
export const publicHeroFor = (owner: string, attribution = false) => `(SELECT jsonb_build_object(
    'id',m.id,'role',m.role,'reference',m.reference,'alt',m.alt,'caption',m.caption,'credit',m.credit,'illustrative',m.illustrative
    ${attribution ? ',' + mediaAttribution : ''}) FROM adventure_media m
    WHERE m.content_id=${owner}.id AND m.role='hero' AND ${publicEditorialImage('m')})`;
export const publicHero = publicHeroFor('c');

const publicDetails = (owner: string) => `${owner}.details - ARRAY['meetingInstructions','discoveryRank','verification']`;

const publicFieldsFor = (attribution = false) => `c.id, c.kind, c.slug, c.title, c.summary, c.featured, c.blocks, ${publicDetails('c')} AS details,
  c.seo_title AS "seoTitle", c.seo_description AS "seoDescription", c.is_demo AS "isDemo", c.editorial_concept AS "editorialConcept",
  ${publicHeroFor('c',attribution)} AS hero,
  ARRAY(SELECT universe FROM adventure_universes WHERE content_id=c.id ORDER BY universe) AS universes,
  CASE WHEN NOT c.editorial_concept AND o.verified AND o.relationship='active' AND NOT o.is_demo THEN
    jsonb_build_object('name',o.name,'description',o.profile->'description','website',o.profile->'website','contact',o.profile->'publicContact')
    WHEN c.is_demo AND o.is_demo THEN jsonb_build_object('name',o.name,
      'description',CASE WHEN o.verified AND o.relationship='active' THEN o.profile->'description' END,'website',NULL,'contact',NULL) END AS organiser`;
export const publicFields = publicFieldsFor();

type Reason = z.infer<typeof contract.reviewCode>;
const reasons: Record<Reason, {title:string; message:string}> = {
  universe: { title:'Univers lipsă', message:'Adaugă cel puțin un univers.' },
  cover: { title:'Copertă cu drepturi de verificat', message:'Adaugă o fotografie de copertă cu drepturi de utilizare confirmate.' },
  destination: { title:'Destinație lipsă', message:'Asociază o destinație.' },
  activity: { title:'Activitate lipsă', message:'Configurează activitatea traseului.' },
  gpxActivity: { title:'GPX incompatibil cu activitatea', message:'Încarcă o versiune GPX pentru activitatea actuală.' },
  gpxMissing: { title:'Fișier GPX lipsă', message:'Încarcă o versiune GPX.' },
  gpxApproval: { title:'Versiune GPX neaprobată', message:'Aprobă versiunea GPX curentă.' },
  conflict: { title:'Dovezi contradictorii', message:'Rezolvă contradicțiile dintre dovezile de acces.' },
  access: { title:'Acces și restricții de verificat', message:'Înregistrează accesul permis pentru versiunea curentă și rezolvă restricțiile active.' },
  organiser: { title:'Asociere cu organizatorul de verificat', message:'Asociază un organizator verificat cu relație activă.' },
  eligibility: { title:'Eligibilitate neprecizată', message:'Completează condițiile de eligibilitate.' },
  safety: { title:'Informații de siguranță lipsă', message:'Completează condițiile de siguranță.' },
  cancellation: { title:'Condiții de anulare lipsă', message:'Completează condițiile de anulare.' },
  active: { title:'Participare inactivă', message:'Activează experiența pentru cereri de participare.' },
  contact: { title:'Contact public lipsă', message:'Adaugă o cale publică de contact pentru organizator.' },
  rights: { title:'Drepturi media neconfirmate', message:'Rezolvă drepturile de utilizare ale materialelor editoriale.' },
  expired: { title:'Dovadă de acces expirată', message:'Dovada de acces a expirat.' },
  expiry: { title:'Dovadă de acces în curs de expirare', message:'Dovada de acces expiră în următoarele 30 de zile.' },
};

// Review uses stable codes. Existing record validation and publication keep their message arrays.
const readinessIssues = (showLegacyCoverWarning: boolean, codes=false) => {
  const reason=(key:Reason)=>codes?key:reasons[key].message.replaceAll("'","''");
  return `ARRAY_REMOVE(ARRAY[
  CASE WHEN NOT EXISTS (SELECT 1 FROM adventure_universes WHERE content_id=c.id) THEN '${reason('universe')}' END,
  CASE WHEN c.kind='destination' AND NOT c.is_demo AND (${showLegacyCoverWarning} OR c.published_at IS NULL)
    AND NOT EXISTS (SELECT 1 FROM adventure_media m WHERE m.content_id=c.id AND m.role='hero' AND ${publicEditorialImage('m')})
    THEN '${reason('cover')}' END,
  CASE WHEN c.kind IN ('route','experience') AND NOT EXISTS
    (SELECT 1 FROM adventure_links l JOIN adventure_content d ON d.id=l.target_id
     WHERE l.source_id=c.id AND l.role='destination' AND (c.is_demo OR NOT d.is_demo))
    THEN '${reason('destination')}' END,
  CASE WHEN c.kind='route' AND c.details->>'activity' IS NULL THEN '${reason('activity')}' END,
  CASE WHEN c.kind='route' AND NOT c.editorial_concept AND a.version_id IS NOT NULL AND NOT a.activity_matches THEN '${reason('gpxActivity')}' END,
  CASE WHEN c.kind='route' AND NOT c.editorial_concept AND a.version_id IS NULL THEN '${reason('gpxMissing')}' END,
  CASE WHEN c.kind='route' AND NOT c.editorial_concept AND a.version_id IS NOT NULL AND a.approved_at IS NULL THEN '${reason('gpxApproval')}' END,
  CASE WHEN c.kind='route' AND NOT c.editorial_concept AND a.verification='conflicting' THEN '${reason('conflict')}' END,
  CASE WHEN c.kind='route' AND NOT c.editorial_concept AND a.access IS DISTINCT FROM 'permitted' THEN '${reason('access')}' END,
  CASE WHEN c.kind='experience' AND NOT c.editorial_concept AND NOT coalesce(o.verified AND o.relationship='active' AND (c.is_demo OR NOT o.is_demo),false)
    THEN '${reason('organiser')}' END,
  CASE WHEN c.kind='experience' AND c.details->>'mode'='participation' AND c.details->>'eligibility' IS NULL
    THEN '${reason('eligibility')}' END,
  CASE WHEN c.kind='experience' AND c.details->>'mode'='participation' AND c.details->>'safety' IS NULL
    THEN '${reason('safety')}' END,
  CASE WHEN c.kind='experience' AND c.details->>'mode'='participation' AND c.details->>'cancellation' IS NULL
    THEN '${reason('cancellation')}' END,
  CASE WHEN c.kind='experience' AND c.details->>'mode'='participation' AND c.details->>'operationalStatus' IS DISTINCT FROM 'active'
    THEN '${reason('active')}' END,
  CASE WHEN c.kind='experience' AND c.details->>'mode'='external' AND o.profile->>'website' IS NULL AND o.profile->>'publicContact' IS NULL
    THEN '${reason('contact')}' END,
  CASE WHEN EXISTS(SELECT 1 FROM adventure_media m WHERE m.content_id=c.id AND m.role IN ('hero','gallery','video') AND m.rights<>'cleared' AND m.detached_at IS NULL)
    THEN '${reason('rights')}' END
], NULL)`;
};
const issueSelect = readinessIssues(true);
export const upcomingSession = `c.kind='experience' AND NOT c.editorial_concept AND c.publication<>'archived'
  AND s.starts_at>now() AND s.status IN ('scheduled','open')`;
const queues = {
  published: "publication='published' AND cardinality(issues)>0",
  attention: 'cardinality(issues)>0',
  verification: "kind='route' AND NOT editorial_concept AND (access IS DISTINCT FROM 'permitted' OR verification IS DISTINCT FROM 'verified')",
  expiry: "kind='route' AND expires_at <= now()+interval '30 days'",
  incomplete: "kind='experience' AND cardinality(issues)>0",
};
const dashboardHero = `(SELECT jsonb_build_object('id',m.id,'reference',m.reference,'alt',m.alt)
  FROM adventure_media m WHERE m.content_id=c.id AND m.role='hero' AND m.rights='cleared' AND m.detached_at IS NULL)`;
const reviewFields = (issues=issueSelect) => `c.id,c.kind,c.title,c.publication,c.editorial_concept,a.access,a.verification,a.expires_at,${issues} AS issues`;

export const guideProjection = `jsonb_build_object('id',a.id,'slug',a.slug,'title',r.document->>'title',
  'summary',r.document->>'summary','minutes',r.minutes,'hero',${publicArticleHero})`;
export const publishedGuideJoin = `JOIN adventure_articles a ON a.id=g.article_id
  JOIN adventure_article_revisions r ON r.article_id=a.id AND r.number=a.published_revision`;
export const eligibleRouteVersion = `NOT c.is_demo AND NOT c.editorial_concept
  AND a.approved_at IS NOT NULL AND a.access='permitted' AND a.verification='verified'`;

const destinationLinks = `CASE WHEN c.kind='destination' THEN (
  SELECT jsonb_build_object(
    'routes',coalesce(jsonb_agg(item ORDER BY title,id) FILTER (WHERE kind='route'),'[]'),
    'experiences',coalesce(jsonb_agg(item ORDER BY title,id) FILTER (WHERE kind='experience'),'[]'),
    'collections',coalesce(jsonb_agg(item ORDER BY title,id) FILTER (WHERE kind='season'),'[]'),
    'destinations',coalesce(jsonb_agg(item ORDER BY title,id) FILTER (WHERE kind='destination'),'[]')
  )
  FROM (
    SELECT t.id,t.kind,t.title,jsonb_build_object(
      'id',t.id,'kind',t.kind,'slug',t.slug,'title',t.title,'summary',t.summary,'details',${publicDetails('t')},
      'position',CASE WHEN t.kind='route' THEN coalesce(t.details->'position',t.details->'start') ELSE t.details->'position' END,
      'universes',ARRAY(SELECT u.universe FROM adventure_universes u WHERE u.content_id=t.id ORDER BY u.universe),
      'disciplines',coalesce((SELECT jsonb_agg(jsonb_build_object('universe',d.universe,'discipline',d.discipline) ORDER BY d.universe,d.discipline)
        FROM adventure_disciplines d WHERE d.content_id=t.id),'[]'),
      'geometry',CASE WHEN NOT t.editorial_concept AND ra.approved_at IS NOT NULL
        AND ra.access='permitted' AND ra.verification='verified' THEN rv.geometry END,
      'hero',${publicHeroFor('t',true)},'isDemo',t.is_demo,'editorialConcept',t.editorial_concept
    ) AS item
    FROM (
      SELECT l.source_id AS id FROM adventure_links l WHERE l.target_id=c.id
        AND (l.source_kind IN ('route','experience') AND l.role='destination'
          OR l.source_kind IN ('season','destination') AND l.role='related')
      UNION
      SELECT l.target_id FROM adventure_links l WHERE l.source_id=c.id AND l.target_kind IN ('season','destination') AND l.role='related'
    ) related
    JOIN adventure_discovery_content(false) t ON t.id=related.id
    LEFT JOIN adventure_route_access ra ON ra.id=t.id
    LEFT JOIN adventure_route_versions rv ON rv.id=ra.version_id
  ) linked
) END`;

export async function paged<T>(db: Pool, sql: string, parameters: unknown[], filters: { limit: number; offset: number }, order: string) {
  const index = parameters.length;
  const { rows: [result] } = await db.query<{ items: T[]; total: number }>(`
    WITH filtered AS (${sql}), selected AS (
      SELECT * FROM filtered ORDER BY ${order}, id LIMIT $${index + 1} OFFSET $${index + 2}
    )
    SELECT coalesce((SELECT jsonb_agg(to_jsonb(selected) ORDER BY ${order}, id) FROM selected), '[]') AS items,
      (SELECT count(*)::int FROM filtered) AS total`, [...parameters, filters.limit, filters.offset]);
  return { ...result, limit: filters.limit, offset: filters.offset, hasMore: filters.offset + result.items.length < result.total };
}

export async function lockContent(db: PoolClient, id: string, expectedKind?: Kind) {
  const { rows: [row] } = await db.query<{ kind: Kind; publication: z.infer<typeof contract.publication>; revision: number; is_demo: boolean;
    editorial_concept: boolean; details:{verification?:z.infer<typeof contract.destinationDetails>['verification']} }>(
    'SELECT kind, publication, revision, is_demo, editorial_concept, details FROM adventure_content WHERE id=$1 FOR NO KEY UPDATE', [id]);
  if (!row || (expectedKind && row.kind !== expectedKind) || (row.is_demo && !developmentDemoContentEnabled())) throw new NotFoundException();
  return row;
}
export function checkRevision(expected: number | undefined, actual: number) {
  if (expected !== actual) throw new ConflictException('Fișa a fost modificată. Reîncarcă înainte de salvare.');
}

@Injectable()
export class AdventureContent {
  constructor(private readonly db: Database) {}

  list(kind: z.infer<typeof contract.publicKind>, filters: Filters, publicOnly = false) {
    const order = { title: 'title', featured: 'featured DESC,title', updated: '"updatedAt" DESC' }[filters.sort];
    const source = publicOnly ? 'adventure_web_content($1)' : 'adventure_content';
    const projection = publicOnly ? `${publicFields}, ${publicPosition("$1")} AS position, c.updated_at AS "updatedAt"` : contentFields;
    return paged<Row>(this.db.pool, `SELECT ${projection} FROM ${source} c ${joins}
      WHERE (NOT c.is_demo OR $1) AND c.kind=$2 AND ($3::text IS NULL OR c.publication=$3)
      AND ($4::text IS NULL OR EXISTS(SELECT 1 FROM adventure_universes WHERE content_id=c.id AND universe=$4))
      AND ($5::text IS NULL OR strpos(lower(c.title || ' ' || c.slug || ' ' || coalesce(c.details->>'region','')),lower($5))>0)
      AND ($6::boolean IS NULL OR c.featured=$6) AND ($7::boolean IS NULL OR c.is_demo=$7)`,
    [publicOnly ? adventureWebDemoEnabled() : demoContentEnabled(), kind, filters.publication ?? null, filters.universe ?? null, filters.q ?? null,
      filters.featured === undefined ? null : filters.featured === 'true', filters.demo ?? null], filters, order);
  }

  browse(filters: z.infer<typeof contract.browseQuery>) {
    const order = { title: 'title', featured: 'featured DESC,title', updated: '"updatedAt" DESC' }[filters.sort];
    const source = filters.includeConcepts ? 'adventure_discovery_content($8)' : 'adventure_web_content($8)';
    return paged<z.infer<typeof contract.publicContentRow>>(this.db.pool, `SELECT ${publicFields},${publicPosition("$8")} AS position,c.updated_at AS "updatedAt"
      FROM ${source} c ${joins} WHERE ($1::text IS NULL OR c.kind=$1)
      AND ($2::text IS NULL OR EXISTS (SELECT 1 FROM adventure_universes WHERE content_id=c.id AND universe=$2))
      AND ($3::text IS NULL OR strpos(lower(concat_ws(' ',c.title,c.summary,c.slug,c.details->>'region')),lower($3))>0)
      AND ($4::text IS NULL OR lower(c.details->>'activity')=lower($4))
      AND ($5::text IS NULL OR lower(c.details->>'region')=lower($5)
        OR EXISTS (SELECT 1 FROM adventure_links l JOIN adventure_web_content($8) d ON d.id=l.target_id
          WHERE l.source_id=c.id AND l.role='destination' AND lower(d.details->>'region')=lower($5)))
      AND ($6::text IS NULL OR lower(c.details->>'difficulty')=lower($6))
      AND ($7::boolean IS NULL OR c.featured=$7) AND ($1 IS NOT NULL OR c.kind<>'season')
      AND ($9::text IS NULL OR c.details->>'category'=$9)
      AND ($10::text IS NULL OR EXISTS (SELECT 1 FROM adventure_links l JOIN adventure_web_content($8) season ON season.id=l.source_id
        WHERE l.target_id=c.id AND season.kind='season' AND season.slug=$10))
      AND ($11::text IS NULL OR EXISTS (SELECT 1 FROM adventure_disciplines d WHERE d.content_id=c.id AND d.discipline=$11
        AND ($2::text IS NULL OR d.universe=$2)))
      AND ($12::text IS NULL OR EXISTS (SELECT 1 FROM adventure_links l JOIN adventure_web_content($8) d ON d.id=l.target_id
        WHERE l.source_id=c.id AND l.role='destination' AND d.slug=$12))`,
    [filters.kind ?? null, filters.universe ?? null, filters.q ?? null, filters.activity ?? null,
      filters.region ?? null, filters.difficulty ?? null, filters.featured === undefined ? null : filters.featured === 'true',
      adventureWebDemoEnabled(), filters.category ?? null, filters.season ?? null, filters.discipline ?? null, filters.destination ?? null],filters,order);
  }

  collections(filters: z.infer<typeof contract.collectionQuery>) {
    return paged<z.infer<typeof contract.collectionRow>>(this.db.pool,`SELECT id,slug,title FROM adventure_public_content
      WHERE kind='season' AND ($1::text IS NULL OR strpos(lower(concat_ws(' ',title,slug)),lower($1))>0)`,
    [filters.q ?? null],filters,'title');
  }

  async get(id: string) {
    const { rows: [row] } = await this.db.pool.query<z.infer<typeof contract.staffContentDetail>>(`
      SELECT ${contentFields}, ${authorityProjection} AS "accessAuthority", c.blocks, c.seo_title AS "seoTitle", c.seo_description AS "seoDescription",
        ${issueSelect} AS issues,
        coalesce((SELECT jsonb_agg(jsonb_build_object('id', l.target_id, 'title', t.title, 'kind', t.kind, 'role', l.role)
          ORDER BY t.title) FROM adventure_links l JOIN adventure_content t ON t.id=l.target_id WHERE l.source_id=c.id AND t.kind IN ('destination','route','experience') AND ($1 OR NOT t.is_demo)), '[]') AS links,
        coalesce((SELECT jsonb_agg(jsonb_build_object('id', l.source_id, 'title', t.title, 'kind', t.kind, 'role', l.role,'isDemo',t.is_demo)
          ORDER BY t.title) FROM adventure_links l JOIN adventure_content t ON t.id=l.source_id WHERE l.target_id=c.id AND t.kind IN ('destination','route','experience') AND ($1 OR NOT t.is_demo)), '[]') AS "linkedFrom",
        coalesce((SELECT jsonb_agg(jsonb_build_object('id',t.id,'slug',t.slug,'title',t.title) ORDER BY t.title,t.id)
          FROM adventure_links l JOIN adventure_content t ON t.id=l.source_id AND t.kind='season' AND NOT t.is_demo
          WHERE c.kind='destination' AND l.target_id=c.id AND l.role='related'),'[]') AS collections,
        coalesce((SELECT jsonb_agg(jsonb_build_object('revision',v.content_revision,'status',v.status,'verifiedOn',v.verified_on,
          'notes',v.notes,'actor',s.display_name,'recordedAt',v.recorded_at) ORDER BY v.content_revision DESC)
          FROM (SELECT * FROM adventure_destination_verifications WHERE destination_id=c.id ORDER BY content_revision DESC LIMIT 50) v
          JOIN staff_accounts s ON s.id=v.recorded_by),'[]') AS "destinationVerifications",
        coalesce((SELECT jsonb_agg(jsonb_build_object('universe', d.universe, 'discipline', d.discipline))
          FROM adventure_disciplines d WHERE d.content_id=c.id), '[]') AS disciplines,
        coalesce((SELECT jsonb_agg(jsonb_build_object('id',a.id,'slug',a.slug,'title',r.document->>'title') ORDER BY g.position)
          FROM adventure_content_guides g ${publishedGuideJoin} WHERE g.content_id=c.id AND ($3 OR NOT a.is_demo)), '[]') AS guides,
        ARRAY(SELECT tip_id FROM adventure_content_tips WHERE content_id=c.id ORDER BY position) AS "dailyTipIds",
        coalesce((SELECT jsonb_agg(jsonb_build_object('id',t.id,'headline',p.headline,'content',p.content) ORDER BY p.headline)
          FROM adventure_daily_tips t JOIN adventure_daily_tip_publications p ON p.tip_id=t.id AND p.version=t.published_version
          WHERE c.kind='experience' AND t.withdrawn_at IS NULL
          AND coalesce(t.scheduled_for::timestamp AT TIME ZONE 'Europe/Bucharest',t.first_published_at)<=statement_timestamp()
          AND EXISTS(SELECT 1 FROM adventure_universes u WHERE u.content_id=c.id AND u.universe=p.universe)), '[]') AS "availableTips",
        ARRAY(SELECT organiser_id FROM adventure_supporting_organisers WHERE experience_id=c.id) AS "supportingOrganisers",
        coalesce((SELECT jsonb_agg(jsonb_build_object('id',m.id,'role',m.role,'rights',m.rights,'reference',m.reference,
          'caption',m.caption,'alt',m.alt,'credit',m.credit,'illustrative',m.illustrative,'provenance',m.provenance,
          'licenseUrl',m.license_url,'detached',m.detached_at IS NOT NULL,'position',m.position) ORDER BY m.position,m.id)
          FROM adventure_media m WHERE m.content_id=c.id AND m.role <> 'gpx'), '[]') AS media,
        coalesce((SELECT jsonb_agg(jsonb_build_object('id',v.id,'version',v.version_number,'geometry',CASE WHEN v.id=a.version_id THEN v.geometry END,
          'source',v.source_reference,'approvedAt',v.approved_at,'mediaId',v.gpx_media_id) ORDER BY v.version_number DESC)
          FROM adventure_route_versions v WHERE v.route_id=c.id), '[]') AS versions,
        coalesce((SELECT jsonb_agg(to_jsonb(v) ORDER BY v.verified_at DESC) FROM adventure_route_verifications v WHERE v.route_id=c.id), '[]') AS verifications,
        coalesce((SELECT jsonb_agg(to_jsonb(r) ORDER BY r.id) FROM adventure_route_restrictions r WHERE r.route_id=c.id), '[]') AS restrictions,
        coalesce((SELECT jsonb_agg(jsonb_build_object('action',action,'actor',s.display_name,'at',recorded_at) ORDER BY recorded_at DESC)
          FROM (SELECT action,actor_id,recorded_at FROM audit_events WHERE resource_id=c.id::text ORDER BY recorded_at DESC LIMIT 50) history
          JOIN staff_accounts s ON s.id=history.actor_id), '[]') AS history
      FROM adventure_content c ${joins} LEFT JOIN adventure_route_access_authorities authority ON authority.route_id=c.id
      WHERE (NOT c.is_demo OR $1) AND c.id=$2`, [demoContentEnabled(), id, localDemoDatabaseEnabled()]);
    if (!row) throw new NotFoundException();
    const relations = row.kind==='destination' ? {
      routeIds:row.linkedFrom.filter(link => link.kind==='route' && link.role==='destination' && !link.isDemo).map(link => link.id),
      experienceIds:row.linkedFrom.filter(link => link.kind==='experience' && link.role==='destination' && !link.isDemo).map(link => link.id),
      collectionIds:row.collections?.map(collection => collection.id) ?? [],
    } : {};
    return { ...row, ...relations, recommendations: await this.recommendations(id, false) };
  }

  async publicDetail(kind: z.infer<typeof contract.publicKind>, slug: string, eventPreview = false, includeConcepts = false) {
    let row = await this.publicRow(kind, slug, eventPreview, includeConcepts);
    if (!row && !eventPreview && (kind === 'destination' || kind === 'route') && localDemoDatabaseEnabled()) {
      row = await this.publicRow(kind, slug, true);
    }
    if (!row) throw new NotFoundException();
    return { ...row, recommendations: await this.recommendations(row.id, true) };
  }

  async disciplines() {
    const {rows}=await this.db.pool.query(`SELECT universe,discipline,bool_and(is_demo) AS "demoOnly" FROM (
      SELECT universe,discipline,false AS is_demo FROM adventure_discovery_disciplines
      UNION ALL SELECT universe,discipline,is_demo FROM vehicles WHERE discipline IS NOT NULL AND (NOT is_demo OR $1)
    ) options GROUP BY universe,discipline ORDER BY universe,discipline`,[developmentDemoContentEnabled()]);
    return rows;
  }

  async experiencePreview(id:string) {
    const row=await this.publicRow('experience','',false,true,id);
    if (!row) throw new NotFoundException();
    return {...row,recommendations:await this.recommendations(id,true)};
  }

  async destinationPreview(id: string) {
    const row = await this.publicRow('destination','',false,true,id);
    if (!row) throw new NotFoundException();
    return { ...row, recommendations:[] };
  }

  private async publicRow(kind: z.infer<typeof contract.publicKind>, slug: string, eventPreview: boolean, includeConcepts = false, previewId?:string) {
    const editorialSource = includeConcepts ? `(
      SELECT * FROM adventure_discovery_content($3)
      UNION ALL
      SELECT r.* FROM adventure_content r
      JOIN adventure_route_access_authorities contact ON contact.route_id=r.id
      LEFT JOIN adventure_route_access access ON access.id=r.id
      WHERE r.kind='route' AND r.slug=$2 AND r.publication='published' AND NOT r.is_demo AND NOT r.editorial_concept
        AND NOT (access.approved_at IS NOT NULL AND access.access='permitted' AND access.verification='verified')
    )` : 'adventure_web_content($3)';
    const source = eventPreview ? eventContentSource('$4') : editorialSource;
    const recordSource = previewId ? 'adventure_content' : source;
    const parameters = [kind, slug, adventureWebDemoEnabled(), localDemoDatabaseEnabled(), ...(previewId ? [previewId] : [])];
    const fields = publicFieldsFor(kind === 'destination');
    const { rows: [row] } = await this.db.pool.query(`SELECT ${fields},
      ${publicPosition("$3")} AS position,
      CASE WHEN c.kind='route' AND NOT c.is_demo THEN
        CASE WHEN response.confirmation IS NOT NULL AND NOT response.blocked
            AND (a.version_id IS NULL OR (a.access='permitted' AND a.verification='verified'))
          THEN response.confirmation
          WHEN authority.route_id IS NOT NULL OR response.dated THEN jsonb_build_object(
            'status', CASE WHEN response.partial THEN 'partial'
                           WHEN response.dated AND NOT response.active THEN 'expired'
                           ELSE 'unconfirmed' END,
            'authority', ${authorityProjection})
        END
      END AS "routeAccess",
      CASE WHEN ${eligibleRouteVersion} THEN v.geometry END AS geometry,
      CASE WHEN ${eligibleRouteVersion} THEN v.elevation_profile END AS "elevationProfile",
      CASE WHEN ${eligibleRouteVersion} THEN v.gpx_media_id END AS "gpxMediaId",
      coalesce((SELECT jsonb_agg(jsonb_build_object('universe',d.universe,'discipline',d.discipline) ORDER BY d.universe,d.discipline)
        FROM adventure_disciplines d WHERE d.content_id=c.id), '[]') AS disciplines,
      coalesce((SELECT jsonb_agg(${guideProjection} ORDER BY g.position) FROM adventure_content_guides g
        ${publishedGuideJoin} WHERE g.content_id=c.id AND a.archived_at IS NULL
          AND (NOT a.is_demo OR ($4 AND (c.kind<>'destination' OR c.is_demo)))), '[]') AS guides,
      ARRAY(SELECT t.id FROM adventure_content_tips rel JOIN adventure_daily_tips t ON t.id=rel.tip_id
        WHERE rel.content_id=c.id AND t.published_version IS NOT NULL AND t.withdrawn_at IS NULL
        AND coalesce(t.scheduled_for::timestamp AT TIME ZONE 'Europe/Bucharest',t.first_published_at)<=statement_timestamp()
        ORDER BY rel.position) AS "dailyTipIds",
      ARRAY(SELECT l.target_id FROM adventure_links l JOIN adventure_web_content($3) r ON r.id=l.target_id
        WHERE l.source_id=c.id AND c.kind='experience' AND l.role='route' AND NOT r.is_demo) AS "linkedRouteIds",
      coalesce((SELECT jsonb_agg(jsonb_build_object('id',d.id,'slug',d.slug,'title',d.title,'region',d.details->>'region',
        'position',d.details->'position','points',coalesce(d.details->'points','[]'::jsonb)) ORDER BY d.slug)
        FROM adventure_links l JOIN adventure_web_content($3) d ON d.id=l.target_id
        WHERE l.source_id=c.id AND l.role='destination'), '[]') AS "linkedDestinations",
      coalesce((SELECT jsonb_agg(jsonb_build_object('id',m.id,'role',m.role,'reference',m.reference,'alt',m.alt,
        'caption',m.caption,'credit',m.credit,'illustrative',m.illustrative
        ${kind === 'destination' ? ',' + mediaAttribution : ''}) ORDER BY m.position,m.id)
        FROM adventure_media m WHERE m.content_id=c.id AND m.role IN ('hero','gallery','video') AND m.rights='cleared' AND m.detached_at IS NULL
        AND NOT EXISTS (SELECT 1 FROM adventure_discovery_pages cfg WHERE cfg.hero_media_id=m.id)
        AND NOT EXISTS (SELECT 1 FROM adventure_discovery_navigation n WHERE n.hero_media_id=m.id)), '[]') AS media,
      coalesce((SELECT jsonb_agg(jsonb_build_object('kind',t.kind,'slug',t.slug,'title',t.title) ORDER BY t.title)
        FROM (SELECT l.target_id AS id FROM adventure_links l WHERE l.source_id=c.id
          UNION SELECT l.source_id FROM adventure_links l WHERE l.target_id=c.id) relationships
        JOIN ${source} t ON t.id=relationships.id), '[]') AS related,
      ${kind === 'destination' ? destinationLinks : 'NULL'} AS "destinationLinks"
      FROM ${recordSource} c ${joins} LEFT JOIN adventure_route_versions v ON v.id=a.version_id
      LEFT JOIN adventure_route_access_authorities authority ON authority.route_id=c.id
      LEFT JOIN adventure_content canonical_route ON canonical_route.id=c.id AND c.kind='route'
      LEFT JOIN LATERAL (
        SELECT
          (array_agg(jsonb_build_object('status','confirmed','institution',source_name,
            'confirmedAt',confirmed_at,'conditions',public_conditions)
            ORDER BY confirmed_at DESC,verified_at DESC,id) FILTER
            (WHERE active AND confirmed_at IS NOT NULL AND result='permitted' AND segment_reference IS NULL))[1] AS confirmation,
          coalesce(bool_or(active AND result<>'permitted'),false) AS blocked,
          coalesce(bool_or(active AND confirmed_at IS NOT NULL AND result='permitted' AND segment_reference IS NOT NULL),false) AS partial,
          count(confirmed_at)>0 AS dated,
          count(confirmed_at) FILTER (WHERE active)>0 AS active
        FROM (
          SELECT e.*, e.valid_until > statement_timestamp() AS active
          FROM adventure_route_verifications e
          WHERE c.kind='route' AND NOT c.is_demo AND e.route_id=c.id AND e.withdrawn_at IS NULL
            AND (e.route_version_id=a.version_id AND a.activity_matches
              OR (a.version_id IS NULL AND e.route_version_id IS NULL AND e.route_revision=canonical_route.revision))
        ) evidence
      ) response ON true
      WHERE c.kind=$1 AND ${previewId ? 'c.id=$5 AND (NOT c.is_demo OR $4)' : 'c.slug=$2'}`, parameters);
    return row;
  }

  async save(actor: string, input: Content, existing?: string) {
    const id = existing ?? randomUUID();
    return commercialWrite(this.db, actor, existing ? 'adventure.content.edit' : 'adventure.content.create', id, async db => {
      const previous = existing ? await lockContent(db, existing, input.kind) : null;
      if (previous) checkRevision(input.expectedRevision, previous.revision);
      if (input.links.some(link => link.id === id || (link.role === 'destination' && input.kind === 'destination')
        || (link.role === 'route' && input.kind !== 'experience'))) throw new BadRequestException('Verifică rolurile fișelor asociate.');
      const organiser = input.kind === 'experience' ? input.organiserId ?? null : null;
      const details = { ...input.details, subtitle: input.subtitle };
      const editorialConcept = input.editorialConcept ?? previous?.editorial_concept ?? false;
      if (editorialConcept && (input.kind === 'destination' || previous?.is_demo))
        throw new BadRequestException('Clasificarea editorială este disponibilă pentru trasee și experiențe canonice.');
      if (editorialConcept && input.kind === 'experience' && (input.details.mode !== 'information' || input.details.operationalStatus !== 'planning' || input.details.pricing !== 'unannounced' || input.details.indicativePrice || input.details.maximumParticipants || input.details.minimumParticipants))
        throw new BadRequestException('Păstrează propunerea în starea de planificare, fără preț sau locuri, în modul informativ.');
      if (organiser) {
        const exists = await db.query('SELECT 1 FROM adventure_organisers WHERE id=$1 AND (NOT is_demo OR $2)',[organiser,previous?.is_demo ?? false]);
        if (!exists.rowCount) throw new BadRequestException('Alege un organizator disponibil pentru această experiență.');
      }
      if (input.kind === 'route' && (input.details.difficulty || input.details.technicalDifficulty) && !input.details.assessmentSource)
        throw new BadRequestException('Adaugă sursa evaluării dificultății.');
      if (input.kind === 'experience' && input.details.pricing === 'indicative' && !input.details.indicativePrice)
        throw new BadRequestException('Completează prețul orientativ și moneda.');
      const fields = [input.slug, input.title, input.summary, JSON.stringify(input.blocks), details, organiser,
        input.featured, input.seoTitle ?? null, input.seoDescription ?? null, actor, editorialConcept];
      if (previous) {
        // Published edits return to review. Current route evidence is version-specific.
        await db.query(`UPDATE adventure_content SET slug=$2,title=$3,summary=$4,blocks=$5,details=$6,organiser_id=$7,
          featured=$8,seo_title=$9,seo_description=$10,updated_by=$11,editorial_concept=$12,updated_at=now(),revision=revision+1,
          publication=CASE WHEN publication='published' THEN 'review' ELSE publication END
          WHERE id=$1`, [id, ...fields]);
      } else {
        await db.query(`INSERT INTO adventure_content (id,slug,title,summary,blocks,details,organiser_id,featured,
          seo_title,seo_description,updated_by,created_by,editorial_concept,kind) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$11,$12,$13)`, [id, ...fields, input.kind]);
      }
      if (input.kind === 'destination') {
        await validateDestinationMedia(db,id,input);
        await saveDestinationRelations(db,actor,id,input);
        await recordDestinationVerification(db,id,(previous?.revision ?? 0)+1,actor,previous?.details.verification,input.details.verification);
      }
      await db.query('DELETE FROM adventure_universes WHERE content_id=$1', [id]);
      await db.query('INSERT INTO adventure_universes SELECT $1, unnest($2::text[])', [id, [...new Set(input.universes)]]);
      for (const entry of input.disciplines) {
        const { rowCount } = await db.query(`INSERT INTO adventure_disciplines
          SELECT $1,$2,$3 WHERE EXISTS (SELECT 1 FROM vehicles WHERE universe=$2 AND discipline=$3 AND (NOT is_demo OR $4))
          OR EXISTS (SELECT 1 FROM adventure_discovery_disciplines WHERE universe=$2 AND discipline=$3)
          ON CONFLICT DO NOTHING`, [id, entry.universe, entry.discipline, previous?.is_demo ?? false]);
        if (!rowCount) throw new BadRequestException('Disciplina trebuie să existe în catalogul universului selectat.');
      }
      await db.query('DELETE FROM adventure_links WHERE source_id=$1', [id]);
      for (const link of input.links) {
        const { rowCount } = await db.query(`INSERT INTO adventure_links
          SELECT $1,$2,c.id,c.kind,$4 FROM adventure_content c WHERE c.id=$3 AND (NOT c.is_demo OR $5)
            AND ($4='related' OR c.kind=$4) ON CONFLICT DO NOTHING`,
        [id,input.kind,link.id,link.role,previous?.is_demo ?? false]);
        if (!rowCount) throw new BadRequestException('Verifică elementele asociate.');
      }
      if (input.kind === 'experience') {
        const d=input.details;
        if (d.minimumParticipants && d.maximumParticipants && d.minimumParticipants>d.maximumParticipants)
          throw new BadRequestException('Numărul minim de participanți depășește maximul.');
        if (input.organiserId && input.supportingOrganisers.includes(input.organiserId))
          throw new BadRequestException('Organizatorul principal este deja selectat.');
        if ((d.difficulty || d.technicalDifficulty) && !d.assessmentSource)
          throw new BadRequestException('Completează baza evaluării.');
        const media = [...new Set([d.featuredMediaId,d.kitMediaId,...(d.itinerary??[]).map(day=>day.mediaId)].filter(Boolean))];
        if (media.length && (await db.query("SELECT id FROM adventure_media WHERE content_id=$1 AND id=ANY($2::uuid[]) AND role='gallery' AND rights='cleared' AND detached_at IS NULL",[id,media])).rowCount!==media.length)
          throw new BadRequestException('Alege imagini aprobate din galeria fișei.');
        for (const day of d.itinerary??[]) for (const stage of day.stages??[]) {
          if ((stage.routeId && !input.links.some(link=>link.role==='route' && link.id===stage.routeId)) ||
              (stage.destinationId && !input.links.some(link=>link.role==='destination' && link.id===stage.destinationId)))
            throw new BadRequestException('Asociază mai întâi traseele și destinațiile etapelor.');
        }
        if(input.dailyTipIds){
          await db.query('DELETE FROM adventure_content_tips WHERE content_id=$1',[id]);
          const tips = await db.query(`INSERT INTO adventure_content_tips(content_id,tip_id,position)
            SELECT $1,t.id,array_position($2::uuid[],t.id)-1 FROM adventure_daily_tips t
            JOIN adventure_daily_tip_publications p ON p.tip_id=t.id AND p.version=t.published_version
            WHERE t.id=ANY($2::uuid[]) AND t.withdrawn_at IS NULL
            AND coalesce(t.scheduled_for::timestamp AT TIME ZONE 'Europe/Bucharest',t.first_published_at)<=statement_timestamp()
            AND p.universe=ANY($3::text[])`,[id,input.dailyTipIds,input.universes]);
          if(tips.rowCount!==input.dailyTipIds.length) throw new BadRequestException('Verifică sfaturile asociate.');
        }
      }
      if (input.guideIds) {
        await db.query('DELETE FROM adventure_content_guides WHERE content_id=$1', [id]);
        const articles = [...new Set(input.guideIds)];
        const result = await db.query(`INSERT INTO adventure_content_guides(content_id,article_id,position)
          SELECT $1,a.id,(wanted.position-1)::int FROM unnest($2::uuid[]) WITH ORDINALITY wanted(id,position)
          JOIN adventure_articles a ON a.id=wanted.id WHERE a.published_revision IS NOT NULL AND a.archived_at IS NULL
            AND (NOT a.is_demo OR $3)`, [id,articles,localDemoDatabaseEnabled() && (input.kind!=='destination' || previous?.is_demo)]);
        if (result.rowCount !== articles.length) throw new BadRequestException('Alege articole publicate.');
      }
      await db.query('DELETE FROM adventure_supporting_organisers WHERE experience_id=$1', [id]);
      if (input.kind === 'experience') await db.query(`INSERT INTO adventure_supporting_organisers (experience_id,organiser_id)
        SELECT $1,unnest($2::uuid[])`, [id,[...new Set(input.supportingOrganisers)]]);
      return { id };
    });
  }

  changePublication(actor: string, id: string, input: z.infer<typeof contract.lifecycleInput>) {
    return commercialWrite(this.db, actor, 'adventure.publication.' + input.publication, id, async db => {
      const current = await lockContent(db, id);
      checkRevision(input.expectedRevision, current.revision);
      const transitions = { draft: ['review','archived'], review: ['draft','published','archived'],
        published: ['review','archived'], archived: ['draft'] };
      if (!transitions[current.publication].includes(input.publication)) throw new ConflictException('Tranziție editorială indisponibilă.');
      if (input.publication === 'published') {
        const { rows: [row] } = await db.query<{ issues: string[] }>(`SELECT ${readinessIssues(false)} AS issues
          FROM adventure_content c ${joins} WHERE c.id=$1`, [id]);
        if (row.issues.length) throw new ConflictException(row.issues);
      }
      await db.query(`UPDATE adventure_content SET publication=$2,updated_by=$3,updated_at=now(),revision=revision+1,
        published_at=CASE WHEN $2='published' THEN now() ELSE published_at END,
        archived_at=CASE WHEN $2='archived' THEN now() ELSE NULL END WHERE id=$1`, [id,input.publication,actor]);
      return { id };
    });
  }

  async review(filters: z.infer<typeof contract.reviewQuery>):Promise<z.infer<typeof contract.reviewPage>> {
    const {limit,offset,queue,issue}=filters;
    const search=issue?.toLocaleLowerCase('ro');
    const matching=search?contract.reviewCode.options.filter(key=>
      [reasons[key].title,reasons[key].message].some(text=>text.toLocaleLowerCase('ro').includes(search))):null;
    const topics={
      access:['gpxActivity','gpxMissing','gpxApproval','conflict','access'],
      organisers:['organiser','contact'],
      media:['cover','rights'],
    } satisfies Record<string,Reason[]>;
    const group=queue && queue in topics ? topics[queue as keyof typeof topics] : null;
    const condition=queue && queue in queues ? queues[queue as keyof typeof queues] :
      `publication IN ('draft','review') OR cardinality(issues)>0 OR (${queues.expiry})`;
    type Page=z.infer<typeof contract.reviewPage>;
    type Item=Omit<Page['items'][number],'issues'|'problems'> & {codes:Reason[]};
    const {rows:[row]}=await this.db.pool.query<{items:Item[]; total:number; counts:Page['counts']}>(`
      WITH records AS (
        SELECT ${reviewFields(readinessIssues(true,true))}
        FROM adventure_content c ${joins}
        WHERE (NOT c.is_demo OR $1) AND c.kind IN ('destination','route','experience') AND c.publication<>'archived'
          AND ($10::boolean IS NULL OR c.is_demo=$10)
          AND ($2::text IS NULL OR EXISTS(SELECT 1 FROM adventure_universes WHERE content_id=c.id AND universe=$2))
      ), scoped AS (
        SELECT id,kind,title,publication,issues ||
          CASE WHEN expires_at<=now() THEN ARRAY['expired']
          WHEN ${queues.expiry} THEN ARRAY['expiry'] ELSE ARRAY[]::text[] END AS codes
        FROM records WHERE (${condition}) AND ($7::text[] IS NULL OR issues && $7)
          AND ($3::text IS NULL OR kind=$3) AND ($4::text IS NULL OR publication=$4)
          AND ($5::text IS NULL OR strpos(lower(title),lower($5))>0)
      ), filtered AS (
        SELECT * FROM scoped WHERE ($6::text[] IS NULL OR codes && $6)
      ), selected AS (
        SELECT c.*, ${dashboardHero} AS hero,
          ARRAY(SELECT universe FROM adventure_universes WHERE content_id=c.id ORDER BY universe) AS universes
        FROM (SELECT * FROM filtered ORDER BY title,id LIMIT $8 OFFSET $9) c
      )
      SELECT coalesce((SELECT jsonb_agg(to_jsonb(selected) ORDER BY title,id) FROM selected),'[]') AS items,
        (SELECT count(*)::int FROM filtered) AS total,
        jsonb_build_object(
          'attention',count(*) FILTER(WHERE ${queues.attention}),
          'published',count(*) FILTER(WHERE ${queues.published}),
          'verification',count(*) FILTER(WHERE ${queues.verification}),
          'incomplete',count(*) FILTER(WHERE ${queues.incomplete}),
          'expiry',count(*) FILTER(WHERE ${queues.expiry})
        ) AS counts FROM records`,
      [demoContentEnabled(), filters.universe??null,filters.kind??null,filters.publication??null,filters.q??null,matching,group,limit,offset,filters.demo??null]);
    const items=row.items.map(({codes,...item})=>({
      ...item,issues:codes.map(code=>reasons[code].message),problems:codes.map(code=>({code,...reasons[code]})),
    }));
    return {...row,items,limit,offset,hasMore:offset+items.length<row.total};
  }

  async dashboard(universe: string | undefined, enquiries: boolean) {
    const { rows: [row] } = await this.db.pool.query(`WITH items AS (
      SELECT ${reviewFields()},c.updated_at
      FROM adventure_content c ${joins} WHERE ($1 OR NOT c.is_demo) AND c.publication<>'archived'
        AND ($2::text IS NULL OR EXISTS(SELECT 1 FROM adventure_universes WHERE content_id=c.id AND universe=$2))
    ), upcoming AS (
      SELECT s.id,c.title,s.starts_at AS "startsAt",${dashboardHero} AS hero,
        ARRAY(SELECT universe FROM adventure_universes WHERE content_id=c.id ORDER BY universe) AS universes,
        CASE WHEN s.status='open' AND cap.confirmed>=s.capacity THEN 'full' ELSE s.status END AS status
      FROM adventure_sessions s JOIN items c ON c.id=s.experience_id JOIN adventure_session_capacity cap ON cap.id=s.id
      WHERE ${upcomingSession}
    ), requests AS (
      SELECT e.id,e.name,c.title,e.kind,e.status,e.created_at AS "createdAt"
      FROM adventure_enquiries e LEFT JOIN adventure_content c ON c.id=e.content_id
      WHERE $3::boolean AND ($1 OR NOT coalesce(c.is_demo,false))
        AND ($2 IS NULL OR EXISTS(SELECT 1 FROM adventure_universes WHERE content_id=c.id AND universe=$2))
    ), records AS (
      SELECT * FROM items WHERE kind IN ('destination','route','experience')
    ) SELECT
      count(*) FILTER (WHERE kind='destination' AND publication='published')::int AS destinations,
      count(*) FILTER (WHERE kind='route' AND publication='published')::int AS routes,
      count(*) FILTER (WHERE kind='experience' AND publication='published')::int AS experiences,
      count(*) FILTER (WHERE ${queues.verification})::int AS "routesToVerify",
      count(*) FILTER (WHERE ${queues.incomplete})::int AS "experiencesIncomplete",
      count(*) FILTER (WHERE ${queues.expiry})::int AS expiring,
      count(*) FILTER (WHERE ${queues.attention})::int AS "attentionCount",
      (SELECT count(*)::int FROM upcoming) AS sessions,
      CASE WHEN $3 THEN (SELECT count(*)::int FROM requests WHERE status<>'closed') END AS enquiries,
      CASE WHEN $3 THEN ARRAY(SELECT to_jsonb(r) FROM requests r ORDER BY "createdAt" DESC,id LIMIT 5) END AS recent,
      ARRAY(SELECT to_jsonb(u) FROM upcoming u ORDER BY "startsAt",id LIMIT 5) AS upcoming,
      ARRAY(SELECT jsonb_build_object('id',id,'title',title,'expiresAt',expires_at,'expired',expires_at<=now())
        FROM records WHERE ${queues.expiry} ORDER BY expires_at,id LIMIT 5) AS expiry,
      ARRAY(SELECT jsonb_build_object('id',id,'title',title,'kind',kind,'publication',publication,'issues',issues)
        FROM records WHERE ${queues.attention} ORDER BY coalesce(expires_at<=now(),false) DESC,
          coalesce(verification='conflicting',false) DESC,(publication='published') DESC,title,id LIMIT 6) AS attention,
      ARRAY(SELECT jsonb_build_object('id',id,'title',title,'kind',kind,'publication',publication,'issues',issues,'hero',${dashboardHero})
        FROM records c WHERE publication IN ('draft','review') ORDER BY (publication='review') DESC,updated_at DESC,id LIMIT 5) AS preparation
    FROM records`,
    [demoContentEnabled(), universe ?? null, enquiries]);
    return row;
  }

  changeRecommendation(actor:string,id:string,recommendation:string,input:z.infer<typeof contract.recommendationChange>) {
    const remove='remove' in input;
    return commercialWrite(this.db,actor,remove?'adventure.recommendation.remove':'adventure.recommendation.edit',id,async db=>{
      await lockContent(db,id,'experience');
      const result=remove
        ? await db.query('DELETE FROM adventure_recommendations WHERE content_id=$1 AND id=$2',[id,recommendation])
        : await db.query('UPDATE adventure_recommendations SET role=$3,notes=$4 WHERE content_id=$1 AND id=$2',
          [id,recommendation,input.role,input.notes??null]);
      if (!result.rowCount) throw new NotFoundException();
      return {id:recommendation};
    });
  }

  recommend(actor: string, id: string, input: z.infer<typeof contract.recommendationInput>) {
    const column = { product:'product_id', variant:'variant_id', category:'category_id', vehicle:'vehicle_id', configuration:'configuration_id' }[input.target];
    return commercialWrite(this.db, actor, 'adventure.recommendation.add', id, async db => {
      await lockContent(db,id);
      const recommendation = randomUUID();
      await db.query(`INSERT INTO adventure_recommendations (id,content_id,role,${column},notes) VALUES ($1,$2,$3,$4,$5)`,
        [recommendation,id,input.role,input.id,input.notes ?? null]);
      return { id: recommendation };
    });
  }

  async recommendations(id: string, publicOnly: boolean) {
    const { rows } = await this.db.pool.query(`SELECT r.id,r.role,r.notes,
      CASE WHEN r.variant_id IS NOT NULL THEN 'variant' WHEN r.product_id IS NOT NULL THEN 'product'
        WHEN r.category_id IS NOT NULL THEN 'category' WHEN r.configuration_id IS NOT NULL THEN 'configuration' ELSE 'vehicle' END AS target,
      coalesce(r.product_id,r.variant_id,r.category_id,r.vehicle_id,r.configuration_id) AS "targetId",
      coalesce(p.name,category.name,v.model) AS title, coalesce(p.slug,category.slug,v.slug) AS slug,
      pv.label AS variant, vv.label AS configuration, manufacturer.slug AS "manufacturerSlug",
      CASE WHEN preview.canonical_id IS NOT NULL THEN jsonb_build_object('image',preview.payload->>'primaryImage',
        'alt',preview.payload->>'imageAltText','priceMinor',p.demo_price_minor,'currency',p.demo_currency) END AS "demoProduct"
      FROM adventure_recommendations r
      LEFT JOIN product_variants pv ON pv.id=r.variant_id
      LEFT JOIN products p ON p.id=coalesce(r.product_id,pv.product_id)
      LEFT JOIN product_categories category ON category.id=r.category_id
      LEFT JOIN adventure_content owner ON owner.id=r.content_id
      LEFT JOIN frontend_demo_records preview ON $3 AND owner.dataset='adventure-demo-v1' AND owner.is_demo
        AND p.is_demo AND preview.collection='local-hidden-products' AND preview.source_key=p.slug AND preview.canonical_id=p.id
      LEFT JOIN vehicle_variants vv ON vv.id=r.configuration_id
      LEFT JOIN vehicles v ON v.id=coalesce(r.vehicle_id,vv.vehicle_id)
      LEFT JOIN manufacturers manufacturer ON manufacturer.id=v.manufacturer_id
      WHERE r.content_id=$1 AND (NOT $2 OR preview.canonical_id IS NOT NULL OR
       (p.published_at IS NOT NULL AND NOT p.is_demo AND (pv.id IS NULL OR (NOT pv.is_demo))) OR
       ($3 AND r.product_id IS NOT NULL AND p.is_demo AND (p.published_at IS NOT NULL OR EXISTS (
          SELECT 1 FROM frontend_demo_records d JOIN website_demo_bindings w
            ON w.collection=d.collection AND w.source_key=d.source_key
          WHERE d.collection='products' AND d.canonical_id=p.id AND w.section='detail'))) OR
       (v.published_at IS NOT NULL AND NOT v.is_demo AND manufacturer.published_at IS NOT NULL AND (vv.id IS NULL OR NOT vv.is_demo)) OR (category.id IS NOT NULL AND NOT category.is_demo))
      ORDER BY r.role,title,r.id`, [id,publicOnly,publicOnly ? adventureWebDemoEnabled() : localDemoDatabaseEnabled()]);
    return rows;
  }
}
