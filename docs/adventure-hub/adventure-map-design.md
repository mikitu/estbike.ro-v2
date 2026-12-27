# Adventure Map · propunere EST-132

Stare: propunere vizuală pentru aprobare. Macheta interactivă și capturile Chromium la 1440 și 390 px se află în dosarul de materiale `adventure-map-est-132`. Fișa Piatra Craiului MTB rămâne referința aprobată pentru traseu și conținut. Compoziția web nouă urmează după aprobarea machetei.

## Compoziție

- Pe desktop, harta ocupă coloana principală, cu filtrele de univers și activitate în partea de sus. Cardul traseului și lista reperelor sunt în dreapta. Pe mobil, harta precedă fișa pliabilă. Antetul și subsolul global vor fi preluate din layoutul WEB.
- Markerul activ are contur roșu și un card scurt. Selectarea din listă centrează harta, iar selectarea pe hartă evidențiază rândul. Păstrează controalele pentru straturi, zoom, încadrarea tuturor reperelor și ecran complet. Păstrează o proiecție proporțională la orice lățime și verifică țintele tactile.
- Cardul contextual folosește fotografia ilustrativă aprobată, descrierea circuitului nr. 5, aproximativ 41 km, dificultatea, tipul, legătura canonică și GPX-ul extern al administrației. Marcajele reprezintă Zărnești și trei repere independente. Geometria și profilul rămân condiționate de drepturi și de eligibilitatea versiunii.

## Integrare propusă

Extinde intrarea existentă `/adventure-map` și compoziția de hartă Adventure, inclusiv variantele de legături din pagini de traseu, destinație și articole. Păstrează query-ul `traseu` și legăturile de intrare cu `reper`. Rezolvă slugul prin clientul public Adventure. Folosește `linkedDestinations`, coordonatele canonice ale punctelor, universul și disciplina. Inventarul cu destinații, trasee și experiențe vine din `browse` sau `discovery`; activitățile vin din registrul existent. Pentru selecție, încadrează geometria versiunii eligibile sau extensia reperelor disponibile. Filtrarea actualizează contextul din URL. Păstrează proiecția și straturile geografice în componenta de hartă partajată.

Partea de date se bazează pe API-ul existent. Fără migrare PostgreSQL, un al doilea motor de hartă sau acces direct la baza de date din WEB. Cele trei poziții din machetă provin din surse OSM documentate și au fost folosite în previzualizarea anterioară. Revizia actuală din API-ul de producție păstrează descrierile fără coordonatele acestor trei repere. Înainte de publicare, pozițiile se pot adăuga pe aceeași fișă prin fluxul canonic și aprobarea de conținut aferentă. Păstrează `geometry`, `elevationProfile` și `gpxMediaId` nule până la îndeplinirea condițiilor de publicare. Interfața aplică aceleași reguli privind traseele, straturile și exporturile.

## Atribuire

`MapAttribution` afișează sursele straturilor efectiv redate. Conturul Admin 0 și relieful național Natural Earth sunt în domeniul public. Relieful regional este derivat din Copernicus GLO-30. Legătura deschide documentația oficială, iar controlul „Drepturi și licențe” păstrează nota pentru derivat, declarația de răspundere și licența. Datele pentru reperele OSM au credit vizibil și legătura oficială de copyright. Un desen care afișează exclusiv o geometrie de traseu folosește proveniența versiunii și nu are strat de fundal de atribuit. [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) · [Copernicus, art. 6](https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/DEM/resources/license/License-COPDEM-30.pdf#page=2) · [OpenStreetMap ODbL](https://www.openstreetmap.org/copyright)

## Acceptare după aprobarea machetei

Compară pagina completă cu macheta la desktop și mobil în Chromium. Verifică intrarea directă pe traseu și pe reper, navigarea spre fișe, selecția în ambele sensuri, filtrele pentru cele cinci universuri, viewportul, straturile, zoomul și atribuirea. Testează separat o versiune eligibilă și circuitul nr. 5 cu GPX oficial extern. Confirmă în pagina publică, API, cererile de hartă și activele servite că geometria și profilul restricționate rămân absente. [EST-132](https://estbike.atlassian.net/browse/EST-132) · [Acord APNPC](https://estbike.atlassian.net/browse/EST-131)
