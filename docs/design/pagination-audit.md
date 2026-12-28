# Auditul paginării EST BIKE

Registrele și selectoarele verificate folosesc [standardul canonic de paginare](pagination.md).

| Suprafață | Rezultat |
| --- | --- |
| WEB · Echipamente, căutare, oferte, piese și outlet | Paginarea proprie a fost înlocuită. Legăturile păstrează căutarea, filtrele comerciale, sortarea, vizualizarea, compatibilitatea și ancora rezultatelor. |
| WEB · Vehicle Showroom, gamele mărcilor și scutere | Rezultatele refolosesc aceeași paginare. Legăturile păstrează universul, marca, moneda, sortarea și filtrele. Directorul de mărci rămâne un director filtrabil cu toate mărcile afișate. |
| WEB · Adventure Hub, destinații, trasee și experiențe | Indexul destinațiilor, descoperirea și rezultatele generice folosesc varianta comună. Starea URL păstrează filtrele, sortarea și prezentarea unde sunt disponibile. Adventure Map folosește numărul paginii și disponibilitatea continuării când totalul lipsește. |
| WEB · Adventure Journal, ghiduri și review-uri | Registrul de articole folosește totalul răspunsului și păstrează universul, categoria, sezonul și ordinea. Review-urile se regăsesc în filtrul editorial. Secțiunile individuale de review și recomandări cu număr fix de carduri au navigarea lor contextuală. |
| WEB · Ride Together, evenimente și calendar | Lista de evenimente folosește aspectul comun, cu selecția și filtrele în URL. Calendarul folosește controale de lună și zi, iar ruta generală de evenimente trimite la calendar. |
| WEB · Nea Gică, Adventure 365, cont, liste personale și alte suprafețe | Arhiva Nea Gică folosește `hasMore` fără a deriva totalul. Colecțiile de sezon, grupările personale și caruselele inspectate folosesc navigare contextuală sau liste scurte. |
| KM0 · Catalog, fișa produsului, prețuri, stoc și compatibilitate | Adaptoarele existente folosesc geometria comună, păstrând informația despre interval, dimensiunile de pagină, modul compact și navigarea prin cursor. |
| KM0 · Vehicule, mărci, taxonomie, directoare, clienți, vânzări, programări, service, aprovizionare și audit | Registrele care paginează prin `management/Pagination` sau `PaginationControls` preiau stilul comun. Listele din panourile listă–detaliu păstrează varianta compactă. |
| KM0 · Adventure Hub, destinații, solicitări, Nea Gică și Editorial Studio | Registrele păstrează filtrele și selecția. Cele două paginatoare locale din selectoarele Studio au fost înlocuite cu varianta compactă. |

## Excepții și dependențe

- Pagina Ride Together păstrează materializarea existentă a rezultatelor în server pentru a calcula evenimentul recomandat, a evita afișarea aceleiași experiențe și a filtra perioada. Mutarea acestei operații în API cere o proiecție server care păstrează aceste reguli. Calendarul vizual KM0 are intervalul săptămânal sau lunar și oferă deja registrul paginat de agendă. Navigarea calendaristică, caruselele și comenzile de extindere a unui grup cu număr fix au scop distinct de trecerea printre paginile unui registru.

## Verificare

Testele din [pagination.test.mjs](../../apps/km0/test/pagination.test.mjs) acoperă limitele, ferestrele scurte și mari, intervalele fără total, cursoarele, totalurile goale, paginile depășite, păstrarea filtrelor și resetarea dimensiunii.

În Chromium, la 1440 și 390 px, catalogul WEB a păstrat universul MOTO și ancora rezultatelor la trecerea pe pagina a doua și la revenire. Un filtru fără rezultate a ascuns paginarea WEB. Registrul KM0 de destinații a păstrat filtrul de publicare, a resetat offsetul la schimbarea dimensiunii paginii și a afișat intervalul zero în footerul cu butoane indisponibile. Capturile au confirmat starea roșie în WEB, starea portocalie în KM0 și lipsa derulării orizontale a controalelor.
