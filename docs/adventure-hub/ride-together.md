# Ride Together

Ride Together is the event view of Adventure Hub. Every event row comes from a published experience and its session, or from an undated published experience. The three WEB pages reuse the public Header and Footer, the Adventure enquiry form, the map and stored track components, and the canonical detail links for destinations, routes, products, Adventure Club and Kit Builder.

## Routes

| Route | Behaviour |
| --- | --- |
| `/adventure-hub/ride-together` | Featured eligible session, upcoming events and interest-only experiences, URL-backed universe, region and date filters, ecosystem links |
| `/adventure-hub/ride-together/calendar` | Monday-first Bucharest calendar and agenda, date selection, list view and calendar recommendations. URL state includes month, selected day, view, universe, region and event type. |
| `/adventure-hub/ride-together/[slug]` | Canonical experience detail. The optional `session` query parameter selects an individual occurrence. |
| `/evenimente` and `/descopera/evenimente` | Existing entry points redirect into Ride Together. Known legacy fictional preview links preserve their calendar date and universe when available. |
| `/adventure-hub/experiente/[slug]` | Existing Adventure Hub experience detail remains supported. |

The featured panel chooses the first eligible upcoming session with the existing KM0 **Conținut recomandat** flag. The earliest eligible upcoming session is used when none is featured. Calendar day calculations use the civil dates in `Europe/Bucharest`. A session ending at local midnight does not occupy the following calendar day.

## Domain and local data

The two new GET operations reuse `adventure_content`, `adventure_sessions`, `adventure_session_capacity`, `adventure_organisers`, `adventure_universes`, `adventure_links`, `adventure_media` and `adventure_recommendations`. Participation uses the existing enquiries and participation tables and confirmation workflow. Migrations 044, 046 and 047 remain the schema baseline. Ride Together requires no additional migration.

On local PostgreSQL `km0_demo_local`, `apps/api/scripts/seed-adventure-local.cjs` adds seven stable Ride Together experiences and six dated sessions. These include five universes, linked destinations, open and scheduled dates, a 20/20 session, a cancelled date, a completed date, overlapping dates, a three-day session and an undated interest experience. Confirmed counts are persisted as participation rows. The seed preserves records already present, so dates are relative to the first run. Staff can update them in KM0. The local database held 29 demonstration experiences and 49 sessions at verification. Eleven event rows were eligible for the Ride Together public preview. The earlier unverified demonstration organisers remain available in KM0.

From `apps/api`, local fixture setup uses `ENVIRONMENT=development DATABASE_URL=postgresql://127.0.0.1:5432/km0_demo_local node scripts/seed-adventure-local.cjs`. WEB and KM0 point to the running local NestJS API via `ESTBIKE_API_BASE_URL`. Only a loopback local database in development can return demonstration event rows. Demo destinations linked from Ride Together use the same local eligibility gate. Demo GPX is excluded from public delivery.

## Acceptance results

| Check | Result |
| --- | --- |
| Entry points and filtering | Chromium opened Ride Together from the homepage and Adventure Hub. Legacy URL, universe, region, date range and event type filtering were exercised against PostgreSQL-backed responses. |
| Calendar | Chromium exercised previous and next month, today, day selection, month reset, Calendar/List synchronisation and a three-day session spanning three dates. Two sessions share a day in the fixture. A direct February 2028 check returned February 29. |
| Detail and cross-links | Chromium matched the selected session, title and occupancy against the API. Linked destination, universe-scoped Adventure Map, Adventure Club and Kit Builder returned successful pages. |
| Intake | The Adventure API integration test verified guest and authenticated submissions, duplicate request idempotency, confirmed headcount, cancellation, publication visibility and concurrency at capacity. The Chromium guest flow used an explicitly simulated reCAPTCHA token and response with the real form, server action, NestJS API and PostgreSQL. The receipt showed that confirmation was pending. |
| KM0 | Chromium opened the submitted request, its session and the experience editor using the existing local KM0 session. The HTTP integration test scheduled and cancelled a session through staff endpoints and observed the updated public state. It also checked publication, concurrent confirmation and permission enforcement. |
| Demo visibility | The public list, detail and media guard was exercised under production environment flags inside an isolated local process after connecting to the local test database. No production service was contacted. |
| Equipment | Eligible catalogue references are resolved through the existing product endpoint. The only locally published linked product was hidden by the storefront. The linked product card was omitted and the Kit Builder linked with universe context. A public product-card click could not be verified against this dataset. |

The WEB build, WEB typecheck, scoped WEB lint and local Adventure HTTP checks passed. An API outage returned a retry control without substituting a hardcoded event. Local simulation affects reCAPTCHA for the submission checks and S3-compatible storage for API integration tests. Membership activation, third-party notifications and payments were outside the acceptance run. Production publication, media rights and live reCAPTCHA remain business and configuration dependencies.

## Responsive comparison

Screenshots use Chromium with local PostgreSQL and the API. The [width-by-width results](../../assets/screenshots/ride-together/responsive-checks.json) cover 1920, 1440, 1024, 768 and 390 px. An initial mobile landing overflow was corrected and rechecked.

| Page | Desktop | Mobile | Compared with the reference |
| --- | --- | --- | --- |
| Landing | [1440 px](../../assets/screenshots/ride-together/landing-1440.png) | [390 px](../../assets/screenshots/ride-together/landing-390.png) | Full-bleed group photography, stacked title, diagonal featured image, universe strip, four-card desktop grid and two ecosystem panels. Content and dates come from the local catalogue of events. |
| Calendar | [1440 px](../../assets/screenshots/ride-together/calendar-1440.png) | [390 px](../../assets/screenshots/ride-together/calendar-390.png) | Shallow sunset hero, shared filters, side-by-side month and agenda on desktop, dots and an agenda below on mobile. The toolbar uses an Apply action for URL-backed filters. |
| Detail | [1440 px](../../assets/screenshots/ride-together/detail-1440.png) | [390 px](../../assets/screenshots/ride-together/detail-390.png) | Cinematic header and metadata strip, itinerary, location and organiser panels, participation sidebar and related cards. The selected demonstration uses an illustrative location panel. The equipment area shows Kit Builder while the catalogue reference is hidden. |

See the [media manifest](ride-together-media.md) and the [remaining-work register](remaining-work.md) for outstanding approvals and contracts.
