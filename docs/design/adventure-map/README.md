# Adventure Map · referință vizuală aprobată

Aprobată de proprietar în EST-132. [Desktop 1440 px](desktop-1440.png) · [Mobil 390 px](mobile-390.png) · [Mobil cu panoul deschis](mobile-390-open.png)

Compoziția păstrează antetul și subsolul global, titlul și contextul geografic, filtrele de univers și activitate, relieful proporțional și harta ca element principal. Pe desktop, fișa foto și reperele formează coloana dreaptă. Pe mobil, harta vine prima, iar panoul contextual se pliază. Folosește accentele WEB roșii pentru repere, selecție și acțiunile principale.

Reperele și lista au o selecție comună. Lista poate centra marcajul, harta actualizează descrierea și evidențiază reperul. Controlul Straturi, zoomul, revenirea la încadrarea inițială, ecranul complet și atribuirea rămân în hartă. Destinația acțiunii de detaliu vine din felul și slugul fișei canonice. Nu copia adresele folosite în prototip.

După aprobarea machetei, proprietarul a cerut eliminarea etichetelor „demo”, „Imagine ilustrativă” și a variantelor lor, cu excepția situațiilor cerute explicit. Regula se aplică și etichetei din colțul fotografiei din capturi. Păstrează metadatele și atribuirile obligatorii.

Fișa Piatra Craiului MTB afișează numai punctele geografice independente și legătura GPX externă. Linia și profilul pot apărea după ce drepturile sunt înregistrate și API-ul livrează o versiune eligibilă. [Detalii de integrare](../../adventure-hub/adventure-map-design.md)

## Adventure Map — Canonical Cartographic Standard

Folosește același spațiu SVG pentru Explorer, Destination Detail și Route Detail. Explorer pornește cu un hero panoramic, filtre și rezultate compacte în stânga și harta în coloana principală. Fișa selectată se deschide în hartă. Traseele recomandate folosesc clasamentul și fotografiile din API. Destination Detail și Route Detail păstrează fișa și reperele în dreapta. [Referința Explorer transmisă de proprietar](explorer-reference.png) La mobil păstrează harta prima, filtrarea compactă, ținte tactile de 44 px și panou pliabil. Marcajul și rândul selectat rămân sincronizate inclusiv după revenirea din istoricul browserului.

### Relief și straturi

| Element | Standard |
| --- | --- |
| Elevații joase | Verde închis `#283d2e` până la `#374935`, cu păduri ancorate în clasa WorldCover |
| Elevații medii | Verde măsliniu `#44513b` până la `#4f5842` |
| Creste | Gri neutru `#636654` până la `#9da096`, cu umbrire calculată din elevație |
| Ape | Albastru adânc `#0c3040`. Râurile vectoriale au accent discret `#548fb2` |
| Drumuri | Ton cald discret `#c4b494` pe Relief, mai lizibil pe Drumuri principale |
| Repere | Fond cărbune și iconiță albă. Selecția folosește roșu EST BIKE și contur alb. Grupurile roșii afișează numărul real al reperelor afișabile |

**Relief** este stratul implicit. Rezoluția națională se bazează pe Copernicus GLO-90, cu o imagine de ansamblu mai ușoară pentru scările mici. Carpații Meridionali, Apusenii și Delta folosesc decupaje GLO-30 încărcate când intră în viewport la scară regională. La apropiere, limitează mărirea în funcție de rezoluția disponibilă. Construiește paleta în raster, din altitudine și umbrire, și folosește masca de apă Copernicus și acoperirea reală a terenului din ESA WorldCover 2021 la scară regională. Fotografia panoramică de la intrarea în Explorer este o ilustrație editorială. **Drumuri principale** folosește datele vectoriale Natural Earth pe fundal mat. Acoperirea este pentru orientare și include arterele reprezentate în set, la scara sursei. Introdu un strat satelitar după verificarea unui furnizor cu drepturi, acoperire și cost aprobate.

La nivel național, dă prioritate țărilor, orașelor mari, masivelor și apelor majore. La scări regionale și locale, adaugă județe, localități, hidronime și arii protejate documentate. Suprimă etichetele care se suprapun peste alte etichete, marcaje sau controale. Eticheta unei arii protejate localizează aria și folosește sursa oficială, iar limita exactă și condițiile de acces se consultă la administrator. [Natural Earth 1:10m](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/) · [Piatra Craiului](https://www.pcrai.ro/localizare) · [Apuseni](https://parcapuseni.ro/localizare) · [Delta Dunării](https://www.unesco.org/en/mab/danube-delta)

### Interacțiuni și publicare

În Explorer, lista „Repere pe hartă” urmărește zona vizibilă la zoom, deplasare, resetare și extinderea grupurilor. Include reperele din grupurile afișate. Încărcarea loturilor din API se face în fundalul randării, fără paginare în interfața hărții.

- În Explorer, folosește titlul listei corespunzător filtrului. În rânduri afișează fotografia canonică atunci când există, împreună cu iconița de activitate sau de tip. Păstrează lista derulabilă și fă selecția vizibilă. Grupează după distanța efectivă pe ecran. Mărește zona la activarea unui grup, iar pentru punctele coincidente oferă o listă de alegere.
- În Explorer, selecția este partajabilă cu `selectie=tip:slug`, păstrează filtrele și se închide în aceeași pagină. Acțiunea principală duce la fișa canonică. Pentru traseu folosește **Vezi traseul**. Comanda de centrare rămâne în hartă.
- Destination Detail păstrează fișa, reperele și relațiile publice. Route Detail păstrează fotografia, fișa și legăturile existente cu `traseu`, iar `reper` continuă să rezolve un punct public. Geometria, profilul și GPX-ul găzduit apar numai când API-ul public livrează o versiune eligibilă. Piatra Craiului MTB păstrează GPX-ul oficial extern atestat. Delta Dunării Bike folosește repere independente și hidrografie de fundal în proiecția publică. În previzualizarea izolată, o propunere documentată din rețeaua de drumuri poate fi afișată cu linie întreruptă și atribuire, cât timp verificarea de acces și aprobarea versiunii sunt deschise.
- Folosește zoom, resetarea încadrării, ecran complet când browserul îl permite, selector de straturi, scară, nord și deplasarea cu tastatura. Calculează distanța scării din proiecția folosită de hartă.

### Relief local la Colibița

Decupajul de 2400 × 2080 px acoperă zona lacului și a văii Bistriței Ardelene. Generatorul combină Copernicus GLO-30 cu ESA WorldCover 2021. Eticheta lacului este ancorată pe apă la 24.894° E, 47.173° N. Etichetele Colibița și Mița folosesc repere de pe malul nordic, pe drumul cartografiat în [OpenStreetMap](https://www.openstreetmap.org/copyright), în zona [circuitului local](https://garantatcolibita.ro/turul-lacului-colibita/). Numele și relieful sunt independente de eligibilitatea pentru navigație.

Pentru o linie de studiu, încadrarea urmărește segmentele și punctele turei. Localitatea asociată din afara parcursului rămâne selectabilă din lista hărții. Pe fișă, păstrează spațiu sub traseu pentru accesul la hartă și atribuirea surselor.

[Linia orientativă](../../../apps/web/components/adventure/colibita-planning-line.json) folosește date © OpenStreetMap contributors, [ODbL](https://www.openstreetmap.org/copyright), prin [BRouter](https://brouter.de/brouter?lonlats=24.876567,47.164096%7C24.918384,47.181018%7C24.9418,47.165935%7C24.94903,47.16413%7C24.961501,47.134282%7C24.941826,47.145227%7C24.921344,47.152628%7C24.876567,47.164096&profile=trekking&alternativeidx=0&format=geojson). Am eliminat două abateri de câțiva metri la punctele intermediare. Lungimea geodezică a circuitului este de aproximativ 23,1 km. Linia nu autorizează navigația sau exportul GPX.

### Proveniență și performanță

[Generatorul local](../../../tools/cartography/build-adventure-map.py) compilează datele înainte de publicare. Clientul descarcă WebP-urile afișate și vectorii decupați pentru România și vecinătăți. WEB servește straturile statice cu cache HTTP. ESA WorldCover 2021 este licențiat CC BY 4.0, iar clientul afișează atribuirea completă când folosește aceste date. Randarea nu necesită chei sau abonamente de tile. Copernicus GLO-30 și GLO-90 au licență gratuită cu atribuirea completă a derivatelor. Natural Earth este în domeniul public. Atribuie OpenStreetMap pentru reperele și toponimele documentate din OSM. Păstrează creditele în `MapAttribution` și legăturile către paginile oficiale. [Copernicus DEM](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM) · [Distribuția Copernicus](https://registry.opendata.aws/copernicus-dem/) · [ESA WorldCover](https://esa-worldcover.org/en/data-access) · [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) · [OpenStreetMap](https://www.openstreetmap.org/copyright)

### Referințe de implementare și acceptanță

[Explorer cu paleta EST BIKE, desktop](explorer-red-desktop.webp) · [Explorer la 390 px](explorer-red-mobile.webp)

Comparația pornește de la referința Explorer a proprietarului. Capturile arată implementarea locală cu datele publice în citire. Compoziția folosește roșu EST BIKE pentru acțiuni și selecție. Linia unui traseu se desenează când contractul public livrează geometria eligibilă.

- Fundalul anterior măsura 360 × 210 pixeli și era întins la fiecare nivel de zoom. Filtrul CSS mărea luminozitatea și accentua dominanta galbenă. Fundalul actual are două rezoluții naționale și decupaje regionale cu date de elevație, hidrografie și acoperirea terenului.
- Verificarea Chromium a acoperit cele cinci universuri, căutarea, filtrele și panourile pliabile, comenzile hărții, deplasarea cu mouse-ul și tastatura, atribuirea, selecția în ambele direcții, istoricul și pagina canonică a traseului. Pentru Delta Dunării Bike și Piatra Craiului MTB, API-ul public a returnat valori nule pentru geometrie, profil și GPX găzduit.
- Capturile înainte și după pentru Explorer, ansamblul național, nivelul regional, Zărnești, Deltă, Albac, selecția unui traseu și mobil se găsesc în dosarul de materiale `Adventure Map QA`.

Fotografiile de la Colibița provin din Wikimedia Commons. Fișierele locale sunt versiuni redimensionate, cu decupaj adaptat ecranului.

- Danretegan, [vedere către baraj](https://commons.wikimedia.org/wiki/File:Lake_Colibita_-_overlooking_the_dam.jpg) și [panoramă](https://commons.wikimedia.org/wiki/File:PANORAMA-Colibi%C8%9Ba.JPG), domeniu public.
- Paul Gabriel Pasztor, [malul lacului](https://commons.wikimedia.org/wiki/File:Cobili%C8%9Ba_Lake,_Bistri%C8%9Ba-N%C4%83s%C4%83ud.jpg), [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/).
- Cristian Bortes, [ponton](https://commons.wikimedia.org/wiki/File:Colibita_(8303652313).jpg), [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/).
