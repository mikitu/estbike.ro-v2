# API design

Keep legacy shapes and statuses at /v1/requests. Use /v1/public, /v1/customer, /v1/staff and /v1/integrations for new resources. Bounded listings, idempotency and optimistic versions are documented where used. Prefer generated client types from OpenAPI. Expose staff specifications in local development only.

```mermaid
sequenceDiagram
  participant Browser as Staff browser
  participant KM0 as KM0 server (planned connection)
  participant API as NestJS
  participant DB as PostgreSQL
  Browser->>KM0: Staff action
  KM0->>API: Server-side credential and request ID
  API->>API: Validate identity and permissions
  API->>DB: Read or transact
  API-->>KM0: Typed response
```
