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
| `records/:id/media`, `records/:id/media/:asset` | POST asset/reference, PATCH attribution and rights |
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

## Ride Together

`GET /v1/public/adventure/events` returns a paginated event projection sorted by session start. `from` and `until` are Bucharest calendar dates. The query returns sessions overlapping the half-open date window. `experienceId` scopes results to one experience and `includeUndated=true` includes eligible experiences without dated sessions. It supplies the experience identity and feature flag, related destination and region, event type, public photography, demonstration classification, operational and participation state and confirmed occupancy. Capacity totals exclude pending enquiries.

`GET /v1/public/adventure/events/:slug` returns the published experience and its approved media, organiser and content relationships. Both endpoints use the canonical publication view. The local development preview additionally permits published, eligible demo records from loopback local databases, including associated destination reads and cleared photos. The existing enquiry endpoint uses the same local guard when accepting a request against a demonstration event. The existing upcoming-sessions contract is retained.
