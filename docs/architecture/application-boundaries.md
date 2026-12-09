# Application boundaries

The public site owns discovery and presentation. KM0 owns staff interfaces and future browser session integration. NestJS owns authorisation and mutations. Mobile will call the same business API. The existing site continues to simulate submission. The implemented API flow below is available to an authorised integration.

```mermaid
sequenceDiagram
  participant Web as Website (planned integration)
  participant API as Request intake (implemented)
  participant DB as PostgreSQL
  Web->>API: POST /v1/requests with Idempotency-Key
  API->>DB: Request, subtype and initial history
  DB-->>API: Commit
  API-->>Web: Receipt
```
