# EST BIKE

> Nu construim doar un magazin pentru pasionați. Construim un loc în care pasionații vor să revină.

EST BIKE unifies the public showroom, shop and adventure experiences with the team's commercial and workshop operations.

```mermaid
flowchart LR
    subgraph Applications["EST BIKE DIGITAL ECOSYSTEM"]
        WEB["EST BIKE ADVENTURE<br/>estbike.ro · Next.js<br/>Existing site · API connection planned"]
        KM0["KM0 — Kilometrul Zero<br/>km0.estbike.ro · Next.js<br/>Existing demo · API connection planned"]
        MOBILE["EST BIKE Mobile App<br/>iOS & Android · future"]
    end
    WEB -. planned connection .-> API
    KM0 -. planned connection .-> API
    MOBILE -. future .-> API
    subgraph Backend["EST BIKE API — api.estbike.ro · deployment planned"]
        API["NestJS · authoritative business API"]
        REQUESTS["Legacy requests · offers & workshop intake"]
        IDENTITY["Identity & Access<br/>Local staff sessions"]
        VEHICLES["Vehicle Catalogue<br/>Models, variants and listings"]
        CATALOGUE["Product Catalogue<br/>Categories and SKUs"]
        COMMERCE["Sales intake and assignment<br/>Commerce planned"]
        WORKSHOP["Workshop intake and confirmation"]
        CUSTOMERS["Customers & CRM<br/>Staff records"]
        ADVENTURE["Adventure Ecosystem"]
        LOYALTY["Membership & Loyalty"]
        INTEGRATIONS["External Integrations"]
        OPERATIONS["Supplier staging · pricing history · stock · reports"]
        API --> REQUESTS
        API --> IDENTITY & VEHICLES & CATALOGUE & COMMERCE & WORKSHOP & CUSTOMERS & OPERATIONS
        API -.-> ADVENTURE & LOYALTY & INTEGRATIONS
    end
    Backend --> DB["Amazon RDS for PostgreSQL<br/>Authoritative business data"]
    Backend -. planned .-> VALKEY["Amazon ElastiCache for Valkey<br/>Cache & queues"]
    Backend -. planned .-> STORAGE["Object storage · images, PDF, GPX"]
    INTEGRATIONS -.-> SMARTBILL["SmartBill"] & SUPPLIERS["Supplier catalogues"] & BANK["UniCredit exchange rates"] & PAYMENTS["Payments"] & DELIVERY["Delivery"] & MESSAGING["Email & SMS"]
    classDef app fill:#171a1d,stroke:#c71920,color:#ffffff
    classDef backend fill:#20252a,stroke:#c71920,color:#ffffff
    classDef storage fill:#252a2f,stroke:#777777,color:#ffffff
    class WEB,KM0,MOBILE app
    class API,REQUESTS,IDENTITY,VEHICLES,CATALOGUE,COMMERCE,WORKSHOP,CUSTOMERS,ADVENTURE,LOYALTY,INTEGRATIONS,OPERATIONS backend
    class DB,VALKEY,STORAGE storage
```

|Application|Responsibility|State|
|---|---|---|
| `apps/web` | Public discovery, commerce, account and adventure | Existing Next.js frontend. Request submission is a demo. |
| `apps/km0` | Staff operations and administration | Existing Next.js demo. |
| `apps/api` | Business workflows, validation, authorisation, persistence and audit | NestJS API with PostgreSQL persistence for requests, staff, catalogue, CRM and initial operations. |
| Mobile and background worker | Future client and optional worker | Planned. |

The NestJS modular monolith owns all authoritative business data. PostgreSQL stores canonical records and transactional workflow history. KM0 will call the API from its Next.js server after validating staff sessions. Legacy staff routes use individual server-side bearer tokens during migration. The [implementation matrix](docs/api/implementation-status.md) records live code and planned endpoints.

## Promotion & Campaign Engine

NestJS owns promotion eligibility and allocation. Multiple codes can activate the same campaign. PostgreSQL stores approved policies, configuration revisions, redemption reservations and historical discount allocations separately from the catalogue and price history.

```mermaid
flowchart TB
    KM0["KM0 commercial operations"] --> Staff["Staff API · permissions and audit"]
    WEB["WEB basket"] --> Quote["Public merchandise quote"]
    Staff --> Engine["Promotion Engine"]
    Quote --> Engine
    Engine --> Catalogue["Canonical catalogue and variant price history"]
    Engine --> Policy["Campaign configuration and approved policies"]
    Orders["Future order and payment domain"] -. trusted adapter .-> Checkout["Checkout reservation and revalidation"]
    Checkout --> Engine
    Checkout --> History["Historical allocations and partner attribution"]
    History -. future reconciliation .-> SmartBill["SmartBill invoice and credit note workflow"]
    Club["Future verified Adventure Club context"] -.-> Engine
```

See [Promotion & Campaign Engine](docs/architecture/promotion-engine.md) for workflow details, permissions, returns, SmartBill and client integration.

## Local development

Use Node.js 22+ and npm. Install and run each application from its directory. For the API, prepare a dedicated PostgreSQL database and populate `apps/api/.env` from `.env.example`.

```sh
cd apps/api
npm ci
npm run build
npm run migrate
npm start
```

Run the API integration suite with `TEST_DATABASE_URL` pointing to a disposable local PostgreSQL server. Run `npm run dev`, `npm run lint` and `npm run build` from each frontend directory. See the [API guide](apps/api/README.md) for the database, environment variables and endpoint contract.

## Documentation

- [Current state](docs/architecture/current-state.md) and [architecture overview](docs/architecture/overview.md)
- [Business domains](docs/domains/README.md) and [database model](docs/architecture/data-architecture.md)
- [Decisions](docs/decisions/README.md) and [backend roadmap](docs/roadmap/backend-roadmap.md)
- [Local verification](docs/operations/local-development.md) and [PostgreSQL migrations](docs/database/migrations.md)
- [Implementation report](docs/architecture/implementation-report.md)
- [Deployment target](docs/architecture/deployment.md) and [security policy](SECURITY.md)
- [Contribution guide](CONTRIBUTING.md) and [change log](CHANGELOG.md)
