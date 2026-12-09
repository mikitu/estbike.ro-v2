# Supplier catalogue imports

```mermaid
flowchart TD
    A["Approved supplier source"] --> B["Import job"]
    B --> C["Raw file / source snapshot"]
    C --> D["Staging"]
    D --> E["Validation and normalisation"]
    E --> F["Exact supplier SKU comparison"]
    F --> G["New, changed, unchanged, missing or invalid"]
    G --> H["Operator review"]
    H -. planned .-> I["Pricing and explicit approval"]
    I -. planned .-> J["Controlled publication to catalogue"]
    J -. planned .-> K["Audit, prior values and version-aware rollback"]
```

Start with manually supplied CSV fixtures and one approved-format source per supplier. Preserve every original row and its line position. Use supplier SKU scoped to the source when comparing complete snapshots. Treat disappearance as a staged finding. Canonical product matching requires an approved mapping or verified identifier. An absent source item has no effect on the canonical catalogue or physical stock.

Approval and publication must record the operator, applied values, prior values and the affected version. Rollback must detect intervening writes. Real feeds, automatic sourcing and provider publication require verified source contracts and approved credentials.
