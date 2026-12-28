# Studio editorial Adventure Hub

Vezi [protocolul redacției Codex](editorial-crew.md) și [inventarul verificat](editorial-inventory.md). Numerele din exemplele de seed descriu etapele respective.

Pentru fișele canonice la care trimit articolele, folosește [autorarea destinațiilor, traseelor și experiențelor](adventure-authoring.md).

Articolele au o adresă canonică sub `/adventure-hub/articole/<slug>`. Identitatea rămâne aceeași când publici o revizie nouă. Adresa se schimbă doar la publicarea unei propuneri explicite.

## KM0

Deschide **Experiență digitală → Articole & Ghiduri**. Alege un șablon și universul principal, apoi adaugă sau reordonează blocurile. Butonul **Previzualizare** folosește rendererul WEB și versiunea salvată. Modurile desktop, tabletă și mobil redimensionează cadrul. Linkul de ecran complet necesită aceeași sesiune KM0.

`adventure.read` permite citirea, căutarea și previzualizarea. `adventure.manage` permite crearea, editarea, atașarea media și trimiterea spre verificare. `adventure.publish` permite aprobarea drepturilor, publicarea, redeschiderea, arhivarea și restaurarea. Publicarea necesită o ciornă trimisă spre verificare. Reviziile publicate și conținutul lor sunt imuabile în PostgreSQL. Salvarea cere versiunea curentă a articolului. La concurență, API-ul răspunde cu 409.

Un articol activ poate avea simultan revizie publicată și ciornă. Restaurarea creează o nouă ciornă și actualizează istoricul. Drepturile media și eligibilitatea entităților sunt verificate separat de starea articolului. Identificatorii blocurilor se păstrează la reordonare.

## Autorare prin API

| Metodă | Rută | Rezultat |
| --- | --- | --- |
| GET | `/v1/staff/adventure/editorial/contract` | JSON Schema pentru manifest, șabloane și configurația fiecărui tip de bloc |
| GET | `/v1/staff/adventure/editorial/references` | Referințe canonice căutate și paginate după tip, nume sau cod |
| POST | `/v1/staff/adventure/editorial/import?dryRun=true` | Erori de structură și referințe, plus avertismente de pregătire editorială |
| POST | `/v1/staff/adventure/editorial/import` | Creează sau actualizează ciorna identificată prin `externalKey` |
| PATCH | `/v1/staff/adventure/editorial/articles/{id}` | Salvează o compoziție completă și păstrează ordinea blocurilor |
| PATCH | `/v1/staff/adventure/editorial/articles/{id}/lifecycle` | Verificare, publicare, arhivare, restaurare |
| GET | `/v1/public/adventure/articles` | Articole eligibile, cu paginare și filtre |
| GET | `/v1/public/adventure/articles/{slug}` | Revizia publică și referințele disponibile |

Folosește tokenul staff existent în variabila de mediu `ESTBIKE_STAFF_TOKEN`. Manifestul are `schemaVersion: 1`, o cheie externă stabilă, slug și sursă. Reimportul aceluiași manifest returnează `unchanged: true`. Importul produce o ciornă. Comanda de seed demonstrativ parcurge publicarea explicită numai în baza locală.

```sh
curl --fail-with-body -H "Authorization: Bearer $ESTBIKE_STAFF_TOKEN" \
  http://127.0.0.1:3003/v1/staff/adventure/editorial/contract

curl --fail-with-body -H "Authorization: Bearer $ESTBIKE_STAFF_TOKEN" \
  'http://127.0.0.1:3003/v1/staff/adventure/editorial/references?kind=product&q=Hornet&demo=true&limit=10'

curl --fail-with-body -H "Authorization: Bearer $ESTBIKE_STAFF_TOKEN" \
  -H 'Content-Type: application/json' --data-binary @manifest.json \
  'http://127.0.0.1:3003/v1/staff/adventure/editorial/import?dryRun=true'
```

Blocurile folosesc `id` UUID, tip, versiune de schemă, titlu opțional, ancoră opțională și configurație structurată. Registrul include introducere, text formatat, imagine, galerie, video prin link aprobat, carduri comparative, criterii, tabel, avantaje și limite, checklist, pași, notă, citat, FAQ, recomandări de catalog și Adventure, CTA, articole asociate și concluzie. Șabloanele pornesc de la combinații de blocuri pe care editorul le poate modifica.

Pentru tabele comparative statice cu aceleași antete și etichete de rând, folosește blocuri consecutive `comparison-table` cu `placement: wide`. Rendererul le grupează după sidebar în două coloane egale pe desktop și într-o coloană pe ecrane înguste. Blocurile `side` rămân destinate perechilor editoriale asimetrice.

Alege referințe folosind rezultatele căutării API. Prețurile, ratingurile, stocul, specificațiile și condițiile de acces nu fac parte din manifest. Linkurile externe acceptă HTTPS. Verifică sursa fiecărei afirmații tehnice și marchează materialele ilustrative în registrul media.

Vezi exemplul executabil [Ghid ATV](../../apps/api/scripts/editorial/atv-buying-guide.cjs) și [manifestul importabil](editorial-atv-manifest.json).

## Persistență și seed local

Migrația `050_adventure_editorial.sql` adaugă `adventure_articles`, `adventure_article_revisions`, `adventure_article_blocks` și `adventure_article_references`. Relațiile au constrângeri către tabelele canonice. Biblioteca media reutilizează `adventure_media` și adaptorul S3. Rulează migrarea cu rolul local care deține tabelele Adventure și asigură granturile DML pentru contul aplicației.

```sh
cd apps/api
npm run build
npm run migrate
node --env-file=.env scripts/seed-editorial-local.cjs
```

La etapa inițială erau publicate local opt articole editoriale, între care Transalpina și Parâng Expedition. Nu folosi seed-ul cu credențiale sau date de producție.

Se calculează un minut la 220 de cuvinte din rezumat și blocurile vizibile, rotunjit în sus la minimum un minut. Titlurile, cuprinsul, CTA-urile și echipamentul se actualizează din configurația publicată. Articolele clasificate local rămân în afara sitemapului și au `noindex`. KM0 afișează clasificarea, iar WEB indică natura ilustrativă a imaginilor.

## Validare locală

- Chromium la 1920, 1440, 1024, 768 și 390 px. Trei carduri comparative, cinci criterii, cuprins funcțional și imagini încărcate fără derulare orizontală.
- Chromium în KM0. Registru, editarea cardurilor și previzualizarea autentificată de 390 px folosind rendererul WEB.
- HTTP pe PostgreSQL local. Import idempotent, referință inexistentă, link cu schemă neacceptată, reordonare, conflict la salvare, previzualizare autentificată, aprobarea reviziei, publicare, păstrarea reviziei publice în timpul editării și restaurare în ciornă.
- Produsul recomandat SHOEI Hornet ADV 06, articolul și experiența Ride Together au răspuns pe rutele locale canonice.

Capturi [WEB desktop](../../assets/screenshots/editorial/ghid-atv-1440.png), [WEB mobil](../../assets/screenshots/editorial/ghid-atv-390.png), [editor KM0](../../assets/screenshots/editorial/km0-ghid-atv-editor.png) și [previzualizare KM0](../../assets/screenshots/editorial/km0-ghid-atv-preview.png).

## Limite curente

- Cardurile de recomandare trimit la detaliul public eligibil. Proiecțiile de stoc, disponibilitate, rating și preț nu au fost folosite în articol.
- Salvarea articolelor în cont, mutarea prin tragere și duplicarea unui articol întreg sunt încă deschise.
- Editorul previzualizează ciorna salvată. Uploadul direct folosește limita existentă de 67,5 KB.
- Planșele geo avansate, starea actuală a drumului și datasetul de 30 de articole rămân deschise.

## Analiză vehicul · Can-Am Maverick Trail

Șablonul pornește cu introducere, carduri de utilizare, text cu imagine, specificații Showroom, avantaje și limitări, galerie, verdict și echipament. `placement: "side"` așază un bloc lângă secțiunea precedentă pe desktop, iar `placement: "wide"` duce echipamentul la lățimea paginii. Pe mobil, blocurile se stivuiesc. Galeria în format `strip` afișează comenzi numai când există imagini în afara zonei vizibile.

Blocul `vehicle-specifications` citește locurile și tracțiunea din configurația Showroom selectată. Manifestul păstrează UUID-ul configurației și cheile câmpurilor. Pentru Maverick Trail se folosește fișa Standard 2025. Cilindreea rămâne în afara articolului până la confirmarea concordanței dintre fișa locală și varianta producătorului. Rezumatul este analiză editorială bazată pe documentație.

- [Manifest importabil Can-Am Maverick Trail](editorial-maverick-manifest.json)
- [Exemplu de seed](../../apps/api/scripts/editorial/maverick-trail.cjs)
- Capturi [desktop](../../assets/screenshots/editorial/maverick-trail-1440.png), [mobil](../../assets/screenshots/editorial/maverick-trail-390.png) și [KM0](../../assets/screenshots/editorial/km0-maverick-trail-preview.png)

Pentru publicarea doar a articolului Can-Am în mediul local:

```sh
cd apps/api
npm run build
node --env-file=.env scripts/seed-editorial-local.cjs atv-canam-maverick-review
```

Verificarea locală acoperă cele cinci lățimi din brief, navigarea galeriei, legăturile către produse și Showroom, deschiderea formularului de ofertă și previzualizarea autentificată în KM0. Formularul a fost verificat fără trimiterea unei solicitări. Ghidul ATV rămâne pe același renderer.

## Ghid de destinație și ghid de traseu

- [Manifest Transalpina](editorial-transalpina-legenda-manifest.json) leagă articolul de reperele canonice Pasul Urdele și Rânca. Fișa de documentare rutieră rămâne vizibilă editorilor, iar WEB afișează punctul geografic public și sursa oficială pentru starea drumului.
- [Manifest Parâng Expedition](editorial-traseu-montan-manifest.json) păstrează slugul `traseu-montan` și folosește fișa existentă Munții Parâng. Pentru verificarea locală, câmpul `example` din `route-details` alege circuitul fictiv `circuit-v1`. Harta, etapele, distanțele și profilul folosesc același set local de puncte. Exemplul nu are coordonate geografice sau acces GPX. Legătura separată către Adventure Map deschide reperul real. Durata, dificultatea și profilul real necesită o versiune validată pentru ATV & SSV.
- Blocul `geography` preferă geometria aprobată a traseului și permite un reper de destinație ca alternativă. `route-details` citește activitatea, versiunea aprobată și distanța calculată din segmentele aceleiași geometrii. `access-conditions` leagă data de valabilitate de dovezile active și documentează sursa pentru consultare.
- Panourile laterale sunt editabile în KM0. Adventure Map primește slugul reperului și rezolvă fișa canonică. Exportul GPX apare numai când versiunea publică eligibilă are un fișier atașat. Prognoza live, basemapul și seria de altitudine rămân dependențe deschise.

Pentru publicarea individuală locală, rulează `node --env-file=.env scripts/seed-editorial-local.cjs transalpina-legenda`, respectiv `node --env-file=.env scripts/seed-editorial-local.cjs traseu-montan`, din `apps/api` după compilare.

Verificările Chromium au trecut la 1920, 1440, 1024, 768 și 390 px, inclusiv linkuri de produs și destinație, contextul Adventure Map și previzualizarea KM0. Testul PostgreSQL rulat într-o tranzacție anulată a verificat calculul distanței din geometria aprobată și eliminarea datelor de navigare când dovada expiră sau este retrasă. Ambele seeduri au fost reluate cu aceeași identitate și revizie.

Capturi Transalpina [desktop](../../assets/screenshots/editorial/transalpina-legenda-1440.png), [mobil](../../assets/screenshots/editorial/transalpina-legenda-390.png) și [KM0](../../assets/screenshots/editorial/km0-transalpina-legenda-preview.png).

Capturi Parâng Expedition [desktop](../../assets/screenshots/editorial/traseu-montan-1440.png), [mobil](../../assets/screenshots/editorial/traseu-montan-390.png) și [KM0](../../assets/screenshots/editorial/km0-traseu-montan-preview.png).

## Analiză echipament

În registrul KM0 alege **Analiză echipament**. Configurează universul și fotografia în Setări. Alege produsul sau varianta în blocul **Specificații din catalog**. Câmpurile se aleg după nume. O pictogramă lângă o caracteristică o include în banda tehnică, în ordinea câmpurilor, cu maximum șase pictograme. Editorul are acces la fișa produsului. Reconfirmă selecția câmpurilor și a fotografiilor când schimbi varianta.

- [Manifestul Shoei](editorial-shoei-hornet-adv-review-manifest.json) selectează Hornet ADV 06 european, zece câmpuri vizibile, fotografii de catalog, galeria și alternativele de touring. [Catalogul european SHOEI, pagina 54](https://www.shoei-europe.com/shop/media/pdf/df/a5/24/Shoei_Katalog_2026.pdf#page=54) documentează generația. Greutatea afișată se referă la M.
- [Manifestul pentru încălțăminte](editorial-ghete-galed-adventure-gtx-manifest.json) păstrează categoria, folosește o listă de verificare în locul datelor necunoscute și trimite la categoria moto. Fotografiile generate sunt ilustrații. Rândul de produse prezintă două modele SECA din catalog.
- Blocul de criterii folosește câmpul assessment pentru titlu și afișează numărul criteriilor. Scorurile editoriale și agregatele clienților nu sunt disponibile. Un titlu cu termenul Test este blocat la publicarea unei analize de echipament în afara clasificării locale.
- În blocul products alege reviewed pentru produsul analizat sau category pentru o categorie. Selectează în items alternativele și motivele comparației. Schimbă ordinea din săgeți. Fiecare alternativă vizibilă trebuie să fie distinctă și din aceeași categorie. Selecția mărimii rămâne în pagina produsului.
- Așezarea sidebar trimite blocul sub cuprins. Galeria se deschide în dialog, cu tastele săgeți pentru navigare și Escape pentru închidere. Verdictul și produsele folosesc întreaga lățime. Salvează, verifică previzualizarea, trimite spre verificare și publică folosind permisiunile existente.

### Import și adresă

În baza inițială, cele două prototipuri din frontend_demo_records aveau cheia sursă și canonical_id nul. Nu exista o revizie în Studio. Seedul păstrează sursa, înregistrează o singură identitate și o leagă de prototip. La import externalKey rămâne stabilă. previousSlug rezervă vechea adresă. În KM0, propunerea de adresă din Setări devine activă la publicare. Fiecare adresă anterioară rezolvă direct identitatea din registru, inclusiv după redenumiri succesive. Istoricul se vede în Setări.

După migrare și compilare, din apps/api, cu configurația locală de dezvoltare, rulează în această ordine.

```sh
node --env-file=.env scripts/seed-editorial-local.cjs shoei-hornet-adv-review
node --env-file=.env scripts/seed-editorial-local.cjs ghete-galed-adventure-gtx
```

Seedul validează fiecare analiză prin dry-run înainte de import. Modificările manuale și ciornele active sunt protejate. Diagramele locale necesită migrarea 052 și seedul traseu-montan. Testele editorial-equipment.test.cjs și editorial-geo.test.cjs folosesc ADVENTURE_TEST_DATABASE_URL pentru baza locală și anulează tranzacțiile de verificare.

| Articol | Desktop | Mobil | Previzualizare |
| --- | --- | --- | --- |
| Shoei | [1440](../../assets/screenshots/editorial/shoei-hornet-adv-review-1440.png) | [390](../../assets/screenshots/editorial/shoei-hornet-adv-review-390.png) | [KM0](../../assets/screenshots/editorial/km0-shoei-hornet-adv-review-preview.png) |
| Galed | [1440](../../assets/screenshots/editorial/ghete-galed-adventure-gtx-1440.png) | [390](../../assets/screenshots/editorial/ghete-galed-adventure-gtx-390.png) | [KM0](../../assets/screenshots/editorial/km0-ghete-galed-adventure-gtx-preview.png) |

## Pregătire, povești și cumpărare

Exemplele complete de mai jos sunt intrări validate pentru importul v1 în baza locală. UUID-urile media, modelele, categoriile și articolele depind de baza țintă. Pentru a le rezolva din nou, după migrare, generarea contractelor și popularea bibliotecii locale, execută din apps/api cu variabilele de dezvoltare pentru km0_demo_local și un rol local de import.

```sh
node --env-file=.env scripts/seed-editorial-local.cjs echipament-tura-trei-zile
node --env-file=.env scripts/seed-editorial-local.cjs o-noapte-la-2000-m
node --env-file=.env scripts/seed-editorial-local.cjs ghid-mtb
```

Scriptul înregistrează resursele locale, validează manifestul prin dry run, apoi face importul și publicarea. Pentru validare fără publicare folosește importul Studio în mod dry run cu manifestul de mai jos. O versiune manuală în lucru blochează înlocuirea. Nu schimba externalKey la modificarea titlului.

- [Ghid de pregătire](editorial-echipament-tura-trei-zile-manifest.json). Creează un bloc preparation. În KM0 adaugă grupe, apoi elemente. Deschide rândul pentru a modifica denumirea, cantitatea, unitatea, iconul, imaginea, legăturile sau condiția. Reordonează în aceeași listă prin tragerea titlului ori prin săgeți. Păstrează groupId și itemId la redenumire și reordonare. O intrare conditional necesită condition. KitSlot indică o poziție din universul ales. Pune products cu fromChecklist și carousel pe toată lățimea. Alege points și tips pentru cele două liste de lectură. Verifică modificările în preview, unde bifele nu sunt salvate.
- Pentru grupe alternative în `preparation`, configurează `groupChoice.label` și `groupChoice.groupIds` cu ID-uri distincte din bloc. Grupele din afara selecției rămân comune. Contorul, PDF-ul și transferul spre kit includ grupele comune și alegerea cititorului. Pentru un panou VELO de trusă de pană, `kit.purpose: "velo-puncture"` deschide Build Your Kit în contextul dedicat. `kit.tyreSetupGroups` leagă cheile `camera` și `tubeless` de cele două UUID-uri alternative, astfel încât alegerea să schimbe îndrumarea din kit. Câmpurile sunt opționale în schema blocului v1 și nu cer o migrare a datelor.
- [Ghid tehnic de pregătire premium](editorial-moto-control-inainte-de-tura-manifest.json). Leagă introducerea ilustrată de sumarul și panoul unui singur bloc `preparation`. În corp, folosește fișe fotografice `comparison-cards` pe toată lățimea, `cta` către Service când e cazul, `rich-text` cu fotografie pentru probă și `quote` cu `dailyTipId`. Verifică PDF-ul, kitul și relațiile înainte de predare. [Capturi și criterii](editorial-inventory.md#referința-aprobată-04--ghid-tehnic-de-pregătire-premium).
- [Poveste Adventure](editorial-o-noapte-la-2000-m-manifest.json). Folosește rich-text cu mediaSide panorama, left sau right, quote cu stil highlight, apoi feature-grid. Alege poziția sidebar pentru facts, gallery și cta. Leagă ghidul prin articolul canonic și comunitatea prin contextul ride-together. O poveste fictivă are clasificare în antet și nu generează trasee, participanți sau evenimente.
- [Ghid MTB](editorial-ghid-mtb-manifest.json). Alege același buying-guide folosit de [ATV](editorial-atv-manifest.json), compoziția magazine și universul velo. Cardurile comparative folosesc overlay sau compact. În rich-text selectează imaginea din bibliotecă, activează illustration și completează moreTitle și sections pentru explicațiile extensibile. Alege poziția side pentru comparația în paralel. Folosește steps cu process pentru secvența conectată. Linkurile pot indica un singur context, o referință canonică sau un bloc. Pentru mărime alege blocul diagramei. Pentru produse folosește items și, separat, discovery pentru modele sau categorii. Publică numai referințe vizibile. Pentru legăturile spre showroom și kit folosește activitatea mtb.

La revizie verifică imaginile, ordinea cuprinsului, condițiile și legăturile în previzualizare. Trimite ciorna la verificare, apoi publică prin rolul autorizat. [Comparații în Chromium](journal-acceptance.md).

## EST-92 · Configurarea unei colecții sau analize

În KM0 deschide articolul după titlu și verifică legătura spre pagina publică. Folosește compoziția magazine. Pentru un titlu lung poți indica numerele cuvintelor după care începe un rând nou pe desktop în titleBreaks. Pe mobil textul se așază liber. În secțiunile cu o fotografie tehnică folosește closeUp pentru a mări detaliul central.

### Colecții de trasee și destinații

Exemple complete pentru [MOTO](editorial-moto-trasee-adventure-manifest.json), [VELO](editorial-velo-trasee-romania-manifest.json) și [ATV & SSV](editorial-atv-romania-offroad-routes-manifest.json).

1. Alege route-collection-guide și universul principal. Adaugă introducerea cu mediaSide right. Păstrează o singură colecție route-collection vizibilă.
2. În Repere geografice caută o destinație sau un traseu. Verifică înregistrarea din Adventure Hub. Completează titlul, fotografia, rezumatul și contextul. Păstrează itemId la mutare. Poți folosi săgețile sau tragerea elementului.
3. Lasă routeActivity liber pentru destinații. Pentru un traseu motorizat din universul ATV & SSV alege ATV, SSV sau ATV / SSV conform activității versiunii aprobate. Nu extinde eligibilitatea prin textul editorial. Dacă verificarea sau geometria lipsesc, alege destinația în locul traseului. O activitate organizată eligibilă se leagă separat în blocul de evenimente.
4. Selectează până la patru câmpuri pentru carduri și șapte coloane pentru tabel. Alege gain pentru urcare cumulată și maximum pentru altitudinea maximă. Câmpurile absente în întreaga colecție dispar. Activează numbered pentru numerotarea rândurilor și compact pentru imagini înguste.
5. Așază collection-map în bara laterală. Activează relief pentru fundalul topografic. tracks poate afișa numai geometrie aprobată. Adaugă checklist, cele două acțiuni kit și ride-together, apoi pașii de tip icons, recomandările și concluzia cu banner.
6. După salvare verifică aceeași ordine în fotografii, comparație și hartă. Deschide un marcaj și verifică și lista din Adventure Map după publicarea locală.

### Analize de vehicule și ghid de cumpărare

- Refolosește vehicle-review pentru [BMW](editorial-moto-bmw-r1300gs-manifest.json), [Trek](editorial-velo-trek-fuel-ex-manifest.json), [Ski-Doo](editorial-snow-skidoo-summit-review-manifest.json) și [Maverick](editorial-maverick-manifest.json). În relationships alege modelul și configurația. În vehicle-specifications selectează configurația, câmpurile, sursa și opțional highlights. Verifică anul, echiparea, unitatea puterii și tipul masei. Pentru șenilă folosește senila și profilSenila din aceeași echipare. Nu amesteca variantele. Evaluarea calitativă folosește feature-grid cu assessment.
- În [ghidul de cumpărare VELO](editorial-velo-alegere-bicicleta-manifest.json), folosește buying-guide, comparison-cards cu presentation guide și câte o cheie distinctă în criteria. Nivelurile sunt orientative. Setează fromCards pe comparison-table, feature-grid și products. Configurează cheile coloanelor și lasă rows gol. Alege modelul numai dacă există public. Pentru propulsie folosește filtrul e-bike. Pașii folosesc arrows.
- În products selectează produse publice sau discovery cu referințe de categorie. Verifică legăturile, eligibilitatea și sursa fiecărei afirmații înainte de a trimite la revizie. Previzualizarea arată ultima ciornă salvată. Publicarea necesită rolul corespunzător.

Pentru reproducere locală, după inițializarea registrului Adventure și compilarea API, rulează din apps/api comanda `node --env-file=.env scripts/seed-editorial-local.cjs` cu DATABASE_URL local. Fără argument se rezolvă și dependențele. Pentru un articol cu dependențele deja publicate poți adăuga slugul la comandă. Verifică rezultatul simulării înainte de import în Studio. Un conflict cu o editare manuală se rezolvă prin revizie.

[Raport și capturi](collections-acceptance.md)

## Echipament, iarnă și vehicule nautice

Pornește de la [ghidul complet de echipament](editorial-snow-equipment-guide-manifest.json), [colecția de iarnă](editorial-snow-romania-routes-manifest.json) sau [analiza GTX](editorial-marine-seadoo-gtx-review-manifest.json). Toate sunt manifeste v1 validate. Pentru o reproducere în baza locală deja inițializată, după compilarea API, rulează din apps/api cu DATABASE_URL local.

```sh
node --env-file=.env scripts/seed-editorial-local.cjs snow-equipment-guide
node --env-file=.env scripts/seed-editorial-local.cjs snow-romania-routes
node --env-file=.env scripts/seed-editorial-local.cjs marine-vesta-de-probat
node --env-file=.env scripts/seed-editorial-local.cjs marine-neopren-straturi
node --env-file=.env scripts/seed-editorial-local.cjs marine-sac-pe-apa
node --env-file=.env scripts/seed-editorial-local.cjs marine-seadoo-gtx-review
```

Aceste comenzi importă și publică local după simulare. Pentru simpla validare folosește importul editorial cu dryRun activ. Ghidurile asociate trebuie să existe în registru. Păstrează externalKey și slug pentru o revizie, schimbă-le pentru o lucrare nouă. Nu suprascrie reviziile manuale.

1. Pentru un ghid de touring Moto, alege buying-guide, universul moto și compoziția magazine. Alege punctul focal și, dacă e necesar, lățimea desktopWidth între 50 și 100% în setările imaginii. Reperele pot avea blockId și categorie. Ancora are prioritate.
2. Adaugă „Straturi și echipamente” cu presentation layers. Fiecare card are itemId stabil, categorie, titlu, imagine, rezumat și explicație în purpose. Pentru atribute caută în categoria selectată. Schimbarea categoriei golește lista de atribute. Alege opțional ghid și acțiune. Reordonează prin butoane sau tragere. Numerotarea urmează ordinea. Folosește essentials pentru piesele compacte.
3. Configurează comparison-cards cu profiles și acțiuni kit potrivite universului. Alege categoriile profilului fără să declari compatibilitate tehnică. În preparation folosește compact în bara laterală, păstrează groupId și itemId când schimbi ordinea și alege kitSlot doar pentru o piesă corespunzătoare. Pentru altă cerință folosește o identitate nouă.
4. În products selectează produse publicate sau discovery cu categorii. Pentru o categorie generală poți activa allUniverses. Opțional cta duce către ghidul de alegere ori kit când oferta lipsește. Păstrează ilustrațiile în afara datelor comerciale.
5. Pentru route-collection-guide folosește o singură colecție. În universul snow selectează Snowmobile numai pentru o versiune eligibilă cu acea activitate. Pentru destinații nu completa activitatea. Verifică separat permisiunile și sezonul operațional.
6. În vehicle-review alege vehiculul și configurația exactă. Selectează în vehicle-specifications câmpurile pentru carenă, propulsie, afișaj, depozitare și sarcină. Folosește putereHp pentru hp declarați. Verifică anul, piața și opțiunile în documentația producătorului.

[Rezultatele validării și capturile](snow-marine-acceptance.md)

## EST-92 · Comparații de echipamente și colecții nautice

1. În buying-guide, alege comparison-cards cu prezentarea use-cases. Păstrează itemId la reordonare. Adaugă fotografia, eticheta scurtă, categoria și avantajele fiecărei opțiuni. Pentru scenarii folosește compact.
2. Pentru un tabel calitativ activează fromCards și byCriterion. Fiecare criteriu are aceeași cheie în opțiuni și în coloanele tabelului. Configurează nivelul, explicația accesibilă, pictograma și observația. Pentru comparația tehnică folosește în schimb configurații individuale și specFields, cu an, piață și unități verificabile.
3. În products alege produse vizibile. Opțional selectează atributul public al produsului care documentează compatibilitatea. La schimbarea piesei selectează din nou dovada. Păstrează gol în absența dovezii. Pentru categorii fără ofertă, folosește discovery cu subiect, ilustrație și acțiune validă. O singură categorie rezolvată permite acces direct la opțiunile ei în kit.
4. Pentru o colecție de destinații ordonează o singură dată reperele în route-collection. Harta și tabelul preiau ordinea. În fișa destinației completează tipul și sursa geografică. Introdu doar suprafețe documentate în hectare. Confirmă separat accesul pe apă înainte de a indica o activitate.
5. Verifică lista de pregătire cu identificatori stabili, cuprinsul, CTA-urile și cele trei legături editoriale în previzualizare și pe mobil. [Manifeste și capturi](water-choices-acceptance.md)
