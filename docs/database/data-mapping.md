# Frontend data mapping

The current `apps/web` checkout is the source for bootstrap. The importer runs the original TypeScript repositories and stores their resulting JSON. NestJS reads PostgreSQL at runtime. The public site and KM0 still run their original code.

| Source domain | PostgreSQL projection | Exact API representation |
|---|---|---|
| Vehicle manufacturers | `manufacturers` by existing slug | Names, universes, relationship status, logos and original editorial material remain available in the original payloads and configuration. |
| Showroom vehicles | `vehicles` references manufacturer and universe | The source collection retains specs, gallery, accessory lists, original IDs, type, year and detail sections. |
| Listings and variants | `vehicle_variants` and per-variant `vehicle_listings` for effective sale mode | The source listing is stored once in `vehicle-listings`. Variants retain overrides, colour, photos, price and availability in their source collection. |
| Shop | `product_brands`, `product_categories`, `products`, `product_variants` | Catalogue data retains photos, integer prices in bani, stock snapshots, attributes, related product IDs, reviews and Q&A. |
| Locations | `business_locations` by source slug | Source records retain addresses, contact links and imagery. The bootstrap assigns no workspace capabilities to fixture locations. |
| Editorial and adventure | Named records and links | Full articles and curated presentations, route details and GPX metadata, event status, universes and seasons. |
| Service and Garage | Named records and links | Public service categories and config. Staff-only Garage vehicles, appointment, reminders, service history and document metadata. The appointment fixture stays outside operational intake. |
| Kits and Club | Named records and links | Source defaults/templates, budgets, fit constraints, earning rules, reward conditions, achievements and illustrative content. |
| CMS, navigation and route compatibility | Records keyed by source file or URL | Structured library exports, evaluated legacy detail pages and redirects, and static presentation text and media references from TS, TSX and CSS. Dynamic page composition remains in the frontend. |
| Media | JSON manifest with file paths, hashes and byte sizes | The API retains original URLs, local references and provenance. Images remain in the existing public tree. |

## Identity and links

Canonical UUIDs are deterministic storage keys. Each original identifier remains in its payload. Vehicle identities include the universe because both ATV and Snow have a Polaris demo row with the same legacy ID and URL. The URL collection holds the actual repository resolution to the Snow entry. It also preserves the Suzuki alias. The original SKU spelling and simple products with zero variants are retained. Product subcategory IDs are retained as supplied. The source provides display names for the top-level categories.

`frontend_demo_links` has foreign keys for resolved relationships. The original text-based compatibility rules are retained when the source vehicle type, name, year, version or platform cannot establish an unambiguous showroom relationship. A diagnostic records each unresolved rule. Bootstrap never turns those into verified compatibility assertions.

Prices and quantities populate separate demonstration fields. The import preserves empty and omitted source values. All API snapshot rows carry an explicit `isDemo: true` wrapper while preserving the original payload.
