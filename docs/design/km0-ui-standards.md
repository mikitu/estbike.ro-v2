# KM0 UI Standards v1.0

Standardul se aplică tuturor modulelor KM0. Păstrează identitatea, familia tipografică, culorile și navigarea KM0. Tokenurile de implementare se definesc în `apps/km0/app/globals.css`.

## Dimensiuni și spațiere

| Element | Valoare |
| --- | --- |
| Scară de spațiere | 4, 8, 12, 16, 24, 32 și 48 px |
| Spațiu între etichetă și câmp | 8 px |
| Spațiu între câmpuri | 16 px |
| Spațiu între secțiuni | 24 px, cu 48 px între grupuri majore când este necesar |
| Input, select, combobox și buton standard | 40 px |
| Acțiune cu pictogramă | 32 × 32 px, cu etichetă accesibilă și tooltip |
| Rază card / control | 8 px / 6 px |
| Celule de tabel | 12 px vertical și 16 px orizontal |
| Miniatură în registre | 72 × 48 px, proporții păstrate în imagine |
| Footer de paginare în card | 12 px sus și jos, 16 px la stânga și la dreapta |

## Tipografie

| Rol | Valoare |
| --- | --- |
| Titlu de pagină | 32 px, bold |
| Titlu de secțiune | 22 px, semibold |
| Titlu de card | 18 px, semibold |
| Text principal | 14 px |
| Etichetă de câmp | 13 px, medium |
| Metadate | 12–13 px |

## Layout și formulare

Folosește toată lățimea zonei de lucru. Paddingul este de 32 px pe desktop, 24 px la lățimi de maximum 1100 px și 16 px la maximum 700 px. Antetul, filtrele, cardurile și tabelul pornesc de la aceeași margine. Grila registrelor are 12 coloane și un spațiu de 16 px. Bara se reașază în funcție de propria lățime. Verifică pagina la 1920, 1600, 1440, 1280, 1024 și 390 px.

Folosește `Shell`, `PageHeader` și `SectionHeader` pentru layout și titluri. Folosește `DetailTabs` pentru aria curentă, etichetele de navigare și linkurile fișei. Grupează câmpurile în `Field`, `SelectField`, `TextField` și `FormGroup`. Etichetele stau deasupra câmpurilor. Formularele se distribuie pe mai multe coloane când au loc și pe o coloană la dimensiuni mici. Textarea și grupurile de opțiuni își păstrează înălțimea necesară. Sertarele și dialogurile reutilizează focusul, anularea și confirmarea comună.

## Filtre și registre

Folosește `RegistryFilterBar` pentru registrele cu filtre primare, avansate și sortare. Pentru filtre integrate în alt tip de layout, folosește `FilterToolbar` și aceleași controale. Căutarea prin API se aplică după 350 ms, iar selectarea unui filtru se aplică imediat. Enter declanșează căutarea. Aplicarea explicită se păstrează pentru operațiuni precum exportul sau selectarea perechii pe care se calculează o verificare. Filtrele din fișa unui model arată doar dimensiunile care pot restrânge rezultatele. Păstrează contextul în URL la schimbarea paginii, la sortare și la revenirea din detaliu. Resetează pagina când un filtru se schimbă.

Folosește `CataloguePicker` pentru selecții canonice cu căutare în listă. Păstrează stările de încărcare, lipsă rezultate și eroare, etichetele vizibile și focusul de tastatură. Controalele de pe același rând au aceeași înălțime.

Folosește `DataTable`, `Pagination` și `IconAction`. Componenta și interacțiunea urmează [standardul canonic de paginare EST BIKE](pagination.md), cu accent portocaliu în KM0. Textul se aliniază la început, numerele comparabile la final, conținutul pe mijloc vertical. Tabelele late derulează în regiunea tabelului. Un singur paginator deservește fiecare registru. Dimensiunea inițială este 25, cu 10, 25, 50 și 100 pentru contractele care le acceptă. Footerul standard are mereu 12 px sus și jos, inclusiv atunci când există o singură pagină. Paginatorii compacți de selector urmează spațierea panoului care îi conține. Intervalul, totalul și ultima pagină se afișează doar când sunt determinate din contract.

## Exemple

| Implementare corectă | Implementare de corectat |
| --- | --- |
| Antetul și cardul folosesc paddingul comun al workspace-ului. | Registrul adaugă un max-width local și lasă goluri mari pe desktop. |
| Căutarea folosește debounce, iar selectoarele păstrează filtrul în URL. | Interfața solicită aplicarea după fiecare schimbare automată. |
| Paginatorul folosește footerul comun cu 12 px pe ambele laturi verticale. | Butoanele sunt lipite de tabel sau de marginea cardului. |
| În fișa modelului, configurația indică echiparea, culoarea și anul. | Tabelul repetă producătorul și modelul în fiecare rând. |

## Dashboarduri

[Referința KM0 Adventure Hub](km0-dashboard/reference.png) stabilește ierarhia, contrastul, densitatea și proporțiile la 2116 × 743. Antetul contextual, filtrul, cardurile cu valori și acces la registrul filtrat, panourile independente și rândurile acționabile sunt reutilizabile. Panorama moto, universurile, cele opt valori și cele cinci cozi aparțin acestui modul. În alte module alege doar activitățile relevante, în ordinea urgenței. Folosește portocaliu pentru acțiuni, verde pentru verificare, albastru pentru informații, violet pentru programare, chihlimbar pentru termene apropiate, roșu pentru depășiri și gri pentru context neutru. Nu deduce succesul din culoare.

Pe ecrane înguste redistribuie cardurile și panourile. Folosește date autorizate, o singură destinație per rând și fotografii canonice. Confirmă în Chromium compoziția integrală și comportamentul cu date reale înainte de aprobarea proprietarului.

## Fișe de entitate

[Studio Experiențe](km0/experiente/README.md) stabilește compoziția pentru editare. Folosește ierarhia din [Picasso](../../.agents/skills/picasso-visual/SKILL.md), antet contextual și navigare prin adrese stabile. Păstrează separat salvarea conținutului și schimbarea stării editoriale. Pe mobil lasă taburile să deruleze în interiorul barei și prezintă fiecare înregistrare cu etichetele coloanelor. Compară toate secțiunile cu referința și verifică stările fără date, accesul limitat și datele reale înainte de acceptare.

## Registre operaționale

[Verificare și publicare](km0/verificare-publicare/README.md) este referința pentru registre cu probleme de remediat. Aplică standardul Picasso pentru cozi operaționale și verificările Uzi. Indicatorii de grup și totalul selecției au roluri distincte. Păstrează starea editorială separată de constatări și fiecare remediere accesibilă din rând.

## KM0 Showroom Entity Management Standard

Pentru fișele Showroom aplică [regulile specifice de identitate, resurse, relații și conversie](km0/producatori/README.md) și [compoziția aprobată](km0/producatori/reference.png). Acestea extind standardul comun al fișelor de entitate.
