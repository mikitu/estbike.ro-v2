# Adventure Hub architecture

Adventure Hub is one NestJS domain for MOTO, VELO, ATV & SSV, SNOW and WATER & MARINE. The PostgreSQL store owns editorial content, route evidence and operational records. KM0 uses its existing server-side staff transport with generated OpenAPI types. WEB uses a typed public transport and the existing header, footer, asset library and EST BIKE red tokens.

| Dependency | Integration |
| --- | --- |
| Universe | Existing canonical `moto`, `velo`, `atv-ssv`, `snow` and `marine` identifiers |
| Discipline | Adventure assignments validate the universe and discipline against canonical vehicle records. A standalone discipline registry is pending. |
| Identity | Staff sessions and grants for operations. Existing website account sessions for customers. An optional CRM customer FK supports a future explicit identity match. |
| Locations | `business_locations` for session locations |
| Catalogues | FK references to products, product variants, categories, vehicles and vehicle configurations |
| Partner | Optional link to `promotion_partners`. Adventure organisers hold their own operational verification and relationship state. |
| Assets | Existing private S3 client and bucket. Adventure objects use the `adventure/` namespace and are delivered through the authorised API. |
| Audit | Existing `audit_events` for staff mutations, in the same transaction as the domain write |
| CAPTCHA | Shared server verification of action, hostname, score and challenge age |

The editorial record is a discriminated destination, route or experience. A shared identity table supports taxonomy, galleries and related content. Kind-specific details are schema-validated. Route versions, evidence, restrictions, organisers, sessions, enquiries and participations have independent operational tables. Staff can retain a draft or archive content without deleting references.

## URLs

| URL | Behaviour |
| --- | --- |
| `/adventure-hub` | New database-backed landing for all universes |
| `/adventure-hub/exploreaza` | Public discovery with search, pagination, filters and card, list and stored geometry views |
| `/adventure-hub/destinatii/:slug` | Destination editorial detail |
| `/adventure-hub/trasee/:slug` | Verified route detail and eligible GPX download |
| `/adventure-hub/experiente/:slug` | Experience detail, public sessions and intake |
| `/adventure-hub/ride-together` | Community event landing from published experiences and their sessions |
| `/adventure-hub/ride-together/calendar` | Bucharest month grid, agenda and list view |
| `/adventure-hub/ride-together/:slug` | Experience details with optional session selection and canonical participation intake |
| `/snow` | Existing commercial universe entry, linked to the SNOW discovery landing |
| `/descopera/trasee-snow` | New SNOW discovery landing at the existing URL |
| Existing SNOW destination URLs under `/descopera` | Resolve matching published database slugs at the original URL. Legacy editorial descriptions and illustrative imagery remain available while those destinations are in draft. |
| Existing journal, Adventure 365 and other `/adventure-hub` subroutes | Existing routes are preserved. |

The four legacy SNOW image and slug mappings are in the local seed. Legacy prototype distances and difficulty labels are suppressed. The supplied design shows illustrative route lines, dates, access claims and prices. WEB fills these positions only from eligible API data.
