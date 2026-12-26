# KM0 workspaces

The **Experiență digitală** navigation group adds these routes beneath `/operatiuni`.

| Route | Operation |
| --- | --- |
| `adventure-hub` | Dashboard statistics, records needing attention, sessions, recent enquiries, drafts and expiring verification |
| `adventure-destinatii` | Search, filters, paginated registry, editorial and location editing, media, relationships, publication and audit |
| `adventure-trasee` | Route registry and details, GPX preview, version approval, evidence, restrictions and readiness |
| `adventure-experiente` | Experience editor, organiser, conditions, sessions, recommendations and publication |
| `adventure-calendar` | Month, week and agenda views, session details, creation and operational changes |
| `adventure-solicitari` | Enquiry queue, original request, assignment, internal notes, confirmation, cancellation and attendance |
| `adventure-organizatori` | Participation-provider registry, contact fields, verification and associated experiences |
| `adventure-verificare` | Source record readiness and expiration queue with links to the relevant editor |

Registries reuse **Shell**, **PageHeader**, **SectionHeader**, **DataTable**, **Pagination**, **FilterToolbar**, **SearchInput**, **ActionLink**, **IconAction**, **Field**, **SelectField**, **TextField**, **MutationForm**, **ValueList**, **Feedback** and **ApiFailure**. Page sizes are 10, 25, 50 and 100, with 25 as default. Generated contracts drive the server renders and actions. Session times are displayed in Europe/Bucharest. Creation and versioned edits use explicit ISO 8601 timestamps with offsets.

## Local configuration

Use the existing local KM0 account and staff session flow. Use the local API with `DATABASE_URL=postgresql://127.0.0.1:5432/km0_demo_local`. Run the migrations and `node scripts/seed-adventure-local.cjs` from `apps/api` after exporting `ENVIRONMENT=development` and the database URL. `ADVENTURE_SEED_ACTOR` optionally attributes the fixture to a selected existing local administrator.

The seed is repeatable. It creates four draft SNOW editorial concepts and a labelled synthetic fixture set for workflow, filtering and pagination. Only the staff API can expose demo records. Synthetic access evidence and geometry are outside real destinations and never appear through the public API.
