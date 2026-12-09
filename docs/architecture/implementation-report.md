# EST BIKE backend implementation report

## Repository and governance

The [baseline assessment](current-state.md) records the independently installed npm applications, local frontend datasets, the first MySQL schema and the legacy staff token contract. The [root README](../../README.md) diagrams the current and target platform. The root and application AGENTS files specify ownership, safe migrations, verification and approval boundaries. The [ADRs](../decisions/README.md), [API matrix](../api/implementation-status.md), [domain documents](../domains/README.md), [roadmap](../roadmap/backend-roadmap.md), contribution guide and security policy describe the commitments and open decisions.

## Architecture and contracts

NestJS remains one deployable application. Core owns configuration, database connectivity, health, request correlation and HTTP error handling. Domain modules own the route boundaries, persistence and workflow changes described in the API matrix. The public website and KM0 remain on their existing demo flows. The shared transport client separates public intake from server-side operator credentials. OpenAPI and Swagger are opt-in on local instances. The checked-in TypeScript contract is generated from OpenAPI.

The forward path uses public and staff namespaces. The legacy request controller still serves the original public and staff routes, shapes and statuses. The new sales and workshop routes use the same request data and share the original idempotency and optimistic versions. The existing staff bearer-token contract remains available for legacy clients. Removal depends on verified consumer migration and explicit approval.

## Database and security

|Migration|Delivered model|
|---|---|
| 001 | Existing request IDs, contact snapshots, quote and service tables, versioned history and retry keys |
| 002 | Staff accounts, role grants, local sessions, locations, staff assignments and audit events |
| 003 | CRM customers, manufacturers, vehicles, variants, commercial listings, product categories, products and canonical SKUs |
| 004 | Sales assignment and its versioned history linked to existing request history |
| 005 | Supplier sources and staged changes, manual rates and pricing rules, SKU price history, warehouse stock and stock movements |
| 006 | Reviewed variant compatibility assertions with evidence and attribution |

The current models use PostgreSQL foreign keys, stable UUIDs, version or sequence constraints and domain-specific indexes. Writes retain atomic boundaries where workflows update current state, history and audit. Exchange rates use exact fixed decimal storage and price amounts use integer minor units. The upgrade check creates a record under migration 001, applies later migrations twice, and proves the same receipt, detail and history survive.

New staff routes require a hashed, expiring development session and granular permissions. Location and warehouse access are enforced by the API. Workshop and operational reporting currently require global location scope. Development access is opt-in and disabled in production. CRM creation, publication, assignment, confirmation, import review, price and inventory operations record audit events. Public compatibility omits internal evidence.

## Functional boundaries

- Canonical catalogue creation and publication, staff CRM records, sale assignment, service confirmation and dashboard counts are implemented foundations. The dashboard supports a submission date range and workshop location filter.
- Suppliers can stage a CSV and record review. Controlled catalogue publication and rollback are designed and remain pending. Pricing history and physical inventory movements are separate from supplier quantities. Pricing approval, reservations, reconciliation and real supplier synchronisation are pending.
- Reviewed compatibility is implemented. Private Garage data, service history, favourites and saved kits depend on verified customer identity and ownership linking.
- Production staff onboarding, email delivery, MFA, richer sales states, workshop scheduling/capacity, commercial calculation rules and provider agreements remain outstanding. Commerce, CMS, Adventure, Loyalty, media, notifications and advanced reporting are documented in [remaining-platform.md](../domains/remaining-platform.md).

## Validation

- API: clean dependency installation from the lockfile, TypeScript build, source lint, API and shared client type checks, and 13 passing unit and HTTP test cases on isolated PostgreSQL 14. Coverage includes legacy upgrade and replay, concurrent writes, access control, location scope, revocation, catalogue publication, CSV fixtures, physical stock and reviewed compatibility.
- Frontends: lint and type checks passed for the public website and KM0. KM0's standard build passed. The website generated 285 pages with Webpack after the Turbopack build stalled locally.
- Documentation: 10 Mermaid diagrams parsed successfully and repository Markdown links were checked. The GitHub workflow file was parsed locally. CI is configured for an ephemeral PostgreSQL 16 service and has no observed GitHub run in this checkout.
- AWS: the platform targets RDS PostgreSQL and ElastiCache for Valkey. This implementation did not change cloud infrastructure. Existing MySQL records, if needed, require a separate verified transfer.
