# EST BIKE data parity report

Database `estbike_local`. Verified **5,999 source records** and **44 collections** through the local NestJS API. The total of **7,875 database and API rows** includes derived media traces and relationship diagnostics. All represented source payloads and their order matched PostgreSQL and the API.

| Entity or source collection | Original | PostgreSQL | API | API scope | Missing fields in source payload | Unresolved relationship targets |
| --- | ---: | ---: | ---: | --- | ---: | ---: |
| `manufacturers` | 23 | 23 | 23 | public | 0 | 0 |
| `vehicles` | 155 | 155 | 155 | public | 0 | 0 |
| `vehicle-listings` | 155 | 155 | 155 | public | 0 | 0 |
| `vehicle-variants` | 310 | 310 | 310 | public | 0 | 0 |
| `products` | 420 | 420 | 420 | public | 0 | 0 |
| `product-variants` | 2028 | 2028 | 2028 | public | 0 | 0 |
| `product-compatibility` | 87 | 87 | 87 | public | 0 | 87 |
| `product-reviews` | 820 | 820 | 820 | public | 0 | 0 |
| `product-questions` | 420 | 420 | 420 | public | 0 | 0 |
| `product-brands` | 44 | 44 | 44 | public | 0 | 0 |
| `product-categories` | 18 | 18 | 18 | public | 0 | 0 |
| `articles` | 57 | 57 | 57 | public | 0 | 0 |
| `adventure-routes` | 20 | 20 | 20 | public | 0 | 0 |
| `adventure-events` | 6 | 6 | 6 | public | 0 | 0 |
| `adventure-universes` | 5 | 5 | 5 | public | 0 | 0 |
| `adventure-seasons` | 4 | 4 | 4 | public | 0 | 0 |
| `universe-landings` | 5 | 5 | 5 | public | 0 | 0 |
| `service-categories` | 7 | 7 | 7 | public | 0 | 0 |
| `store-locations` | 2 | 2 | 2 | public | 0 | 0 |
| `club-earning-rules` | 5 | 5 | 5 | public | 0 | 0 |
| `club-rewards` | 4 | 4 | 4 | public | 0 | 0 |
| `club-achievements` | 3 | 3 | 3 | public | 0 | 0 |
| `kit-templates` | 5 | 5 | 5 | public | 0 | 0 |
| `kit-defaults` | 5 | 5 | 5 | public | 0 | 0 |
| `garage-vehicles` | 2 | 2 | 2 | staff | 0 | 0 |
| `garage-appointments` | 1 | 1 | 1 | staff | 0 | 0 |
| `garage-reminders` | 2 | 2 | 2 | staff | 0 | 0 |
| `garage-history` | 3 | 3 | 3 | staff | 0 | 0 |
| `garage-documents` | 2 | 2 | 2 | staff | 0 | 0 |
| `discovery-pages` | 80 | 80 | 80 | public | 0 | 0 |
| `discovery-routes` | 104 | 104 | 104 | public | 0 | 0 |
| `vehicle-routes` | 155 | 155 | 155 | public | 0 | 0 |
| `manufacturer-routes` | 23 | 23 | 23 | public | 0 | 0 |
| `product-routes` | 420 | 420 | 420 | public | 0 | 0 |
| `article-routes` | 57 | 57 | 57 | public | 0 | 0 |
| `source-config` | 138 | 138 | 138 | public | 0 | 0 |
| `staff-source-config` | 10 | 10 | 10 | staff | 0 | 0 |
| `homepage-hero-slides` | 1 | 1 | 1 | public | 0 | 0 |
| `cms-source` | 123 | 123 | 123 | public | 0 | 0 |
| `staff-cms-source` | 16 | 16 | 16 | staff | 0 | 0 |
| `media` | 252 | 252 | 252 | public | 0 | 0 |
| `media-provenance` | 2 | 2 | 2 | staff | 0 | 0 |
| `reference-diagnostics` | Derived | 87 | 87 | staff | 0 | 0 |
| `media-references` | Derived | 1789 | 1789 | staff | 0 | 0 |

## Data discrepancies and mapping limits

- The original ATV and Snow entries for Polaris Trail 140 Demo share the same frontend ID and URL. Both source rows are present. Internal UUIDs distinguish the universes, and the route mapping retains the original Snow resolution. The Suzuki alternate slug also resolves to the original vehicle.
- The importer created and verified 15,091 foreign-key links. The 87 original compatibility rules were preserved with their exact conditions. They do not specify an unambiguous canonical showroom target at their original specificity, so they remain fixture rules without verified variant assertions.
- Products without source variants remain simple products. Source category and subcategory IDs, brand names, original SKU spelling, prices, currencies and demonstration stock values are retained. Source photos and specs are available in the exact payload even where the canonical summary omits them.
- Dynamic browser state and page composition remain in the applications. This report compares source data rather than the output of a future API-backed frontend. See [mapping](data-mapping.md) and [inventory](frontend-data-inventory.md) for what each layer stores.

## Media reference discrepancies

- Verified file paths, byte sizes and SHA-256 hashes for all 252 public files. The reference audit resolved 1,786 concrete references and found 0 unresolved concrete references.
- 3 source snippets contain the same literal filename suffix, `-hd.webp`, which is combined with a dynamic prefix in the original code. The snippets remain exact. The evaluated fixture and discovery payloads retain concrete asset paths.

## Validation results

- Applied migration 007 and repeated the seed against the development database. The operational baseline sampled before and after the reseed matched. The importer refuses production, test and non-loopback database targets.
- All 21 unit and HTTP tests passed against an isolated PostgreSQL schema. NestJS build, lint and both API/client type checks passed. Public frontend lint, type check and the Next.js Webpack build passed, generating 285 pages.
- Canonical public catalogue verification returned 23 manufacturers, 155 vehicles, 420 products and 18 categories. The parity verifier checked source product SKU, price, stock, currency, brand and category values against canonical reads and variant projections.
- The public API does not expose staff-only fixture collections. Tests cover development-only visibility and deny anonymous staff access. The server remains available at `http://127.0.0.1:3003`.
