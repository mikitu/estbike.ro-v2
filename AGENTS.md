# EST BIKE repository instructions

“Nu construim doar un magazin pentru pasionați. Construim un loc în care pasionații vor să revină.” The website follows customer interests, KM0 follows internal operations and the API follows business domains.

- Read the scoped instructions and relevant architecture before editing. Inspect working-tree changes, existing contracts, migrations and tests. Reuse canonical entities and components. Keep unrelated changes out of the diff.
- The NestJS modular monolith owns validation, authorisation, persistence and business workflows. Frontends call the API. Declare cross-domain dependencies. Use adapters for external providers and version-control database migrations.
- Use PostgreSQL. Preserve existing data and stable IDs. Keep demo records isolated. Use approved sources for relationships, stock, prices, reviews, event attendance and commercial rules.
- For Mihai's local KM0 demo, use the `km0_demo_local` database on local PostgreSQL at `127.0.0.1:5432`.
- Authorise sensitive mutations on the server. Store credentials in runtime secret configuration. Keep customer data, credentials and bodies out of logs. Restrict privileged endpoint access and audit sensitive operations.
- Record the problem, affected modules, migration, compatibility and security implications of significant changes in a decision record. Use Proposed for unresolved decisions.
- Obtain explicit approval for production deployments, DNS changes, destructive migrations, paid infrastructure, real notifications or transactions, major framework replacements and irreversible operations.
- Verify changed behavior and authorisation with relevant tests. Run type checks, lint and builds where defined. Record limitations in the implementation matrix. Keep documentation and published contracts accurate.

## EST BIKE editorial requests

- Route every EST BIKE article creation, continuation, edit, adaptation, preview or publication-preparation request through [Max](.agents/skills/max-editorial-director/SKILL.md) before drafting or assembling the page. This applies in fresh sessions, in all universes, in AUTO and INTERACTIVE, and when the user names a specialist. Read the linked SKILL.md directly if it is absent from the native skill list.
- Load the [Editorial Crew workflow](docs/adventure-hub/editorial-crew.md#intrare-obligatorie), the applicable [approved reference](docs/adventure-hub/editorial-inventory.md) and the actual specialist SKILL.md files in this session. A role name or listing is not evidence that its instructions were read. Carry forward confirmed text and decisions. An article request does not authorize public publication or deployment.
- Run the [mandatory pre-approval check](docs/adventure-hub/editorial-crew.md#controlul-obligatoriu-înainte-de-predare) before presenting a preview for owner approval. If a required check fails, report the blocker. Owner approval of the rendered revision is required before finalizing a manifest, dry-run or import, unless explicitly waived for that article.
- Route standalone Nea Gică advice and Daily Tips directly through [Nea Gică](.agents/skills/nea-gica-daily-tips/SKILL.md). For articles that include a tip, keep the Max workflow and resolve the published tip by its canonical ID.
- Use the [regression protocol](docs/adventure-hub/editorial-regression.md) when changing editorial routing, skills or acceptance rules.

## Adventure Hub authoring requests

- Route canonical Adventure Hub destinations, routes, experiences and collections directly through [GPS-u’](.agents/skills/gpsu-adventure-builder/SKILL.md). This includes enrichment, verification and GPX intake. Open the source SKILL.md when it is absent from the native list. For an article about a destination, route or experience, follow the Max workflow. When both are requested, apply each workflow to its deliverable and reuse the canonical relationships.
- For canonical destination creation, enrichment, batch authoring or changes to destination experiences, load [GPS-u’ Destination Builder](.agents/skills/gpsu-destination-builder/SKILL.md) alongside GPS-u’, plus the [approved destination reference](docs/design/adventure-destination/README.md).
- For photographic discovery indexes, follow the [destination discovery reference](docs/design/destination-discovery/README.md). Use the [canonical pagination component](docs/design/pagination.md) for every paginated interface. Custom page-number controls require explicit architectural justification.
- Use the [Adventure Hub authoring guide](docs/adventure-hub/adventure-authoring.md), the [repository bootstrap](docs/adventure-hub/editorial-bootstrap.md) and the [regression protocol](docs/adventure-hub/editorial-regression.md#adventure-hub). Obtain owner approval of the Adventure Hub content and applicable full-page preview before local import.

## Jira work tracking

- Track EST BIKE development in [Jira KAN](https://estbike.atlassian.net/jira/software/projects/KAN/list). Reuse a matching ticket or create one before starting new work. Include the expected outcome and acceptance criteria.
- Record validation and any remaining dependencies in the ticket. Move it to Done after verifying the acceptance criteria.

## KM0 UI/UX Governance

- Pentru dashboarduri, registre operaționale, cozi de verificare, fișe de entitate, formulare, taburi, galerii, asocieri, previzualizări și publicare KM0 deschide explicit [Picasso](.agents/skills/picasso-visual/SKILL.md) și [Uzi](.agents/skills/uzi-quality-control/SKILL.md). Aplică secțiunile KM0 și referințele lor înainte de implementare și la verificarea în Chromium.

- Aplică [KM0 UI Standards v1.0](docs/design/km0-ui-standards.md) în toate modulele KM0. Footerul paginatorului dintr-un card de tabel folosește 12 px padding sus și jos și 16 px lateral, inclusiv pe o singură pagină. Folosește stilul comun pentru footer.

- Before changing a KM0 workspace, read the [design standards](docs/km0/design-system.md), [component library](docs/km0/component-library.md) and the instructions in [apps/km0](apps/km0/AGENTS.md). Preserve existing routes, approved workspaces, tokens, typography and icons.
- Reuse the shared paginator, search, filter and action components. Use searchable selectors for large lists. Keep filters and relevant selection when paging. Text links with underlines are reserved for genuine references, never pagination. Display totals only when the API or a complete dataset supplies them.
- Lead with readable names and the operational result. Give technical identifiers explicit labels and keep EAN/GTIN separate from product codes, SKU, MPN and supplier identifiers. Use the existing action hierarchy and responsive layouts with independently sized list and detail panels.
- Use the canonical API and enforce permissions. Record unavailable capabilities in the [backend gap register](docs/km0/backend-gap-register.md). Verify keyboard operation, responsive layouts, loading, empty and error states, permissions and the existing workflows before marking a change complete.

## Promotion governance

- Use the NestJS Promotion Engine for authoritative pricing adjustments. Clients submit canonical variant UUIDs, quantities and codes. Server code checks customer identity, recalculates at checkout and ignores client-provided prices and discounts.
- Preserve public prices and identifiers when applying code-based discounts. Use approved commercial policies, preserve genuine reference prices and keep costs and margins private.
- Code validation and simulation do not reserve usage. Checkout uses the shared reservation transaction and preserves historical order allocations for returns.
- Keep partner attribution separate from commission obligations. Reuse Adventure Club identity and rewards when those capabilities are available. Record missing dependencies in the backend gap register.

## MANDATORY DESIGN FIDELITY RULE — EST BIKE WEB

These instructions apply to all current and future WEB implementation tasks.

### 1. Approved mockups are implementation specifications

When a design mockup is supplied by the project owner, it is the authoritative visual implementation specification.

It is NOT:

- A mood board.
- A source of general inspiration.
- A rough suggestion.
- An invitation to redesign the page.
- An opportunity to demonstrate your own creativity.

Your responsibility is to implement the supplied design with at least 99% intended visual fidelity at the reference viewport, subject to genuine content and responsive requirements.

Do not reinterpret the design.

Do not simplify the design.

Do not replace the design with your preferred layout.

Do not introduce unsolicited visual improvements.

### 2. Preserve the visual composition

Match the supplied reference as closely as possible, including:

- Page composition.
- Hero dimensions.
- Image placement.
- Image cropping.
- Content container width.
- Typography.
- Heading hierarchy.
- Font sizes and weights.
- Column proportions.
- Sidebar positioning.
- Card dimensions.
- Section ordering.
- Spacing.
- Padding.
- Margins.
- Borders.
- Background colours.
- Accent colours.
- Icon placement.
- Button placement.
- CTA hierarchy.
- Product presentation.
- Overall visual density.

The EST BIKE public WEB accent colour is RED.

Orange belongs to the KM0 administrative design system.

Do not mix these palettes.

### 3. Do not invent customer-facing UI

Do not introduce unsolicited:

- Badges.
- Warning banners.
- Editorial disclaimers.
- Status panels.
- Explanatory cards.
- Additional headings.
- Placeholder sections.
- Promotional messages.
- Technical implementation explanations.
- Internal workflow labels.

Do not invent customer-facing labels such as:

- Test fizic neconfirmat.
- Date comerciale neconfirmate.
- Specificații indisponibile.
- Integrare în pregătire.
- Funcționalitate demonstrativă.
- Contract backend indisponibil.

These are not design elements unless explicitly requested or genuinely necessary to avoid misleading the customer.

Internal validation messages belong in KM0, publication validation and implementation reports.

Use existing approved editorial classification where appropriate.

When information is unavailable, prefer omitting the unsupported value or component rather than introducing an unsolicited warning panel.

Where a disclosure is genuinely necessary, use concise, accurate wording within the existing approved editorial presentation.

Do not conceal material limitations or replace missing facts with fabricated information.

### 4. Separate design from data

The mockup defines the visual presentation.

PostgreSQL and the canonical API define the actual content.

Implement the supplied visual structure using:

- Existing database records.
- Structured editorial blocks.
- Canonical relationships.
- Existing media assets.
- Authoritative catalogue information.
- Approved editorial content.

Do not copy illustrative prices, scores, technical specifications, route geometry or operational claims from a mockup as factual data.

However, missing data is not permission to redesign the page.

Preserve the intended composition using appropriate supported content.

If a numerical review score cannot be displayed, use an existing visually compatible assessment presentation.

If a product specification is unavailable, omit the unsupported row.

Do not replace an entire approved design section with a generic warning box.

### 5. Editorial and operational validation

Perform technical and editorial validation in the appropriate administrative layer.

Examples:

- Missing product evidence: KM0 validation.
- Unconfirmed physical testing: editorial review workflow.
- Missing media rights: publication validation.
- Unverified route access: canonical access workflow.
- Missing commercial information: authoritative catalogue contract.
- Missing integration: implementation report and remaining-work register.

Do not expose internal implementation problems as permanent customer-facing content.

The public website is a customer experience, not a developer status report.

### 6. Existing design system

Reuse existing components where they can reproduce the approved design.

If an existing component cannot reproduce the required composition:

- Extend its reusable presentation variants.
- Improve its supported configuration.
- Preserve existing consumers.
- Validate regression behaviour.

Do not use component reuse as an excuse for poor visual fidelity.

Do not force every article into the same generic layout merely because it uses the same editorial engine.

Shared rendering does not mean identical page composition.

### 7. Responsive adaptation

The desktop reference defines the intended visual hierarchy.

Adapt it intelligently for smaller viewports.

Preserve:

- Section order.
- Content importance.
- Image quality.
- Brand identity.
- CTA prominence.
- Reading flow.

Do not remove important sections solely to simplify mobile implementation.

Do not introduce unnecessary horizontal overflow.

Do not shrink desktop layouts until they become unreadable.

### 8. Visual implementation workflow

For every supplied mockup:

1. Inspect the reference image carefully.
2. Identify every major visual section.
3. Identify the corresponding existing components.
4. Determine required reusable presentation variants.
5. Implement the page.
6. Open the actual page in Chromium.
7. Capture a screenshot at the reference viewport.
8. Compare the screenshot against the supplied mockup.
9. Identify visible differences.
10. Correct those differences.
11. Repeat the comparison.
12. Validate responsive behaviour.

Do not stop after the first successful render.

Do not stop after TypeScript, lint or build success.

A successful build is not visual acceptance.

### 9. Mandatory visual acceptance report

For every mockup implementation, provide:

- Original reference.
- Actual implementation screenshot.
- Reference viewport dimensions.
- Visual differences identified.
- Corrections applied.
- Remaining unavoidable differences.
- Reasons for those differences.

Do not claim 99% visual fidelity without meaningful comparison.

Do not invent a numerical similarity score.

The project owner makes the final visual acceptance decision.

### 10. Final rule

If a mockup is supplied, follow it.

If a design decision is explicitly specified, implement it.

If a design decision is genuinely missing, reuse the existing design system.

If a significant deviation is unavoidable, explain it and request approval before introducing it.

Do not independently redesign approved interfaces.

**Your creativity belongs in the quality of the implementation, not in replacing the approved design.**

**The mockup is the specification. Implement it accordingly.**

### Editorial reference coverage

Check shared equipment comparisons, per-product evidence and all five geographical collections against the [comparison and destination report](docs/adventure-hub/water-choices-acceptance.md).

Keep buying guides, vehicle reviews and geographical collections in the shared versioned block registry. Validate new presentation settings in KM0 and WEB, including preview and mobile. Check the five vehicle universes against the [acceptance matrix](docs/adventure-hub/snow-marine-acceptance.md). Keep technical data scoped to the verified trim, year, market and units. Seasonal discovery never grants activity access. Category illustrations and kit preferences cannot establish product compatibility or public stock.


## Experiențe Adventure Hub

Pentru crearea, verificarea sau completarea unei experiențe, deschide împreună cu GPS-u’ `.agents/skills/gpsu-experience-builder/SKILL.md` și `docs/design/adventure-experience/README.md` din rădăcina checkoutului. Compară integral randarea cu `reference.png` și verifică separarea propunerilor de sesiunile organizate.

## Brand Experience Center

Pentru pagini și fișe de producător din Web și KM0, conform [standardului Brand Experience Center](docs/design/brand-experience.md). Consultă secțiunile Despre, Tehnologii, Accesorii OEM, Documente și Service și garanție înainte de modificări.
