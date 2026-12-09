# Repository baseline

This assessment describes the checkout before the architecture work.

| Area | Observed baseline |
| --- | --- |
| Repository | `apps/web`, `apps/km0`, `apps/api` and screenshots in `assets`. Each application uses npm with its own lockfile. Root workspace tooling, deployment manifests and CI were absent. |
| Public website | Next.js App Router. Shop, catalogue, manufacturer, Garage, kit and adventure views use local TypeScript data. Offer and service forms simulate submission. Garage persists demo state in the browser. The checkout contains no server route forwarding the forms to the API. |
| KM0 | Separate Next.js application with demo login, dashboard and request data in `lib/demo.ts`. No backend session verification or network client was observed in the KM0 source. |
| API | NestJS 11, TypeScript, Zod and mysql2. The application module owns the health and request controllers. Business validation and persistence are in flat source files. |
| Data | MySQL InnoDB. Migration 001 creates common requests, offer and appointment subtypes, and versioned status history. Contact and vehicle data are submission snapshots. No canonical customer, catalogue, staff or location tables existed. |
| Compatibility | `GET /health`, public `POST /v1/requests`, staff list, detail and patch are tested together. Preserve plain legacy response bodies, date formats, error shape, request and actor IDs, optional idempotency keys and optimistic versions. |
| Security | Staff bearer tokens are loaded from the API environment. All configured operators have the same legacy access. Existing validation, bounded pagination, CORS on intake and cache control are useful. Identified gaps include granular permissions, revocable sessions, structured audit beyond status history, public abuse controls and browser-to-server integration. |
| Validation | API has a Node HTTP integration suite against an isolated MySQL database. Both frontend applications provide ESLint and Next.js build scripts. No root automation or shared test runner was present. |
| Documentation | API README, website asset documentation and environment example were present. No root and application AGENTS files or architecture decision records were observed. |
| Working tree | The API, KM0 and some screenshots were already untracked. Treat these as existing work. |

The frontend data and API submission types overlap. Promote canonical data through API contracts as domains become persistent. Build access, audit, catalogue and operational capabilities in that order. Keep the legacy route as a compatibility adapter. Provider credentials, production identities, approved commercial calculations and deployment configuration belong to later controlled work.
