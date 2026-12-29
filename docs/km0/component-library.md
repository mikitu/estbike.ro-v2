# Componente comune

| Componentă | Utilizare |
|---|---|
| `Entry`, `Wordmark` | Accesul KM0 și identitatea bornei |
| `Shell` | Meniu, operator, ieșire, fir de navigare și titlu |
| `DataTable` | Liste semantice, cu antet, stare goală și acțiuni la capătul rândului |
| `PaginationControls`, `Pagination` | Standard sau compact. Model pentru offset, număr de pagină sau cursor. Adaptor de linkuri pentru registrele API |
| `SearchInput`, `FilterToolbar` | Căutare accesibilă cu pictogramă, filtre GET sau automate, resetare și păstrarea contextului |
| `CataloguePicker` | Selector de SKU, variantă vehicul sau sursă. Listă compactă cu căutare și selectare imediată sau selecție din formular |
| `packages/ui/select.css` | Aspect comun pentru câmpurile `select` cu o singură alegere. Definește săgeata, lista de opțiuni și stările, cu culori din tema KM0 sau a site-ului public. Păstrează selectorul sistemului în browserele fără suport și în modul de contrast forțat. |
| `packages/ui/searchable-select.ts` | Adaugă căutare locală fără diacritice la selectoarele cu cel puțin șase opțiuni sau la cele activate explicit prin `data-searchable-select`. Formularul citește valoarea selectorului nativ. `CataloguePicker` rămâne alegerea pentru căutări paginate prin API. |
| `ActionLink`, `IconAction`, `Action` | Legătură secundară, acțiune compactă și acțiune de formular autorizată. Etichete, focus și variantă destructivă |
| `taxonomy-layout`, `taxonomy-section-head`, `table-card`, `summary-card` | Listă–detaliu cu înălțimi independente, antet de secțiune, carduri și rezumate |
| `VariantDialog`, `TaxonomyDrawer`, `MutationForm` | Dialog, sertar și flux de confirmare prin formular, cu stare în așteptare |
| `SelectedHeading`, `MediaImage` | Rezumat de produs cu imagine principală, informații lizibile și acțiuni relevante |
| `ValueList`, `WorkflowStatus` | Fișe și statusuri cu etichete localizate |
| `Feedback`, `ApiFailure` | Stări goale, acces refuzat, date indisponibile și retry |
| `Field`, `TextField`, `SelectField`, `Lookup` | Câmpuri consistente și alegerea unei referințe valide |
| `Action`, `MutationForm` | Vizibilitate după grant, confirmări, submit în așteptare și feedback |

Utilizează aceeași structură pentru ecranele noi. Paginarea și filtrele trebuie să urmeze operatorii reali ai API-ului, fără a descărca liste complete. Pentru sortare și filtre avansate, folosește controalele native cu opțiunile API existente și adaugă-le în aceeași bară de filtre. Păstrează editorul media și rutele sale autorizate.

Aplică [KM0 UI Standards v1.0](../design/km0-ui-standards.md). Reutilizează `RegistryFilterBar` pentru grila registrelor și `SectionHeader` pentru titlurile cu acțiuni. `DataTable` acceptă `align` pentru coloane numerice, iar paginatorul din card are padding vertical comun de 12 px.

## Antet pentru fișa de produs

`ProductEditorHeader` folosește numele, codul, marca, categoria, starea reală de publicare și indicatorul demo. Primește fotografia principală din manifestul API, folosește componenta de imagini a fișei și afișează o pictogramă neutră la lipsa fotografiei. Se afișează o singură dată, înaintea taburilor.

Centrul de audit folosește fișe de rezumat, cronologie, listă prin `DataTable` și un panou de detalii prin `ValueList`. Titlurile și categoriile interpretează coduri documentate, iar datele istorice și sursele provin din contractul autorizat. [Istoric și audit](product-audit.md)

Fișa de produs folosește `ProductNavigation` și configurația din `navigation.ts`. `ProductCommandCentre` reutilizează antetul fișei, `MediaImage`, formatarea prețurilor și stocurilor și dialogul comun de publicare. [Centrul de comandă](product-command-centre.md)

## Administrarea taxonomiei

Arborele contextual folosește linkuri pentru selecție, butoane cu stare extinsă pentru nodurile cu copii și un panou pliabil pe mobil. Secțiunile de detalii folosesc `DataTable`, `Pagination` și sertarul accesibil folosit și în fișa de produs. În tabele, acțiunile compacte au icon, etichetă accesibilă și descriere la trecerea cu cursorul. [Taxonomia catalogului](catalogue-taxonomy.md)

## Administrarea mărcilor

Reutilizează layoutul listă–detaliu, căutarea, indicatorii de număr, navigarea secundară, tabelele și sertarul folosite pentru taxonomie. Logo-ul folosește același component în listă, fișă și editare, cu substitut neutru când lipsește sau nu se poate încărca. [Mărci de produse](product-brands.md)

## Centrul global de compatibilitate

Navigatorul folosește structura listă–detaliu a taxonomiei, selectorul canonic pentru vehicul, căutarea automată de produs și paginarea compactă. După selectarea produsului, verdictul și controalele pentru SKU apar înaintea listei. Registrul și sertarele reutilizează componentele fișei de produs. Tabelul compact grupează referințele de vehicul și păstrează acțiunile accesibile prin etichete și pictograme. [Centrul global](global-compatibility-centre.md)

## Supplier Hub

Directorul refolosește structura listă–detaliu și sertarul comun din taxonomie. Sursele, loturile și previzualizările au acțiuni compacte cu pictogramă, etichetă accesibilă și tooltip. [Supplier Hub](supplier-hub.md)

## Centrul de stocuri și locații

`PageHeader` și `SummaryCard` reutilizează titlul, pictograma și suprafețele neutre din workspace-urile KM0. Registrul folosește filtrele și paginarea comună. `InventoryAdjustmentForm` deservește centrul global și fișa produsului prin aceeași acțiune server de mișcări și verificare a concurenței. [Centrul de inventar](inventory-management-centre.md)

## Managerul catalogului de produse

Catalogul folosește componentele comune în șase spații de lucru. `DataTable` acceptă anteturi semantice personalizate pentru selecție, iar coloana de identitate rămâne antetul rândului. Paginatorul folosește totalul filtrat din API. Preferințele sunt versionate pe cont, iar selecția se limitează la pagina curentă. [Documentația Managerului de catalog](product-catalogue-manager.md)

## Dashboarduri operaționale

`components/dashboard.tsx` compune PageHeader, MetricGroup, OperationalPanel, OperationalRow și DashboardLoading. Folosește DashboardThumbnail pentru fotografii cu fallback, FilterToolbar pentru context și ApiFailure la eroare. [Standard](../design/km0-ui-standards.md#dashboarduri).

### Fișe de entitate · EST-169

EditorTabs folosește linkuri, aria-current și navigare cu săgeți, Home și End. EditorCard grupează o decizie. DevicePreview încadrează o rută staff cu rendererul WEB. MutationForm gestionează starea nesalvată și anularea. DataTable furnizează etichete pentru rândurile mobile. Reutilizează CataloguePicker, Repeatable și Pagination. Păstrează transformarea datelor de domeniu în funcții separate precum experienceContent. [Exemple pentru fiecare tab](../design/km0/experiente/README.md).

### Registre Adventure Hub · EST-171 și EST-172

WorkQueue, QueueMetrics, QueueFilters și QueueRegistry compun antetul, filtrele pliabile și lista cu total. Register combină aceste componente cu DataTable și Pagination pentru registrele de entități. Identity păstrează denumirea și contextul împreună, iar Badge afișează starea și prin text. [Referință](../design/km0/verificare-publicare/README.md).
