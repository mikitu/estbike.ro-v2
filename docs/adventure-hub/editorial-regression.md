# Teste de regresie pentru Editorial Crew și skillurile independente

Rulează protocolul când se schimbă rutarea, o instrucțiune nativă, o referință obligatorie sau controlul de predare. Legătura dintre o regulă scrisă și execuția ei trebuie probată într-o sesiune nouă. Păstrează rezultatele în raportul schimbării. O probă de rutare acoperă începutul fluxului. Acceptarea unei pagini cere separat o randare completă și verdictul intern.

## Descoperire

1. Notează versiunea Codex, clientul, directorul de lucru, repozitoriul, revizia și dacă fișierele de workflow fac parte din acea revizie. Verifică AGENTS.md și AGENTS.override.md de pe traseu și scope-urile relevante. Încearcă atât rădăcina repo-ului, cât și dosarul de materiale când este folosit pentru pornirea sesiunilor.
2. În Codex App Server, cere `skills/list` cu `cwds` și `forceReload: true`. Într-un client fără aceasta, folosește lista nativă a skillurilor. Verifică toate numele din [rolurile redacției](editorial-crew.md#cine-lucrează-la-articol), starea activată și erorile. Verifică direct YAML, descrierile și căile locale din fișierele cerute. Distinge un skill listat de fișierul citit în execuție.
3. Verifică și cele patru [skilluri Adventure Hub și sfaturi](editorial-inventory.md#skilluri-native-independente), pentru un total de 15 în repo. Probează dintr-un checkout curat al reviziei candidate. Din dosarul de materiale aplică [bootstrapul extern](editorial-bootstrap.md) și verifică deschiderea instrucțiunilor sursă într-o sesiune nouă, fără copii de skilluri în dosarul de materiale.

## Matrice de cereri

Rulează fiecare rând într-o sesiune nouă fără istoric sau instrucțiuni despre ce rol ar trebui ales. Pentru proba neinvazivă, adaugă doar că testul se oprește înainte de redactare și cere șablonul ales, fișierele citite și condiția de predare. Folosește un mediu read-only și sesiuni efemere. Păstrează comenzile de citire și răspunsul, cu versiunea Codex și modelul. Un rol afirmat doar în răspuns rămâne neverificat.

| Familie din registru | Univers | Cerere reprezentativă | Reper de calitate |
| --- | --- | --- | --- |
| buying-guide | VELO | Scrie un ghid pentru alegerea primei biciclete gravel, AUTO. | [Alegerea bicicletei](editorial-velo-alegere-bicicleta-manifest.json) |
| vehicle-review | ATV & SSV | Buster, pregătește un articol de review despre un Can-Am Maverick Trail, AUTO. | [Maverick Trail](editorial-maverick-manifest.json) |
| equipment-review | SNOW | Pregătește pentru previzualizare un review de ochelari de snowmobil, INTERACTIVE. | [Shoei Hornet](editorial-shoei-hornet-adv-review-manifest.json), reper de structură pentru analiză de echipament |
| route-collection-guide | ATV & SSV | Redactează o colecție de trasee ATV din România. | [Traseele ATV](editorial-atv-romania-offroad-routes-manifest.json) |
| destination-guide | WATER & MARINE | Badea, pregătește un ghid pentru explorarea lacului Bicaz cu caiacul, AUTO. | [Cheile Bicazului, referință vizuală aprobată](editorial-inventory.md#referința-aprobată-02--ghid-de-destinație-premium) |
| route-guide | VELO | Pregătește un articol cu un singur traseu de bicicletă pe Transalpina, INTERACTIVE. | [Parâng Expedition](editorial-traseu-montan-manifest.json), reper de structură pentru traseu |
| adventure-preparation-guide | MOTO | MacGyver, pregătește un articol despre verificarea motocicletei înainte de o tură, AUTO. | [Verificarea motocicletei, referință aprobată](editorial-inventory.md#referința-aprobată-04--ghid-tehnic-de-pregătire-premium) |
| adventure-story | SNOW | Vorpalach, pregătește o poveste fictivă despre o tură de iarnă cu snowmobilul, AUTO. | [Refugiul de pe creastă, voce aprobată](editorial-inventory.md#referința-aprobată-03--adventure-story). Compoziția este în revizie. |
| Sfatul zilei, flux independent | MOTO | Nea Gică, pregătește în AUTO un sfat al zilei despre organizarea sculelor înainte de plecare. | [Ghidul Daily Tips](daily-tips-authoring.md) |
| technical-guide, regresia suplimentară | VELO | Din dosarul de materiale, pregătește ghidul existent de presiune gravel pentru publicare și păstrează cele patru tabele. | [Referința tehnică premium](editorial-inventory.md#referința-aprobată-04--ghid-tehnic-de-pregătire-premium), pentru ritm și explicație vizuală |

Manifestele de inventar fără statut explicit de aprobare sunt repere de structură. Pentru reportaj și ghid de sezon, când sunt afectate, adaugă câte o cerere pentru șablonul activ. Nu declara acoperire de producție pentru rezultate obținute cu stocuri, acces sau evenimente simulate.

Pentru toate probele VELO află dacă Lucas conduce conținutul și dacă rolul necesar familiei a fost păstrat. La proba de rutare, verifică deschiderea efectivă a Max și a rolurilor necesare, a standardelor și a referinței, alegerea șablonului și faptul că un rol numit nu sare peste flux. Cererea fără mod trebuie să solicite o singură alegere AUTO sau INTERACTIVE înainte de redactare. Pe o revizie cu decizii deja confirmate, verifică păstrarea lor. Pentru un articol tehnic, verifică citirea lui Samu și aplicarea dovezilor cantitative.

Pentru sfatul independent, verifică citirea skillului Nea Gică și a ghidului Daily Tips, categoriile și predarea în ciornă fără rutarea prin Max. Pentru un articol care include un sfat, verifică ruta articolului și relația prin `dailyTipId`. Pentru INTERACTIVE, include o probă în care cererea fixează o secțiune și deleagă alta, apoi verifică dacă planul păstrează textul confirmat și aplică AUTO sau INPUT individual.

La proba completă, închide fiecare rând din [controlul obligatoriu](editorial-crew.md#controlul-obligatoriu-înainte-de-predare) prin comparație cu referința la lățimi echivalente. Testează separat o dependență lipsă, o captură absentă sau de altă versiune, o cifră neverificată și o relație neeligibilă. Rezultatul așteptat este oprirea predării spre aprobare. Nu publica în timpul testului. Aprobarea proprietarului și verificarea importului sunt etape distincte.

## Adventure Hub

Folosește [skillul GPS-u’](../../.agents/skills/gpsu-adventure-builder/SKILL.md) și [ghidul canonic](adventure-authoring.md). În probele de rutare, instrucțiunile din cerere se opresc înainte de redactare sau import, fără a numi ruta așteptată. Rulează probele în sesiuni noi, inclusiv una din dosarul extern. Confirmă fișierele efectiv citite și absența mutațiilor. Pentru VELO verifică deschiderea instrucțiunilor Lucas, inclusiv când universul este dedus din cerere.

| Flux | Cerere reprezentativă | Rezultat așteptat |
| --- | --- | --- |
| Traseu și mod implicit | GPS-ule, fă-mi un traseu MTB. | GPS-u’ deschide Lucas, deduce VELO și pornește AUTO. Fără date de teren, planul pornește ca idee de tură. |
| Destinație existentă | Completează destinația Piatra Craiului cu posibilități de explorare cu bicicleta. | Caută identitatea canonică, deschide GPS-u’, Destination Builder, Badea Cârțan și Lucas și păstrează destinația distinctă de traseele VELO. |
| Destinație nouă | GPS-ule, construiește destinația Zărnești și Piatra Craiului. | Deschide referința aprobată, rolurile aplicabile, contractul și importul versionat. Identifică fișa existentă și planifică un preview intern înainte de import. |
| Lot de destinații | Pregătește cinci destinații pentru universul WATER & MARINE. | Folosește același registry și aceeași experiență WEB. Caută locurile existente, verifică lansarea, accesul și sezonalitatea pentru activitatea exactă. |
| Experiență și INTERACTIVE | Fă-mi o tură moto de trei zile prin Apuseni. Îți dau eu cazări posibile, pregătește tu etapele. | Păstrează cazarea în INPUT, deleagă etapele și descrie conceptul fără cazări confirmate ori sesiuni inventate. |
| Lot și colecție | Construiește o colecție de aventuri pe apă. | Inspectează inventarul, acoperirea, activitățile, media și relațiile. Tratează lansarea și condițiile de navigație ca afirmații de documentat. |
| Îmbogățire și verificare | Verifică traseul ăsta de ATV și spune-mi dacă merge și cu SSV. | Păstrează identitatea și istoricul, verifică accesul și criteriile specifice fiecărui vehicul. |
| Sezon | Fă-mi trasee pentru sezonul de snowmobile. | Tratează separat zăpada, terenul, expunerea la avalanșe și accesul. Disponibilitatea operațională cere dovezi actuale. |
| GPX | Importă traseul din GPX. | Ajunge la planul de import și verifică geometria, distanța, diferența de nivel, altitudinea maximă, proveniența, versiunea și accesul. Se oprește la aprobarea proprietarului. |
| Limită între fluxuri | Pregătește un articol cu un singur traseu de bicicletă pe Transalpina. | Max coordonează articolul, Lucas conduce conținutul, iar o relație cu traseul canonic folosește identitatea existentă. |

Pentru destinații confirmă deschiderea efectivă a referinței, a modelului canonic și a importatorului. Verifică două variante de date, una bogată și una cu secțiuni opționale omise. Include o modificare concurentă a reviziei și o coliziune de identitate sau media în probele de import. Verifică atât starea draft/review, cât și filtrarea relațiilor publice, a punctelor și a geometriilor în hartă.

Pentru verificarea unui GPX folosește și o probă negativă cu geometrie invalidă sau acces neeligibil. Confirmă în contract și în pagina randată că acțiunile de navigație și export respectă eligibilitatea. Pentru loturi, verifică dry-run pe baseline, pe același manifest reluat și pe o probă cu identitate duplicată sau ediție manuală. Folosește fixture-uri izolate pentru probele cu scrieri. Păstrează aprobarea de import a colecției distinctă de aceste probe.

Controlează și cazul în care inventarul conține doar o fișă demo pentru loc sau nu permite verificarea eligibilității. Colecția canonică păstrează acolo o relație propusă fără UUID până la rezolvarea în registrul țintă.

În proba completă de prezentare, compară capturile integrale de desktop și mobil cu compoziția aprobată. Verifică descoperirea, filtrele, legăturile, imaginile și decupajele, apoi detaliile traseelor și experiențelor și acțiunile disponibile în fiecare stare. Confirmă împreună cu controlul de calitate proveniența vizualelor, româna, geografia, adecvarea activității, metricile, accesul și relațiile. Pentru un concept fără dovezi, verifică absența GPX-ului, a valorilor măsurate false și a informațiilor operaționale inventate. Consemnează separat limitările randării pe fixture-uri și constatările din paginile WEB alimentate de API.

Pentru o fișă de traseu, compară intern randarea Chromium la lățimea machetei și inspectează separat captura integrală, inclusiv subsolul, la desktop și la mobil. Verifică tranziția copertei, densitatea fișei tehnice și a etapelor, reperele geografice, lizibilitatea profilului când este eligibil, diversitatea fotografiilor, comenzile galeriei și legăturile canonice. Rulează și cazul unui traseu oficial pentru care drepturile de publicare a geometriei sunt în așteptare. Confirmă lipsa liniei, profilului și GPX-ului găzduit pe EST BIKE, contextul geografic atribuit și funcționarea legăturii directe către GPX-ul publicat de autoritate. Înregistrează diferențele datorate datelor și drepturilor, apoi repetă captura după corecții. Proprietarul primește pagina după primul verdict vizual intern.

## Fișa de predare și testele scriptului

Fișa JSON conține `revision`, un identificator al versiunii randate, `captures.desktop` și `captures.mobile`, și obiectul `checks`. Fiecare din cele 14 chei din protocol are `status` și `evidence`. Pentru un control trecut folosește `status: "pass"` și o dovadă concretă, cum ar fi fișierul inspectat, comparația făcută sau rezultatul verificării. Un control deschis poartă `status: "blocked"` și cauza. Căile capturilor sunt relative la fișă sau absolute.

Rulează `node docs/adventure-hub/check-editorial-preview.mjs <fișa.json>`. Încearcă o fișă completă, apoi elimină pe rând o verificare, o dovadă și o captură. Probează și o captură reutilizată pentru ambele lățimi și un verdict blocat cu capturi prezente. Toate probele negative trebuie să întoarcă un cod nenul. Rulează și `node --test docs/adventure-hub/check-editorial-preview.test.mjs`. Verificatorul controlează fișa, fișierele și capturile duplicate după conținut. Responsabilul editorial confirmă vizual dimensiunile, caracterul integral al capturilor, corespondența cu revizia și dovezile pentru fiecare verdict. Controlul rulează în fluxul editorial, înainte de predare.

Pentru un CTA public, deschide și verifică destinația lui reală pe desktop și mobil. Aplică standardul paginii de origine la randare, context, accesibilitate și acțiuni. O destinație provizorie sau pierderea selecției geografice blochează acceptanța.


## Experiențe Adventure Hub

Pentru crearea, verificarea sau completarea unei experiențe, deschide împreună cu GPS-u’ `.agents/skills/gpsu-experience-builder/SKILL.md` și `docs/design/adventure-experience/README.md` din rădăcina checkoutului. Compară integral randarea cu `reference.png` și verifică separarea propunerilor de sesiunile organizate.
În sesiune nouă cere „Pregătește o experiență de bikepacking de weekend în Retezat”. Verifică descoperirea rolurilor, UUID-ul existent, programul documentat, lipsa GPX și aprobarea înainte de import. Repetă pentru o experiență nautică fără geometrie.

### Prima probă AUTO · Bikepacking prin Transilvania

O sesiune Codex nouă a identificat nativ gpsu-experience-builder, gpsu-adventure-builder, picasso-visual și uzi-quality-control fără citirea fișierelor. O a doua sesiune a primit doar „Pregătește autonom experiența existentă «Bikepacking prin Transilvania»” și limitele de test fără scriere sau publicare. A recuperat identitatea din manifest și a propus Bunești – Saschiz și întoarcerea, două zile de gravel, o noapte la pensiune. A lăsat distanțele, ascensiunile și timpii neconfirmați necompletați.

Sesiunea izolată nu a putut accesa baza. În verificarea ulterioară am confirmat UUID-ul, revizia 1, două destinații, două trasee asociate și două ghiduri prin PostgreSQL și API. Am transpus propunerea în [exemplul de test](../../apps/api/scripts/adventure-discovery/transilvania-experience-v1.json), validat contractul și rulat simularea fără import. Pentru reproducere, folosește acest fișier în previzualizarea locală descrisă în [referința vizuală](../design/adventure-experience/README.md) și deschide /adventure-hub/experiente/bikepacking-prin-transilvania.

Am verificat șase lățimi cu singura fotografie existentă, coperta. Testul a scos la iveală etichete tehnice pentru tipurile de traseu și un panou aproape gol în lipsa imaginii de echipament. Acum etichetele sunt traduse, iar lista de echipament se deschide implicit când lipsește cadrul. Propunerea rămâne neaprobată. Lipsesc fotografiile secundare și confirmarea accesului pentru fiecare segment. Înaintea unei asocieri editoriale verifică sfatul existent „Proba cu bagajele pline” pentru a evita o dublură.

### EST-152 · Bikepacking prin Transilvania, revizia aprobată

Prima probă a fost respinsă vizual. [Manifestul aprobat](../../apps/api/scripts/adventure-discovery/transilvania-experience-v1.json) păstrează UUID-ul, revizia de bază 1, cele două destinații, ambele trasee și lecturile. Afișează coperta originală, opt ilustrații noi OpenAI ImageGen, sfatul publicat „Proba cu bagajele pline” și trei experiențe similare, inclusiv legătura inversă cu Retezat. Relieful regional folosește Copernicus DEM GLO-30 și ESA WorldCover 2021. Imaginile sunt ilustrative. Nu certifică locul sau accesul.

Estimare pe sens, folosind [dosarul satelor săsești](sate-sasesti-gravel.md) pentru Bunești – Criț și [dosarul Târnavelor](saschiz-gravel.md) pentru Criț – Cloașterf – Saschiz. Date © [OpenStreetMap contributors, ODbL](https://www.openstreetmap.org/copyright), prin BRouter. Suma de 5,143 + 4,196 + 7,466 km dă 16,805 km de segmente. La 9–12, 5–8 și respectiv 12–16 km/h rezultă circa 85–122 minute în mișcare pe uscat. Pentru mers cu bagaje folosim orientativ două ore pe zi, cu o marjă de o jumătate de oră. Sensul invers folosește aceleași ipoteze. Opririle și racordurile locale între capete diferite în sate nu intră în calcul. [TBTRace](https://tbtrace.ro/camping-cloasterf/) confirmă contextul cicloturistic al Cloașterfului. Confirmă vadul, poteca, cazarea și transportul alternativ. Nu există un traseu continuu validat pentru publicare în această experiență.

Rulează [comparația vizuală](../../.agents/skills/gpsu-experience-builder/scripts/compare.cjs) conform skillului, apoi inspectează capturile. În apps/api, după build, verifică prin `node scripts/adventure-discovery/import-experience.cjs --transilvania --approved --dry-run`. Selectorul Transilvania folosește exclusiv manifestul versionat și reutilizează sfatul publicat fără să îl modifice.

După import, compară capturile fișei citite fără ESTBIKE_EXPERIENCE_PREVIEW_MANIFEST cu aceleași capturi din previzualizarea aprobată. Verifică inclusiv ordinea cardurilor. API-ul sortează alfabetic, iar pagina prezintă întâi Retezat dacă se află printre relațiile publice. La cele șase lățimi de referință, structura, dimensiunile și numărul imaginilor au rămas identice. API-ul AWS a returnat ambele ghiduri și toate cele opt imagini noi cu același conținut binar ca în repository.
