# EST BIKE API

API-ul NestJS pentru fluxul de oferte și programări service. Baza URL planificată este `https://api.estbike.ro`.

| Metodă și rută | Acces | Rezultat |
| --- | --- | --- |
| `GET /health` | Public | `200 {"status":"ok"}` dacă schema este accesibilă, altfel `503` |
| `POST /v1/requests` | Public | `201` cu referința depunerii |
| `GET /v1/requests` | Echipă | `200` cu pagina de cereri |
| `GET /v1/requests/:id` | Echipă | `200` cu cererea și istoricul |
| `PATCH /v1/requests/:id/status` | Echipă | `200` cu detaliile și istoricul actualizate |

## Depunerea unei cereri

Trimite JSON. Corpul folosește formatul din `apps/web/lib/service/requests.ts`. API-ul acceptă aceste două tipuri în primul milestone.

- `{"kind":"vehicle-enquiry","enquiryType":"quote","contact":{"name":"Ana Pop","email":"ana@example.test"},"context":{"manufacturer":"CFMOTO","model":"450MT"},"message":"Aș dori o ofertă."}` → status `requested`. `context` este obligatoriu și acceptă până la 40 de chei cu litere ASCII, cifre, puncte, liniuțe sau underscore, cu valori text sau număr. `message` este opțional. Contactul cere nume și cel puțin un canal. `phone` poate lipsi sau fi gol când există email.
- `{"kind":"appointment","vehicle":{"type":"motocicletă","manufacturer":"CFMOTO","model":"450MT"},"categoryId":"intretinere","description":"Revizie periodică","preferredDate":"2030-06-15","contact":{"name":"Ana Pop","phone":"+40700111222"}}` → status `awaiting_confirmation`. `preferredDate` este o dată calendaristică `YYYY-MM-DD` începând cu ziua curentă în România. `vehicleId`, `workshopLocationId`, `notes`, `vehicle.year`, `vehicle.version` și `vehicle.engine` sunt opționale. Telefonul este obligatoriu. Categoriile acceptate sunt `intretinere`, `frane`, `suspensie`, `diagnoza`, `upgrade`, `sezonier` și `alta`.

Răspunsul conține `{id, kind, status, createdAt}`. Un `Idempotency-Key` opțional de 1–128 caractere ASCII (litere, cifre, punct, underscore, două puncte, cratimă) permite retrimiterea. Aceeași cheie și același corp normalizat returnează referința inițială. Reutilizarea cheii cu un corp diferit dă `409`. Generează o cheie aleatoare per depunere și reutilizeaz-o la retry. Cererile existente se pot retrimite cu aceeași cheie și după trecerea datei preferate. Rutele de depunere și referința nu acordă acces la datele clientului.

## Fluxul KM0

- `GET /v1/requests?kind=appointment&status=awaiting_confirmation&limit=25&offset=0` returnează `{items, limit, offset, hasMore}`. Ambii filtri sunt opționali. Limita este 1–100, implicit 25. Offsetul începe la 0. Sortarea este după `createdAt` și apoi după `id`, descrescător.
- Un element din listă conține câmpurile depunerii plus `id`, `status`, `version`, `createdAt`, `updatedAt` și, dacă există, `confirmedDate`. Detaliile adaugă `history`, ordonat de la cea mai veche intrare, cu `{fromStatus, toStatus, changedAt, changedBy, note?}`. Intrarea inițială are `fromStatus` și `changedBy` egale cu `null`. ID-urile generate sunt UUID, iar timestampurile sunt ISO 8601 UTC.
- `PATCH /v1/requests/:id/status` primește `{"status":"confirmed","expectedVersion":1,"confirmedDate":"2030-06-15","note":"Confirmat telefonic"}`. Data confirmată este disponibilă numai pentru programări, se păstrează dacă lipsește și se șterge cu `null`. `note` este opțional. Fiecare modificare înregistrată mărește versiunea și adaugă o intrare în istoric. Repetarea aceleiași valori de status și dată fără notă nu creează o intrare. La `409` pentru versiune depășită, reîncarcă detaliile înainte de o nouă actualizare.
- Statusuri disponibile: `requested`, `awaiting_confirmation`, `confirmed`, `in_progress`, `completed`, `cancelled`. Versiunea inițială este 1.
- Rutele echipei folosesc `Authorization: Bearer <secret individual>`. Serverul API identifică operatorul și înscrie ID-ul său în istoric. În KM0, apelurile se fac din serverul Next.js, după verificarea sesiunii operatorului. Secretele sunt configurate numai pe server.
- Răspunsurile de eroare Nest au `statusCode`, `message` și, când este prezent, `error`. Validarea folosește `400`, lipsa unui secret valid `401`, un UUID valid fără înregistrare `404`, iar conflictele de cheie sau versiune `409`.

## Structura bazei de date

| Tabel | Rol |
| --- | --- |
| `requests` | ID, tip, datele de contact la depunere, status curent, versiune, timestampuri și cheia de idempotency |
| `quote_requests` | Detalii 1-la-1 pentru cererea de ofertă. Contextul vehiculului rămâne JSON, iar mesajul are o coloană dedicată. |
| `service_requests` | Detalii 1-la-1 pentru programarea service. Vehiculul declarat, categoria, locația, descrierea și datele cerută și confirmată au coloane dedicate. |
| `request_status_history` | Intrările de istoric, cu o cheie compusă din ID-ul cererii și versiune. O cerere are una sau mai multe intrări. |

Datele de contact și ale vehiculului descriu ce a trimis persoana la momentul depunerii. ID-urile de vehicul și de locație din formular sunt referințe opționale. Operatorul este identificat în istoric după ID-ul din configurația serverului. `schema_migrations` ține evidența migrărilor aplicate.

## Rulare locală

Ai nevoie de Node.js 22+ și o bază PostgreSQL 14+ dedicată aplicației. Creează baza înainte de prima migrare. Completează `.env` din `.env.example`. Configurează `STAFF_TOKENS` ca obiect JSON care asociază ID-urile stabile ale operatorilor cu secrete distincte de 64 de cifre hexazecimale generate cu `openssl rand -hex 32`. Cu obiectul gol, toate rutele echipei răspund cu `401`. `PUBLIC_ORIGINS` acceptă URL-uri de origine separate prin virgulă dacă site-ul public va trimite direct din browser. În mod implicit, serverul ascultă pe `127.0.0.1:3002`.

```sh
npm ci
npm run build
npm run migrate
npm start
```

Pentru verificarea HTTP, setează `TEST_DATABASE_URL` către o instanță PostgreSQL locală dedicată testelor și rulează `npm test`. Utilizatorul din URL trebuie să poată crea scheme în baza locală de test. Testul își creează propria schemă și o elimină la final.


## Platform API

The [implementation matrix](../../docs/api/implementation-status.md) covers the public catalogue, staff workflows and operational foundations. OpenAPI describes the implemented routes and their required permissions. With `ENVIRONMENT=development`, open `/docs` or fetch `/openapi.json`. Both routes are enabled by default in development. Set `API_DOCS_ENABLED=false` to turn them off locally. Test and production disable both routes. Use `npm run generate:contracts` to regenerate the shared TypeScript transport types.

`GET /health` retains the legacy request schema check. Use `GET /health/live` for process liveness and `GET /health/ready` for database migration readiness. The API accepts a limited-format `X-Request-Id` and returns the effective ID. `LOG_LEVEL` accepts `info`, `error` or `silent` for HTTP logs. Request bodies, query strings and authorisation headers are omitted from those logs.

## Local staff sessions

Set `NODE_ENV=development` and `DEV_STAFF_SESSIONS_ENABLED=true` on an isolated local database. After building and migrating, run `npm run staff:dev -- operator@example.test operator` to provision a development operator and print a 24-hour bearer token. The alternative `viewer` role can receive a location UUID as a third argument. The token is presented only to local API calls or a server-side integration. The API stores a token hash, enforces permissions and rejects these sessions in production. `POST /v1/staff/session/logout` revokes the session. For production-capable KM0 administrator sign-in, see [email authentication and deployment](../../docs/km0/authentication.md).

## Operational data

Supplier CSV uploads stage changes and can be marked as reviewed. The original snapshot, normalized values and findings are retained separately from the canonical catalogue. The suite uses local fixtures. Manual exchange rates are decimal strings, price records use integer minor units, and warehouse adjustments append audited movements. Supplier quantities and internal prices are private. Compatibility evaluates reviewed rules against canonical vehicle variants and exact model years. Product rules can be overridden by a SKU rule. The public compatibility endpoint exposes only the verdict. [KM0 compatibility contract](../../docs/km0/compatibility-engine.md)

## Configurare pe medii

| Mod | Configurare PostgreSQL | Swagger |
| --- | --- | --- |
| `ENVIRONMENT=development` | `DATABASE_URL` | `/docs` și `/openapi.json`, active implicit |
| `ENVIRONMENT=test` | `DATABASE_URL` | Dezactivat |
| `ENVIRONMENT=production` | `DATABASE_SECRET_ID` în AWS Secrets Manager | Dezactivat |

Dacă `ENVIRONMENT` lipsește, se folosește `NODE_ENV`, cu `development` ca valoare implicită.

## AWS

Folosește `ENVIRONMENT=production`, `AWS_REGION` și `DATABASE_SECRET_ID` (ARN-ul sau numele secretului). Secretul JSON conține `username` și `password`. Dacă include `host`, `dbname` și `port`, API-ul le poate folosi direct. `DATABASE_HOST`, `DATABASE_NAME` și `DATABASE_PORT` au prioritate dacă sunt setate. Portul implicit este 5432. Pentru un secret RDS care conține doar utilizatorul și parola, setează explicit hostul și numele bazei.

Rolul IAM al aplicației și al procesului de migrare au nevoie de `secretsmanager:GetSecretValue` pentru secretul configurat și de `kms:Decrypt` dacă folosești o cheie KMS gestionată de client. Conexiunea PostgreSQL validează certificatul TLS. Indică bundle-ul CA al RDS prin `DATABASE_SSL_CA_FILE` dacă autoritatea nu este deja de încredere în runtime. Fiecare proces citește secretul la pornire. Repornește procesele aplicației după rotația parolei. [AWS Secrets Manager](https://docs.aws.amazon.com/AWSJavaScriptSDK/v3/latest/client/secrets-manager/command/GetSecretValueCommand/)

## Bootstrap din frontend

Importul de development citește datele existente din `apps/web`, păstrează payloadurile și proiectează catalogul în entitățile canonice. Pornește de la [strategia de seed](../../docs/database/seed-strategy.md) și [raportul de paritate](../../docs/database/data-parity-report.md). Colecțiile demo sunt disponibile prin `/v1/public/demo-content` și, pentru personalul autorizat, `/v1/staff/demo-content`, doar în development.

For website route content and facets, see the [page data contract and bootstrap commands](../../docs/database/website-page-data.md).

## Catalog produse pentru staff

Managerul de catalog folosește `/v1/staff/catalogue` pentru listele paginate de produse și variante, agregate, identitate GTIN, mapări de furnizor, export, vizualizări personale și operațiuni în masă. [Contractele catalogului KM0](../../docs/km0/catalogue-api.md)

`GET /v1/staff/products` păstrează paginarea `limit` și `offset` și acceptă filtre combinabile. `q` caută în denumire, slug, SKU principal și SKU-urile variantelor. Denumirile românești pot fi căutate fără diacritice. `categoryId` selectează categoria exactă, iar `status` acceptă `draft`, `published` sau `demo`. Rezultatele includ denumirea categoriei și versiunea produsului.

`PATCH /v1/staff/products/{id}` cere `products.manage` și primește `name`, `slug`, `categoryId`, `description` opțional și `expectedVersion`. Răspunsul conține ID-ul și versiunea nouă. Versiunile depășite, slugul duplicat și schimbarea slugului publicat returnează 409. Căutarea și filtrele noi sunt disponibile pe ruta staff.

### Proprietăți pentru filtrele magazinului

Editorul transmite `brandId` și `storefront` cu `universeIds`, `productTypes`, `materials`, `ridingStyles` și `allowPreorder`. La modificări, omiterea acestor câmpuri păstrează valorile existente. Marcă nulă elimină asocierea. Mărimea și culoarea se stochează pe variantă. `PATCH /v1/staff/products/{id}/variants/{variantId}` modifică numai cele două opțiuni și verifică versiunea produsului. Mărcile au listare și creare sub `/v1/staff/product-brands`.

Fișa produsului include `filterFacts`. Prețul public folosește cel mai mic preț curent în RON dintre SKU-uri. Prețul de referință este opțional și trebuie să fie mai mare decât prețul acelei variante. Disponibilitatea folosește stocul depozitelor active și opțiunea de precomandă. Compatibilitatea vine din ultimele verdicte pe perechi de variante, cu datele de referință ale catalogului de dezvoltare la produsele demo. Evaluarea este nulă când lipsește o sursă de recenzii. Nu există încă un registru de recenzii pentru produse reale.

Citirea `/echipamente` din API-ul website proiectează peste paginile importate atributele canonice, prețul și stocul disponibile în dezvoltare. Publicarea produselor noi în catalogul site-ului, compatibilitatea canonică în filtrele publice și integrarea cu checkout-ul au dependențe separate.

### Supplier imports and reference rates

`POST /v1/staff/supplier-sources/{id}/imports` accepts the existing CSV body or a JSON object with a `rows` array. Each row contains `sku`, `name`, `currency` (RON or EUR), `amountMinor` (integer string) and `supplierQuantity` (nonnegative integer). Both formats stage up to 500 rows for review. Integration credentials stay on the caller’s server.

Set `BNR_IMPORT_ENABLED=true` on a continuously running API instance to import the [official EUR/RON quotation](https://curs.bnr.ro/nbrfxrates.xml) on startup and daily after 14:00 Europe/Bucharest. Check the source and reference date under KM0 → Curs valutar.
