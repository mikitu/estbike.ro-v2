# Autorarea destinațiilor, traseelor și experiențelor

[GPS-u’](../../.agents/skills/gpsu-adventure-builder/SKILL.md) pregătește fișele canonice din Adventure Hub. Un ghid de destinație sau de traseu redactat ca articol urmează [fluxul Max](editorial-authoring-guide.md) și poate trimite la aceleași fișe.

Pentru destinații, deschide și [GPS-u’ Destination Builder](../../.agents/skills/gpsu-destination-builder/SKILL.md) și [referința WEB aprobată](../design/adventure-destination/README.md). [Zărnești și Piatra Craiului](zarnesti-destination-import.md) documentează inventarul, formatul propunerii și importul împreună cu verificările de acces și media.

## Identitate și structură

| Entitate | Conținut | Relații |
| --- | --- | --- |
| Destinație | Loc geografic, regiune, localitate, reper și puncte de interes cunoscute | Mai multe activități pot folosi același UUID de destinație |
| Traseu | Itinerariu pentru o activitate, cu fișă, versiuni GPX și verificări de acces proprii | Cel puțin o destinație pentru publicare. Folosește `related` pentru alte fișe relevante |
| Experiență | Concept de aventură sau activitate organizată, cu public, pregătire și program propus | Destinații și trasee canonice. Organizator verificat când experiența devine operațională |
| Sesiune | O desfășurare concretă, cu interval, locație, capacitate și stare operațională | Experiența organizată din care face parte |

Verifică întâi registrele KM0, [contractele API](api-contracts.md) și [modelul PostgreSQL](database-model.md). Verifică `contentInput` și regulile de salvare din [modulul Adventure](../../apps/api/src/modules/adventure). Identifică fișa după tip, slug, denumiri alternative, loc și activitate. Păstrează UUID-ul, slugul și relațiile când completezi o fișă. O colecție folosește registrele și configurația de descoperire deja disponibile în universul respectiv.

Pentru trasee, `details.activity` identifică activitatea traseului în verificarea versiunii. `disciplines` folosește valorile existente pentru univers, iar `electricSuitability` indică potrivirea pentru asistență electrică. `difficulty` descrie efortul, `technicalDifficulty` descrie dificultatea tehnică și ambele cer `assessmentSource` atunci când sunt completate. `surfaces` acceptă tipuri de suprafață. Păstrează procentajele documentate în textul de acces sau pregătire dacă sunt relevante, deoarece contractul curent acceptă doar lista de suprafețe. `stages` și `points` descriu etapele și reperele. Folosește blocurile `practical`, `safety` și `equipment` pentru pregătire și condiții.

Pentru un decupaj desktop intenționat, completează `details.heroFocalPoint` cu coordonate procentuale `x` și `y` între 0 și 100. Verifică aceeași copertă pe mobil în decupajul comun. Documentează durata estimată prin distanțe pe sensuri și ipoteze de ritm. Clarifică în fișă dacă intervalul reprezintă timpul în mișcare sau timpul total al turei.

Dacă disciplina nu există în registrul universului, descrie activitatea în câmpul disponibil și în text. Înregistrează dependența de configurare și lasă relația de disciplină fără valoarea nerezolvată. Verifică separat dacă pagina universului consumă registrul de descoperire. O fișă compatibilă cu detaliul canonic poate avea nevoie de configurare pentru a apărea și într-o colecție cu filtre.

Pentru experiențe, folosește `participationLevel` sau descrierea pentru publicul propus, `schedule` pentru itinerariul în text și `planningDurationMinutes` pentru intervalul orientativ, dacă versiunea API îl acceptă. Folosește relația `route` pentru traseele care fac parte din program. Leagă recomandările prin registrul de [catalog](api-contracts.md) și lecturile prin referințele către articole publicate. Asociază sfaturi Nea Gică doar atunci când există o relație disponibilă către un sfat canonic eligibil.

## Propunere editorială sau traseu documentat

În versiunea cu descoperire editorială, folosește `editorialConcept: true` pentru un traseu sau o experiență canonică. Pentru experiență, setează `mode: information` și `operationalStatus: planning`, lasă prețul neanunțat și omite datele de participare. Pentru traseu, intervalele `planningDistanceMeters` și `planningDurationMinutes` sunt orientative și se completează numai când există o bază de estimare. Folosește repere geografice identificabile și denumiri firești precum „Idee de tură”. Un reper de destinație poate apărea pe hartă. Geometria navigabilă, profilul de altitudine și exportul GPX cer o versiune eligibilă.

Pentru un traseu documentat, verifică ordinea coordonatelor, limitele, capetele și continuitatea fiecărui segment. Reutilizează [parserul GPX](../../apps/api/src/modules/adventure/gpx.ts). Distanța însumează distanțele geodezice dintre punctele consecutive din același segment. Urcarea cumulată însumează diferențele pozitive de altitudine, iar altitudinea maximă este cea mai mare cotă. Documentează sursa și metodologia altitudinilor, în special dacă folosești date corectate. În versiunea cu profil, parserul calculează profilul când toate punctele au cote. Încărcarea GPX păstrează geometria și proveniența versiunii. Verifică separat câmpurile numerice ale fișei, pe care încărcarea GPX nu le completează automat.

Urmează [regulile de publicare și acces](publication-and-verification.md) pentru documentare, aprobare și restricții. Un parcurs documentat poate înlocui o propunere pe aceeași fișă, prin revizia ei și o versiune de traseu verificată pentru activitatea declarată.

## Linii orientative VELO în previzualizare

În sesiunea WEB de dezvoltare, `ESTBIKE_VELO_MAP_PREVIEW_FILE` indică registrul JSON cu propunerile locale, indexat după slug. Fiecare intrare are coordonate în ordinea longitudine, latitudine și poate include segmente, repere, tipul traseului și distanța orientativă. `ESTBIKE_VELO_MAP_RELIEF_FILE` indică registrul local opțional de relief, cu limitele geografice ale imaginii și reperele de hartă. Fără configurare explicită, WEB caută fișierele în `.next/velo-planning-lines.json` și `.next/velo-planning-relief.json`.

Fișa și Adventure Map desenează propunerea cu linie întreruptă. Registrele locale sunt citite numai în dezvoltare. Pentru publicare, fluxul Adventure Hub folosește versiunea GPX și dovada de acces aprobate. Păstrează sursele și drepturile lângă fiecare propunere.

În fișa publică **Cicloturul Apusenilor**, proprietarul a aprobat afișarea aceleiași linii întrerupte din previzualizare. Linia prezintă itinerarul orientativ pe DN75, Albac – Pasul Vârtop, cu retur pe același drum. Este o rutare BRouter pe baza datelor © OpenStreetMap contributors (ODbL), simplificată la o toleranță de 2 m și afișată o singură dată pe sectorul comun. Această linie nu se folosește pentru validarea accesului. Geometria navigabilă și GPX-ul urmează fluxul canonic. [BRouter](https://brouter.de/) · [Atribuire OpenStreetMap](https://www.openstreetmap.org/copyright)

Pentru **Pe sub crestele Ciucașului**, linia orientativă aprobată leagă ieșirea sudică din Cheia de Poiana Stânii prin DN1A și La Triunghi. Returul folosește același drum. [BRouter](https://brouter.de/) a calculat 14.999 m pe sens pe baza datelor [© OpenStreetMap contributors, ODbL](https://www.openstreetmap.org/copyright). Polilinia simplificată păstrează un singur sens pentru afișare. [Descrierea locală a drumului](https://www.valeateleajenului.ro/obiective-turistice/chei/cheile-vaii-stanii/) nu confirmă accesul MTB. Păstrează fișa de concept fără geometrie navigabilă, profil sau GPX.

Relieful Ciucaș folosește dalele N45 E025 și N45 E026 din [Copernicus DEM GLO-30](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM). Copernicus DEM © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018 provided under COPERNICUS by the European Union and ESA. All rights reserved.

Pentru **Clisura Dunării**, linia orientativă aprobată urmează DN57 de la Orșova prin Eșelnița și golful Mraconia până la Dubova. [BRouter](https://brouter.de/) a calculat 21.215 m pe sens din datele [© OpenStreetMap contributors, ODbL](https://www.openstreetmap.org/copyright). Afișăm un singur sens, cu întoarcere pe același drum. Restricțiile de pe DN57 cer verificare înainte de plecare. Fișa rămâne un concept fără navigație, profil sau GPX.

Relieful și reprezentarea orientativă a Dunării folosesc dala N44 E022 din [Copernicus DEM GLO-30](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM). Copernicus DEM © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018 provided under COPERNICUS by the European Union and ESA. All rights reserved.

## Media și previzualizare

Stabilește pentru fiecare fișă cadrul de copertă, încadrarea pentru card și imaginile de detaliu care ajută cititorul să înțeleagă locul sau activitatea. Înregistrează alt text, proveniența, drepturile și caracterul ilustrativ în biblioteca media Adventure. Folosește imagini documentare pentru repere, condiții sau acces atunci când cadrul susține o afirmație factuală. Imaginile generate pot ilustra experiența și rămân în afara dovezilor de verificare.

Pentru miniatura unui reper, folosește o fotografie documentară autorizată din galeria fișei și începe legenda cu denumirea canonică a punctului, urmată de separatorul „ · ” dacă legenda continuă. Fișa și Adventure Map rezolvă aceeași fotografie. Un bloc `related` cu titlul „Foto · ” urmat de numele exact al reperului leagă creditul din hartă la sursa fotografiei. Păstrează cadrele din apropiere în galeria documentară cu locul descris precis. Panoul Build Your Kit alege o imagine generică aprobată pentru univers și disciplină, iar legătura deschide configurația activității. Aceste imagini nu certifică produse ori disponibilitate.

Prezintă proprietarului identitățile propuse, universul și disciplina, contextul geografic, tipul fișei, relațiile rezolvate, imaginile și starea verificării. Include previzualizarea integrală unde se aplică, cu pagina de descoperire și detaliile relevante, la lățimea de referință și pe mobil. Reutilizează compozițiile WEB și verifică navigarea, încărcarea imaginilor, diferența dintre reper și geometrie, accesul GPX și absența acțiunilor de înscriere la concepte. Dacă datele propuse sunt încă în afara registrului local, folosește datele propunerii într-o randare izolată a compoziției WEB și identifică versiunea reprezentată. Publicarea locală sau producția cer autorizarea specifică din [fluxul de import](content-import.md).


## Experiențe Adventure Hub

Pentru crearea, verificarea sau completarea unei experiențe, deschide împreună cu GPS-u’ `.agents/skills/gpsu-experience-builder/SKILL.md` și `docs/design/adventure-experience/README.md` din rădăcina checkoutului. Compară integral randarea cu `reference.png` și verifică separarea propunerilor de sesiunile organizate.
