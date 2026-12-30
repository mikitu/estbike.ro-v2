# KM0 — Kilometrul Zero

KM0 is the internal operations platform. Preserve its existing routes, visual identity and demo experience during backend changes.

Use role-aware navigation, accessible forms, consistent data tables, explicit destructive action confirmation and permission-gated audit visibility. Validate sessions and call the shared API client from the Next.js server. The API enforces permissions and owns business data and rules. Keep demo states explicit and use actual operational results for production figures.

Consult the running Swagger/OpenAPI and applicable ADRs before changing API-backed screens. Use the generated canonical contracts and the shared transport. Record absent endpoints or fields in docs/km0/backend-gap-register.md. Keep the capability matrix and implementation report accurate. Keep business rules and persistence in NestJS, and never access the business database from KM0.

Keep staff credentials server-side, use the actual grants to present navigation and actions, and keep fixture mode explicit and disabled in production. Apply approved visuals and reuse established KM0 components. Operational totals must come from supported API metrics. Run applicable tests, type checking, lint and build and report actual results and remaining limitations.

- Autentificarea automată acceptă doar serverul Next.js de dezvoltare pe 127.0.0.1, API-ul pe loopback și un token server-side pentru contul existent verificat prin `/v1/staff/me`. Păstrează activarea explicită, cookie-ul separat și izolarea de producție și preview. [Autentificare KM0](../../docs/km0/authentication.md)

- For product details use the versioned product workspace and canonical SKU routes. Keep asset authorisation, revision checks and catalogue filtering in NestJS. Preserve commercial colour names for SKUs and photos, and use their component colours for search filters.

- Pentru auditul produselor, afișează numai informațiile istorice furnizate de API. Explică limitele extrasului, păstrează separat rândurile cu același timestamp și nu deduce autorul, sursa, valorile anterioare sau permisiunile din starea curentă a produsului. Reutilizează cronologia și panoul de detalii documentate în docs/km0/product-audit.md.

- În fișa de produs, reutilizează antetul comun și navigarea grupată din `features/product-workspace/navigation.ts`. Înregistrează acolo secțiunile și granturile, păstrează rutele și parametrii existenți și folosește rândul de secțiuni vizibil. Evită navigarea orizontală derulabilă și barele laterale imbricate. Afișează în rezumat numai valori și stări susținute de contractul NestJS. [Centrul de comandă](../../docs/km0/product-command-centre.md)

- În taxonomie, păstrează identificatorii categoriilor și separă definițiile de valori și de asocierile pe categorie. Afișează numai configurația și numerele susținute de API. [Taxonomia catalogului](../../docs/km0/catalogue-taxonomy.md)

- La mărci, reutilizează modelul listă–detaliu din taxonomie, ruta autorizată pentru logo și revizia profilului. Categoriile din portofoliu sunt derivate din produse. [Mărci de produse](../../docs/km0/product-brands.md)

- Centrul global și fișa de produs folosesc același registru de compatibilitate. Leagă produsul, SKU-ul și varianta de vehicul prin identificatori canonici. Folosește verdictul API în Explorer și nu deriva reguli, compatibilități sau totaluri globale din istoricul de revizii. [Centrul global](../../docs/km0/global-compatibility-centre.md)

- În Supplier Hub separă preferința de trimitere, conexiunea, sursa și loturile. Nu primi sau expune credențiale ale furnizorilor în KM0 înaintea contractului write-only din API. Validarea, maparea și sincronizarea rămân în NestJS. [Supplier Hub](../../docs/km0/supplier-hub.md)

## KM0 UI/UX Governance

- Aplică [KM0 UI Standards v1.0](../../docs/design/km0-ui-standards.md) în toate modulele KM0. Footerul paginatorului dintr-un card de tabel folosește 12 px padding sus și jos și 16 px lateral, inclusiv pe o singură pagină. Folosește stilul comun pentru footer.

- Înainte de a modifica o interfață, citește [Sistemul de design](../../docs/km0/design-system.md) și [Biblioteca de componente](../../docs/km0/component-library.md). Reutilizează componentele existente și păstrează rutele, tokenurile, paleta, fonturile și ecranele aprobate. Consemnează extensiile de componentă și problemele amânate în [auditul UI](../../docs/km0/ui-consistency-audit.md).
- Folosește paginarea comună, varianta compactă în selectoare și panouri listă–detaliu, căutarea partajată și selectoare cu filtrare pentru colecții mari. Păstrează filtrele și selecția relevantă la navigare. Folosește liste cu total doar când valoarea este autoritativă.
- Prezintă denumirea operațională înaintea identificatorilor tehnici. Etichetează separat SKU, cod de produs, EAN/GTIN, MPN și referință furnizor. Păstrează înălțimile independente, pune rezultatul principal lângă selecția care îl determină și prioritizează o singură acțiune principală.
- Verifică vizual pe 1920, 1440, 1280 și pe lățimi mici. Verifică tastatura, focusul, starea de încărcare, lipsa rezultatelor, erorile, permisiunile, salvarea și interacțiunea cu API-ul unde se aplică. Înregistrează contractele lipsă în [registrul backend](../../docs/km0/backend-gap-register.md).

- Pentru inventar, păstrează UUID-ul variantei și registrul comun. Tratează EAN ca identificator de integrare, fără a completa valori lipsă. Separă stocul fizic, rezervat, disponibil și stocul furnizorilor. Folosește ajustările auditate cu ultima mișcare și păstrează cantitățile necunoscute explicit indisponibile. Respectă autoritatea inventarului și decizia SmartBill înainte de extinderea mutațiilor. [Centrul de stocuri și locații](../../docs/km0/inventory-management-centre.md)

- În Catalog produse, păstrează un rând per produs canonic și un rând per SKU în Variante. GTIN, SKU, MPN și referința furnizorului rămân distincte. Folosește proiecțiile paginate și agregatele API. Operațiunile în masă cer selecție explicită și confirmarea previzualizării API, iar potrivirea SmartBill folosește compania configurată. [Managerul catalogului](../../docs/km0/product-catalogue-manager.md)

- În Promoții și campanii, folosește shellul și paginatorul comun KM0. Campaniile și codurile sunt entități distincte. Eligibilitatea folosește ID-uri canonice, iar API-ul NestJS deține reducerile, cumulul, marja, aprobările și tranzițiile. Păstrează prețul public separat de reducerea din coș. Simularea nu consumă utilizări, rezervările sunt distincte de confirmări, iar atribuirea partenerilor este distinctă de comisioane. [Promoții și campanii](../../docs/km0/promotions.md)

## Showroom și Service

- Pentru orice interfață Showroom deschide explicit [Picasso](../../.agents/skills/picasso-visual/SKILL.md) și [Uzi](../../.agents/skills/uzi-quality-control/SKILL.md). Aplică [KM0 Showroom Entity Management Standard](../../docs/design/km0/producatori/README.md) și inspectează referința inclusă înainte de a modifica fișele.

- Reutilizează registrele, paginarea și formularele comune. Folosește referințele operaționale la afișare, iar identificatorii canonici pentru legături și comenzi.
- Suprapunerile, calificările obligatorii, stocul și calculele de deviz sunt verificate în API. Leagă modulele de Service la aceleași fișe și explică în interfață datele lipsă.

- Pentru sfaturile Nea Gică, păstrează separat ciorna și versiunea publicată. Reutilizează permisiunile Adventure, versiunea de concurență și auditul API. [Fluxul Daily Tips](../../docs/km0/daily-tips.md).
