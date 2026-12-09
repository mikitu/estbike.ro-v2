# Customer capabilities

Reviewed compatibility is implemented. Private customer capabilities are planned. Customer authentication and verified CRM account linking are prerequisites to exposing private records. Establish ownership from the authenticated customer principal before reading any garage item, favourite, kit or service record.

```mermaid
erDiagram
  CUSTOMER ||--o{ OWNED_VEHICLE : owns
  VEHICLE o|--o{ OWNED_VEHICLE : describes
  VEHICLE_VARIANT ||--o{ COMPATIBILITY_ASSERTION : fits
  PRODUCT_VARIANT ||--o{ COMPATIBILITY_ASSERTION : fits
  CUSTOMER ||--o{ SAVED_KIT : owns
  SAVED_KIT ||--|{ KIT_ITEM : contains
  PRODUCT_VARIANT ||--o{ KIT_ITEM : references
  CUSTOMER ||--o{ FAVOURITE : owns
  OWNED_VEHICLE ||--o{ SERVICE_LINK : records
```

Garage allows a custom vehicle description when no canonical vehicle matches. Ownership has a lifecycle and stays private. Legacy request contacts remain historical snapshots. Staff review or verified identity is required before linking a request to a CRM customer.

Compatibility assertions record evidence, the canonical variants and reviewer. Only the latest verdict for published catalogue records is public. Treat unknown compatibility as an explicit state. A saved kit stores selected SKU references and configuration. Price, stock and fit are evaluated when they matter to checkout. Favourites should use unique customer/resource links and preserve referential integrity through resource-specific relations.
