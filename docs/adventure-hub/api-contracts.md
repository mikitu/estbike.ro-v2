# Adventure Hub API

Contracts are generated into `packages/contracts/api.d.ts` using `npm run generate:contracts` in `apps/api`. The API exposes the local Swagger definition at `/openapi.json`. KM0 uses its existing path-typed staff transport. WEB uses `packages/api-client/adventure.ts`.

See [Adventure authoring](adventure-authoring.md) and the [canonical content import workflow](content-import.md) for entity selection, route and experience classification, preview and owner approval.

## Staff at /v1/staff/adventure

| Resource | Operations |
| --- | --- |
| `dashboard`, `review` | GET counts and review issues with universe filtering |
| `content/:kind`, `records/:id` | GET registries and details |
| `records`, `records/:id` | POST create, PATCH update with expected revision |
| `records/:id/publication` | PATCH editorial lifecycle with expected revision |
| `records/:id/media`, `records/:id/media/:asset` | POST asset/reference, PATCH attribution, rights and destination gallery visibility |
| `destinations/:id/preview`, `collections` | GET staff preview and searchable published Adventure 365 collection selector |
| `records/:id/recommendations` | POST reference to a canonical catalogue record |
| `routes/:id/versions`, `routes/:id/versions/:version/approval` | POST GPX revision and explicit approval |
| `routes/:id/verifications`, `routes/:id/restrictions` | POST verification evidence and restrictions |
| `routes/:id/verifications/:verification/withdrawal` | PATCH withdrawal with a reason |
| `organisers`, `organisers/:id` | GET list/detail, POST create, PATCH edit |
| `sessions`, `sessions/:id` | GET filtered list/detail, POST schedule, PATCH fields or operational state |
| `enquiries`, `enquiries/:id` | GET registry/detail, PATCH status, operator and note |
| `enquiries/:id/participation`, `enquiries/:id/attendance` | POST confirm/cancel participation or record attendance |
| `media/:id` | GET authorised private media |

The domain uses `adventure.read`, `adventure.manage`, `adventure.publish` and `adventure.enquiries`. The last grant protects operator access to customer personal data. Reads use bounded offset pagination with authoritative totals.

## Public at /v1/public/adventure

`GET /content` provides three featured-sort pages across a universe. `GET /browse` provides a mixed registry with dedicated type, universe, activity, region, difficulty and text filters. `GET /content/:kind` and `GET /content/:kind/:slug` provide resource-specific listing and detail. `GET /sessions` supplies future visible sessions and remaining capacity. `GET /media/:id` serves a cleared public asset or the current eligible GPX file.

With the discovery migration, `GET /discovery?universe=velo` includes published route and experience concepts alongside eligible operational records. The detail endpoint accepts `includeConcepts=true`. `GET` and `PATCH /v1/staff/adventure/discovery/:universe` read and update the configuration where a page is configured. Updates require `adventure.publish` and the expected revision.

`POST /enquiries` accepts guest or website-account submissions. Supply a UUID `Idempotency-Key`, the current consent reference, and the CAPTCHA token for `adventure_enquiry`. The API validates action, hostname, score and freshness. It persists the original request, deduplicates retries and returns `received` plus the enquiry UUID. The response does not confirm participation. Public projections omit enquiry, evidence and participation identities and private source fields.

Local form submission tests mock only Google's response and use the local database and S3 simulator. Live CAPTCHA requires the server-side secret, allowed hostnames and a site key. The WEB form uses the existing website session cookie on the server.

## Destination experience

- `GET /destinations` lists canonical public destinations for WEB cards, lists and the shared Adventure Map. It accepts `universe`, `q`, `region`, `activity`, `season`, `sort`, `page` and `pageSize`. Search matches the title, slug, summary, region, county and locality. Text matching is case-insensitive and accommodates Romanian accents. The region, activity and season facets reflect the selected universe. Activity values come from destination data, scoped disciplines and eligible linked routes. Season values come from the destination's stored suitability.
- Destination index sorting supports `recommended`, `name-asc`, `name-desc` and `recent`. Recommended prioritizes featured destinations, their authored display order, creation time, name and UUID. Recent uses record creation time. Page size defaults to six and is capped at 100. The response reports the actual page, total pages, matching record count and previous/next availability. An oversized valid page resolves to the last available page. An empty result has page one and zero total pages.
- Destination index cards include authorized cover media, coordinates, public display attributes and eligible route, discoverable experience and cleared gallery-image counts. The project uses the same public content eligibility rules for cards and destination detail.
- `GET /content/destination/:slug` provides structured attributes, visitor preparation, regional story, landmarks, media, highlights and published guides. `destinationLinks` groups published associated routes, experiences, Adventure 365 collections and adjacent destinations. Published editorial concepts participate in discovery. The only route lines in these results belong to currently approved GPX versions with verified and permitted access.
- The `destination` slug filter on `GET /browse` and `GET /discovery` traverses existing canonical relationships. Related entities keep their own pages and publication rules.
- `GET /v1/staff/adventure/destinations/:id/preview` requires `adventure.read` and returns the WEB shape for a saved revision. Relationships and media still use public eligibility. `GET /v1/staff/adventure/collections` searches published canonical season records with `q`, `limit` and `offset`.
- The staff record PATCH accepts destination-only `routeIds`, `experienceIds` and `collectionIds` in addition to existing outgoing links and guide IDs. An omitted relationship array preserves the current set. A supplied array replaces the editable canonical relationships of its type. Save uses `expectedRevision`.
- Destination media slots reference owned images and videos. The destination response includes available source and licence URLs on cleared assets. KM0 can detach an unreferenced destination asset, then restore it with the same UUID. This preserves its rights record and file.
- `POST /destinations/:slug/subscriptions` accepts a name, email, explicit consent, consent reference `adventure-destination-notification-v1` and a CAPTCHA token for `adventure_enquiry`. It returns `received` for both a first registration and a repeat with the same normalized email. The destination must be canonical, published and enabled for notifications. Staff may filter `GET /v1/staff/adventure/enquiries` by `destinationId` with `adventure.enquiries`.

## Ride Together

`GET /v1/public/adventure/events` returns a paginated event projection sorted by session start. `from` and `until` are Bucharest calendar dates. The query returns sessions overlapping the half-open date window. `experienceId` scopes results to one experience and `includeUndated=true` includes eligible experiences without dated sessions. It supplies the experience identity and feature flag, related destination and region, event type, public photography, demonstration classification, operational and participation state and confirmed occupancy. Capacity totals exclude pending enquiries.

`GET /v1/public/adventure/events/:slug` returns the published experience and its approved media, organiser and content relationships. Both endpoints use the canonical publication view. The local development preview additionally permits published, eligible demo records from loopback local databases, including associated destination reads and cleared photos. The existing enquiry endpoint uses the same local guard when accepting a request against a demonstration event. The existing upcoming-sessions contract is retained.
