# Adventure Map · propunere EST-132

Stare: compoziție aprobată și implementată pentru acceptanță funcțională. [Referința canonică Adventure Map](../design/adventure-map/README.md) păstrează capturile aprobate. Fișa Piatra Craiului MTB rămâne referința pentru traseu și conținut.

## Compoziție

- Pe desktop, harta ocupă coloana principală, cu filtrele de univers și activitate în partea de sus. Cardul traseului și lista reperelor sunt în dreapta. Pe mobil, harta precedă fișa pliabilă. Antetul și subsolul global vor fi preluate din layoutul WEB.
- Markerul activ are contur roșu și un card scurt. Selectarea din listă centrează harta, iar selectarea pe hartă evidențiază rândul. Păstrează controalele pentru straturi, zoom, încadrarea tuturor reperelor și ecran complet. Păstrează o proiecție proporțională la orice lățime și verifică țintele tactile.
- Cardul contextual folosește fotografia ilustrativă aprobată, descrierea circuitului nr. 5, aproximativ 41 km, dificultatea, tipul, legătura canonică și GPX-ul extern al administrației. Marcajele reprezintă Zărnești și trei repere independente. Geometria și profilul rămân condiționate de drepturi și de eligibilitatea versiunii.

## Integrare

Extinde intrarea existentă `/adventure-map` și compoziția de hartă Adventure, inclusiv variantele de legături din pagini de traseu, destinație și articole. Păstrează query-ul `traseu` și legăturile de intrare cu `reper`. Rezolvă slugul prin clientul public Adventure. Folosește `linkedDestinations`, coordonatele canonice ale punctelor, universul și disciplina. Inventarul cu destinații, trasee și experiențe vine din `browse` sau `discovery`; activitățile vin din registrul existent. Pentru selecție, încadrează geometria versiunii eligibile sau extensia reperelor disponibile. Filtrarea actualizează contextul din URL. Păstrează proiecția și straturile geografice în componenta de hartă partajată.

Partea de date se bazează pe API-ul existent. Fără migrare PostgreSQL, un al doilea motor de hartă sau acces direct la baza de date din WEB. Cele trei poziții din machetă provin din surse OSM documentate și au fost folosite în previzualizarea anterioară. Pozițiile și biblioteca vizuală aprobată sunt persistente în PostgreSQL local prin importul auditat și idempotent [Piatra Craiului Map](../../apps/api/scripts/adventure-discovery/piatra-craiului-map.cjs). Importul este limitat la mediul local. API-ul AWS păstrează revizia aprobată anterior, fără coordonatele celor trei repere. Aplicarea completării în AWS se face separat după acceptanță. Păstrează `geometry`, `elevationProfile` și `gpxMediaId` nule până la îndeplinirea condițiilor de publicare. Interfața aplică aceleași reguli privind traseele, straturile și exporturile.

## Atribuire

`MapAttribution` afișează sursele straturilor efectiv redate. Straturile vectoriale Natural Earth sunt în domeniul public. Standardul cartografic folosește relief Copernicus GLO-90 la nivel național și GLO-30 la nivel regional. Legătura deschide documentația oficială, iar controlul „Drepturi și licențe” păstrează nota pentru derivat, declarația de răspundere și licența. Datele pentru reperele OSM au credit vizibil și legătura oficială de copyright. Un desen care afișează exclusiv o geometrie de traseu folosește proveniența versiunii și nu are strat de fundal de atribuit. [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) · [Copernicus, art. 6](https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/DEM/resources/license/License-COPDEM-30.pdf#page=2) · [OpenStreetMap ODbL](https://www.openstreetmap.org/copyright)

## Acceptare funcțională

Compară pagina completă cu macheta la desktop și mobil în Chromium. Verifică intrarea directă pe traseu și pe reper, navigarea spre fișe, selecția în ambele sensuri, filtrele pentru cele cinci universuri, viewportul, straturile, zoomul și atribuirea. Interacțiunile din lista de trasee și din detaliu folosesc același UUID pentru salvare. Butonul activ are iconița plină și starea „Salvat”. Testează separat o versiune eligibilă și circuitul nr. 5 cu GPX oficial extern. Confirmă în pagina publică, API, cererile de hartă și activele servite că geometria și profilul restricționate rămân absente. [EST-132](https://estbike.atlassian.net/browse/EST-132) · [Acord APNPC](https://estbike.atlassian.net/browse/EST-131)

### Rezultat

Buildul WEB webpack și verificarea TypeScript au trecut. În Chromium, la 1440 și 390 px, fișa Piatra Craiului a deschis harta locală cu patru repere. Verificarea a acoperit întoarcerea la traseu, navigarea la destinație, selecția în ambele sensuri, starea inițială din `reper`, zoomul, resetarea, straturile, atribuirea și panoul mobil. Ecranul complet a fost probat pe desktop. Filtrarea VELO/MTB și persistența butonului „Salvat” au fost verificate prin navigare și reîncărcare.

Comparația cu macheta la aceleași lățimi a dus la corectarea filtrelor mobile, a scării, a încadrării și a suprapunerii dintre atribuire și reperul activ. Interfața folosește antetul și subsolul global. Previzualizarea pe datele publice AWS, doar în citire, a probat în Chromium destinații canonice în toate cele cinci universuri. Marcajele apropiate din explorarea generală sunt grupate. Harta locală are înregistrări poziționate VELO și stări goale verificate pentru celelalte universuri.

Endpointurile locale și AWS au livrat `geometry`, `elevationProfile` și `gpxMediaId` nule pentru circuitul nr. 5. Linkul GPX oficial a răspuns cu HTTP 200. Capturile, comparațiile și probele se află în dosarul de materiale `adventure-map-est-132/implementare`. Revizia este disponibilă local pentru acceptanță funcțională.

## Valea Arieșului Mare

Harta pentru Albac folosește `albac-relief.webp`, derivat din Copernicus GLO-30, dalele N46 E022 și N46 E023. Limitele georeferențiate sunt longitudine 22,595–23,075 și latitudine 46,343–46,625. Reperele Pasul Vârtop, Arieșeni și Gârda de Sus provin din OpenStreetMap. Selectarea reliefului este geografică și se folosește în fișe și în Adventure Map. [Copernicus DEM](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM) · [Atribuire OSM](https://www.openstreetmap.org/copyright)

## Rafinarea cartografică Explorer

[Standardul WEB actual](../design/adventure-map/README.md#adventure-map--canonical-cartographic-standard) documentează compoziția de Explorer cu paleta roșie, straturile statice, relația dintre relief și datele traseului și verificarea Chromium. Contextul rămâne partajabil prin adresele existente și prin selecția Explorer. Actualizarea este disponibilă ca previzualizare locală pe contractul public în citire.
