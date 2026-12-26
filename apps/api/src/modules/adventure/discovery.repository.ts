import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { z } from 'zod';
import type { universe } from '../vehicles/showroom-contract';
import { Database } from '../../core/database';
import { localDemoDatabaseEnabled } from '../../core/config';
import { commercialWrite } from '../audit/commercial-write';
import { checkRevision, eligibleRouteVersion, guideProjection, publicFields, publicPosition, publishedGuideJoin } from './content.repository';
import * as contract from './discovery.contract';

type Filters = z.infer<typeof contract.discoveryQuery>;
type Page = z.infer<typeof contract.discoveryPage>;
type Universe = z.infer<typeof universe>;
type Configuration = z.infer<typeof contract.discoveryConfiguration>;

const normalized = (expression: string) =>
  `translate(lower(${expression}),'ăâîșşțţ','aaisstt')`;
const metric = (single: string, range: string, edge: 'min' | 'max') => `
  CASE WHEN jsonb_typeof(c.details#>'{${range},${edge}}')='number'
    THEN (c.details#>>'{${range},${edge}}')::numeric
    WHEN jsonb_typeof(c.details->'${single}')='number' THEN (c.details->>'${single}')::numeric END`;

const media = (owner: string) => `(SELECT jsonb_build_object(
  'id',m.id,'role',m.role,'reference',m.reference,'alt',m.alt,'caption',m.caption,'credit',m.credit,'illustrative',m.illustrative)
  FROM adventure_media m JOIN adventure_content owner ON owner.id=m.content_id
  WHERE m.id=${owner} AND NOT owner.is_demo AND m.rights='cleared' AND m.role IN ('hero','gallery'))`;

const internal = "ARRAY['search','regions','difficulty','technical_difficulty','surfaces','electric','distance_min','distance_max','duration_min','duration_max','rank','difficulty_rank']";
const publicItem = (alias: string) => `to_jsonb(${alias})-${internal}`;
const sorts: Record<Filters['sort'],string> = {
  recommended: 'rank NULLS LAST, featured DESC, "publishedAt" DESC NULLS LAST, title',
  distance: 'distance_min NULLS LAST, distance_max NULLS LAST, title',
  difficulty: 'difficulty_rank NULLS LAST, difficulty NULLS LAST, title',
  duration: 'duration_min NULLS LAST, duration_max NULLS LAST, title',
  recent: '"publishedAt" DESC NULLS LAST, title',
};
const facetValues = (column: string) => `coalesce((SELECT jsonb_agg(DISTINCT ${column} ORDER BY ${column})
  FROM base WHERE ${column} IS NOT NULL), '[]'::jsonb)`;

@Injectable()
export class AdventureDiscovery {
  constructor(private readonly db: Database) {}

  async read(filters: Filters): Promise<Page> {
    const order = sorts[filters.sort];
    const {rows:[result]} = await this.db.pool.query<Page>(`
      WITH base AS (
        SELECT ${publicFields}, ${publicPosition('false')} AS position, c.published_at AS "publishedAt",
          CASE WHEN ${eligibleRouteVersion} THEN v.geometry END AS geometry,
          CASE WHEN ${eligibleRouteVersion} THEN v.gpx_media_id END AS "gpxMediaId",
          ARRAY(SELECT DISTINCT d.discipline FROM adventure_disciplines d WHERE d.content_id=c.id AND d.universe=$1 ORDER BY d.discipline) AS disciplines,
          destination.regions[1] AS region, destination.regions,
          ${normalized("concat_ws(' ',c.title,c.slug,c.summary,destination.search)") } AS search,
          c.details->>'difficulty' AS difficulty, c.details->>'technicalDifficulty' AS technical_difficulty,
          CASE lower(c.details->>'difficulty') WHEN 'ușor' THEN 1 WHEN 'mediu' THEN 2 WHEN 'mediu+' THEN 3
            WHEN 'dificil' THEN 4 WHEN 'foarte dificil' THEN 5 END AS difficulty_rank,
          CASE WHEN jsonb_typeof(c.details->'surfaces')='array' THEN c.details->'surfaces' ELSE '[]'::jsonb END AS surfaces,
          c.details->'electricSuitability'='true'::jsonb AS electric,
          ${metric('distanceMeters','planningDistanceMeters','min')} AS distance_min,
          ${metric('distanceMeters','planningDistanceMeters','max')} AS distance_max,
          ${metric('durationMinutes','planningDurationMinutes','min')} AS duration_min,
          ${metric('durationMinutes','planningDurationMinutes','max')} AS duration_max,
          CASE WHEN jsonb_typeof(c.details->'discoveryRank')='number' THEN (c.details->>'discoveryRank')::numeric END AS rank
        FROM adventure_discovery_content(false) c
        JOIN adventure_universes u ON u.content_id=c.id AND u.universe=$1
        LEFT JOIN adventure_organisers o ON o.id=c.organiser_id
        LEFT JOIN adventure_route_access a ON a.id=c.id
        LEFT JOIN adventure_route_versions v ON v.id=a.version_id
        LEFT JOIN LATERAL (
          SELECT array_agg(DISTINCT d.details->>'region' ORDER BY d.details->>'region')
              FILTER (WHERE d.details->>'region' IS NOT NULL) AS regions,
            string_agg(concat_ws(' ',d.title,d.details->>'region',d.details->>'locality'),' ') AS search
          FROM adventure_links l JOIN adventure_public_content d ON d.id=l.target_id
          WHERE l.source_id=c.id AND l.role='destination'
        ) destination ON true
        WHERE c.kind IN ('route','experience')
      ), filtered AS (
        SELECT * FROM base WHERE ($2::text IS NULL OR strpos(search,${normalized('$2')})>0)
          AND ($3::text IS NULL OR kind=$3) AND ($4::text IS NULL OR $4=ANY(disciplines))
          AND ($5::text IS NULL OR $5=ANY(regions)) AND ($6::text IS NULL OR difficulty=$6)
          AND ($7::text IS NULL OR technical_difficulty=$7) AND ($8::text IS NULL OR surfaces ? $8)
          AND ($9::numeric IS NULL OR distance_max >= $9) AND ($10::numeric IS NULL OR distance_min <= $10)
          AND ($11::numeric IS NULL OR duration_max >= $11) AND ($12::numeric IS NULL OR duration_min <= $12)
          AND (NOT $13::boolean OR electric)
      ), selected AS (
        SELECT * FROM filtered ORDER BY ${order},id LIMIT $14 OFFSET $15
      ), configuration AS (
        SELECT * FROM adventure_discovery_pages WHERE universe=$1
      )
      SELECT coalesce((SELECT jsonb_agg(${publicItem('selected')} ORDER BY ${order},id) FROM selected),'[]') AS items,
        (SELECT count(*)::int FROM filtered) AS total,
        (SELECT jsonb_build_object('title',cfg.title,'summary',cfg.summary,'highlights',cfg.highlights,
          'hero',${media('cfg.hero_media_id')},'navigation',
          coalesce((SELECT jsonb_agg(jsonb_build_object('slug',n.slug,'title',n.title,'description',n.description,'icon',n.icon,
            'filter',n.filter,'value',n.filter_value,'hero',${media('n.hero_media_id')}) ORDER BY n.position)
            FROM adventure_discovery_navigation n WHERE n.universe=cfg.universe),'[]'))
          FROM configuration cfg) AS composition,
        (SELECT ${publicItem('highlighted')} FROM configuration cfg JOIN base highlighted ON highlighted.id=cfg.featured_experience_id
          WHERE highlighted.kind='experience' AND (cfg.featured_from IS NULL OR cfg.featured_from<=statement_timestamp())
            AND (cfg.featured_until IS NULL OR cfg.featured_until>statement_timestamp())) AS "featuredExperience",
        coalesce((SELECT jsonb_agg(${guideProjection} ORDER BY g.position) FROM adventure_discovery_guides g
          ${publishedGuideJoin} WHERE g.universe=$1 AND a.archived_at IS NULL AND ($16 OR NOT a.is_demo)), '[]') AS guides,
        (SELECT ${publicItem('preview')} FROM base preview WHERE preview.kind='route' AND (preview.position IS NOT NULL OR preview.geometry IS NOT NULL)
          ORDER BY (preview.geometry IS NOT NULL) DESC, preview.rank NULLS LAST, preview.featured DESC, preview.id LIMIT 1) AS "mapPreview",
        jsonb_build_object('disciplines',coalesce((SELECT jsonb_agg(DISTINCT value ORDER BY value) FROM base,unnest(disciplines) value),'[]'),
          'regions',coalesce((SELECT jsonb_agg(DISTINCT value ORDER BY value) FROM base,unnest(regions) value),'[]'),
          'difficulties',${facetValues('difficulty')},'technicalDifficulties',${facetValues('technical_difficulty')},'kinds',${facetValues('kind')},
          'surfaces',coalesce((SELECT jsonb_agg(DISTINCT value ORDER BY value) FROM base,jsonb_array_elements_text(surfaces) value),'[]'),
          'distance',(SELECT CASE WHEN min(distance_min) IS NOT NULL THEN jsonb_build_object('min',min(distance_min),'max',max(distance_max)) END FROM base),
          'duration',(SELECT CASE WHEN min(duration_min) IS NOT NULL THEN jsonb_build_object('min',min(duration_min),'max',max(duration_max)) END FROM base),
          'electric',(SELECT coalesce(bool_or(electric),false) FROM base)) AS facets`,
    [filters.universe, filters.q ?? null, filters.kind ?? null, filters.discipline ?? null, filters.region ?? null,
      filters.difficulty ?? null, filters.technicalDifficulty ?? null, filters.surface ?? null,
      filters.minDistance ?? null, filters.maxDistance ?? null, filters.minDuration ?? null, filters.maxDuration ?? null,
      filters.electric === 'true', filters.limit, filters.offset, localDemoDatabaseEnabled()]);
    return { ...result, limit:filters.limit, offset:filters.offset, hasMore: filters.offset+result.items.length<result.total };
  }

  async configuration(universe: Universe): Promise<Configuration> {
    const {rows:[row]} = await this.db.pool.query<Configuration>(`
      SELECT cfg.universe,cfg.revision,cfg.featured_from AS "featuredFrom",cfg.featured_until AS "featuredUntil",
        CASE WHEN c.id IS NOT NULL THEN jsonb_build_object('id',c.id,'title',c.title) END AS "featuredExperience",
        coalesce((SELECT jsonb_agg(jsonb_build_object('id',a.id,'title',r.document->>'title') ORDER BY g.position)
          FROM adventure_discovery_guides g ${publishedGuideJoin}
          WHERE g.universe=cfg.universe AND ($2 OR NOT a.is_demo)),'[]') AS guides
      FROM adventure_discovery_pages cfg LEFT JOIN adventure_content c ON c.id=cfg.featured_experience_id
      WHERE cfg.universe=$1`, [universe,localDemoDatabaseEnabled()]);
    if (!row) throw new NotFoundException();
    return row;
  }

  update(actor: string, universe: Universe, input: z.infer<typeof contract.updateDiscovery>) {
    return commercialWrite(this.db,actor,'adventure.discovery.update',universe,async db => {
      const {rows:[page]} = await db.query<{revision:number}>(
        'SELECT revision FROM adventure_discovery_pages WHERE universe=$1 FOR UPDATE',[universe]);
      if (!page) throw new NotFoundException();
      checkRevision(input.expectedRevision,page.revision);
      if (input.featuredExperienceId) {
        const result = await db.query(`SELECT 1 FROM adventure_content c JOIN adventure_universes u ON u.content_id=c.id
          WHERE c.id=$1 AND u.universe=$2 AND c.kind='experience' AND NOT c.is_demo`,[input.featuredExperienceId,universe]);
        if (!result.rowCount) throw new BadRequestException('Alege o experiență canonică din universul paginii.');
      }
      await db.query(`UPDATE adventure_discovery_pages SET featured_experience_id=$2,featured_from=$3,featured_until=$4,
        revision=revision+1 WHERE universe=$1`,[universe,input.featuredExperienceId,input.featuredFrom,input.featuredUntil]);
      await db.query('DELETE FROM adventure_discovery_guides WHERE universe=$1',[universe]);
      const ids = [...new Set(input.guideIds)];
      const result = await db.query(`INSERT INTO adventure_discovery_guides(universe,article_id,position)
        SELECT $1,a.id,(wanted.position-1)::int FROM unnest($2::uuid[]) WITH ORDINALITY wanted(id,position)
        JOIN adventure_articles a ON a.id=wanted.id WHERE a.published_revision IS NOT NULL AND a.archived_at IS NULL
          AND (NOT a.is_demo OR $3)`,[universe,ids,localDemoDatabaseEnabled()]);
      if (result.rowCount!==ids.length) throw new BadRequestException('Alege articole publicate.');
      return { universe };
    });
  }
}
