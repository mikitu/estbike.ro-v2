# Matricea capabilităților API KM0

Am verificat Swagger la `http://127.0.0.1:3003/docs`, inițializarea UI și documentul `/openapi.json` (OpenAPI 3.1.0, API 1.0.0). Contractul disponibil a coincis cu exportul din buildul NestJS. Contractul inspectat inițial avea 64 de operațiuni, dintre care 43 sub `/v1/staff`.

`Staff session` înseamnă un bearer de sesiune validat de NestJS și transmis de serverul KM0. `Legacy` folosește un bearer diferit, păstrat pentru compatibilitate. Toate operațiile mutante din tabel sunt `POST` sau `PATCH`. `limit` este 1–100, implicit 25, iar `offset` este zero-based. Listele de flux se ordonează implicit după creare și ID, descrescător. UI-ul nu oferă sortare sau căutare server-side unde contractul nu le expune. Filtrele rapoartelor folosesc intervalul de creare și un capăt superior exclusiv.

| Domeniu | Metodă și endpoint | Acces | Permisiuni și scope | Cerere / filtre | Răspuns 2xx | KM0 | Stare |
|---|---|---|---|---|---|---|---|
| Identitate | `POST /v1/staff/session/email/start` | Cheie KM0 server | Conturi active cu rolul admin și email login activat | email | 202 generic | Solicită cod | Operațional local; SMTP configurabil |
| Identitate | `POST /v1/staff/session/email/verify` | Cheie KM0 server | Cod valid, neconsumat și în limita de încercări | email, code | 200 sesiune revocabilă, 401 cod invalid | Verifică codul | Operațional |
| Website | `GET /v1/public/website/pages` | Public | Doar dezvoltare | limit, offset | 200 pagină WebsitePage | Inventar backend | Available |
| Date demo | `GET /v1/public/demo-content` | Public | Doar dezvoltare | — | 200 items | În afara fluxului staff | Available |
| Date demo | `GET /v1/public/demo-content/{collection}` | Public | Doar dezvoltare | collection; limit; offset | 200 pagină DemoRecord | În afara fluxului staff | Available |
| Date demo | `GET /v1/public/demo-content/{collection}/{key}` | Public | Doar dezvoltare | collection; key URL-encoded | 200 DemoRecord | În afara fluxului staff | Available |
| Date demo | `GET /v1/staff/demo-content` | Staff session | Doar dezvoltare, catalogue.bootstrap.read | — | 200 items | Utilitar backend, fără ecran KM0 | Available |
| Date demo | `GET /v1/staff/demo-content/{collection}` | Staff session | Doar dezvoltare, catalogue.bootstrap.read | collection; limit; offset | 200 pagină DemoRecord | Utilitar backend, fără ecran KM0 | Available |
| Date demo | `GET /v1/staff/demo-content/{collection}/{key}` | Staff session | Doar dezvoltare, catalogue.bootstrap.read | collection; key URL-encoded | 200 DemoRecord | Utilitar backend, fără ecran KM0 | Available |
| Compatibilitate | `GET /v1/public/compatibility` | Public | — | vehicleVariantId, productVariantId | 200 verdict | În afara fluxului staff | Available |
| Compatibilitate | `POST /v1/staff/compatibility` | Staff session | Requires compatibility.review. | vehicleVariantId, productVariantId, verdict, evidence | 201 Identifier | Compatibilitate | Partially available |
| Compatibilitate produs | `GET /v1/staff/products/{id}/compatibility` | Staff session | compatibility.review | q, manufacturer, verdict, needsReview, scope, year, archived, limit, offset | Clasificare, rezumat, total, reguli, mărci, ani și existența arhivelor | Registrul de compatibilitate din fișa produsului | Available |
| Compatibilitate produs | `PATCH /v1/staff/products/{id}/compatibility` | Staff session | products.manage și compatibility.review | mode, expectedVersion, conditions?, source? | 200 versiune, 409 conflict | Fișa produsului | Available |
| Compatibilitate produs | `POST /v1/staff/products/{id}/compatibility/rules` | Staff session | compatibility.review | vehicleVariantId, productVariantId, verdict, evidence, conditions?, expectedRuleId, archived? | 201 revizie, 409 conflict | Fișa produsului | Available |
| Compatibilitate produs | `GET /v1/staff/products/{id}/compatibility/history` | Staff session | compatibility.review | vehicleVariantId, productVariantId?, limit, offset | 200 pagină de revizii pentru domeniul exact | Istoric și verificarea dublurilor înainte de confirmare | Available |
| Compatibilități model | `GET /v1/staff/showroom-manager/models/{id}/fitment`, `/options`, `/{association}` | Staff session | vehicles.read, products.read, compatibility.review | Căutare produs, SKU, EAN și referință OEM; configurație, categorie, verdict, verificare, tip, paginare | Asocieri, detalii și agregate server-side | Fișa modelului | Available |
| Compatibilități model | `POST /v1/staff/showroom-manager/models/{id}/fitment`, `PATCH /{association}`, `PATCH /{association}/review` | Staff session | Granturile de citire și vehicles.manage | Domeniu, dovezi, montaj, componente, revizie așteptată | Revizie, 400 validare, 409 conflict | Sertar de compatibilități și verificare separată | Available |
| Accesorii vehicul | `GET /v1/public/vehicles/{id}/accessories` | Public | — | configurationId, origin, limit, offset | Accesorii verificate, verdict condiționat, componente, preț RON și disponibilitate | Contract pentru integrarea WEB | Available |
| Furnizori | `POST /v1/staff/suppliers` | Staff session | Requires suppliers.manage. | code, name | 201 SupplierSource | Furnizori | Partially available |
| Importuri | `POST /v1/staff/supplier-sources/{id}/imports` | Staff session | Requires imports.create. | id; csv | 201 ImportBatch | Importuri cataloage | Partially available |
| Importuri | `GET /v1/staff/imports/{id}/rows` | Staff session | Requires imports.read and pricing.cost.read. | id; limit; offset | 200 items, limit, offset, hasMore | Importuri cataloage | Partially available |
| Importuri | `POST /v1/staff/imports/{id}/review` | Staff session | Requires imports.review. | id | 201 ImportReview | Importuri cataloage | Partially available |
| Prețuri | `POST /v1/staff/pricing/exchange-rates` | Staff session | Requires pricing.manage. | baseCurrency, quoteCurrency, rate, effectiveDate, source | 201 Identifier | Prețuri / Curs valutar | Partially available |
| Prețuri | `POST /v1/staff/pricing/rules` | Staff session | Requires pricing.manage. | code, type (markup / gross_margin), basisPoints | 201 Identifier | Prețuri / Curs valutar | Partially available |
| Prețuri | `GET /v1/staff/pricing/variants/{id}/history` | Staff session | Requires pricing.read. | id; limit; offset; currency opțional | 200 înregistrări cu monedă, valoare, operator și dată | Prețuri / Curs valutar | Partially available |
| Prețuri | `POST /v1/staff/pricing/variants/{id}/history` | Staff session | Requires pricing.manage. | id; currency, amountMinor, compareAtMinor?, expectedPriceId? | 201 Identifier | Prețuri / Curs valutar | Partially available |
| Stoc | `GET /v1/staff/inventory/{locationId}/stock` | Staff session | Requires inventory.read and warehouse access. | locationId; limit; offset | 200 items, limit, offset, hasMore | Stocuri | Partially available |
| Stoc | `POST /v1/staff/inventory/{locationId}/movements` | Staff session | Requires inventory.adjust and warehouse access. | locationId; variantId, delta, reason | 201 StockMovement | Stocuri | Partially available |
| Vânzări | `POST /v1/public/sales/enquiries` | Public | — | Idempotency-Key; enquiryType, contact, context, message? | 201 Receipt | În afara fluxului staff | Available |
| Atelier | `POST /v1/public/workshop/service-requests` | Public, sesiune WEB opțională | reCAPTCHA v3 și limite pe server | Idempotency-Key, payload multipart, atașamente opționale | 201 cu referința SR persistată | Solicitări service | Available |
| Atelier | `GET /v1/staff/workshop/intake/{id}/attachments/{attachmentId}` | Staff session | Requires workshop.appointments.read and locations.all. | id, attachmentId | 200 fișier privat | Solicitări service | Available |
| Atelier | `POST /v1/public/workshop/appointment-requests` | Legacy local | 410 în producție | Contractul local existent | 201 Receipt local | Solicitări service | Deprecated |
| Vânzări | `GET /v1/staff/sales/enquiries` | Staff session | Requires sales.enquiries.read. | limit; offset; status | 200 items, limit, offset, hasMore | Solicitări și lead-uri | Partially available |
| Vânzări | `GET /v1/staff/sales/enquiries/{id}` | Staff session | Requires sales.enquiries.read. | id | 200 SalesDetail | Solicitări și lead-uri | Partially available |
| Vânzări | `POST /v1/staff/sales/enquiries/{id}/assignment` | Staff session | Requires sales.enquiries.assign. | id; staffId, expectedVersion | 201 RequestDetail | Solicitări și lead-uri | Partially available |
| Atelier | `GET /v1/staff/workshop/appointments` | Staff session | Requires workshop.appointments.read and locations.all. | limit; offset; status | 200 items, limit, offset, hasMore | Solicitări service / Programări | Partially available |
| Atelier | `GET /v1/staff/workshop/appointments/{id}` | Staff session | Requires workshop.appointments.read and locations.all. | id | 200 RequestDetail | Solicitări service / Programări | Partially available |
| Atelier | `POST /v1/staff/workshop/appointments/{id}/confirm` | Staff session | Requires workshop.appointments.manage and locations.all. | id; expectedVersion, note?, confirmedDate | 201 RequestDetail | Solicitări service / Programări | Partially available |
| Raportare | `GET /v1/staff/dashboard` | Staff session | Requires reports.read, locations.all, sales.enquiries.read and workshop.appointments.read. A workshop location filter omits sales totals. | from; until; locationId | 200 newEnquiries?, pendingAppointments | Dashboard / Rapoarte | Partially available |
| Producători | `GET /v1/public/manufacturers/{slug}` | Public | — | slug | 200 Manufacturer | În afara fluxului staff | Available |
| Producători | `GET /v1/public/manufacturers/{slug}/vehicles` | Public | — | slug; limit; offset | 200 items, limit, offset, hasMore | În afara fluxului staff | Available |
| Producători | `GET /v1/public/manufacturers` | Public | — | limit; offset | 200 items, limit, offset, hasMore | În afara fluxului staff | Available |
| Vehicule | `GET /v1/public/vehicles` | Public | — | limit; offset | 200 items, limit, offset, hasMore | În afara fluxului staff | Available |
| Vehicule | `GET /v1/public/vehicles/{id}` | Public | — | id | 200 VehicleDetail | În afara fluxului staff | Available |
| Catalog | `GET /v1/public/categories` | Public | — | limit; offset | 200 items, limit, offset, hasMore | În afara fluxului staff | Available |
| Catalog | `GET /v1/public/products` | Public | — | limit; offset | 200 items, limit, offset, hasMore | În afara fluxului staff | Available |
| Catalog | `GET /v1/public/products/{id}` | Public | — | id | 200 ProductDetail | În afara fluxului staff | Available |
| CRM | `GET /v1/staff/customers` | Staff session | Requires customers.read. | limit; offset | 200 items, limit, offset, hasMore | Clienți | Available |
| CRM | `POST /v1/staff/customers` | Staff session | Requires customers.manage. | name, email?, phone? | 201 Customer | Clienți | Available |
| CRM | `GET /v1/staff/customers/{id}` | Staff session | Requires customers.read. | id | 200 Customer | Clienți | Available |
| Producători | `GET /v1/staff/manufacturers` | Staff session | Requires manufacturers.read. | limit; offset | 200 items, limit, offset, hasMore | Producători | Partially available |
| Producători | `POST /v1/staff/manufacturers` | Staff session | Requires manufacturers.manage. | slug, name, description? | 201 Identifier | Producători | Partially available |
| Producători | `POST /v1/staff/manufacturers/{id}/publish` | Staff session | Requires manufacturers.manage. | id | 201 Publication | Producători | Partially available |
| Vehicule | `GET /v1/staff/vehicles` | Staff session | Requires vehicles.read. | limit; offset | 200 items, limit, offset, hasMore | Modele de vehicule | Partially available |
| Vehicule | `POST /v1/staff/vehicles` | Staff session | Requires vehicles.manage. | manufacturerId, slug, model, universe | 201 Identifier | Modele de vehicule | Partially available |
| Vehicule | `GET /v1/staff/vehicles/{id}` | Staff session | Requires vehicles.read. | id | 200 VehicleDetail | Modele de vehicule | Partially available |
| Vehicule | `POST /v1/staff/vehicles/{id}/variants` | Staff session | Requires vehicles.manage. | id; code, label, modelYear, specifications, saleMode | 201 VariantIdentifier | Modele de vehicule | Partially available |
| Vehicule | `POST /v1/staff/vehicles/{id}/publish` | Staff session | Requires vehicles.publish. | id | 201 Publication | Modele de vehicule | Partially available |
| Catalog | `GET /v1/staff/categories` | Staff session | Requires products.read. | limit; offset | 200 items, limit, offset, hasMore | Catalog / Categorii | Partially available |
| Catalog | `POST /v1/staff/categories` | Staff session | Requires products.manage. | slug, name, parentId? | 201 Identifier | Catalog / Categorii | Partially available |
| Catalog | `GET /v1/staff/product-brands` | Staff session | products.read | limit; offset | 200 pagină ProductBrand | Mărci de produse și selector produs | Available |
| Catalog | `POST /v1/staff/product-brands` | Staff session | products.manage | slug, name | 201 Identifier | Mărci de produse | Available |
| Catalog | `PATCH /v1/staff/products/{id}/variants/{variantId}` | Staff session | products.manage | id; variantId; size, colour, expectedVersion | 200 ProductRevision | Opțiuni SKU | Available |
| Catalog | `GET /v1/staff/products` | Staff session | Requires products.read. | q; categoryId; status; limit; offset | 200 items, limit, offset, hasMore | Catalog / Categorii | Partially available |
| Catalog | `POST /v1/staff/products` | Staff session | Requires products.manage. | slug, name, categoryId, description?, brandId?, storefront? | 201 Identifier | Catalog / Categorii | Partially available |
| Catalog | `GET /v1/staff/products/{id}` | Staff session | Requires products.read. | id | 200 ProductDetail | Catalog / Categorii | Partially available |
| Catalog | `PATCH /v1/staff/products/{id}/colour-components` | Staff session | Requires products.manage. | expectedVersion, options[{name, components[]}] | 200 ProductRevision | Variante SKU · Culori pentru filtrare | Available |
| Catalog | `PATCH /v1/staff/products/{id}` | Staff session | Requires products.manage. | id; name; slug; categoryId; description?; brandId?; storefront?; expectedVersion | 200 {id, version} | Editor produs | Available |
| Catalog | `POST /v1/staff/products/{id}/variants` | Staff session | Requires products.manage. | id; sku, label, attributes | 201 Identifier | Catalog / Categorii | Partially available |
| Catalog | `POST /v1/staff/products/{id}/publish` | Staff session | Requires products.publish. | id | 201 Publication | Catalog / Categorii | Partially available |
| Catalog și stocuri | `GET /v1/staff/suppliers` | Staff session | suppliers.manage | q, limit, offset | 200 pagină SupplierDirectoryRow | Registre și selectoare | Available |
| Catalog și stocuri | `GET /v1/staff/supplier-sources` | Staff session | imports.create | q, limit, offset | 200 pagină CatalogueOption | Registre și selectoare | Available |
| Catalog și stocuri | `GET /v1/staff/imports` | Staff session | imports.read and pricing.cost.read | q, supplierId, sourceId, limit, offset | 200 pagină ImportListRow | Registre și selectoare | Available |
| Catalog și stocuri | `GET /v1/staff/pricing/exchange-rates` | Staff session | pricing.manage | q, source (egalitate exactă), limit, offset | 200 pagină ExchangeRateRow | Registre și selectoare | Available |
| Catalog și stocuri | `GET /v1/staff/pricing/rules` | Staff session | pricing.read | q, limit, offset | 200 pagină PricingRuleRow | Registre și selectoare | Available |
| Catalog și stocuri | `GET /v1/staff/compatibility` | Staff session | compatibility.review | q, limit, offset | 200 pagină CompatibilityRow | Registre și selectoare | Available |
| Catalog și stocuri | `GET /v1/staff/catalogue-options/skus` | Staff session | inventory.adjust or pricing.read or compatibility.review | q, limit, offset | 200 pagină CatalogueOption | Registre și selectoare | Available |
| Catalog și stocuri | `GET /v1/staff/catalogue-options/vehicle-variants` | Staff session | compatibility.review | q, limit, offset | 200 pagină CatalogueOption | Registre și selectoare | Available |
| Catalog și stocuri | `GET /v1/staff/pricing/variants` | Staff session | pricing.read | q, limit, offset | 200 pagină SkuPriceRow | Registre și selectoare | Available |
| Stocuri | `GET /v1/staff/inventory/{locationId}/movements` | Staff session | inventory.read și acces la depozit | locationId, q, variantId, movementId, limit, offset | 200 pagină MovementRow | Istoric mișcări | Available |
| Catalog și stocuri | `PATCH /v1/staff/categories/{id}` | Staff session | products.manage | id, name, expectedName | 200 Identifier | Redenumire | Available |
| Catalog și stocuri | `PATCH /v1/staff/product-brands/{id}` | Staff session | products.manage | id, name, expectedName | 200 Identifier | Redenumire | Available |
| Catalog și stocuri | `PATCH /v1/staff/suppliers/{id}` | Staff session | suppliers.manage | id, name, expectedName | 200 Identifier | Redenumire | Available |
| Identitate | `GET /v1/staff/me` | Staff session | — | — | 200 id, email, name, permissions | Acces și ieșire | Available |
| Identitate | `POST /v1/staff/session/local-login` | Staff session | Dezvoltare locală | — | 200 expiresAt | Prelungește la 24 de ore tokenul de dezvoltare încă activ. Auto-loginul KM0 reutilizează ruta. Tokenurile expirate sau revocate se reemit prin CLI. | Available |
| Identitate | `POST /v1/staff/session/logout` | Staff session | — | — | 204 — | Acces și ieșire | Available |
| Locații | `GET /v1/staff/locations` | Staff session | Requires locations.read. Results are scoped to assigned locations unless locations.all is granted. | limit, offset, q?, includeInactive? | 200 items, limit, offset, hasMore | Magazine și locații / Stocuri | Available |
| Locații | `POST /v1/staff/locations` | Staff session | Requires locations.manage and locations.all. | slug?, name, address?, capabilities, serviceBookingEnabled? | 201 Location | Magazine și locații / Stocuri | Available |
| Locații | `GET /v1/staff/locations/{id}` și `PATCH /v1/staff/locations/{id}` | Staff session | Citire cu scope de locație. Editarea cere locations.manage și locations.all. | id, revision, name, address?, capabilities, active, serviceBookingEnabled? | 200 Location | Magazine și locații | Available |
| Sănătate | `GET /health` | Public | — | — | 200 Health | În afara fluxului staff | Available |
| Sănătate | `GET /health/live` | Public | — | — | 200 Health | În afara fluxului staff | Available |
| Sănătate | `GET /health/ready` | Public | — | — | 200 Health | În afara fluxului staff | Available |
| Solicitări legacy | `POST /v1/requests` | Public | Public intake for quotes and appointments. Appointment dates start today in Romania. Quotes require at least one contact channel. | Idempotency-Key; Submission | 201 Receipt | În afara fluxului staff | Available |
| Solicitări legacy | `GET /v1/requests` | Legacy | — | kind; status; limit; offset | 200 RequestPage | Compatibilitate legacy, separat de KM0 | Available |
| Solicitări legacy | `GET /v1/requests/{id}` | Legacy | — | id | 200 RequestDetail | Compatibilitate legacy, separat de KM0 | Available |
| Solicitări legacy | `PATCH /v1/requests/{id}/status` | Legacy | Requires the current version. Only appointments accept confirmedDate. Null clears the date. | id; status, expectedVersion, note?, confirmedDate? | 200 RequestDetail | Compatibilitate legacy, separat de KM0 | Available |

## Limite pe domenii

- **Identitate** — Sesiuni emise prin CLI în dezvoltare. Producția nu acceptă aceste sesiuni.
- **Locații** — Citire cu scope, căutare paginată, creare și editare auditată.
- **Compatibilitate** — Evaluări și istoric staff cu dovadă și variante nominale.
- **Furnizori** — Administrarea curentă creează furnizorul și sursa CSV. Director cu căutare și redenumire.
- **Importuri** — Staging CSV, rânduri și revizuire. Căutare loturi și revizuire. Publicarea și rollback rămân în lucru.
- **Prețuri** — Date exacte și istoric SKU. Registre pentru reguli și cursuri. Simularea prețului rămâne în lucru.
- **Stoc** — Stoc fizic și ajustări pentru depozite permise. Istoric disponibil. Rezervările și transferurile rămân în lucru.
- **Vânzări** — Cereri de ofertă și alocare. Lipsesc directorul operatorilor eligibili și pipeline-ul.
- **Atelier** — Cereri și confirmări cu acces global la locații. Lipsesc agenda și lucrările.
- **Raportare** — Interoghează cereri noi și programări în așteptare. Filtrarea pe locație omite totalul ofertelor.
- **CRM** — Director, fișă de contact și creare. Lipsesc activitățile și vehiculele asociate.
- **Producători** — Listă, creare și publicare. Fără fișă staff dedicată sau editare.
- **Vehicule** — Model, variante și publicare. Fără administrare distinctă a listărilor și fișierelor.
- **Catalog** — Director cu filtre server-side, editare versionată, categorii, variante și publicare. Atributele configurabile și operațiile bulk rămân în așteptare.

## Reguli de integrare

- Erorile NestJS pot conține `statusCode`, `message` și `error`. KM0 diferențiază accesul refuzat, validarea, indisponibilitatea și conflictul, cu referința de corelare când API-ul o oferă.
- Ofertele și programările folosesc aceeași persistență a cererilor ca rutele legacy. Alocarea și confirmarea folosesc `expectedVersion`; la 409 operatorul revede versiunea reîncărcată și poate retrimite. Depunerile publice acceptă `Idempotency-Key`. Nu se aplică retry automat mutațiilor staff care nu promit idempotency.
- **Blocked** — accesul staff de producție. **Backend required** — comenzile, Adventure, Garage, loialitate, audit și celelalte domenii din [registru](backend-gap-register.md). **Planned** — integrarea front-end pe măsură ce vor exista rutele și contractele necesare.

## Actualizări pentru catalog și furnizori

- `GET /v1/staff/product-attributes` acceptă filtru de categorie, căutare după valoare și paginare. Necesită `products.read`.
- `GET /v1/staff/product-brands/{id}/logo` folosește aceeași permisiune. Crearea și editarea mărcii includ descriere și imagine.
- Profilul furnizorului include cod fiscal, contacte, website și metoda de integrare. Loturile primite ca JSON au același proces de revizuire ca importurile CSV. Conectarea directă la API-ul extern al unui furnizor depinde de contractul acestuia.
- Registrul de cursuri include publicațiile BNR din instanțele care au activat importul zilnic.

## Editorul de produse

| Contract | Permisiune | Consumator |
|---|---|---|
| GET /v1/staff/products/{id}/workspace | products.read | Prezentare, specificații, imagini, recomandări și recenzii demo. Blocul de prețuri include baza importată, valorile per SKU și monedă, diferențe și autorul ultimei înregistrări. Prețurile, soldurile, evaluările și istoricul au verificări suplimentare. |
| PATCH /v1/staff/products/{id}/workspace | products.manage | Identitate, specificații cu ordine și vizibilitate, valori de filtrare, galerie, recomandări și metadate SEO. O singură secțiune per revizie. |
| GET /v1/staff/products/{id}/attribute-choices | products.read | Sugestii paginate din registrul de atribute al produsului. |
| GET /v1/staff/products/{id}/choices | products.read | Carduri de catalog cu ID canonic, imagine, preț și referință, disponibilitate, publicare și proiecție demo. Căutare, filtre și paginare în API. |
| PATCH /v1/staff/products/{id}/colour-components | products.manage | Culori de filtrare pentru fiecare opțiune comercială. |
| POST /v1/staff/products/{id}/uploads și /uploads/complete | products.manage | Upload S3 semnat, înlocuire opțională prin replaceSrc și confirmare după validarea octeților. |
| GET /v1/staff/product-media/{id} | products.read | Imagine verificată în KM0. |
| GET /v1/public/product-media/{id} | Vizibilitatea produsului și asocierea curentă | Livrare controlată din bucketul privat. |
| POST /v1/staff/products/{id}/variants | products.manage | Creare SKU sau lot versionat de variante selectate. Codurile sunt introduse de operator. |
| GET și POST /v1/staff/pricing/variants/{id}/history | pricing.read / pricing.manage | Istoric paginat și înregistrare individuală de preț cu verificarea opțională expectedPriceId. |
| GET /v1/staff/products/{id}/workspace, câmpul inventory | inventory.read și locations.read | Sold fizic agregat, poziții pe SKU și locațiile autorizate. |
| GET și POST /v1/staff/inventory/{locationId}/movements | inventory.read / inventory.adjust și acces la depozit | Istoric pe SKU și ajustare cu audit, motiv și verificarea ultimei mișcări. |

Recenziile afișate de fișă provin din agregatul și exemplele demo ale produsului. Distribuția, moderarea, răspunsurile oficiale, exportul și achizițiile verificate necesită contracte dedicate. [Recenzii și întrebări](customer-feedback.md)

| Contract publicare | Permisiune | Efect |
|---|---|---|
| GET /v1/staff/products/{id}/workspace, câmpurile seo și publication | products.read | Valori automate, personalizări, canonical, condiția SKU, stare și date. Istoricul cere products.manage. |
| POST /v1/staff/products/{id}/publish | products.publish | Publică produsul cu cel puțin un SKU și înregistrează audit. |
| POST /v1/staff/products/{id}/unpublish | products.publish | Retrage produsul din catalogul public canonic și păstrează relațiile. |

Ambele operații de publicare acceptă expectedVersion. Metadatele, robots și includerea în sitemap necesită consumul configurației de către WEB. [Contract SEO și publicare](product-seo-publishing.md)

Extrasul de audit în `GET /v1/staff/products/{id}/workspace` returnează până la 100 de rânduri cu `action`, `actor` și `at`, cu permisiunea suplimentară `products.manage`. Căutarea, filtrele, totalurile și paginarea din KM0 se aplică rândurilor returnate. [Istoric și audit](product-audit.md)

Prezentarea generală combină răspunsurile existente de detaliu, workspace și clasificare de compatibilitate. [Matricea completă a fișei de produs](product-editor-capabilities.md)

## Taxonomia catalogului

| Contract | Permisiune | Utilizare în KM0 |
|---|---|---|
| `GET /v1/staff/categories` | `products.read` | Arbore după `parentId`, nume și identificator URL |
| `POST /v1/staff/categories` | `products.manage` | Creare cu părinte opțional și identificator URL generat în API |
| `PATCH /v1/staff/categories/{id}` | `products.manage` | Redenumire cu `expectedName`, 409 la conflict |
| `GET /v1/staff/products?categoryId=…` | `products.read` | Produse atribuite direct, cu paginare |
| `GET /v1/staff/product-attributes?categoryId=…` | `products.read` | Valori observate și numărul de produse pentru fiecare valoare |
| `GET /v1/staff/products/{id}/attribute-choices` | `products.read` | Definiții reutilizabile de specificații pentru catalogul produsului de referință |

## Mărci de produse

| Contract | Permisiune | Utilizare în KM0 |
|---|---|---|
| `GET /v1/staff/product-brands` și `GET /v1/staff/product-brands/{id}/logo` | `products.read` | Profil, versiune și logo autorizat |
| `POST /v1/staff/product-brands` | `products.manage` | Marcă nouă, descriere și logo opționale |
| `PATCH /v1/staff/product-brands/{id}` | `products.manage` | Editare cu `expectedVersion` și `expectedName` |
| `GET /v1/staff/products?brandId=…` | `products.read` | Portofoliu paginat și categorii derivate |
| `GET /v1/staff/products/{id}/workspace` | `products.read` | Imaginea produselor afișate în portofoliu |

## Centrul global de compatibilitate

| Contract | Utilizare |
|---|---|
| `GET /v1/staff/products`, `GET /v1/staff/products/{id}` și `/workspace` | Navigator, SKU-uri și media autorizată cu `products.read` |
| `GET/PATCH /v1/staff/products/{id}/compatibility`, `POST /rules`, `GET /history` | Registru comun de fișă și centru global, configurare, reguli și audit |
| `GET /v1/staff/catalogue-options/vehicle-variants` | Selectare variantă canonică |
| `GET /v1/public/compatibility` | Verdict efectiv pentru o pereche publică vehicul–SKU |
| `GET /v1/staff/compatibility` | Istoricul reviziilor SKU, fără total de reguli active |

## Supplier Hub

| Contract | Permisiune | Utilizare |
|---|---|---|
| `GET/POST /v1/staff/suppliers`, `PATCH /v1/staff/suppliers/{id}` | `suppliers.manage` | Director, onboarding cu sursă inițială și profil cu versiune |
| `GET /v1/staff/supplier-sources`, `POST /v1/staff/supplier-sources/{id}/imports` | `imports.create` | Sursă canonică, staging CSV sau JSON |
| `GET /v1/staff/imports`, `GET /v1/staff/imports/{id}/rows` | `imports.read`, `pricing.cost.read` | Loturi, mostră și link către revizuire |
| `POST /v1/staff/imports/{id}/review` | `imports.review` | Marcarea revizuirii în registrul global |

## Centrul de stocuri și locații

| Workspace | Contract folosit | Acces și dependențe | Stare |
| --- | --- | --- | --- |
| Stocuri | `GET /v1/staff/inventory/{locationId}/stock` cu `q`, `limit`, `offset`; `GET /v1/staff/products`, `GET /v1/staff/products/{id}` și `GET /v1/staff/products/{id}/workspace` pentru identificare exactă, media și solduri ale SKU-ului | `inventory.read`, `locations.read`, acces la depozit. Îmbogățirea cere `products.read`. | Parțial operațional. Sold fizic, căutare după nume/SKU, paginare și detalii SKU. Agregatele incomplete și alți identificatori cer backend. |
| Locații | `GET /v1/staff/locations`, `POST /v1/staff/locations` și `PATCH /v1/staff/locations/{id}` | Listarea după `locations.read` și locațiile alocate. Crearea și editarea cer `locations.manage` și `locations.all` și produc audit. | Listare paginată, creare, editare, inactivare și publicare pentru solicitări service. Maparea SmartBill rămâne deschisă. |
| Mișcări de stoc | `GET /v1/staff/inventory/{locationId}/movements` cu `q`, `variantId`, `movementId`, `limit`, `offset`; `POST` pe aceeași rută cu `variantId`, `delta`, `reason`, `expectedMovementId` | Citire `inventory.read`. Ajustare `inventory.adjust` și acces la depozit. Selectarea din catalog folosește `GET /v1/staff/catalogue-options/skus`. | Operațional pentru ajustări locale auditate și istoric. Transfer, recepție și numărare fizică cer backend. |
| Rezervări | Niciun contract autorizat de inventar | Politica de rezervare și de disponibilitate așteaptă decizie și contract API. | Backend necesar. |
| Rapoarte | Situație fizică numai pentru un depozit, dacă lista nefiltrată este completă | Aceleași permisiuni ca pentru stoc. Valorizarea, distribuția globală, exportul și alertele configurabile cer contracte proprii. | Parțial operațional pentru situația fizică a depozitului. |
| SmartBill și reconciliere | Fără adaptor sau job disponibil în contractul curent | Maparea EAN, a depozitului și a firmei depinde de proprietatea stabilită prin ADR-0011. | Blocat de decizia de autoritate și de backend. |

[Fluxuri, integrarea WEB și identitatea variantei](inventory-management-centre.md)

## Managerul catalogului de produse

Prefixul rutelor este `/v1/staff/catalogue`. Descrieri complete, parametri și drepturi în [Contractele API](catalogue-api.md).

| Spațiu | Operațiuni și contracte | Stare |
| --- | --- | --- |
| Produse | `GET /products`, `GET /summary`. Total și paginare offset, căutare GTIN/SKU/MPN, categorie și descendenți opționali, marcă, univers, furnizor autorizat, stoc fizic și publicare. Sortare globală. Crearea rămâne în `POST /v1/staff/products`. | Operațional în scopul documentat. |
| Variante | `GET /variants`, `PATCH /variants/{id}/identity`, `POST /variants/{id}/suppliers`. Identificatori, prețuri și solduri autorizate. | Operațional. |
| Completitudine | `GET /products?issue=…`, agregate în `GET /summary`, condiția SKU de publicare și legături către fișă. | Parțial operațional, fără scor global și cerințe obligatorii pe categorii. |
| SmartBill | `GET /smartbill`, `POST /smartbill/variants/{id}/verify`, lista din `GET /variants`. | Citire și verificare disponibile cu configurare aprobată. Integrarea locală este neconfigurată. |
| Operațiuni în masă | `POST /bulk-preview`, `POST /bulk`, `GET /bulk`. Selecție de până la 100 de părinți, confirmare verificată în API, audit și istoric. | Operațional pentru categorie, marcă, univers, publicare și retragere. |
| Rapoarte, export și vizualizări | `GET /summary`, `POST /export`, `GET/POST /views`. CSV autorizat de pagină/selecție, configurație personală. | Operaționale în scopul descris. Rapoartele istorice, exportul tuturor rezultatelor și vizualizările de echipă sunt în așteptare. |

## Promoții și campanii

Prefixul rutelor este `/v1/staff/promotions`. Modulul cere `promotions.read` la intrare. Listele folosesc offset și `hasMore` fără total inventat.

| Spațiu | Contracte și permisiuni | Stare |
| --- | --- | --- |
| Prezentare generală | `GET /campaigns`, filtrat după starea configurată. | Parțial operațional. Valorile exacte se afișează numai când rezultatele stării încap în pagina citită. |
| Campanii | `GET/POST /campaigns`, `GET/PATCH /campaigns/{id}`, `PATCH /campaigns/{id}/state`. `promotions.manage` la scriere și granturi separate pentru aprobare, suspendare și arhivare. | Creare, editare și tranziții disponibile. Fără căutare globală și previzualizare de eligibilitate. |
| Coduri de reducere | `GET/POST /campaigns/{id}/codes`, `PATCH /campaigns/{id}/codes/{codeId}`. `promotions.codes`, cu acces CRM sau parteneri pentru asociere. | Listare, generare și activare/dezactivare per campanie. Valoare completă la creare. |
| Politici comerciale | `GET/POST /policies`, `PATCH /policies/{id}`. KM0 cere `promotions.policies` și `promotions.margin` pentru acces la proiecția cu marjă. | Disponibile pe marcă, produs și variantă. Fără previzualizare de conflicte sau documente. |
| Simulator | `POST /simulate`, `promotions.simulate`; `customers.read` pentru selectarea unui client. | Disponibil pentru coș de test fără rezervare. Verdict global și eligibilitate pe linie. |
| Performanță și parteneri | `GET /campaigns/{id}/report`, `GET/POST /partners`, `GET /partners/{id}/report`. `promotions.analytics` și `promotions.partners` pentru parteneri. | Agregate per campanie/partener. Fără export, serii temporale, raport pe cod sau comision. |
| Istoric și audit | `GET /campaigns/{id}/history`, `promotions.audit`. | Consultare paginată per campanie. Auditul global și diferențele între revizii cer contracte suplimentare. |

[Fluxuri și integrare WEB](promotions.md)

## Extinderea operațională KM0

| Domeniu | Contracte staff | Permisiuni și rezultat |
|---|---|---|
| Import și oferte furnizor | GET/PATCH/POST `/imports/{id}/application`, GET `/suppliers/{id}/offers` | Citire import și cost. Decizie și aplicare cu grant de revizuire și gestiune furnizor. |
| Cost, TVA, marjă | GET `/pricing/variants/{id}/commercial-basis`, POST `/costs` și `/tax` sub varianta de preț | Proiecție autorizată pe monedă. Configurare cu referință și revizie. |
| Rezervări de stoc | GET/POST `/inventory/{locationId}/reservations`, PATCH `/inventory/{locationId}/reservations/{id}` | Citire sau ajustare de stoc cu acces la depozit. Legarea de atelier cere granturi de atelier. |
| Echipa KM0 | GET `/activity`, GET/POST `/tasks`, PATCH `/tasks/{id}`, GET/PATCH `/notifications` pe destinatar | Profil autenticat, vizibilitate pe actor sau destinatar și grant separat pentru atribuire. |
| Administrare | `/audit`, `/directory`, `/roles`, `/role-policy`, `/inventory-settings` | Granturi staff separate. Delegarea este limitată la administrator și granturile de domeniu pe care le deține. |
| Showroom | `/showroom/listings`, `/showroom/references` și PATCH individual | Registre canonice, permisiuni de citire și editare, revizii și audit. |
| Atelier | `/workshop/calendar`, `/workshop/calendar/summary`, `/workshop/orders`, `/workshop/team`, `/workshop/estimates` | Acces la programările atelierului. Gestionarea comenzilor de lucru și devizelor cere grantul de operare. |
| Registru comercial | `/sales/offers`, `/sales/orders`, `/sales/returns`, `/sales/performance` | Flux intern auditat. Agregate autorizate, pe monedă și stare. |
| Integrări | `/integrations`, `/pricing/commercial-exchange`, `/inventory/{locationId}/reconciliation` | Stare de configurare, cotații cu referință și comparații de extrase fără mișcări de stoc. |

Prefixul este `/v1/staff`. [Inventarul KM0 și dependențele](remaining-work-validation.md)

## Registre Showroom și Service

Selectorul canonic de producători furnizează sigla atașată sau imaginea demonstrativă validată. Registrul de modele expune segmentele și generațiile disponibile pentru filtre. Căutarea configurațiilor folosește numele, codul și culoarea unde este înregistrată. În dezvoltare, crearea pe un model demo produce o ciornă demo, iar actualizarea configurațiilor demo cere revizia curentă și permisiunea `vehicles.manage`. Fluxurile de publicare și listare operează pe configurații operaționale.

Toate rutele de mai jos sunt sub `/v1/staff`. Citirile urmează permisiunile de domeniu, iar mutațiile folosesc validare și audit central. Service cere și `locations.all`. Contractele generate includ parametrii, filtrarea și paginarea efectivă.

| Domeniu | Contracte | Capabilități |
|---|---|---|
| Showroom | `/showroom-manager/{manufacturers,models,configurations,listings}`, `/{id}`, `/options/{kind}`, `/assets`, `/audit` | Scope, agregate și paginare din aceeași selecție canonică. Selectorii păstrează valoarea curentă și explică ineligibilitatea. Sortarea are ID drept criteriu de departajare. |
| Modele și configurații | `/showroom-manager/models/{id}/{specifications,editorial,generations,years}`, `/showroom-manager/configurations/{id}` | Specificații în funcție de univers și unitate, specificații suplimentare ale modelului cu denumire și valoare, proveniență, ani canonici, moștenire și suprascrieri, validare și audit pe revizie. Omiterea listei suplimentare păstrează valorile salvate. |
| Listări | `/showroom-manager/listings/{id}`, `/lifecycle`, `/enquiries`, `/quotations`, `/audit` | O listare canonică pe configurație. Preț în unități monetare minore, dovezi de disponibilitate și blocaje de publicare. Solicitările și ofertele urmează permisiunile lor de domeniu. |
| Fișă Showroom demo | `/v1/staff/showroom-manager/models/{id}` și rutele de specificații, generații, ani și imagini | `vehicles.read` permite citirea demonstrației în dezvoltare. `vehicles.manage` permite editarea numelui, descrierilor, specificațiilor, generațiilor, anilor și fotografiilor modelului cu revizie și audit. Slugul, producătorul și universul identifică modelul demonstrativ, iar publicarea este blocată. Asocierile OEM verificate rămân în registrul lor. |
| Producător demo | `/showroom-manager/manufacturers/{id}` și rutele `/assets` pentru logo | `manufacturers.manage` permite în dezvoltare editarea numelui, a numelui afișat, a țării, a site-ului, a descrierilor și a logo-ului, cu revizie și audit. Slugul și universurile asociate rămân fixe. Publicarea și operațiunile comerciale rămân rezervate producătorilor operaționali. |
| Documente | `/showroom-documents`, `/{id}`, `/upload`, `/upload/complete`, `/associations`, `/versions`, `/lifecycle` | Bibliotecă și proiecții distincte, fișiere private, clasificare și drepturi de distribuție, versiuni sigilate, aplicabilitate și dovadă pe versiune. |
| OEM | `/showroom-oem`, `/{id}`, `/lifecycle`, `/audit` | Legătură configurație–SKU, listă, referințe, Explorer, coadă și verdict al motorului de compatibilitate. |
| Loturi Showroom | `/showroom-imports/{kind}`, `/{id}`, `/apply` | Validare a maximum 150 de rânduri, referințe canonice, identificare de conflicte, aplicare idempotentă în ciorne și audit. |
| Planificare | `/workshop/planning`, `/options`, `/capacity`, `/{id}/slot`, `/reception`, `/hours`, `/blocks`, `/resources` | Calendar și agendă, intervale cu control concurent, recepție, orare comune cu echipa, excepții și resurse cu capacitate explicită. |
| Solicitări | `/workshop/intake`, `/{id}`, `/lifecycle`, `/activity` | Triage și contact documentat. Calendarul și solicitările citesc aceeași înregistrare. |
| Atelier | `/workshop/jobs`, `/{id}/stage`, `/operations`, `/time`, `/quality`, `/audit` | Operațiuni, timp de lucru, control final, predare și audit. |
| Devize | `/workshop/quotations`, `/{id}/lines`, `/lifecycle`, `/history` | Linii, calcule net/brut, discount, TVA cu sursă, versiuni și aprobare. Tarifele automate necesită configurație comercială aprobată. |
| Piese | `/workshop/parts`, `/warehouse`, `/{id}/holds`, `/issues/{issueId}`, `/procurement` | Conectare la stocul fizic canonic, rezervări, eliberare, consum, retur și necesar de aprovizionare. |
| Istoric | `/workshop/service-history`, `/{id}/addenda` | Înregistrări de service și amendamente. Sursele și snapshotul predării sunt păstrate. |
| Echipă | `/workshop/technical-team`, `/options`, `/member`, `/member/{id}/competency`, `/certifications`, `/requirements`, `/certification-requirements`, `/week`, `/workload`, `/workshop/certification-files/{id}` | Profiluri și reguli independente de autentificare, eligibilitate validată, orare și încărcare, dovadă PDF privată gestionată prin S3. |

În Showroom, scrierea listărilor acceptă `quote_required`, `availability_confirmation` și `enquiry_only`. Citirea staff și filtrele păstrează `direct_purchase` pentru înregistrările istorice. Citirea publică interpretează aceste listări ca `quote_required` și păstrează prețul publicat. `POST /v1/public/sales/enquiries` înregistrează solicitările și păstrează compatibilitatea de idempotency a cererilor de ofertă cu ruta istorică.

## Adventure Hub

| Capability | Scope |
| --- | --- |
| Editorial records | Database-backed destination, route and experience management with universe links and revision checks |
| Destinații | Geografie, pregătire, media și relații canonice editabile, previzualizare staff și registru de notificări cu permisiune. [Contract API](../adventure-hub/api-contracts.md#destination-experience) |
| Publication and verification | Readiness queue, GPX version approval, evidence, withdrawal and restrictions |
| Experience operations | Organisers, sessions, enquiry intake, confirmed capacity, cancellation and attendance |
| Daily Tips · Nea Gică | Registru și fișă, ciornă, evaluare, instantaneu public, revizie și retragere. [Contract și operare](daily-tips.md). |
| External follow-up | [Adventure Hub remaining work](../adventure-hub/remaining-work.md) |
| Studio editorial · EST-92 | Șabloane, variante de bloc, ordine, referințe, import și revizii validate prin API v1. Progresul personal este separat și inaccesibil din Studio. [Validare locală](../adventure-hub/journal-acceptance.md) |
| Colecții, ghiduri și analize · EST-92 | Contract v1, referințe geografice, activitate pe versiune, fișe Showroom, simulare, salvare, publicare și previzualizare verificate local. [Teste și limite](../adventure-hub/collections-acceptance.md) |

### EST-92 · Echipamente, Snow și Marine

Studio v1 acceptă equipment-cards, profiles, preparation compact și acțiuni contextuale în discovery. Căutarea autorizată după UUID-ul categoriei întoarce categoryAttributes din specificațiile catalogului. API validează asocierea. Sunt disponibile activitatea Snowmobile și câmpuri nautice ale configurației. [Teste și limite](../adventure-hub/snow-marine-acceptance.md).

EST-168 · GET /v1/staff/adventure/dashboard furnizează sumar și liste limitate în aceeași citire. Filtrele queue, upcoming și pending aliniază registrele. Solicitările necesită adventure.enquiries. Clasificarea is_demo nu separă independent testele QA. Nu filtra după titlu.

EST-169 · GET /v1/staff/adventure/experiences/{id}/preview și GET /v1/staff/adventure/disciplines necesită adventure.read. Filtrul experienceId leagă solicitările de fișă. Editarea recomandărilor, metadatele media și detașarea folosesc operații staff auditate. Salvarea fișei păstrează controlul reviziei. Previzualizarea versiunii salvate nu schimbă starea publică.

EST-171 și EST-172 · GET /v1/staff/adventure/review returnează counts pentru universul selectat și problems cu cod, titlu și mesaj. Păstrează issues pentru clienții anteriori. GET /v1/staff/adventure/organisers acceptă q, verified și relationship. Cele șapte registre folosesc totalurile listelor filtrate, cu cereri suplimentare de câte un rezultat pentru stările alternative. Permisiunile existente rămân obligatorii.

### EST-178 · Showroom

Scurtăturile refolosesc GET `/v1/staff/showroom-manager/models` cu `vehicles.read`, `universe` și, pentru scutere, `discipline=Scuter`. Documentele pot returna concomitent `externalUrl` și `hasStoredFile=true`. Descărcarea copiei interne folosește ruta protejată de media. Identificatorii vechi ai producătorilor unificați se rezolvă doar la citirea fișei.

În registrul de modele, scurtătura Moto aplică și `excludeDiscipline=Scuter` înainte de paginare. Scutere păstrează `discipline=Scuter`. Selecția din Univers se sincronizează la navigare.

EST-178 · Registrul de modele acceptă `vehicleType` cu valorile `atv`, `ssv`, `utv` în universul `atv-ssv`. Filtrul folosește disciplina explicită și, pentru modelele demo fără tip în disciplină, câmpul typeId din sursa demo.

### EST-179 · Catalog produse

Filtrul „Tip produs” folosește `scope=demo|operational|all`. Conversia definitivă se face prin [previzualizare și confirmare](catalogue-api.md#conversia-demo). Selecția trebuie să conțină exclusiv produse demo de pe pagina curentă. Când sunt necesare înlocuiri diferite pentru aceeași referință, operatorul lucrează în selecții separate.

EST-178 · Filtrul de disciplină pentru modele folosește egalitate fără diferențe de majuscule. Opțiunile provin din rezultatele tuturor celorlalte filtre înainte de paginare.

## EST-180 · Numărul de rezultate pentru fiecare opțiune

KM0 folosește operațiunile GET ale registrelor cu sesiunea curentă. Serverul fixează ruta, parametrii și lista de filtre permise. Pentru fiecare alternativă păstrează căutarea și celelalte criterii, elimină paginarea curentă și citește `total`. La operațiunile vechi cu `hasMore`, identifică ultima pagină prin căutare exponențială și apoi binară, până la offset 100.000. Erorile și totalurile nedeterminate lasă opțiunea disponibilă fără număr. În registrul de modele, API-ul calculează numărul de documente doar pentru rândurile paginii returnate.

### EST-181 · Conversia din fișele de marcă și categorie

[Operațiunile de conversie](catalogue-api.md#est-181--mărci-și-categorii-demo) necesită citirea și gestionarea produselor. Se confirmă individual. Dacă un strămoș este demo, fișa oferă acces la primul strămoș de convertit. După conversie, filtrul exclusiv demo trece la date reale și păstrează categoria selectată.
