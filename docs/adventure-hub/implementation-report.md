# Adventure Hub implementation report

## Delivered

- PostgreSQL migrations `044_adventure_hub.sql`, `046_adventure_route_activity.sql` and `047_adventure_evidence_review.sql` were applied to `km0_demo_local`. The second migration run completed successfully. Editorial, geography, operations, permissions and relationships are described in the [database model](database-model.md).
- NestJS exposes staff and public content, draft and publication lifecycle, GPX validation and storage, current version approval, access verification, evidence withdrawal, restrictions, assets, recommendations, organisers, sessions, intake and capacity-safe participation. Contracts were regenerated. [API contracts](api-contracts.md)
- KM0 includes eight linked workspaces under **Experiență digitală**. The workspaces reuse the authenticated shell, shared registry and form components, filter controls and 10/25/50/100 pagination. [KM0 workspaces](km0-workspaces.md)
- WEB implements the supplied Adventure Hub, SNOW, exploration and three detail templates with the existing EST BIKE red and dark palette. Existing SNOW and destination URLs remain available. The four real-world concepts remain local draft fixtures. [Architecture and URLs](architecture.md)
- The repeatable local seed includes 26 additional registry destinations, versioned synthetic and unverified routes, two experiences, three sessions, a fictional organiser, five enquiries, confirmed/cancelled participation and an existing demo catalogue reference if available.

## Validation

- Full API suite against local PostgreSQL reported 68 passing tests and two skipped optional tests. The Adventure HTTP test passed against `km0_demo_local` and the existing S3-compatible simulator. It covers the editorial workflow, multi-universe filtering, generation and retrieval of GPX, withdrawn and conflicting evidence, media visibility, relationships, authenticated and guest intake, CAPTCHA action and score, duplicate intake, permissions, audit, concurrent confirmation and capacity release. CAPTCHA responses were simulated locally.
- API TypeScript, lint and generated-client check passed. KM0 and WEB passed TypeScript, lint and production builds.
- Two frontend HTTP tests passed against the local WEB and KM0 applications. Chrome verification covered the Adventure dashboard, destination registry, Adventure navigation, GPX preview, calendar, request queue, WEB landing, SNOW, browse and the three detail templates. Responsive checks ran at 1440, 1024 and 390 px. KM0 destination creation and editing were also exercised through browser forms and verified in PostgreSQL. Temporary write and public detail fixtures were removed after testing.
- Application code, migrations, user data and deployment infrastructure were not modified in production.

## Pending

Approved content and use rights, genuine organisers and session data, production S3 and CAPTCHA configuration, current catalogue offers and Kit Builder, mapping provider, saved items and notification contracts remain in the [remaining work register](remaining-work.md). The Jira item [EST-92](https://estbike.atlassian.net/browse/EST-92) tracks the remaining acceptance work.

## EST-92 · Vehicle Review, Buying Guide și Route Collection Guide

[Raportul de acceptare](collections-acceptance.md) cuprinde cele șapte articole publicate local, configurațiile folosite, hărțile, manifestele complete, capturile WEB și KM0, testele de regresie și diferențele față de machete. S-au completat și trei ghiduri SNOW existente pentru lectura asociată. [Decizia 0044](../decisions/0044-editorial-collections.md) descrie contractele reutilizate și limitele publicării.

## EST-92 · SNOW și WATER & MARINE

[Raport consolidat](snow-marine-acceptance.md) cu cele cinci analize de vehicule, patru ghiduri de cumpărare, patru colecții, cele trei manifeste noi, capturi la 1024 px și pe mobil, verificări ale formularului de filtrare și limitele de publicare.

## EST-92 · Comparații și colecții în cinci universuri

Ghidul pentru jet ski, destinațiile nautice și comparațiile vizieră–ochelari și bagaje moi–cutii rigide sunt publicate local prin importul editorial. [Raportul de verificare](water-choices-acceptance.md) include legăturile WEB și KM0, manifestele, capturile Chromium și limitele de compatibilitate.

## VELO Routes & Experiences

The shared discovery projection supports search, filters, stable sorting, featured scheduling and canonical media and editorial associations. Local import and publication boundaries are described in the [VELO import](velo-discovery-import.md) and [discovery architecture decision](../decisions/0048-adventure-discovery.md).

KM0 uses the Adventure Hub configuration for the featured experience and guide selection. Route and experience records include staff preview, planning fields and article associations. The upload form uses the existing Adventure media limit and supports HTTPS asset references. The website's current favourite contract supports products.

The local API suite reported 83 passing tests and three optional skips. Chromium verified the KM0 discovery configuration, route editing at desktop and mobile widths, and the persistence of a separate test draft.

The [VELO acceptance report](velo-discovery-acceptance.md) records the reference comparison, the five Chromium widths and the AWS rollout. The [AWS import procedure](velo-discovery-import.md#rulare-în-aws) describes the dedicated task and repeatable import.

## EST-141 · Experience Builder

[Decizie](../decisions/0052-adventure-experience-detail.md) · [Referință, limite și rezultate](../design/adventure-experience/README.md). Fișa aprobată și sfatul asociat sunt publicate local și în AWS. Geometria rămâne condiționată de acces și verificarea versiunii.
