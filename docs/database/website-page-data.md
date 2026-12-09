# Website page data and filters

Migration 008 maps the routes of the EST BIKE Next.js website to PostgreSQL. `website_demo_pages` stores the path, template, page kind and redirect. `website_demo_bindings` links each page to ordered source payloads. Catalogue filters and counts read the imported source records from PostgreSQL. Redirects preserve the original targets and forward universe selection where the original route did.

## API contract

- `GET /v1/public/website/pages?limit=100&offset=0` lists the registered paths and templates.
- `GET /v1/public/website/page?path=/echipamente/casti&univers=moto` returns the source sections, result page, filter options and counts for the selected path.
- `GET /v1/public/website/page?path=/vehicule/marca/suzuki&univers=moto&cilindree=401-800` returns the manufacturer range, with availability, location and grouped displacement filters.
- `GET /v1/public/website/page?path=/vehicule/marci&univers=atv-ssv&tip=atv` returns the manufacturer directory and universe counts.
- `GET /v1/public/website/page?path=/adventure-hub/articole&univers=moto&sort=noi` returns the editorial result page and reference options.

Filters accept the website's existing query names. Multiple selections within one option group are inclusive. Different groups constrain each other. Facet counts ignore the facet being counted while preserving the other filters and price bounds. Zero-count selected options remain visible. Scope rules distinguish outlet parts from all offers and manufacturer catalogues from the global showroom.

Private customer pages such as checkout, order confirmation and Garage expose their public shell and configuration. Personal cart, order and account data remain behind browser state or future authenticated customer integration. Static page composition remains in Next.js. API-backed result lists and product/vehicle details reuse the existing presentation components.

## Bootstrap and verification

In `apps/api`, use the local development environment and run:

```sh
npm run build
npm run migrate
npm run bootstrap:seed
npm run bootstrap:pages
npm run bootstrap:verify-pages
```

The website consumes the local API on `http://127.0.0.1:3003` when the incoming host is `localhost:3002` or `127.0.0.1:3002`. The server-side `ESTBIKE_API_BASE_URL` setting overrides that default. An unavailable API falls back to the existing fixture rendering. The page data endpoints are development-only.

## Verified locally

PostgreSQL contains 836 page paths and templates with 11,860 ordered bindings. The verifier fetched every registered page and compared 17 filter scenarios with the frontend's existing filtering functions. The live Next.js app on port 3002 rendered API-backed listings for the product catalogue, scooter showroom, manufacturer directory, Suzuki range and editorial journal. It also loaded the product detail from the API.
