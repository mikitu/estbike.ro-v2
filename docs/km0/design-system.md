# Sistem de design KM0

[KM0 UI Standards v1.0](../design/km0-ui-standards.md) stabilește tokenurile, dimensiunile și spațierea obligatorii pentru toate modulele.

Se păstrează borna, identitatea KM0, navigația grafit, suprafețele deschise și accentul roșu-portocaliu din prototip. Tokenurile CSS sunt în `app/globals.css`. Panourile au colțuri discrete, bordură vizibilă și ierarhie tipografică simplă.

Statusurile operaționale folosesc etichete românești cu text vizibil și nuanțe neutre, verzi, chihlimbar sau roșii. Focusul tastaturii este vizibil. Listele au capete de tabel, iar tabelele late au container derulabil. La lățimi mici se folosește meniul pliabil. Datele și orele sunt prezentate în `ro-RO` și `Europe/Bucharest`; API-ul primește enumurile canonice. Sumele se transmit în unitățile contractului.

## Tokenuri și densitate

| Token | Valoare | Utilizare |
| --- | --- | --- |
| `--ink` | `#181916` | Text principal |
| `--muted` | `#62635b` | Informații secundare |
| `--paper` | `#f5f4ef` | Fundal operațional |
| `--line` | `#ddddd4` | Borduri și separatoare |
| `--accent` | `#f55c35` | Accentul KM0 |

Tipografia este Helvetica Neue, cu Arial și sans-serif ca rezerve. Se folosesc pictogramele Lucide. Bara laterală rămâne grafit, iar cardurile și controalele păstrează suprafețele albe și neutre din `apps/km0/app/globals.css`. Păstrează razele, greutățile, bordurile, spațierea și indicatorul de focus ale familiei de componente. Textul transmite starea și în absența culorii. Reutilizează stilurile înainte de a extinde biblioteca.

## Liste, căutare și paginare

- Sub lista administrativă folosește `PaginationControls` în varianta standard sau adaptorul `Pagination` pentru răspunsuri offset ale API-ului. Arată intervalul la stânga și controalele la dreapta. Dimensiunile implicite sunt 10, 25, 50, 100, cu 25 la prima vizită pentru registrele server-side care permit acest interval. Listele locale complete pot păstra opțiunile aprobate anterior pentru workspace.
- Standardul include prima, anterioara, pagina curentă și vecinele, următoarea și ultima, când contractul susține acele destinații. `hasMore` susține accesul la următoarea pagină. Un cursor susține numai legăturile primite de la API. Totalul și ultima pagină apar numai dacă pot fi determinate autoritativ. Paginarea rămâne lângă lista pe care o controlează.
- În panourile listă–detaliu și în selectoare folosește varianta compactă, cu anterioară, indicator și următoare. Săgețile au etichete și tooltip, numărul curent are `aria-current`, iar destinațiile indisponibile au stare dezactivată. Păstrează dimensiuni și focus consistente și folosește controale fără subliniere.
- Păstrează căutarea, filtrele, sortarea și selecția relevantă când schimbi pagina. Schimbarea dimensiunii, filtrului sau căutării începe de la prima pagină. Pentru liste actualizate automat amână căutarea cu 350 ms și aplică imediat selectorul sau Enter. Anulează cererile depășite unde clientul face fetch. Folosește trimitere explicită numai când fluxul o cere.
- Folosește `SearchInput`, `FilterToolbar`, etichete de tipul „Toate categoriile”, „Toate mărcile”, „Toate universurile”, „Toate stările”, „Toți furnizorii”. Arată resetarea când există filtre aplicate. Integrează filtrele avansate în aceeași bară, cu etichete pentru filtrele active și sortarea relevantă la tabel sau lângă acestea. Folosește numărul de rezultate din același răspuns care susține lista.

## Acțiuni și liste administrative

- O acțiune principală per context. Folosește accentul pentru crearea sau progresul din acel context, stilul secundar cu contur pentru editare și previzualizare și stilul neutru pentru navigare auxiliară. Pentru detaliu, editare sau istoric pe rând, folosește `IconAction` cu etichetă, tooltip, focus vizibil și dimensiune comună. Păstrează în meniul contextual numai acțiuni suplimentare. Acțiunile destructive folosesc culoarea de risc și confirmare proporțională.
- Linkurile text rămân în firul de navigare, în referințele din explicații și la destinații externe. Păstrează semantica: link când navighezi, buton când actualizezi sau trimiți. Refuzul accesului și starea dezactivată trebuie să poată fi înțelese și de utilizatorii care navighează cu tastatura.
- Folosește `DataTable` cu titluri de coloană, celule aliniate după tipul datelor, acțiuni grupate și o stare goală asociată filtrului sau listei. Pentru tabele late derulează în containerul tabelului. În antet păstrează firul de navigare, titlul, descrierea necesară și acțiunile relevante. Refolosește navigarea grupată și rândul de taburi existent.
- Sertarele și dialogurile folosesc titlu, descriere, formular etichetat, validări vizibile, anulare și salvare/confirmare cu stare în așteptare. Protejează modificările nesalvate unde formularul păstrează valori editate și păstrează focusul în dialog pe durata folosirii.

## Selectoare și panouri listă–detaliu

- Reutilizează `CataloguePicker` pentru căutările canonice suportate și panourile de navigare existente în taxonomie, mărci, furnizori și compatibilitate. Rezultatul afișează numele lizibil, selecția, identificatorii necesari și fotografia sau logo-ul disponibil. Folosește o pictogramă neutră pentru lipsa imaginii.
- Pentru vehicul arată marca și modelul înaintea variantei și anului. Prezintă universul și configurarea tehnică atunci când contractul le furnizează. Metadatele tehnice extinse se pliază. Pentru produs arată numele, imaginea, marca, categoria, codul și SKU-ul selectat în fluxurile care îl cer. Separă codul de produs, SKU, EAN/GTIN, MPN, referința furnizorului sau de integrare și UUID-ul intern. Afișează și caută numai identificatorii acceptați de contractul folosit.
- Panoul listă–detaliu folosește aproximativ 28–35% pentru navigator și restul pentru detalii. Ambele panouri au înălțime naturală. Un inventar mare poate derula în panoul propriu. Pe mobil panourile se așază pe verticală cu acțiunile și etichetele întregi. Verdictul sau rezultatul operațional stă lângă selecție, înaintea listei lungi.
- Înlocuiește spațiul gol excesiv cu înălțimi naturale și elimină copy-ul care dublează etichetele. Folosește stări distincte pentru zero înregistrări, zero potriviri, selecție absentă, configurare necesară, neaplicabil, valoare necunoscută, API indisponibil și acces restricționat. Datele operaționale și permisiunile provin din API.

## Verificarea unei modificări de interfață

1. Consultă [biblioteca de componente](component-library.md) și [auditul](ui-consistency-audit.md). Păstrează URL-urile, permisiunile, contractele și fluxurile aprobate. Documentează orice capabilitate care lipsește din API.
2. Verifică în browser la 1920, 1440, 1280 și pe lățimi mai mici. Verifică ierarhia, înălțimea independentă, etichetele lizibile, derularea locală și accesul la acțiuni prin tastatură. Verifică încărcarea, lista goală, căutarea fără rezultat, erorile și accesul restricționat.
3. Verifică starea din URL, resetarea și păstrarea filtrelor, limitele paginării, selecția corectă, mutațiile și răspunsurile API relevante. Rulează testele, verificarea TypeScript, lint și build-ul de producție.
