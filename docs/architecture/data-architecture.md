# Data architecture

PostgreSQL is authoritative. Migration 001 splits requests into a common row, one offer or appointment detail row, and versioned history. Migrations 002–006 add staff, sessions, locations, audit, CRM, canonical catalogue, sales assignments, supplier staging, pricing, stock movements and reviewed compatibility. Keep contact and vehicle submission snapshots. Entity identifiers are opaque and stable. Keep calendar dates distinct from UTC timestamps. Use integer minor units for amounts plus ISO currency and fixed precision for rates. Append forward migrations. The runner applies each pending schema under a PostgreSQL transaction and a schema-scoped advisory lock.

```mermaid
erDiagram
  REQUESTS ||--o| QUOTE_REQUESTS : details
  REQUESTS ||--o| SERVICE_REQUESTS : details
  REQUESTS ||--|{ REQUEST_STATUS_HISTORY : records
```
