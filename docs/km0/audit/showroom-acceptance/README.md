# EST-48 · Showroom acceptance

Verified on 10 December 2026 against the local KM0 and NestJS API. Browser writes used one isolated PostgreSQL schema and a dedicated LocalStack S3 bucket. The API suite created separate schemas and buckets. Reads of the existing local catalogue were limited to confirming the demo baseline and the V-Strom reference.

| Module | Verified behaviour and evidence |
|---|---|
| Manufacturers | Scoped counts, deterministic server-side sorting, eligible selections, draft creation, editing, discard confirmation and logo upload. The saved identity and logo survived reload. The existing catalogue returned 23 demo manufacturers and zero operational manufacturers. [Registry](01-manufacturers.jpg) · [Create](02-manufacturer-create.jpg) · [Media](02a-manufacturer-logo.jpg) · [Mobile](mobile-01-manufacturers.jpg) |
| Vehicle models | API-backed canonical picker with keyboard selection, draft creation, typed specifications, document counts and readiness blockers. A saved MOTO specification survived reload and flowed to its configuration. The existing V-Strom remained a demo draft with five gallery entries, three canonical configurations and nine specifications. [Registry](03-models.jpg) · [Overview](04-model-overview.jpg) · [Picker](04a-model-manufacturer-search.jpg) · [Mobile](mobile-03-models.jpg) |
| Configurations | Canonical model and year validation, unique scoped references, publication guard, inherited value and persisted typed override. [Registry](05-configurations.jpg) · [Detail](05a-configuration-detail.jpg) · [Mobile](mobile-05-configurations.jpg) |
| Commercial listings | Canonical configuration, real scope and attention filters, exact decimal price and currency, preserved unknown availability, publication guard and listing-scoped enquiry. Save, invalid decimal and reload exercised in the browser. [Registry](06-listings.jpg) · [Editor](06a-listing-edit.jpg) · [Validation](11-listing-validation.jpg) · [Mobile](mobile-06-listings.jpg) |
| Documents | Model applicability, private upload and preview, distribution checks, distinct library views, retained applicability, immutable version rules and preserved version references. Private download was denied for both an unprivileged user and a user with only vehicle read access. [Library](07-documents.jpg) · [Create](07a-document-create.jpg) · [Private document](07b-document-verified-storage.jpg) · [Mobile](mobile-07-documents.jpg) |
| OEM | Canonical SKUs and configurations, evidence version and locator, proposed and engine verdicts, persisted review, verified association, conflicts and audited changes. [Associations](08-oem.jpg) · [Review](08a-oem-review.jpg) · [Mobile](mobile-08-oem.jpg) |
| Staged CSV | Uploaded an actual local CSV. The backend resolved its configuration, presented validation, and created one draft after explicit confirmation. Batch and draft remained after reload. API tests covered duplicates, invalid rows, rejected batches, permissions and idempotent apply. [Preview](09-import-preview.jpg) · [Applied](09a-import-applied.jpg) · [Empty scope](10-empty-demo-scope.jpg) |

## Validation results

- Passed 30 browser combinations covering each of the six registers in MOTO, VELO, ATV & SSV, SNOW and WATER & MARINE. Switching universe returned that universe's fixtures and excluded records from the other four.
- Captured 25 screenshots, including all six modules at 1440px desktop and 390px mobile. The six mobile pages had no page-wide horizontal overflow. Tables scroll inside their shared region.
- Passed 64 API tests and 19 KM0 tests, API and KM0 TypeScript checks, both lint runs, the API build and the KM0 production build. OpenAPI and generated TypeScript contracts were refreshed.
- The API suite covered unauthenticated and insufficiently authorised requests, demo restrictions, stale revisions, invalid model years and payloads, publication readiness, private S3 delivery, OEM evidence and atomic imports. Migration `038_showroom_document_version_seal.sql` ran in isolated schemas and backfills the seal for previously published document versions from existing state and audit.

## Scope boundaries

Per-unit vehicle inventory and commercial allocation need an agreed identity and allocation model. Automated cross-generation fitment needs explicit manufacturer evidence for every covered generation. Automated access to manufacturer feeds needs permission and source access. Manual, evidence-backed workflows and staged imports are available for the verified scope.

Design references remain in [the Showroom design directory](../../design/showroom/). The [backlog](../../remaining-work-validation.md) and [API capability matrix](../../api-capability-matrix.md) carry the updated coverage.


## Corecția registrului de modele · 11 decembrie 2026

Am verificat în Chromium lățimile de 1920, 1600, 1440, 1280, 1024 și 390 px. La 1024 și 390 px, tabelul derulează în propriul container. Am verificat căutarea și paginarea producătorilor, sigla Suzuki, filtrarea și sortarea server-side, resetarea paginii, revenirea din fișa modelului și păstrarea restricțiilor demonstrative în formularul Model nou.

[Filtre restrânse](registry-correction/filtre-restranse.jpg) · [Filtre extinse](registry-correction/filtre-extinse.jpg) · [Selector deschis](registry-correction/selector-producator.jpg)
