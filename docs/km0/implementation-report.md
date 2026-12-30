# Raport de implementare KM0

## Contractul verificat

Swagger a răspuns pe `http://127.0.0.1:3003/docs`, iar inițializarea a indicat `/openapi.json`. API-ul a răspuns că baza este pregătită, iar profilul staff fără sesiune a returnat 401. În timpul implementării contractul local a crescut de la 58 la 64 de operațiuni prin adăugarea a șase rute read-only pentru date demonstrative. Matricea include versiunea cu 64 de operațiuni.

## Implementare

- KM0 folosește Next.js ca BFF. Clientul server-side are căi, parametri, cereri și răspunsuri tipizate prin contractul generat. Transportul comun folosește timeout, anulare, no-store și corelare.
- Sesiunea staff este validată de NestJS. Cookie-ul semnat al instanței locale nu conține bearer-ul. Modul fals de magic link este disponibil doar prin configurare demo în dezvoltare. Autentificarea de producție așteaptă emiterea sesiunilor din NestJS.
- Navigația grupează operațiunile pe domenii, poate fi restrânsă, caută secțiunile disponibile și aplică granturile la URL-uri și acțiuni. Operațiunile viitoare sunt marcate „În pregătire”.
- Dashboard-ul consumă cele două valori din API și listele recentelor solicitări. Panoul conectează lista, fișa, istoria și alocarea cererilor de ofertă, precum și listarea și confirmarea solicitărilor service.
- CRM permite listarea, fișele și crearea. Producătorii, modelele, produsele și categoriile permit operațiile din contract, inclusiv variante și publicare acolo unde sunt expuse.
- Au fost conectate crearea furnizorului și sursei, analiza CSV, rândurile și revizuirea, prețurile, cursul, regulile, stocul fizic și ajustarea, locațiile și verdictul de compatibilitate. Convențiile unde API-ul oferă numai UUID sunt descrise în registru.
- Ecranul tehnic al colecțiilor demo și [zona de previzualizare CMS](website-content.md) au fost eliminate ulterior.
- Comenzile, programele Adventure, calendarul de capacitate, directorul staff, auditul și alte gap-uri rămân în așteptarea unor API-uri autorizate. Site-ul public și infrastructura de producție nu au fost editate pentru această implementare.

## Verificări efectuate

| Verificare | Rezultat |
|---|---|
| KM0 lint, typecheck și build de producție | Trecute |
| Suita NestJS pe PostgreSQL izolat | 20 de teste trecute |
| Teste HTTP KM0 pe instanță locală | 4 trecute, inclusiv cookie fals, răspunsuri fără sesiune, verificarea originii acțiunilor și refuzul CRM pentru viewer |
| Browser cu date fictive și NestJS real | Acces, dashboard, filtru status, confirmare service persistentă, conflict de versiune cu păstrarea notei, creare și fișă CRM, ieșire cu revocare în două file |
| Browser cu bootstrap demo din NestJS | Colecție, fișă și paginare, căutare fără diacritice, meniu extensibil, eroare validată și etichetă demo |
| Layout mobil | Fișa demo și lista fără overflow la 390 px după corectarea lățimii minime |
| Smoke test demo | Link mock, navigare service și logout în dezvoltare |
| Smoke test build de producție | Accesul demo dezactivat chiar cu `KM0_MODE=demo`; ruta operațională redirecționează fără sesiune |

Integrarea prin browser a vizat fluxurile de bază și ecranul demo. Publicarea, importul și ajustările nu au fost executate din UI; contractele backend existente pentru catalog, import și stoc au rulat în suita izolată. Producția necesită fluxul de autentificare staff, validare de rollout și mockupurile aprobate pentru ecranele dedicate.

Vezi [matricea capabilităților](api-capability-matrix.md), [registrul dependențelor](backend-gap-register.md) și [configurația locală](../../apps/km0/README.md).

## Catalog și stocuri

Cele zece pagini folosesc liste, formulare dedicate și acțiuni pe înregistrare. Operatorii pot căuta produse și variante, redenumi categorii, mărci și furnizori, revizui loturi CSV și evalua compatibilități. Ajustarea stocului duce la istoricul depozitului. Registrele de prețuri, reguli și cursuri păstrează moneda, procentul și data înregistrării. Când operatorul are permisiunile necesare, poate crea primul depozit direct din stocuri. Transferurile, rezervările și publicarea loturilor rămân în registrul de dependențe.

Verificarea registrelor a acoperit cele zece pagini în Chrome la lățimi de 390 și 1440 px. Într-o schemă PostgreSQL temporară au fost verificate din browser crearea și redenumirea furnizorului, încărcarea fișierului CSV și revizuirea, crearea depozitului și prima recepție, soldul și istoricul, înregistrarea unui preț cu referință, o regulă procentuală, cursul valutar și verdictul de compatibilitate. Suita API a trecut toate cele 23 de teste.

Fișele mărcilor și furnizorilor au fost extinse cu descriere și imagine, respectiv contacte și integrare. Secțiunea Atribute afișează valorile efective și numărul de produse pe categorie. Slugurile se generează automat la creare. API-ul poate importa zilnic cursul oficial BNR. [Decizia de implementare](../decisions/0023-catalogue-profiles-and-reference-rates.md).

## Centrul de comandă și navigarea fișei de produs

Navigația folosește cinci grupuri cu rând persistent de secțiuni în grupul activ. Pe desktop poate rămâne vizibilă la derularea verticală, iar pe ferestre înguste se așază pe mai multe rânduri. Fișa păstrează antetul comun, rutele directe și parametrii de editare, selecție și revenire. [Arhitectura centrului de comandă](product-command-centre.md)

Prezentarea generală reunește galeria, sinteza, stările secțiunilor, numerele din extras, prețurile, soldurile fizice, publicarea și acțiunile rapide. Folosește workspace-ul existent și clasificarea de compatibilitate autorizată. Scorul de completitudine, performanța, stocul net și integrarea de vizibilitate WEB necesită date suplimentare. [Matricea celor unsprezece secțiuni](product-editor-capabilities.md)

Au trecut 34 de teste API, verificarea TypeScript, lint și buildul KM0. Chrome a verificat toate cele unsprezece rute și reîncărcarea, istoricul browserului, parametrii vechi, protecția editărilor, navigarea la lățimi de 390–1920 px și gruparea sticky. Testul izolat a confirmat reflectarea schimbărilor de identitate, media, specificații, preț, stoc, asocieri și SEO, plus publicarea din dialogul comun și accesul de citire. Comparația cu instantaneul Airoh a confirmat păstrarea datelor. Au fost capturate vizualizarea centrului de comandă și cele patru grupuri cu secțiunile deschise.

## Categorii, bibliotecă și mărci

Am refăcut ambele registre ca interfețe listă–detaliu. Categoria păstrează arborele, clasificarea, subsecțiunile pentru atribute și produse și acțiunile din antetul mockupului. Coloanele din configurația de categorie au fost adaptate la valori observate și sursa disponibilă. Fișa mărcii păstrează lista, profilul și portofoliul din referința vizuală. Airoh are 27 de produse asociate și nu are un logo sau o descriere configurată în catalogul local. Categoria Căști are 47 de produse direct atribuite. Capturile folosesc aceste date, iar captura de arbore extins provine din schema temporară de verificare.

Browserul a verificat cele două registre la cinci lățimi, căutarea, navigarea către editorul Airoh, sertarele și modalitatea de consultare a bibliotecii. Într-o schemă PostgreSQL temporară au fost verificate extinderea arborelui, crearea și redenumirea unei categorii, respingerea unui părinte inexistent, crearea și editarea unei mărci, validarea și ciclul unui logo, conflictele și permisiunile. Verificarea API locală în Postman a trecut 12 aserțiuni în șase cereri. Suita API a trecut toate cele 34 de teste, iar lintul, TypeScript și buildul KM0 au trecut.

Identificatorii, denumirile, slug-urile și relațiile pentru datele locale de referință au fost comparate înainte și după verificări. Fișa Airoh a păstrat categoria, specificațiile, filtrele și cele 16 SKU-uri. Configurarea atributelor pe categorie, valorile canonice editabile, mapările furnizorilor, vizibilitatea și stocarea logo-urilor în S3 rămân dependențe API documentate. [Taxonomie](catalogue-taxonomy.md) · [Mărci](product-brands.md)

## Centrul global de compatibilitate și Supplier Hub

Centrul global are patru secțiuni, navigator de produse cu filtre de catalog, același registru și aceleași sertare ca în fișa produsului. Explorerul a fost verificat cu verdict necunoscut pentru Airoh și, pe date izolate, cu o regulă comună și o excepție care produce un verdict diferit pentru un SKU. Verificările filtrează rezultatul necunoscut la nivel de produs, iar istoricul SKU rămâne separat. Fișa locală Airoh a rămas neconfigurată, cu zero reguli și 16 SKU-uri.

Supplier Hub are director, șapte secțiuni și onboarding cu sursă inițială. Într-o schemă izolată am verificat crearea, editarea, păstrarea sursei, conflictul de versiune, codul duplicat, accesul neautorizat, stagingul CSV, trimiterea JSON și previzualizarea unui lot. Directorul local nu avea furnizori sau loturi și a rămas gol. Pentru SECA, REV'IT! și SHOEI sunt documentate condițiile de integrare. Nu au fost înregistrați ca furnizori operaționali.

Verificările Chrome au acoperit afișarea la cinci lățimi, cele 11 secțiuni Airoh, Căști, profilul mărcii Airoh și rutele de catalog. Capturile păstrează culorile, spațierea și modelul listă–detaliu ale taxonomiei și ale mărcilor. Lintul, TypeScript, buildul KM0, cele 34 de teste API și cele 12 aserțiuni Postman au trecut. [Compatibilitate globală](global-compatibility-centre.md) · [Supplier Hub](supplier-hub.md)

## Standardizarea interfeței KM0

Regulile din `AGENTS.md` trimit la sistemul de design, biblioteca de componente și registrul de consistență. Paginarea standard și compactă sunt comune pentru registre, selectoare, taburile fișei și istoricele din sertare. Dimensiunea paginii și intervalul depind de contractul listei. Catalogul și Explorer folosesc căutarea automată, iar registrele compatibile refolosesc controalele comune.

Explorer așază vehiculul, SKU-ul și verdictul înaintea listei de produse. API-ul public rămâne sursa verdictului, iar datele interne pot fi consultate în registrul produsului. [Auditul UI](ui-consistency-audit.md) și [limitele API](backend-gap-register.md) descriu corecțiile aplicate și capabilitățile în așteptare.

Verificarea compară paginarea offset, pe număr de pagină și pe cursor, resetările, totalul necunoscut și stările goale sau de eroare. Chrome a acoperit Explorer la 1920, 1440, 1280, 1080, 820 și 390 px și cele 11 taburi ale produsului Airoh. Scenariile cu zero SKU, ciornă și verdicte distincte pe SKU au folosit o schemă de test izolată.

## Centrul de stocuri și locații

Centrul oferă stoc fizic pe depozit, director de locații cu creare, registrul existent de mișcări și detalii pe UUID de SKU. Rezervările afișează limita de contract. Rapoartele prezintă situația fizică pentru depozitul ales când răspunsul nefiltrat este complet. Șablonul de inventar păstrează componentele KM0 și același formular de ajustare auditat din fișa produsului. [Documentația centrului de inventar](inventory-management-centre.md)

OpenAPI a fost citit din instanța locală de la portul 3008. Cele șapte aserțiuni Postman au verificat rutele, parametrii și refuzul accesului anonim. Au trecut 12 teste pentru inventar și paginare, TypeScript, ESLint și build-ul de producție. Chrome a verificat centrul la 1920, 1440, 1280, 1080, 820 și 390 px, precum și cele 11 taburi ale fișei Airoh. O schemă izolată a verificat ajustarea din ambele ecrane, blocarea unei ajustări concurente, paginarea, istoricul exact și crearea unei locații. Citirea înainte și după a confirmat aceleași variante, solduri, mișcări și locații în inventarul de referință.

## Managerul catalogului de produse

Catalogul urmează organizarea mock-up-ului aprobat, cu indicatori, navigare persistentă, filtre laterale, tabel și trei panouri de lucru. Reutilizează antetul, cardurile, controalele de căutare, tabelul, paginatorul și stilurile KM0. Fișierul `docs/design-references/km0-master-reference.png` lipsește din checkout. Comparația vizuală a folosit mock-up-ul atașat și Centrul de comandă existent. Chrome a verificat interfața la 1920, 1440, 1280, 1080, 820 și 390 px. Capturile includ cele zece stări solicitate, cu o schemă izolată pentru confirmarea operațiunii în masă.

Produse și Variante folosesc același catalog canonic prin NestJS, cu total exact, căutare după identificatori, filtre și sortare globală. Exportul CSV este limitat la pagina curentă sau selecția explicită. Coloanele și vizualizările sunt preferințe private ale contului. Operațiunile pe categorie, marcă, universuri și publicare folosesc previzualizare cu versiuni, confirmare atomică și audit. Rapoartele prezintă agregatele curente. Verificările de completitudine acoperă fotografia, descrierea și SKU-urile. Politicile și fluxurile rămase sunt în [registrul de dependențe](backend-gap-register.md).

Pe instanța de dezvoltare, Airoh Commander 2 Adventure Helmet apare o singură dată cu codul MOTO-AIRO-Y3EEK, 16 variante, 7 elemente media, prețuri între 1.399 și 1.409 RON și 24 de bucăți de stoc fizic în locațiile autorizate. A fost păstrată starea API `published`, clasificarea demonstrativă și lista variantelor fără GTIN înregistrat. Comparația de regresie a păstrat identificatorii, prețurile, locațiile, imaginile și relațiile de compatibilitate. Browserul a verificat și cele 11 secțiuni ale editorului, taxonomia, mărcile, furnizorii și registrul global de stocuri.

Au trecut 41 de teste NestJS, 16 teste KM0 și 11 aserțiuni Postman pe Swagger-ul local. Au trecut ESLint, verificările TypeScript și buildurile. În Chrome, o schemă izolată a verificat coloanele, vizualizările private, selecția, confirmarea și istoricul operațiunii în masă, editarea GTIN, exportul și redirecționarea către ciorna nouă. Verificarea SmartBill a fost testată pe răspunsuri controlate ale adaptorului. Compania de dezvoltare nu are nomenclatorul configurat pentru verificări live. [Arhitectură](product-catalogue-manager.md) · [Contracte API](catalogue-api.md) · [Matricea capabilităților](api-capability-matrix.md)

Cele cinci carduri folosesc acum agregatele catalogului vizibil și deschid liste din același scop. Datele locale verificate au 421 de produse, dintre care unul singur publicat și marcat ca demo. După corecție au trecut 42 de teste NestJS, 16 teste KM0 și 13 aserțiuni Postman. Chrome a verificat totalul, filtrul Publicate și afișarea la 1920, 1440, 1280 și 390 px.

### Studio editorial · EST-92

Cele trei compoziții folosesc registrul și previzualizarea comune. Ciornele de verificare au fost arhivate. [Rezultate și diferențe vizuale](../adventure-hub/journal-acceptance.md).

## Sfaturi Nea Gică · EST-116

Registrul KM0 folosește citirea și mutațiile autorizate Adventure. Migrarea 054 pornește fără sfaturi și păstrează versiunile publicate pentru audit. [Flux de lucru și verificare](daily-tips.md).

### EST-178 · 30 decembrie 2026

În mediul local, șapte perechi de producători au fost unificate cu păstrarea modelelor și configurațiilor. Fișele canonice păstrează identificatorii și slugurile anterioare pentru citire. API-ul păstrează sursa externă pentru deduplicarea la import. Din 549 de surse, 527 au copii în S3 local și 22 au răspuns HTTP 403. Paginile HTML au copii PDF text, fără resurse externe. Verificările au acoperit contractul generat, testele API cu S3 local, navigarea în Chromium și descărcarea din KM0. Datele locale nu se propagă prin build.

Corecție EST-178. Verificarea tuturor paginilor MOTO a returnat 274 de modele fără disciplina Scuter și 54 de scutere, fără suprapuneri. Chromium a confirmat selecția Univers, schimbarea disciplinei, paginarea și resetarea.

EST-178 · Verificat local prin API pe toate cele 62 de modele. ATV 40, SSV 9 și UTV 13, fără suprapuneri. Testele Showroom și buildurile au trecut.

### EST-179 · Conversia demo

În Catalog produse, alege „Tip produs” → „Demo”, selectează unul sau mai multe produse și apasă „Transformă în produse reale”. Completează referințele cerute, verifică impactul și confirmă conversia. Produsele convertite apar la „Reale”, nepublicate.

Validare pe schemă izolată în PostgreSQL, inclusiv autorizare, confirmări simultane, audit și eliminarea valorilor simulate. Chrome a verificat filtrarea, selecția, înlocuirea mărcii și categoriei și confirmarea, cu dialogul la 1440 și 390 px. Testele de catalog KM0 au rulat cu tsx pentru rezolvarea importurilor TypeScript.

Din antetul fișei unui produs demo, „Transformă în produs real” deschide aceeași previzualizare pentru ID-ul și versiunea curentă. Acțiunea cere aceleași permisiuni ca în catalog și se dezactivează la modificări nesalvate. Chrome a verificat antetul la 1440, 768 și 390 px, anularea, confirmarea izolată și persistența după reîncărcare.

EST-178 · Verificat în Chromium că opțiunea Copii apare o dată și selectează 15 modele. Ambarcațiuni oferă Recreational, Sport și Utility. Cele șase teste API Showroom au trecut.

### EST-178 · Discipline în baza locală

Migrarea 060 normalizează la scriere valorile cunoscute în vehicles.discipline. Importul demo copiază segmentul în fișa modelului și păstrează modificările de identitate. Datele sursă rămân intacte. În km0_demo_local, operațiunea auditată a completat 154 de discipline și a corectat două denumiri. Repetarea a produs zero modificări. Migrarea instalează regula pentru scrieri viitoare. Actualizarea celor 156 de fișe existente a fost separată și strict locală.


## EST-180 · Filtre interdependente

`FilterToolbar` și `RegistryFilterBar` folosesc aceeași sursă ca tabelul. Selectoarele cu căutare în API calculează totalurile la deschiderea listei și la schimbarea paginii de opțiuni. Totalurile pentru registrele locale provin din colecția disponibilă înaintea paginării. Istoricul produsului păstrează fereastra de 100 de evenimente. Cererile pentru opțiuni sunt grupate în loturi de maximum 32 cu maximum patru citiri simultane per lot. Registrele cu multe opțiuni pot genera mai multe citiri până la afișarea tuturor numerelor. Rezultatele vechi sunt ignorate după navigare.

### EST-181 · Fișe demo

Mărcile și categoriile demo au etichetă în listă și în fișă, cu acțiune de conversie pentru operatorii autorizați. Verificări Chrome la 1440, 768 și 390 px pe date izolate, inclusiv anulare, acces la părinte, conversie, păstrarea selecției și reîncărcare. Testele HTTP acoperă concurența, autorizarea, auditul și izolarea produselor legate.

## EST-183 · Noutăți furnizori

[Registru și aprobări](supplier-news.md) implementate local. Comparație, filtrare, paginare, istoric, aprobări și respingeri auditate. Sursele parțiale și exporturile vechi sunt semnalate. Automatizare locală Codex. Publicarea rămâne separată.
