# EST BIKE API

- Controllers own HTTP, input validation and access checks. Application services coordinate use cases and transactions. Domain services hold rules. Repositories own SQL and row mapping.
- Keep contracts versioned and preserve the legacy `/v1/requests` behavior. Update OpenAPI alongside route changes. Maintain bounded pagination and established error contracts.
- Validate inputs on the API server and enforce permissions, identity and ownership. Treat configured legacy staff credentials as temporary. Never include secrets or customer payloads in logs.
- Use named PostgreSQL migrations and parameterized SQL. Keep status and history in one transaction. Preserve idempotency and optimistic concurrency.
- Make domain dependencies explicit. Use integration adapters and add background jobs only with a concrete use case. Record audit events for sensitive mutations.
- Verify HTTP behavior, migration reruns, authorisation, retries and concurrent writes against an isolated database.

- Pentru autentificarea automată KM0, `staff:dev ... existing` emite o sesiune auditată pentru un cont activ din baza locală. Nu creează conturi și nu modifică roluri, granturi sau alocări. Verificarea și prelungirea rămân în fluxul de sesiuni staff.

- Product media uploads use the private S3 adapter. Preserve source bytes, publication visibility, gallery order and colour associations. Run product media imports from the API only. The dedicated local EST BIKE simulator and migration procedure are documented in docs/km0/product-media-management.md.

- În proiecțiile noului catalog, cheile canonice sunt UUID-urile. GTIN se păstrează ca text, cu unicitate pe reprezentarea GS1 completată la 14 cifre. Păstrează preferințele private operatorului și nu returna prețuri, solduri sau mapări fără grant. Previzualizările în masă sunt legate de actor, payload și revizie. Adaptorul SmartBill verifică în citire, pentru o companie autorizată care confirmă codul de produs ca GTIN. [Contractele de catalog](../../docs/km0/catalogue-api.md)

## Promotion Engine

- Keep promotion calculation in the shared engine. Apply approved policies and canonical variant prices on the server. Preserve catalogue prices, SKU and GTIN and keep costs and margins out of public responses.
- Revalidate trusted checkout data, check the accepted calculation and serialize reservation and settlement per campaign. Quote and simulation operations are read-only.
- Keep confirmed allocations and configuration revisions for order history and returns. Use the original paid merchandise allocation for partial returns.
- Verified customer identity must come from the customer authentication boundary. Reuse Adventure Club and keep referral attribution separate from commission obligations.

## Registre Showroom și Service

- Păstrează producătorul, modelul, configurația, listarea și SKU-ul în registrele canonice. Leagă dovada OEM de o versiune acceptată a documentului și aplică permisiunile înaintea citirii media private.
- Păstrează identitatea staff separată de profilul tehnic. Calendarul, programările, ordinele și echipa folosesc aceleași alocări, ore și resurse. Verifică în tranzacție suprapunerile, capacitatea și cerințele de competențe configurate.
- Folosește registrul fizic pentru eliberarea și returul de piese. Păstrează istoricul predării și al devizelor emise cu revizii și addenda.
