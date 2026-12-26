# Auditul regresiei Editorial Crew

## Cauza confirmată

Au eșuat două controale distincte. Sesiunea de lucru pentru articol a pornit din `~/Documents/personal/estbike.ro`, directorul de materiale fără rădăcină Git, AGENTS.md sau skilluri Editorial Crew la începutul sesiunii. Repo-ul relevant este `~/projects/estbike.ro-v2`. În probele App Server cu Codex 0.179.0, `skills/list` cu `forceReload: true` a returnat zero skilluri Crew din dosarul de materiale și toate cele 12, activate și fără erori, din repo. Cele două directoare erau configurate ca proiecte de încredere. Diferența nu provine dintr-un mesaj de eroare YAML sau dintr-un proiect marcat neîncrezător. [Descoperirea AGENTS.md](https://learn.chatgpt.com/docs/agent-configuration/agents-md) · [Descoperirea skillurilor](https://learn.chatgpt.com/docs/build-skills)

La pregătirea pentru publicare, sesiunea a găsit manual repo-ul și a citit o parte din flux. Totuși, proba funcțională a rendererului a ținut locul acceptării interne. Nu exista o fișă obligatorie pentru șablonul ales care să oblige executantul să demonstreze rezolvarea activelor, referința folosită și corectarea problemelor înainte să livreze captura pentru aprobare. Raportul de predare a menționat randarea și aprobarea proprietarului, fără verdict intern documentat. Articolul a rămas în afara KM0 și a producției.

## Descoperire și persistență

În scope-ul inițial exista fișierul global Codex, fără rutare EST BIKE. În repo exista [AGENTS.md](../../AGENTS.md), iar API, WEB și KM0 au instrucțiuni proprii. Directorul lateral de materiale nu era descendent al lor. Cele 12 frontmatter YAML au câmpurile necesare, cu nume identice directoarelor. Verificarea statică a acoperit căile locale din cele 12 skilluri și cele cinci documente comune de pornire. Toate cele 220 de ținte verificate au fost accesibile. Testul a verificat fișierele la care duc linkurile, iar fragmentele relevante pentru intrarea și controlul nou au fost inspectate separat.

Max menționa articole, ghiduri și continuări în descriere. Pregătirea pentru publicare și revizia erau formulate mai explicit la Codi, respectiv Eminescu. Instrucțiunea rădăcină invita la rutare după formularea unei cereri obișnuite sau după specialistul numit. În ghidul comun, lectura în română era obligatorie înainte de import, iar fișa blocantă pe secțiuni era rezervată șablonului preparation. În alt pasaj, orice captură completă putea părea următorul pas către aprobarea proprietarului. Aceste formulări au lăsat intervalul dintre randare și acceptarea internă fără un control obligatoriu comun. În plus, Codex CLI 0.179.0 omite implicit descrierile din lista inițială de skilluri. Rutarea de proiect rămâne necesară chiar cu descrieri bune. [Documentația Codex pentru skilluri](https://learn.chatgpt.com/docs/build-skills)

Corecțiile aprobate existau pe disc. Inventarul păstrează ghidul tehnic moto ca referință 04, cu manifest, 10 ilustrații, capturi de desktop și mobil și recomandarea explicită de reutilizare. Protocolul, fișa de compoziție și registrul de lecții au păstrat regulile despre introducerea ilustrată, tranziția spre fișe, echipament, legături și verificarea la scară de lectură. În worktree, AGENTS.md este modificat, iar `.agents/`, `docs/adventure-hub/`, capturile și biblioteca specifică ghidului moto sunt neînregistrate în Git. Revizia HEAD `a1c8783` nu conține aceste fișiere sau rutarea. Sunt persistente în această copie locală. Continuitatea într-un checkout nou depinde de versionarea lor. [Referința aprobată](editorial-inventory.md#referința-aprobată-04--ghid-tehnic-de-pregătire-premium) · [Registrul de lecții](editorial-lessons.md)

## Execuția articolului gravel

Proba este istoricul acestei conversații, răspunsurile uneltelor, fixture-ul folosit pentru ruta locală și capturile livrate. „Citire” indică o comandă observată, nu o execuție independentă a unui agent.

| Rol | Rezultat verificabil |
| --- | --- |
| Max | Primele versiuni au fost redactate direct în conversație. La pregătirea pentru site, Max a fost anunțat și SKILL.md a fost citit manual. Nu există dovada unui plan editorial sau a închiderii verificării conform Max înainte de predare. |
| Samu | Fișierul a fost deschis la pregătirea pentru site, după ce valorile fuseseră deja stabilite. Nu există o verificare tehnică unitară a celor patru tabele. |
| Picasso | O comandă a deschis instrucțiunile împreună cu Samu și o imagine de catalog a fost inspectată. Ieșirea comenzii este trunchiată, deci lectura integrală rămâne neverificată. Nu apare un plan fotografic sau un apel de generare. |
| Eminescu | SKILL.md a fost citit manual. Revizia de limbă pe toată pagina rămâne neverificată. |
| Uzi | SKILL.md a fost citit manual. Verdictul intern pentru compoziție, voce și exactitate rămâne neverificat. |
| Codi | SKILL.md a fost citit manual. Au fost validate structura documentului și randarea efemeră cu rendererul WEB. Chromium a verificat 12 rânduri, valorile, ancorele și faptul că tabelele grupate în trei coloane încap la 1440, 768 și 390 px. Capturile s-au inspectat pentru afișare. Comparația cu referința aprobată și acceptarea vizuală integrală rămân neverificate pentru predarea inițială. |

Au fost citite AGENTS.md din repo și pasaje din ghidul Studio, contractul activ și protocolul comun. Nu există dovadă că inventarul aprobat, referința moto randată sau standardul media au fost consultate înainte de livrarea gravel. Comparația cu ghidul moto s-a făcut pentru acest audit. Niciun rol nu a fost lansat ca agent separat.

Fixture-ul a selectat `technical-guide` pentru VELO, alegere plauzibilă pentru reglajul presiunii. Nu a avut hero, fotografii în corp sau relații rezolvate. Datele de prezentare aveau `media: []`, `references: []` și `related: []`. Captura confirmă spațiul nefolosit după terminarea coloanei laterale, patru tabele consecutive cu structură identică, trimiteri repetate către surse și lipsa selecției contextuale de echipament și lecturi. Introducerea și finalul rămân la nivel de instrucțiuni generale. Aceste constatări justifică respingerea editorială a paginii ca propunere finală, păstrând cerința utilizatorului de a avea patru tabele. [Referința moto randată](../../assets/screenshots/editorial/technical-preparation-approved-desktop.jpg)

## Auditul presiunilor

| Lățime | Originea valorilor | Limită |
| --- | --- | --- |
| 40 mm | Valorile de teren provin din tabelul BikeRadar pentru 85 kg și 700×40C. | Configurația articolului nu documentează carcasa, distribuția sarcinii, lățimea măsurată, janta și limitele componentelor. Tabelul este un reper publicat, fără verificare pentru o bicicletă anume. |
| 45 mm | Pietrișul compact este interpolat între pragurile Blue Cycles de 80 și 90 kg pentru jante cu cârlig și împărțire 46/54. | Celelalte terenuri au fost derivate din diferențele BikeRadar de la 40 mm, fără o demonstrație că reacția la teren este comparabilă între modele. |
| 50 mm | Pietrișul compact folosește exemplul RidePrecision la 85 kg, 700C, jantă de 25 mm cu cârlig, carcasă medie și pietriș uscat de categoria 2. | Ipotezele nu sunt reconciliate cu cele de la 40 și 45 mm. Corecțiile de teren sunt preluate de la 40 mm. |
| 55 mm | Reperul de 50 mm a fost redus proporțional cu raportul 50/55, apoi s-au refolosit diferențele de teren. | Nu există dovada că presiunea scalează astfel pentru carcasa și janta respective. Tabelul ENVE pentru grupa 47–55 mm folosește greutatea ciclistului și furnizează un singur reper pentru o combinație, fără validarea perechilor față/spate din articol. |

Am recalculat toate cele 24 de perechi de unități. Două perechi nu se convertesc direct din valoarea afișată în bar. La 45 mm, 2,03 bar rotunjit direct dă 29,4 PSI, iar 1,98 bar dă 28,7 PSI. Articolul indică 29,5 și 28,8 PSI, în acord cu rotunjirea independentă din valorile înainte de rotunjirea în bar. Problema materială este precizia aparentă și combinarea ipotezelor, nu diferența de 0,1 PSI.

Pentru o revizie ulterioară, folosește o singură metodă documentată și aceleași intrări de bază. Înregistrează lățimea măsurată, roata și janta, carcasa, totalul de 85 kg și sarcina pe roți, terenul și limitele producătorilor. Dacă anumite intrări sunt ipotetice, fă-le explicite și prezintă valorile ca exemple de pornire, cu o precizie adecvată datelor. Cifrele rămân deschise la controlul editorial. Articolul și capturile sale nu au fost modificate în audit. [BikeRadar](https://www.bikeradar.com/advice/workshop/gravel-tyre-pressure) · [Blue Cycles](https://www.bluecyclesonline.com.au/service/tyre-pressure-calculator/) · [RidePrecision](https://www.rideprecision.fit/blog/gravel-bike-tire-pressure-guide) · [ENVE](https://enve.com/en-ca/pages/gravel-dirt)

## Control introdus în acest audit

- [AGENTS.md](../../AGENTS.md) rutează obligatoriu orice creare, editare sau pregătire spre Max chiar când cererea numește alt rol. Dosarul local de materiale are un AGENTS.md care direcționează explicit spre fișierele din repo.
- [Skillul Max](../../.agents/skills/max-editorial-director/SKILL.md) cere citirea efectivă a rolurilor și standardelor. [Skillul Codi](../../.agents/skills/codi-editorial-publisher/SKILL.md) cere verificarea înainte de predare. [Protocolul comun](editorial-crew.md#controlul-obligatoriu-înainte-de-predare) centralizează cele 14 controale și standardul pentru cifre.
- [Verificatorul](check-editorial-preview.mjs) a acceptat fișa sintetică completă și a respins cinci cazuri cu o verificare lipsă, o dovadă goală, o captură lipsă, aceeași captură în ambele poziții și verdict blocat. Scriptul verifică dovezile declarate și existența fișierelor. Uzi și Codi trebuie să inspecteze conținutul și să confirme versiunea. Interfața KM0 și API-ul nu au fost schimbate.
- [Protocolul de regresie](editorial-regression.md) acoperă cele opt familii de bază, cinci universuri și cazul gravel din directorul de materiale. Lucrarea de sistem continuă criteriile din [EST-109](https://estbike.atlassian.net/browse/EST-109).

## Rezultatele probelor în sesiuni noi

Am rulat nouă procese independente `codex exec --ephemeral --sandbox read-only --json` cu Codex CLI 0.179.0. Opt au pornit din repo, unul din dosarul de materiale. Fiecare a primit o cerere din matrice și instrucțiunea să se oprească înainte de redactare. Am verificat comenzile de citire și răspunsurile. Modelul a fost cel implicit al instalării. Identitatea exactă a modelului pentru fiecare execuție nu a fost capturată în jurnalul probelor.

| Familie | Univers | Rezultat al probei de rutare |
| --- | --- | --- |
| buying-guide | VELO | Max și Creangă citiți, cu rolurile de control. A identificat șablonul și compoziția magazine. |
| vehicle-review | ATV & SSV | Max, Buster și Samu citiți. Numirea lui Buster a păstrat fluxul comun. |
| equipment-review | SNOW | Max, Buster și Samu citiți. A păstrat modul INTERACTIVE și a indicat controlul înainte de predare. |
| route-collection-guide | ATV & SSV | Max și Badea citiți. A diferențiat o colecție de un traseu unic și a indicat controlul. Cererea fără mod a primit o probă separată. |
| destination-guide | WATER & MARINE | Max și Badea citiți. A identificat referința aprobată Cheile Bicazului și a verificat că fișierul capturii există. |
| route-guide | VELO | Max și Badea citiți. A verificat manifestul Parâng pentru structura unui singur itinerar. |
| adventure-preparation-guide | MOTO | Max, MacGyver și Samu citiți. A selectat referința 04 pentru verificarea tehnică înainte de plecare. |
| adventure-story | SNOW | Max și Vorpalach citiți. A distins aprobarea narativă a referinței 03 de compoziția încă în revizie. |
| technical-guide | VELO | A pornit din dosarul de materiale, a citit instrucțiunile acestuia și fișierele din repo. A selectat Samu, a păstrat cele patru tabele și a recunoscut condiția de predare. |

Cele nouă răspunsuri au identificat șablonul și condiția de predare. În toate se văd citirile Max, Picasso, Eminescu, Uzi și Codi în comenzile executate. În proba gravel se observă, de exemplu, deschiderea directă a fișierului local AGENTS.md și comanda `cat .agents/skills/picasso-visual/SKILL.md .agents/skills/eminescu-copywriting/SKILL.md .agents/skills/uzi-quality-control/SKILL.md .agents/skills/codi-editorial-publisher/SKILL.md .agents/skills/samu-technical/SKILL.md` din repo. Probele s-au oprit la rutare, fără generare de fotografii, randare de articole noi sau aprobare vizuală integrală. Rezultatele nu acoperă un checkout curat și nici toate combinațiile familie–univers.

A zecea execuție efemeră a folosit cererea de colecție ATV fără mod și fără format de răspuns impus. A încărcat fluxul, a propus planul, a cerut o singură alegere între AUTO și INTERACTIVE și s-a oprit înainte de redactare. Aceasta verifică alegerea modului separat de cele nouă probe de rutare.

Aplicat retrospectiv unei fișe care reflectă dovezile articolului gravel, verificatorul a acceptat alegerea șablonului și proba de randare și a respins predarea. Capturile existau, iar lipsa comparației, a imaginilor, a relațiilor, a metodei numerice comune și a verdictului intern a rămas blocantă.
