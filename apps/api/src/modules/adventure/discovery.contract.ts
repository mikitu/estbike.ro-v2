import { z } from 'zod';
import { canonicalId, pageQuery, slug } from '../../core/commercial';
import { universe } from '../vehicles/showroom-contract';
import { discoveryGuide, geometry, publicContentRow, publicMedia, results, revision } from './contracts';

const short = z.string().trim().min(1).max(200);
const kind = z.enum(['route','experience']);
const range = z.object({ min:z.number(), max:z.number() });
const amount = z.string().regex(/^\d{1,8}$/).transform(Number).pipe(z.number().int().min(0).max(10000000));
export const discoveryQuery = pageQuery.extend({
  universe, q:short.optional(), kind:kind.optional(), discipline:short.optional(), region:short.optional(),
  difficulty:short.optional(), technicalDifficulty:short.optional(), surface:short.optional(), electric:z.literal('true').optional(),
  minDistance:amount.optional(), maxDistance:amount.optional(), minDuration:amount.optional(), maxDuration:amount.optional(),
  sort:z.enum(['recommended','distance','difficulty','duration','recent']).default('recommended'),
}).refine(value => (value.minDistance ?? 0) <= (value.maxDistance ?? Infinity)
  && (value.minDuration ?? 0) <= (value.maxDuration ?? Infinity), 'Verifică limitele filtrelor.');

export const discoveryItem = publicContentRow.extend({
  kind, disciplines:z.array(z.string()), region:z.string().nullable(), publishedAt:z.iso.datetime({offset:true}).nullable(),
  geometry:geometry.nullable(), gpxMediaId:canonicalId.nullable(),
});
const composition = z.object({
  title:z.string(), summary:z.string(), highlights:z.array(z.string()), hero:publicMedia.nullable(),
  navigation:z.array(z.object({
    slug, title:z.string(), description:z.string(), icon:z.string(),
    filter:z.enum(['discipline','electric','experience']), value:z.string().nullable(), hero:publicMedia.nullable(),
  })),
});
const facets = z.object({
  disciplines:z.array(z.string()), regions:z.array(z.string()), difficulties:z.array(z.string()),
  technicalDifficulties:z.array(z.string()), surfaces:z.array(z.string()), kinds:z.array(kind),
  distance:range.nullable(), duration:range.nullable(), electric:z.boolean(),
});
export const discoveryPage = results(discoveryItem).extend({
  composition:composition.nullable(), facets, featuredExperience:discoveryItem.nullable(),
  guides:z.array(discoveryGuide), mapPreview:discoveryItem.nullable(),
});

const datetime = z.iso.datetime({ offset:true });
export const discoveryConfiguration = z.object({
  universe, revision, featuredFrom:datetime.nullable(), featuredUntil:datetime.nullable(),
  featuredExperience:z.object({ id:canonicalId, title:z.string() }).nullable(),
  guides:z.array(z.object({ id:canonicalId, title:z.string() })),
});
export const updateDiscovery = z.strictObject({
  expectedRevision:revision, featuredExperienceId:canonicalId.nullable(),
  featuredFrom:datetime.nullable(), featuredUntil:datetime.nullable(),
  guideIds:z.array(canonicalId).max(10),
}).refine(value => (!value.featuredFrom || !value.featuredUntil || Date.parse(value.featuredFrom) < Date.parse(value.featuredUntil))
  && (!!value.featuredExperienceId || (!value.featuredFrom && !value.featuredUntil)), 'Verifică perioada de recomandare.');
