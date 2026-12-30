import { z } from 'zod';
import { canonicalId, pageQuery, slug } from '../../core/commercial';
import { universe } from '../vehicles/showroom-contract';

export const kind = z.enum(['destination', 'route', 'experience']);
export const publicKind = z.enum([...kind.options, 'article', 'season']);
export const publication = z.enum(['draft', 'review', 'published', 'archived']);
export const sessionStatus = z.enum(['scheduled', 'open', 'cancelled', 'completed', 'postponed']);
export const enquiryStatus = z.enum(['new', 'review', 'waiting', 'closed']);
const short = z.string().trim().min(1).max(200);
const long = z.string().trim().min(1).max(12000);
const when = z.iso.datetime({ offset: true });
const positive = z.number().int().min(1).max(10000000);
const currency = z.string().regex(/^[A-Z]{3}$/);
const https = z.url({ protocol: /^https$/ }).max(2048);
export const revision = z.number().int().positive();
export const latitude = z.number().min(-90).max(90);
export const longitude = z.number().min(-180).max(180);
export const position = z.strictObject({ latitude, longitude });
const points = z.array(z.strictObject({ name: short, position: position.optional(), description: long.optional() })).max(100);
const focalPoint = z.strictObject({ x:z.number().min(0).max(100), y:z.number().min(0).max(100) });
const altitudeMeters = z.number().int().min(-500).max(9000);
const geographicBounds = z.strictObject({ west:longitude, east:longitude, south:latitude, north:latitude })
  .refine(value => value.west < value.east && value.south < value.north, 'Verifică limitele geografice.');
const destinationPoint = points.element.extend({ slug:slug.optional(), mediaId:canonicalId.optional() });
const destinationPreparation = z.strictObject({
  kind:z.enum(['transport','accommodation','food','park_rules','access','season']),
  summary:short, text:long.optional(), url:https.optional(),
});
const destinationHighlight = z.strictObject({
  kind:z.enum(['wildlife','geology','culture','landscape','history','heritage']),
  title:short, text:long, mediaId:canonicalId.optional(),
});
export const destinationDetails = z.strictObject({
  geographyType:short.optional(), surfaceHectares:positive.optional(), geographySource:https.optional(),
  countryCode:z.string().regex(/^[A-Z]{2}$/).optional(), region:short.optional(), locality:short.optional(),
  county:short.optional(), nationalPark:short.optional(), position:position.optional(), bounds:geographicBounds.optional(),
  altitude:z.strictObject({
    settlementMeters:altitudeMeters.optional(), minimumMeters:altitudeMeters.optional(), maximumMeters:altitudeMeters.optional(),
  }).refine(value => value.minimumMeters === undefined || value.maximumMeters === undefined
    || value.minimumMeters <= value.maximumMeters, 'Verifică intervalul de altitudine.').optional(),
  activities:z.array(short).max(12).optional(), recommendedSeason:short.optional(), seasons:z.array(short).max(8).optional(),
  regionalStory:long.optional(), regionalHighlights:z.array(short).max(12).optional(), heroFocalPoint:focalPoint.optional(),
  featuredMediaId:canonicalId.optional(), videoMediaId:canonicalId.optional(),
  preparation:z.array(destinationPreparation).max(6)
    .refine(value => new Set(value.map(entry => entry.kind)).size === value.length, 'Există secțiuni de pregătire duplicate.').optional(),
  points:z.array(destinationPoint).max(100).refine(value => {
    const keys = value.flatMap(point => point.slug ? [point.slug] : []);
    return new Set(keys).size === keys.length;
  }, 'Există repere cu același identificator.').optional(),
  highlights:z.array(destinationHighlight).max(12).optional(),
  sources:z.array(z.strictObject({ label:short, url:https, verifiedOn:z.iso.date().optional() })).max(30).optional(),
  verification:z.strictObject({
    status:z.enum(['pending','verified','needs_review']), verifiedOn:z.iso.date().optional(), notes:long.optional(),
  }).refine(value => value.status !== 'verified' || value.verifiedOn !== undefined, 'Completează data verificării.').optional(),
  notificationEnabled:z.boolean().optional(), sortOrder:z.number().int().min(0).max(1000000).optional(),
});
const planningRange = z.strictObject({ min: positive, max: positive }).refine(value => value.min <= value.max);
const discoveryDetails = {
  seasons: z.array(short).max(8).optional(),
  discoveryRank: z.number().int().min(0).max(1000000).optional(),
  planningDurationMinutes: planningRange.optional(),
};
const price = z.strictObject({ amountMinor: z.number().int().min(0).max(2147483647), currency });
const common = {
  slug, title: short, summary: long, subtitle: short.optional(),
  universes: z.array(universe).min(1).max(5),
  disciplines: z.array(z.strictObject({ universe, discipline: short })).max(40).default([]),
  blocks: z.array(z.strictObject({
    type: z.enum(['introduction','highlights','expectations','practical','safety','equipment','faq','related']),
    heading: short.optional(), text: long,
  })).max(32).default([]),
  featured: z.boolean().default(false), seoTitle: short.optional(), seoDescription: short.optional(),
  links: z.array(z.strictObject({ id: canonicalId, role: z.enum(['destination','route','related']) })).max(100).default([]),
  guideIds: z.array(canonicalId).max(25).optional(),
  editorialConcept: z.boolean().optional(),
  expectedRevision: revision.optional(),
};
export const contentInput = z.discriminatedUnion('kind', [
  z.strictObject({ ...common, kind:z.literal('destination'), details:destinationDetails,
    routeIds:z.array(canonicalId).max(100).optional(), experienceIds:z.array(canonicalId).max(100).optional(),
    collectionIds:z.array(canonicalId).max(20).optional(),
  }),
  z.strictObject({ ...common, kind: z.literal('route'), details: z.strictObject({
    activity: short.optional(), type: z.enum(['loop','point_to_point','out_and_back']).optional(),
    difficulty: short.optional(), assessmentSource: short.optional(),
    ...discoveryDetails,
    technicalDifficulty: short.optional(), surfaces: z.array(short).max(16).optional(), electricSuitability: z.boolean().optional(),
    planningDistanceMeters: planningRange.optional(),
    heroFocalPoint:focalPoint.optional(),
    stages: z.array(z.strictObject({ title: short, description: long })).max(30).optional(), points: points.optional(),
    distanceMeters: positive.optional(), durationMinutes: positive.optional(),
    elevationGainMeters: z.number().int().nonnegative().optional(), elevationLossMeters: z.number().int().nonnegative().optional(),
    minimumElevationMeters: z.number().int().optional(), maximumElevationMeters: z.number().int().optional(),
    start: position.optional(), end: position.optional(),
  }) }),
  z.strictObject({ ...common, kind: z.literal('experience'), organiserId: canonicalId.optional(),
    dailyTipIds:z.array(canonicalId).max(10).optional(),
    supportingOrganisers: z.array(canonicalId).max(40).default([]),
    details: z.strictObject({
      ...discoveryDetails,
      nights:z.int().min(0).max(365).optional(), audience:short.optional(), activity:short.optional(),
      difficulty:short.optional(), technicalDifficulty:short.optional(), assessmentSource:long.optional(),
      featuredMediaId:canonicalId.optional(), kitMediaId:canonicalId.optional(),
      points:points.optional(), verification:z.strictObject({notes:long,verifiedOn:z.iso.date().optional()}).optional(),
      itinerary:z.array(z.strictObject({
        title:short, description:long, start:short.optional(), finish:short.optional(), mediaId:canonicalId.optional(),
        distanceMeters:positive.optional(), elevationGainMeters:z.int().nonnegative().optional(), durationMinutes:positive.optional(),
        accommodation:short.optional(), preparation:long.optional(), evidence: https.optional(),
        stages:z.array(z.strictObject({
          title:short, activity:short.optional(), transport:short.optional(), description:long.optional(),
          routeId:canonicalId.optional(), destinationId:canonicalId.optional(),
        })).max(50).optional(),
      }).refine(day => !!day.evidence || [day.distanceMeters,day.elevationGainMeters,day.durationMinutes].every(v=>v===undefined),
        'Documentează valorile etapei.')).max(90).optional(),
      type: short.optional(), participationLevel: short.optional(), minimumAge: z.number().int().min(0).max(120).optional(),
      durationMinutes: positive.optional(), minimumParticipants: positive.optional(), maximumParticipants: positive.optional(),
      equipmentIncluded: z.boolean().optional(), vehicleIncluded: z.boolean().optional(), guideIncluded: z.boolean().optional(),
      meetingInstructions: long.optional(), eligibility: long.optional(), safety: long.optional(), cancellation: long.optional(),
      schedule: long.optional(), operationalStatus: z.enum(['planning','active','paused','ended']).default('planning'),
      mode: z.enum(['interest','information','participation','external']).default('interest'),
      pricing: z.enum(['unannounced','free','indicative','on_request']).default('unannounced'),
      indicativePrice: price.optional(),
    }),
  }),
]);
export const lifecycleInput = z.strictObject({ expectedRevision: revision, publication });
const demoFilter = z.enum(['true','false']).optional();
export const contentQuery = pageQuery.extend({
  demo: demoFilter,
  universe: universe.optional(), q: short.optional(), publication: publication.optional(),
  sort: z.enum(['updated','title','featured']).default('updated'), featured: z.enum(['true','false']).optional(),
});
export const publicQuery = contentQuery.omit({ demo:true, publication: true });
export const publicDetailQuery = z.strictObject({ includeConcepts: z.literal('true').optional() });
export const organiserQuery = pageQuery.extend({
  demo: demoFilter,
  q: short.optional(), verified: z.enum(['true','false']).optional(),
  relationship: z.enum(['prospective','active','inactive']).optional(),
});
export const organiserInput = z.strictObject({
  name: short, kind: z.enum(['estbike','guide','club','provider']), partnerId: canonicalId.optional(),
  verified: z.boolean().default(false), relationship: z.enum(['prospective','active','inactive']).default('prospective'),
  description: long.optional(), website: https.optional(), publicContact: short.optional(),
  internalContact: short.optional(), notes: long.optional(), expectedRevision: revision.optional(),
});
export const sessionInput = z.strictObject({
  experienceId: canonicalId, organiserId: canonicalId.optional(), locationId: canonicalId.optional(),
  meetingPoint: short.optional(), startsAt: when, endsAt: when, timezone: short.default('Europe/Bucharest'),
  capacity: positive, minimumParticipants: positive.optional(), opensAt: when.optional(), closesAt: when.optional(),
  price: price.optional(), status: sessionStatus.default('scheduled'), cancellationReason: long.optional(),
  expectedRevision: revision.optional(),
});
export const sessionQuery = pageQuery.extend({
  demo: demoFilter,
  upcoming: z.literal('true').optional(),
  universe: universe.optional(), organiserId: canonicalId.optional(), locationId: canonicalId.optional(),
  experienceId: canonicalId.optional(), status: sessionStatus.optional(), from: when.optional(), until: when.optional(),
});
export const gpxInput = z.strictObject({ expectedRevision: revision, sourceReference: short, gpx: z.string().min(1).max(90000) });
export const accessAuthority = z.strictObject({
  institution: short, phone: z.string().trim().regex(/^[+0-9 ().-]{6,30}$/), website: https,
});
export const accessAuthorityInput = z.strictObject({ authority: accessAuthority.nullable() });
export const verificationInput = z.strictObject({
  versionId: canonicalId.optional(), expectedRevision: revision.optional(), result: z.enum(['permitted','restricted','prohibited','unknown']), type: short,
  sourceName: short, sourceUrl: https.optional(), reference: short.optional(), evidenceMediaId: canonicalId.optional(),
  notes: long.optional(), validUntil: when,
  confirmedAt: z.iso.date().optional(), authorityContact: short.optional(),
  segmentReference: short.optional(), publicConditions: short.optional(),
}).refine(value => value.sourceUrl || value.reference || value.evidenceMediaId, 'Record the evidence source')
  .refine(value => value.versionId || (value.expectedRevision && value.confirmedAt), 'Select the GPX version or record the date of the authority response for this route revision');
export const restrictionInput = z.strictObject({
  versionId: canonicalId, verificationId: canonicalId.optional(),
  kind: z.enum(['motorised','protected','private','seasonal','temporary','permit','activity']),
  activity: short.optional(), segmentReference: short.optional(), effectiveFrom: when.optional(), effectiveUntil: when.optional(),
  recurringRule: short.optional(), description: long, sourceReference: short,
});
export const mediaInput = z.strictObject({
  role: z.enum(['hero','gallery','video','evidence']), reference: https.optional(),
  data: z.string().min(1).max(90000).optional(),
  mime: z.enum(['image/jpeg','image/png','image/webp','application/pdf']).optional(),
  caption: short.optional(), alt: short.optional(), credit: short.optional(),
  provenance: short, rights: z.enum(['pending','cleared','restricted']),
  illustrative: z.boolean().default(false), position: z.number().int().min(0).max(1000).default(0),
}).refine(value => Boolean(value.reference) !== Boolean(value.data && value.mime), 'Supply a reference or an upload')
  .refine(value => value.role !== 'evidence' || !value.illustrative, 'Illustrations cannot serve as evidence')
  .refine(value => value.role === 'evidence' || value.mime !== 'application/pdf', 'PDF files are evidence only');
export const recordMediaInput = mediaInput.safeExtend({ licenseUrl:https.optional() });
export const mediaUpdate = z.strictObject({ rights: z.enum(['pending','cleared','restricted']), caption: short.optional(),
  alt: short.optional(), credit: short.optional(), position: z.number().int().min(0).max(1000).optional(),
  makeHero:z.boolean().optional() });
export const recordMediaUpdate = mediaUpdate.extend({ provenance:short.optional(), illustrative:z.boolean().optional(), detached:z.boolean().optional(), licenseUrl:https.nullable().optional() });
export const withdrawVerification = z.strictObject({ reason: long });
export const recommendationInput = z.strictObject({
  role: z.enum(['required','recommended','optional','vehicle','service']),
  target: z.enum(['product','variant','category','vehicle','configuration']), id: canonicalId, notes: long.optional(),
});
export const recommendationChange = z.union([
  recommendationInput.pick({role:true,notes:true}),
  z.strictObject({remove:z.literal(true)}),
]);
export const disciplineChoices = common.disciplines.unwrap().element.extend({demoOnly:z.boolean()}).array();
export const enquiryInput = z.strictObject({
  kind: z.enum(['interest','information','participation']), contentId: canonicalId.optional(), sessionId: canonicalId.optional(),
  name: short, email: z.email().max(254).transform(email => email.toLowerCase()),
  phone: z.string().trim().regex(/^[+0-9 ().-]{6,30}$/).optional(), participantCount: z.number().int().min(1).max(100).optional(),
  experienceLevel: short.optional(), message: z.string().trim().max(4000).optional(),
  consentAccepted: z.literal(true), consentReference: short, captchaToken: z.string().min(1).max(4096),
}).refine(value => value.kind !== 'participation' || (value.contentId && value.sessionId && value.participantCount), 'Select a session and specify the number of participants')
  .refine(value => !value.sessionId || value.contentId, 'Select the experience for this session');
export const enquiryQuery = pageQuery.extend({
  demo: demoFilter,
  pending: z.literal('true').optional(), experienceId:canonicalId.optional(),
  universe: universe.optional(),
  q: short.optional(), status: enquiryStatus.optional(), kind: z.enum(['interest','information','participation']).optional(),
  participation: z.enum(['confirmed','cancelled']).optional(), sessionId:canonicalId.optional(), destinationId:canonicalId.optional(),
});
export const destinationConsent = 'adventure-destination-notification-v1';
export const destinationSubscriptionInput = z.strictObject({
  name:short, email:z.string().trim().pipe(z.email().max(254)).transform(email => email.toLowerCase()),
  consentAccepted:z.literal(true), consentReference:z.literal(destinationConsent), captchaToken:z.string().min(1).max(4096),
});
export const destinationSubscriptionReceipt = z.object({ status:z.literal('received') });
export const enquiryUpdate = z.strictObject({ status: enquiryStatus.optional(), assignedTo: canonicalId.nullable().optional(), note: long.optional() });
export const participationInput = z.strictObject({ status: z.enum(['confirmed','cancelled']) });
export const attendanceInput = z.strictObject({ attendance: z.enum(['attended','absent']) });

export const contentRow = z.object({
  id: z.uuid(), kind, slug, title: z.string(), summary: z.string(), publication, featured: z.boolean(),
  revision, universes: z.array(universe), updatedAt: z.iso.datetime(), isDemo: z.boolean(),
  editorialConcept: z.boolean(),
  details: z.record(z.string(), z.unknown()), organiserId: z.uuid().nullable(), organiser: z.string().nullable(),
  access: z.string().nullable(), verification: z.string().nullable(), versionId: z.uuid().nullable(),
  hero: z.object({ id:z.uuid(), reference:z.string().nullable(), alt:z.string().nullable() }).nullable(),
  routeCount: z.number(), experienceCount: z.number(), nextSession: z.iso.datetime().nullable(),
});
export const sessionRow = z.object({
  id: z.uuid(), experienceId: z.uuid(), title: z.string(), startsAt: z.iso.datetime(), endsAt: z.iso.datetime(),
  timezone: z.string(), capacity: z.number().int(), confirmed: z.number().int(), pending: z.number().int(),
  status: z.union([sessionStatus,z.literal('full')]), revision, meetingPoint: z.string().nullable(),
  location: z.string().nullable(), organiser: z.string().nullable(),
});
export const enquiryRow = z.object({
  id: z.uuid(), kind: z.string(), name: z.string(), email: z.string(), status: enquiryStatus,
  title: z.string().nullable(), sessionId: z.uuid().nullable(), participation: z.string().nullable(), createdAt: z.iso.datetime(),
  contentId:canonicalId.nullable().optional(), consentReference:z.string().optional(),
});
export const organiserRow = z.object({
  id: z.uuid(), name: z.string(), kind: z.string(), verified: z.boolean(), relationship: z.string(), revision,
});
export const recordId = z.object({ id: z.uuid() });
export const receipt = recordId.extend({ status: z.literal('received') });
export const results = <T extends z.ZodType>(item: T) => z.object({
  items: z.array(item), total: z.number().int(), limit: z.number().int(), offset: z.number().int(), hasMore: z.boolean(),
});
export const reviewQuery = contentQuery.extend({ kind: kind.optional(), issue: short.optional(),
  queue: z.enum(['attention','verification','expiry','incomplete','published','access','organisers','media']).optional() });
export const reviewCode = z.enum(['universe', 'cover', 'destination', 'activity', 'gpxActivity', 'gpxMissing', 'gpxApproval', 'conflict', 'access', 'organiser', 'eligibility', 'safety', 'cancellation', 'active', 'contact', 'rights', 'expired', 'expiry']);
export const reviewRow = z.object({
  id:z.uuid(),kind,title:z.string(),publication,issues:z.array(z.string()),
  problems:z.array(z.object({code:reviewCode,title:z.string(),message:z.string()})),
  universes:z.array(universe),hero:contentRow.shape.hero,
});
export const reviewPage = results(reviewRow).extend({
  counts:z.object({attention:z.int(),published:z.int(),verification:z.int(),incomplete:z.int(),expiry:z.int()}),
});
const dashboardItem = reviewRow.pick({id:true,kind:true,title:true,publication:true,issues:true});
export const dashboardRow = z.object({
  attentionCount: z.number(), attention: dashboardItem.array(),
  preparation: dashboardItem.extend({hero:contentRow.shape.hero}).array(),
  upcoming: sessionRow.pick({id:true,title:true,status:true}).extend({
    startsAt:z.iso.datetime({offset:true}), hero:contentRow.shape.hero, universes:z.array(universe),
  }).array(),
  recent: enquiryRow.pick({id:true,name:true,kind:true,title:true,status:true}).extend({
    createdAt:z.iso.datetime({offset:true}),
  }).array().nullable(),
  expiry: z.array(z.object({id:z.uuid(),title:z.string(),expiresAt:z.iso.datetime({offset:true}),expired:z.boolean()})),
  destinations: z.number(), routes: z.number(), experiences: z.number(), sessions: z.number(),
  enquiries: z.number().nullable(), routesToVerify: z.number(), expiring: z.number(), experiencesIncomplete: z.number(),
});

export const publicMedia = z.object({
  id: z.uuid(), role: z.string(), reference: z.string().nullable(), alt: z.string().nullable(),
  caption: z.string().nullable(), credit: z.string().nullable(), illustrative: z.boolean(),
});
export const attributedMedia = publicMedia.extend({ sourceUrl:z.string().nullable().optional(), licenseUrl:z.string().nullable().optional() });
export const recommendationRow = z.object({
  id: z.uuid(), role: z.string(), target: z.string(), targetId: z.uuid(), title: z.string(),
  slug: z.string().nullable(), notes: z.string().nullable(), variant: z.string().nullable(),
  configuration: z.string().nullable(), manufacturerSlug: z.string().nullable(),
  demoProduct: z.object({ image:z.string().nullable(),alt:z.string().nullable(),priceMinor:z.number().nullable(),currency:z.string().nullable() }).nullable(),
});
const linkRow = z.object({ id:z.uuid(), title:z.string(), kind, role:z.string(), isDemo:z.boolean().optional() });
export const geometry = z.object({ type: z.literal('MultiLineString'), coordinates: z.array(z.array(z.tuple([z.number(),z.number()]))) });
export const collectionQuery = pageQuery.extend({ q:short.optional() });
export const collectionRow = z.object({ id:canonicalId, slug, title:z.string() });
export const staffContentDetail = contentRow.extend({
  blocks: common.blocks.unwrap(), seoTitle: z.string().nullable(), seoDescription: z.string().nullable(),
  issues: z.array(z.string()), links: z.array(linkRow), linkedFrom: z.array(linkRow), disciplines: common.disciplines.unwrap(),
  routeIds:z.array(canonicalId).optional(), experienceIds:z.array(canonicalId).optional(),
  collectionIds:z.array(canonicalId).optional(), collections:z.array(collectionRow).optional(),
  destinationVerifications:z.array(z.object({
    revision, status:z.enum(['pending','verified','needs_review']).nullable(), verifiedOn:z.iso.date().nullable(),
    notes:z.string().nullable(), actor:z.string(), recordedAt:z.iso.datetime(),
  })).optional(),
  supportingOrganisers: z.array(z.uuid()), media: z.array(attributedMedia.extend({
    rights:z.string(), provenance:z.string(), detached:z.boolean().optional(), position:z.number().int().optional(),
  })),
  versions: z.array(z.object({ id: z.uuid(), version: z.number(), geometry: geometry.nullable(),
    source: z.string(), approvedAt: z.iso.datetime().nullable(), mediaId: z.uuid().nullable() })),
  accessAuthority: accessAuthority.nullable(),
  verifications: z.array(z.object({ id: z.uuid(), route_version_id: z.uuid().nullable(), route_revision: z.number().int().nullable(),
    result: z.string(), source_name: z.string(), confirmed_at: z.iso.date().nullable(), authority_contact: z.string().nullable(),
    segment_reference: z.string().nullable(), public_conditions: z.string().nullable(),
    source_url: z.string().nullable(), reference: z.string().nullable(), valid_until: z.iso.datetime(), notes: z.string().nullable(), withdrawn_at: z.iso.datetime().nullable(),
    withdrawal_reason: z.string().nullable() })),
  restrictions: z.array(z.object({ id: z.uuid(), route_version_id: z.uuid(), kind: z.string(),
    description: z.string(), source_reference: z.string() })),
  recommendations: z.array(recommendationRow),
  dailyTipIds:z.array(canonicalId).optional(),
  availableTips:z.array(z.object({id:canonicalId,headline:short,content:z.string()})).optional(),
  guides: z.array(z.object({ id: canonicalId, slug, title: z.string() })),
  history: z.array(z.object({ action: z.string(), actor: z.string(), at: z.iso.datetime() })),
});

export const publicContentRow = contentRow.pick({ id:true,kind:true,slug:true,title:true,summary:true,featured:true,details:true,universes:true }).extend({
  kind: publicKind, isDemo: z.boolean(), position: position.nullable(),
  editorialConcept: z.boolean(),
  blocks: common.blocks.unwrap(), seoTitle: z.string().nullable(), seoDescription: z.string().nullable(),
  organiser: z.object({ name: z.string(), description: z.string().nullable(), website: z.string().nullable(), contact: z.string().nullable() }).nullable(),
  hero: publicMedia.nullable(),
});
export const discoveryGuide = z.object({
  id: canonicalId, slug, title: z.string(), summary: z.string(), minutes: z.number().int(),
  hero: z.object({ mediaRef: canonicalId, href: z.string(), alt: z.string().optional(), caption: z.string().optional(),
    credit: z.string().optional(), illustrative: z.boolean().optional() }).nullable(),
});
const destinationLink = publicContentRow.pick({
  id:true, kind:true, slug:true, title:true, summary:true, universes:true, details:true, position:true, hero:true,
  editorialConcept:true, isDemo:true,
}).extend({ hero:attributedMedia.nullable(), geometry:geometry.nullable(), disciplines:common.disciplines.unwrap() });
export const publicContentDetailBase = publicContentRow.extend({
  routeAccess: z.discriminatedUnion('status', [
    z.object({ status: z.literal('confirmed'), institution: short, confirmedAt: z.iso.date(), conditions: short.nullable() }),
    z.object({ status: z.enum(['unconfirmed','partial','expired']), authority: accessAuthority.nullable() }),
  ]).nullish(),
  geometry: geometry.nullable(), gpxMediaId: z.uuid().nullable(), media: z.array(publicMedia),
  elevationProfile: z.array(z.array(z.tuple([z.number().nonnegative(),z.number()]))).nullable(),
  related: z.array(z.object({ kind: publicKind,slug,title:z.string() })), recommendations: z.array(recommendationRow),
  disciplines: common.disciplines.unwrap(),
  guides: z.array(discoveryGuide),
  dailyTipIds: z.array(canonicalId),
  linkedRouteIds:z.array(canonicalId).optional(),
  linkedDestinations: z.array(z.object({ id: canonicalId, slug, title: z.string(), region: z.string().nullable(),
    position: position.nullable(), points })),
});
export const publicContentDetail = publicContentDetailBase.extend({
  hero:attributedMedia.nullable(), media:z.array(attributedMedia),
  linkedDestinations:z.array(publicContentDetailBase.shape.linkedDestinations.element.extend({ points:z.array(destinationPoint) })),
  destinationLinks:z.object({
    routes:z.array(destinationLink), experiences:z.array(destinationLink), collections:z.array(destinationLink),
    destinations:z.array(destinationLink),
  }).nullish(),
});
export const publicSession = sessionRow.pick({ id:true,experienceId:true,title:true,startsAt:true,endsAt:true,timezone:true,status:true }).extend({
  slug, isDemo:z.boolean(), position:position.nullable(), hero:publicMedia.nullable(),
  available:z.number(), priceMinor:z.number().nullable(), currency:z.string().nullable(), acceptingRequests:z.boolean(),
});
export const eventQuery = pageQuery.extend({
  from: z.iso.date().optional(), until: z.iso.date().optional(),
  includeUndated: z.enum(['true','false']).optional(),
  experienceId: canonicalId.optional(),
});
export const eventParticipation = z.enum([
  'open','upcoming','full','closed','cancelled','completed','postponed','interest','information',
]);
export const publicEvent = publicContentRow.pick({
  slug:true,title:true,summary:true,featured:true,universes:true,isDemo:true,hero:true,
}).extend({
  id:z.uuid(), experienceId:z.uuid(), eventType:z.string().nullable(),
  destination:z.object({slug:z.string(),title:z.string(),region:z.string().nullable()}).nullable(),
  location:z.string().nullable(), meetingPoint:z.string().nullable(),
  participation:eventParticipation,
  session:publicSession.extend({
    capacity:z.number().int(), confirmed:z.number().int(), opensAt:when.nullable(),
  }).nullable(),
});
export const organiserDetail = organiserRow.extend({
  profile:z.record(z.string(),z.unknown()), partnerId:z.uuid().nullable(),
  experiences:z.array(z.object({id:z.uuid(),title:z.string()})),
});
export const enquiryDetail = enquiryRow.omit({sessionId:true,createdAt:true,contentId:true,consentReference:true}).extend({
  phone:z.string().nullable(), message:z.string().nullable(), participant_count:z.number().nullable(),
  assigned_to:z.uuid().nullable(), session_id:z.uuid().nullable(), content_id:z.uuid().nullable(),
  experience_level:z.string().nullable(), consent_reference:z.string(), created_at:z.iso.datetime(),
  attendance:z.string().nullable(), notes:z.array(z.object({body:z.string(),author:z.string(),at:z.iso.datetime()})),
});
export const sessionDetail = z.object({
  id:z.uuid(), experience_id:z.uuid(), organiser_id:z.uuid().nullable(), location_id:z.uuid().nullable(),
  title:z.string(), starts_at:z.iso.datetime(), ends_at:z.iso.datetime(), timezone:z.string(), capacity:z.number(),
  confirmed:z.number(), pending:z.number(), revision, status:sessionStatus, meeting_point:z.string().nullable(),
  minimum_participants:z.number().nullable(), opens_at:z.iso.datetime().nullable(), closes_at:z.iso.datetime().nullable(),
  price_minor:z.number().nullable(), currency:z.string().nullable(), cancellation_reason:z.string().nullable(),
  organiser:z.string().nullable(), location:z.string().nullable(),
});
export const browseQuery = publicQuery.extend({
  kind:publicKind.optional(), activity:short.optional(), region:short.optional(), difficulty:short.optional(),
  category:short.optional(), season:slug.optional(), discipline:short.optional(), destination:slug.optional(),
  includeConcepts: z.literal('true').optional(),
});

export const publicSessionQuery = sessionQuery.omit({demo:true,upcoming:true}).extend({ events: z.enum(['true']).optional() });
