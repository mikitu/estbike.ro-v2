# Development bootstrap

Run these commands in `apps/api` with development database configuration:

```sh
npm run build
npm run bootstrap:inventory
npm run migrate
npm run bootstrap:seed
```

The seed requires explicit `ENVIRONMENT=development`, a loopback `DATABASE_URL`, and a database name ending in `_local` or `_dev`. It checks the actual server address and database. Migration 007 installs the schema in each environment. Only the development command inserts demonstration records.

The extractor evaluates the original TypeScript repositories and preserves JSON serialization and array order. One transaction locks the import, upserts deterministic IDs and source keys, and rebuilds the dedicated derived link index. A conflicting canonical identity or disappearing source key stops the transaction. Existing operational records remain outside bootstrap writes.

For parity verification, run the API in development with `DEV_STAFF_SESSIONS_ENABLED=true`. Export a development staff session with the operator role. Set `BOOTSTRAP_API_URL` if the API uses a port other than 3003.

```sh
export BOOTSTRAP_STAFF_TOKEN="$(node dist/dev-session.js data-parity@example.test operator)"
npm run bootstrap:verify
```

The verifier compares all payloads and ordering across source, database and API and checks canonical catalogue projections, reference links and access boundaries. Set `BOOTSTRAP_REPORT_PATH` for the detailed JSON report. Explore public collections through `/v1/public/demo-content` and authorised staff collections through `/v1/staff/demo-content`.

## Registrele operaționale KM0

Scenariul [EST-65](https://estbike.atlassian.net/browse/EST-65) extinde bootstrap-ul editorial cu date operaționale. Pornește PostgreSQL, API-ul de dezvoltare de la portul 3003 și serviciul `media` din Docker Compose. Configurează API-ul pentru `km0_demo_local`, LocalStack la `http://127.0.0.1:4567` și bucketul `estbike-media-dev`. Folosește sesiunea locală de administrator KM0 configurată în `apps/km0/.env.local`.

```sh
cd apps/api
node --env-file=.env --env-file=../km0/.env.local scripts/seed-km0-operations-demo.cjs
```

Seed-ul folosește operațiile API existente. Creează produse de test și încarcă fotografiile aprobate din `apps/web/public/assets`, pornește stocul și prețurile de test, înscrie recepția și lucrările Service și leagă devize, piese, istoric, documente și referințe Showroom. Include promoții, sarcini și o notificare internă. Referințele folosesc marcajul DEMO EST-65, iar valorile comerciale sunt sintetice. Documentul Showroom este privat și se servește prin ruta autorizată.

După fiecare operație reușită, scriptul înregistrează rezultatul în `apps/api/.km0-demo-operations.json` pentru reluare în aceeași bază. Păstrează fișierul împreună cu baza. Scriptul întoarce ID-urile pentru inspecție și pentru configurarea atelierului WEB.

## Verificarea locală a programărilor WEB

Pentru wizardul `/service/programare`, configurează `ESTBIKE_API_BASE_URL` către API-ul local migrat și folosește o locație activă cu capabilitatea `workshop` dintr-o bază izolată. Locațiile marcate demonstrativ nu sunt afișate de endpointul public. Configurează reCAPTCHA v3 pentru o trimitere manuală completă. Specificațiile de configurare sunt în [decizia de arhitectură pentru Service](../decisions/0038-public-service-request.md).

Pentru testarea automată a fluxului pe PostgreSQL local și simulatorul EST BIKE:

```sh
cd apps/api
npm run build
TEST_DATABASE_URL=postgresql://127.0.0.1:5432/postgres \
TEST_SERVICE_S3_ENDPOINT=http://127.0.0.1:4567 \
node --test test/public-service.test.cjs
```
