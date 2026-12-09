# API implementation matrix

Names below omit `/v1` where another prefix is shown. The [OpenAPI instructions](../../apps/api/README.md#platform-api) explain how to inspect every implemented operation and permission.

|Domain and endpoint|Access|Status|Database dependency|Permission and coverage|
|---|---|---|---|---|
| Health · `/health`, `/health/live`, `/health/ready` | Public | Implemented | PostgreSQL schema or migrations for readiness | No grant. HTTP tests cover legacy and upgraded schema readiness. |
| Legacy requests · `POST /v1/requests` | Public | Implemented | Migration 001 | No grant. Validated and idempotent. |
| Legacy requests · `GET /v1/requests`, `GET /v1/requests/:id`, `PATCH /v1/requests/:id/status` | Staff legacy | Implemented | Migration 001 | Configured operator token. Tests cover authorisation, version conflict and history. |
| Identity · `/v1/staff/me`, `/v1/staff/session/logout` | Staff | Local | Migration 002 | Valid active development session. Revocation and production isolation tested. |
| Organisation · `/v1/staff/locations` | Staff | Local | Migration 002 | Location read or manage permission and scope. Assignment scoping tested. |
| CRM · `/v1/staff/customers`, `/v1/staff/customers/:id` | Staff | Implemented | Migration 003 | CRM read/manage. Private contact fields and staff enforcement tested. |
| Manufacturers and vehicles · `/v1/public/manufacturers`, `/v1/public/vehicles`, matching staff lists, details and creation/publication commands | Public published or staff | Implemented foundation | Migration 003 | Manufacturer and vehicle permissions on staff routes. Drafts and listing prerequisite tested. |
| Products and categories · `/v1/public/categories`, `/v1/public/products` and matching staff routes | Public published or staff | Implemented foundation | Migration 003 | Products read/manage/publish. Category hierarchy and SKU uniqueness tested. |
| Sales · `/v1/public/sales/enquiries`, `/v1/staff/sales/enquiries`, detail and assignment | Public intake or staff | Partial | Migrations 001 and 004 | Sales read/assign. Same receipts and versions as legacy are tested. Initial intake accepts quote requests. |
| Workshop · `/v1/public/workshop/appointment-requests`, `/v1/staff/workshop/appointments`, detail and confirmation | Public intake or staff | Partial | Migration 001 | Workshop read/manage plus global location access. Shared history and confirmation tested. |
| Reports · `/v1/staff/dashboard` | Staff | Partial | Migration 001 | Reports, sales, workshop and global location grants. Counts derive from stored requests. |
| Suppliers and imports · `/v1/staff/suppliers`, source imports and staged row review | Staff | Partial | Migration 005 | Supplier/manage, import/create/read/review and sensitive cost-read grants. CSV fixtures cover staged change classes. |
| Pricing · `/v1/staff/pricing` exchange rates, rules and SKU history | Staff | Partial | Migration 005 | Pricing read/manage. Decimal input, integer prices and internal-only exposure. |
| Inventory · `/v1/staff/inventory/:locationId` stock and movements | Staff | Partial | Migration 005 | Inventory read/adjust plus warehouse scope. Concurrent movements and nonnegative stock tested. |
| Compatibility · `/v1/public/compatibility`, `/v1/staff/compatibility` | Public verdict or staff review | Implemented foundation | Migration 006 | Compatibility review permission. Staff evidence stays private. |
| Frontend bootstrap · `/v1/public/demo-content` and `/v1/staff/demo-content` | Public fixture or permitted staff in development | Implemented | Migration 007 | Staff reads require `catalogue.bootstrap.read`. Original JSON and order verified against the running API. |
| Website page data · `/v1/public/website/pages`, `/v1/public/website/page` | Public in development | Implemented | Migration 008 and fixture dataset | Per-route bindings plus catalogue, showroom, manufacturer directory and editorial result facets. |
| Customer account, Garage, saved kits, favourites, service history | Customer | Prepared | Canonical entities and future ownership links | Verified customer identity and explicit ownership are prerequisites. |
| Commerce, content, Adventure, Loyalty, media and notifications | Resource-specific | Deferred | Planned | Future module boundaries recorded. |
| External integration routes | Integration | Deferred | Provider-specific | Verified provider contracts and configuration required. |

## Promotion & Campaign Engine

Public merchandise quote and permissioned campaign, code, policy, partner, simulation and reporting endpoints are implemented. The NestJS checkout provider can reserve, confirm and release redemptions with a versioned allocation snapshot. Order and payment wiring, verified public customer identity, tax and shipping, actual refunds, SmartBill issuance and Adventure Club eligibility remain dependencies. [Promotion architecture](../architecture/promotion-engine.md)
