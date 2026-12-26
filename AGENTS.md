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
- Use the [regression protocol](docs/adventure-hub/editorial-regression.md) when changing editorial routing, skills or acceptance rules.

## Jira work tracking

- Track EST BIKE development in [Jira KAN](https://estbike.atlassian.net/jira/software/projects/KAN/list). Reuse a matching ticket or create one before starting new work. Include the expected outcome and acceptance criteria.
- Record validation and any remaining dependencies in the ticket. Move it to Done after verifying the acceptance criteria.

## KM0 UI/UX Governance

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
