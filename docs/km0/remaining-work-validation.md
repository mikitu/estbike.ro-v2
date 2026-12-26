# Sprintul KM0 · 9 decembrie 2026

Inventarul descrie destinațiile curente. Auditurile istorice includ și cele 11 destinații retrase odată cu [zona CMS](website-content.md). Starea descrie funcțiile disponibile în contractele actuale. „În citire” indică un spațiu care poate fi consultat. Stările din sprintul full-stack identifică fluxurile operaționale, parțiale și dependențele externe sau de business.

## Audit local · 15 decembrie 2026

- Au fost parcurse cele 57 de destinații din meniu, cu verificare separată pentru Catalog produse și Performanță service după încărcare. Auditul de navigare a verificat deschiderea rutelor. Pentru Supplier Hub s-au verificat separat stările loturilor, previzualizarea la tastatură și navigarea la registrul filtrat, la 390, 1280, 1440 și 1920 px.
- În `km0_demo_local` există un distribuitor fictiv, patru SKU-uri și trei loturi de echipamente în stările De revizuit, Revizuit și Aplicat. Loturile includ stoc zero, cost modificat, rând lipsă și monedă invalidă. API-ul listează data aplicării, iar Supplier Hub și Importuri folosesc aceeași stare. [EST-62](https://estbike.atlassian.net/browse/EST-62)
- Scenariul comercial local include cinci clienți fictivi, cinci solicitări, cinci oferte, trei comenzi și două retururi legate prin registrele API existente. Referințele includ DEMO EST-64. [EST-64](https://estbike.atlassian.net/browse/EST-64)
- Feed-urile de echipamente depind de mostrele și accesul cerute în [EST-58](https://estbike.atlassian.net/browse/EST-58), [EST-59](https://estbike.atlassian.net/browse/EST-59), [EST-60](https://estbike.atlassian.net/browse/EST-60) și [EST-61](https://estbike.atlassian.net/browse/EST-61). Primul pilot după confirmare este urmărit în [EST-63](https://estbike.atlassian.net/browse/EST-63). Politica de publicare și revenire pentru importuri rămâne în [EST-7](https://estbike.atlassian.net/browse/EST-7).

## Scenarii operaționale și formular WEB local

- Seed-ul EST-65 adaugă un atelier cu tehnician, competență, certificare, resursă și orar. Include solicitări în stări diferite, un ordin în diagnoză, un ordin predat, două devize, consum de stoc și istoric. Catalogul are trei SKU-uri de test cu imagini, preț, cost, marjă și stoc. Există o reconciliere pe extras demonstrativ, patru campanii și sarcini cu notificare.
- Modelul Showroom demonstrativ are fotografie gestionată, document PDF privat și referință OEM în ciornă. Chrome a verificat încărcarea fotografiilor în KM0. API-ul autorizat servește imaginile și PDF-ul din S3 local. Testul Showroom cu LocalStack a trecut integral.
- Formularul WEB local a trimis o solicitare la atelierul de test. Solicitarea apare în Service și în Activitate digitală, iar legătura deschide aceeași fișă. Cele 57 de destinații au fost deschise în Chrome, cu verificare la 390, 1280, 1440 și 1920 px pentru Activitate digitală. [Procedura locală](../database/seed-strategy.md) · [EST-65](https://estbike.atlassian.net/browse/EST-65)
- Traficul și conversiile din proprietatea de analytics rămân în [EST-66](https://estbike.atlassian.net/browse/EST-66). Integrările comerciale au dependențele din registrul de mai jos.

## Implementarea full-stack

În etapa inițială, dintre cele 24 de destinații ale sprintului, 13 sunt operaționale, 10 sunt parțial operaționale și una este blocată de o dependență externă. Au fost extinse și fluxurile existente de import, prețuri, stoc și curs valutar. Migrațiile 023–029 sunt aditive.

- Importul aplică atomic ofertele furnizorului după validare, rezolvarea conflictelor și revizuire. Identitatea produsului, prețul de vânzare și soldul depozitului își păstrează registrele canonice.
- Costul net și baza TVA se configurează cu referință și revizie. API-ul calculează marja pe aceeași monedă.
- Rezervările protejează concurent disponibilul fizic, expiră după durata configurată și înregistrează consumul în istoricul depozitului. Un ordin de lucru poate fi închis după soluționarea rezervărilor active.
- Registrele comerciale și de atelier păstrează documentarea operațiunilor interne. Rolurile delegate, sarcinile, notificările și auditul folosesc identitatea validată de API.

## Modificări anterioare

- Auto-loginul local folosește sesiunea contului existent. Testele din Chrome și Postman au acoperit refreshul, reînnoirea, granturile, auditul, configurația dezactivată, preview-ul și buildul de producție.
- Promoții și campanii a fost verificat prin cele șapte spații existente și suita Promotion Engine. Simularea și alocarea sunt în API. Activarea campaniilor reale cere aprobare comercială și juridică.
- Istoricul de stoc afișează detaliile mișcării selectate după UUID, păstrând filtrul de depozit și pagina registrului.
- Importurile folosesc filtre exacte pe furnizor și sursă. Fișa afișează rezultatul validării, valorile normalizate și datele originale. Revizuirea păstrează legătura spre fișa furnizorului.
- Prețurile folosesc istoricul per monedă, operatorul și referința ultimei revizii la salvare. Registrul valutar prezintă ultima publicație BNR și istoricul filtrabil.
- Performanța catalogului deschide fluxul canonic existent. Variantele Showroom au registru global și intrări contextuale în fișa modelului.

## Inventarul rutelor

### General

| Rută | Stare | Acoperire și dependențe |
|---|---|---|
| `/operatiuni` · Dashboard | Parțial | Totaluri pentru solicitări și programări, alături de activitatea recentă. |
| `/operatiuni/activitate` · Centrul de activitate | Operational | Flux personal paginat din audit, filtrat strict după actor. |
| `/operatiuni/sarcini` · Sarcinile mele | Operational | Creare, atribuire, scadență, revizii, finalizare, redeschidere și anulare, cu notificare internă la atribuire. |

### Operațiuni comerciale

| Rută | Stare | Acoperire și dependențe |
|---|---|---|
| `/operatiuni/solicitari` · Solicitări și lead-uri | Parțial | Solicitări, status și istoric versionat. Conversia la ofertă sau comandă cere un contract comercial. |
| `/operatiuni/oferte` · Oferte comerciale | Operational | Oferte versionate pe solicitare și listare canonică, cu emitere, acceptare documentată și retragere consemnate în registru. |
| `/operatiuni/comenzi` · Comenzi | Partially operational | Registru intern din oferte acceptate, referință unică, client CRM explicit, predare și anulare. Checkout, plăți și facturare cer integrare. |
| `/operatiuni/retururi` · Retururi | Partially operational | Dosar pentru comandă predată, recepție și închidere auditată. Rambursarea și stornarea cer contract comercial și integrare. |
| `/operatiuni/promotii` · Promoții și campanii | Parțial | Șapte spații. Campanii, coduri, politici, simulare, agregate și audit. Integrarea checkout și reconcilierea externă rămân dependințe. |
| `/operatiuni/clienti` · Clienți / CRM | Parțial | Listă, fișă și creare. Istoric comercial și gestionarea profilului extins cer backend. |

### Showroom

- **EST-54 · Scenarii locale V-Strom 800DE.** Seed idempotent cu 27 de asocieri pe cele trei configurații 2024, 19 produse existente, un SKU demonstrativ de montaj și audit atribuit operatorului. Referințele OEM și verificările simulate sunt vizibile în KM0 și excluse din potrivirile publice efective. [Procedura de populare](../decisions/0035-vehicle-fitment.md#date-demonstrative-locale-pentru-v-strom-800de)
- **EST-53 · Compatibilități în fișa modelului.** Registrul, selectorul, crearea, editarea și verificarea folosesc motorul canonic după migrația 039. Filtrele, contoarele și paginarea sunt calculate în API. Configurațiile, catalogul, Accesorii OEM și necesarul de piese din atelier au acces la relațiile canonice. Verificarea păstrează versiunea dovezii și separă originea OEM de verdictul tehnic. Validat cu 65 de teste API, inclusiv documentele în simulatorul S3, 19 teste KM0, TypeScript, lint și build. În Chromium, fixture-ul a parcurs crearea, reîncărcarea, editarea și confirmarea la 1440, 1024 și 390 px. Migrația 039 este aplicată pe API-ul local.
- **WEB · integrare ulterioară.** API-ul de accesorii poate filtra originea și furnizează potrivirile verificate, condițiile, componentele necesare, prețul și disponibilitatea. Pagina publică V-Strom afișează în continuare selecția demonstrativă. Legarea WEB la noul contract și înregistrarea dovezilor reale pentru cele șase exemple rămân în afara modificării curente. [Decizia și contractele](../decisions/0035-vehicle-fitment.md)


Sprintul [EST-19](https://estbike.atlassian.net/browse/EST-19) a verificat registrele în MOTO, VELO, ATV & SSV, SNOW și WATER & MARINE. Validarea browserului a acoperit 30 de combinații registru–univers, iar mutațiile au folosit o schemă PostgreSQL și un bucket LocalStack izolate. Registrul local existent a confirmat separat 23 de producători demonstrativi și zero operaționali. Scenariile și limitele verificate sunt urmărite în [EST-48](https://estbike.atlassian.net/browse/EST-48).

| Rută | Stare | Acoperire și dependențe |
|---|---|---|
| `/operatiuni/producatori` · Producători | Operațional | Registru și fișă dedicată, filtre restaurate la revenire, totaluri pe relații comerciale din API, editare cu revizie și încărcare directă a logo-ului. [EST-32](https://estbike.atlassian.net/browse/EST-32) și [EST-34](https://estbike.atlassian.net/browse/EST-34). |
| `/operatiuni/vehicule` · Modele de vehicule | Operațional | Tabel pe toată lățimea, miniaturi, filtre automate, selector server-side de producători cu sigle și paginare comună. Fișă separată cu galerie, editare în pagină, stare de publicare și variante. Selecție canonică, specificații cu rezumat, formular cu unități și valori personalizate, generații, ani model, echipare și proveniență, service, media și legături contextuale. Politica EST-15 permite editările locale de demo și interzice publicarea acestora. |
| `/operatiuni/variante` · Configurații vehicule | Operațional | Registru și editor comune, acces global sau limitat la model, căutare după nume, referință și culoare, asociere listare, editare și publicare contextuală. Configurațiile demo se editează local. [EST-50](https://estbike.atlassian.net/browse/EST-50). |
| `/operatiuni/listari` · Listări comerciale | Operațional | Listare canonică pe configurație, mod orientat spre solicitări, preț și monedă, disponibilitate cu dovadă, locație, condiții, expirare, solicitări, oferte și audit. Listările istorice păstrează modul original, iar API-ul public oferă cererea de ofertă. [EST-49](https://estbike.atlassian.net/browse/EST-49) · [EST-51](https://estbike.atlassian.net/browse/EST-51). |
| `/operatiuni/oem` · Accesorii OEM | Operațional | Selector canonic, asocieri pe configurație și SKU, referințe, Explorer, verificare, conflicte, versiunea dovezii și aplicarea importurilor ca ciorne. |
| `/operatiuni/documente` · Documente | Operațional | Bibliotecă, aplicabilitate, dovezi, versiuni, import, surse HTTPS și încărcare autorizată, clasificare, previzualizare, publicare și audit. |

Extinderile din afara scope-ului EST-19 rămân condiționate de datele și regulile lor proprii. Listarea pe unitate fizică cere o regulă de identificare și alocare. Extinderea automată a unei compatibilități între generații cere dovadă explicită de acoperire. Importul automat din surse externe cere mandatul producătorului și acces la sursă.

### Catalog și stocuri

| Rută | Stare | Acoperire și dependențe |
|---|---|---|
| `/operatiuni/produse` · Catalog produse | Parțial | Produse și variante canonice, căutare EAN, filtre, coloane, selecție paginată, preferințe și operații în lot acceptate de API. |
| `/operatiuni/categorii` · Categorii și atribute | Parțial | Ierarhie, categorii, valori observate și biblioteca atributelor. Asocierile configurabile avansate cer contract. |
| `/operatiuni/marci-produse` · Mărci de produse | Parțial | Director, profil, logo, produse și categorii derivate. Asocierea structurată marcă–furnizor cere contract. |
| `/operatiuni/compatibilitate` · Compatibilitate | Parțial | Reguli, Explorer și verificări per produs. Importul tehnic și registrul central de conflicte cer contract. |
| `/operatiuni/furnizori` · Furnizori | Parțial | Profiluri, surse, loturi și navigare către variantele mapate. Conexiunile externe și secretele necesită backend. |
| `/operatiuni/importuri` · Importuri cataloage | Operational | Staging, revizuire, rezolvarea conflictelor pe variante canonice, revizii și aplicare atomică în ofertele furnizorilor. |
| `/operatiuni/stocuri` · Stocuri și locații | Partially operational | Sold fizic, atenție la concurență, rezervări cu expirare, eliberare, consum în registru și disponibil în depozit. Autoritatea externă și checkout-ul rămân separate. |
| `/operatiuni/miscari` · Istoricul mișcărilor de stoc | Operațional | Registrul autorizat, căutare, paginare și detalii adresabile cu actor, motiv și solduri. |
| `/operatiuni/preturi` · Prețuri și marje | Operational | Vânzare, cost de achiziție net, configurație TVA auditată și marjă exactă în aceeași monedă. Lipsa costului sau a TVA rămâne necunoscută. |
| `/operatiuni/curs-valutar` · Curs valutar | Partially operational | Registru UniCredit consemnat cu dovadă, sens și dată; BNR rămâne separat. Importul automat cere acces la fluxul comercial agreat. |

### Service și workshop

| Rută | Stare | Acoperire și dependențe |
|---|---|---|
| `/operatiuni/calendar` · Calendar service | Operațional | Zi, săptămână, lună și agendă, program pe atelier, tehnician și resursă, perioade de valabilitate și excepții, verificare de suprapunere și capacitate. |
| `/operatiuni/service` · Solicitări service | Operațional | Înregistrare pe client, triere, prioritate, responsabil, urmărire și contact consemnat. Alocarea folosește solicitarea canonică. Comunicarea automată cu clienții cere politică și canal de operare. |
| `/operatiuni/programari` · Programări | Operațional | Interval, alocare, confirmare, reprogramare, recepție și neprezentare. Legătură cu solicitarea, calendarul și ordinul. |
| `/operatiuni/ordine` · Ordine de lucru | Operațional | Ordin pe programarea existentă, diagnoză, alocări, operațiuni, timp efectiv, deviz, consumabile, control final, predare și audit. Atribuirea folosește echipa și competențele obligatorii configurate. |
| `/operatiuni/devize` · Devize | Parțial operațional | Poziții, cantități, discount, TVA cu referință, calcule în backend, versiune emisă și acord documentat. Există previzualizare imprimabilă. Tarifele automate de manoperă cer o grilă aprobată. |
| `/operatiuni/consumabile` · Piese și consumabile | Operațional | Necesar, rezervare, eliberare, consum, retur, defect și aprovizionare internă. Soldul fizic se schimbă prin registrul canonic la eliberare și returul utilizabil. |
| `/operatiuni/istoric` · Istoric service | Operațional | Istoric generat o singură dată la predare, ordin anterior păstrat, înregistrări externe cu sursă, corecții și recomandări ca addenda. Asocierea automată la un vehicul fără serie necesită o identitate confirmată. |
| `/operatiuni/echipa` · Echipă tehnică | Parțial operațional | Profiluri pe conturi staff existente, rol operațional, universuri, competențe, certificări cu dovezi private, orare, absențe, resurse și capacitate, încărcare operațională. Cerințele de competență și certificare se configurează pe serviciu și atelier. Derogările rămân dependente de o politică aprobată. |

### Analiză

| Rută | Stare | Acoperire și dependențe |
|---|---|---|
| `/operatiuni/rapoarte` · Rapoarte și statistici | Parțial | Agregate pentru solicitări și programări, filtrate după interval și locație. |
| `/operatiuni/performanta-vanzari` · Performanță comercială | Partially operational | Agregate din comenzile reale ale registrului, pe interval, stare și monedă. Plățile, venitul contabil și retururile financiare cer integrare. |
| `/operatiuni/performanta-service` · Performanță service | Partially operational | Agregate pe zi pentru programări confirmate, în lucru, finalizate și anulate. KPI de timp, capacitate și valoare cer definiții și date operaționale. |
| `/operatiuni/performanta-catalog` · Performanță catalog | Parțial | Deschide rapoartele canonice ale Catalogului de produse. |
| `/operatiuni/activitate-clienti` · Activitate clienți | Partially operational | Comenzi legate explicit de clientul CRM. Activitatea WEB și workshop cere identificare și politici de asociere aprobate. |
| `/operatiuni/activitate-digitala` · Activitate digitală | Parțial | Solicitări de service primite din formularul WEB, filtrate prin registrul NestJS. Indicatorii de trafic și conversie depind de proprietatea de analytics, accesul de citire și definiția evenimentelor. |

### Administrare

| Rută | Stare | Acoperire și dependențe |
|---|---|---|
| `/operatiuni/utilizatori` · Utilizatori | Partially operational | Director securizat, editarea numelui afișat și atribuirea rolurilor delegate. Provisionarea administratorilor rămâne în CLI; accesul prin email al rolurilor non-admin cere o decizie de securitate. |
| `/operatiuni/roluri` · Roluri și permisiuni | Operational | Roluri de sistem protejate și roluri delegate versionate, limitate la granturi de domeniu deținute de administrator. |
| `/operatiuni/locatii` · Magazine și locații | Operațional | Listă autorizată și creare de locații. |
| `/operatiuni/integrari` · Integrări | Partially operational | Starea reală a configurării, loturi aplicate, cotații separate și comparații auditate din extrase SmartBill. Conectorii live cer acces, mapări și aprobarea autorității de stoc. |
| `/operatiuni/notificari` · Notificări | Operational | Inbox intern pentru sarcini atribuite, filtrare și stare citită la destinatar. SMTP comercial și notificările externe cer o integrare separată. |
| `/operatiuni/audit` · Jurnal de audit | Operational | Jurnal global paginat, filtrabil după eveniment și referințe, protejat de grantul de audit. |
| `/operatiuni/configurare` · Configurare sistem | Operational | Durată implicită a rezervărilor, citită în fluxul KM0 și editată cu revizie și audit. |

## Validare Showroom și Service

- Migrațiile aditive 030–037 au fost verificate pe scheme PostgreSQL izolate și aplicate în baza locală de dezvoltare. API-ul local expune contractele generate. Validarea a rulat cu date de test și dovezi PDF într-un bucket temporar din simulatorul local S3.
- API: suita completă de 63 de teste a trecut. Testele Showroom și Service au fost reluate după restrângerea metadatelor dovezilor private. Contractul TypeScript, lint-ul și buildul au trecut.
- Atelier: testul integrat acoperă solicitarea, trierea, rezervările concurente, resurse cu locuri simultane, competențe și certificări valabile, recepția, ordinul, diagnoza, devizul și acordul clientului, manopera, stocul, controlul final, predarea și istoricul. Confirmarea veche folosește aceeași verificare de eligibilitate.
- KM0: 6 teste de rutare, sesiuni și granturi au trecut. În Chrome s-au deschis cele 14 registre și s-au verificat editarea profilului tehnic, crearea unei solicitări și fluxul producător–model–configurație–listare, documentul și revizuirea OEM. Registrele au fost verificate la 390, 1280 și 1440 px. Capturile pentru Echipă tehnică și Modele de vehicule au fost inspectate la 1440 px. Migrațiile au păstrat datele existente, iar datele demonstrative din mockup nu au fost preluate.

## Validare full-stack

- API NestJS cu PostgreSQL izolat: 61/61 teste. Acoperă migrațiile, granturile, rezolvarea și aplicarea loturilor, reviziile de preț, concurența rezervărilor, registrele de comerț și service, rolurile delegate și comparația SmartBill.
- KM0: 6/6 teste, inclusiv rutele CMS, autentificarea manuală cu auto-login dezactivat și accesul unui utilizator cu granturi restrânse. TypeScript și lint au trecut în ambele aplicații și contractul TypeScript generat a trecut verificarea clientului.
- Buildurile API și KM0 au trecut. În runtime-ul de producție local, ruta de auto-login a răspuns cu 404 și fără cookie chiar cu flagul activat.
- Postman pe API-ul local izolat: 13/13 aserțiuni de contract. API-ul local de dezvoltare răspunde la verificarea de disponibilitate și expune rutele noi în OpenAPI.
- Chrome pe date izolate: 23 de destinații deschise și opt fluxuri de scriere verificate, cu import, marjă, consum de stoc, sarcină, configurare, comandă și retur, ordin și deviz, plus comparație SmartBill redeschisă după salvare. Paginile selectate au fost verificate la 390, 1280 și 1440 px.

## Validarea sprintului anterior

- Chrome a verificat 116 încărcări, inclusiv toate cele 57 de intrări, taburile editorului, cele șapte spații de promoții și rutele din Catalog și stocuri. La 390, 1280, 1440 și 1920 px, în ecranele verificate nu a apărut derulare pe orizontală la nivel de pagină sau eroare JavaScript. Capturile de la 1280 px pentru istoric și curs au fost inspectate.
- Pe date izolate s-au verificat căutarea și paginarea mișcărilor, detaliile și actorul, editarea prețului în EUR și conflictul la o revizie veche, încărcarea CSV cu rânduri valide și invalide, revizuirea lotului, separarea referinței BNR de istoricul filtrat, crearea unei subcategorii și a unei mărci, editarea furnizorului și persistența unei vizualizări de catalog salvate.
- Suita API a trecut 53 de teste, inclusiv scenariile de reducere procentuală și fixă, eligibilitate, limite, parteneri și simulare fără rezervare. Postman local a trecut 9 aserțiuni pentru OpenAPI și protecția rutelor. Testele KM0 de rutare CMS au trecut 2 din 2.
- TypeScript și lint au trecut în ambele aplicații. Buildurile API și KM0 au trecut. Mutările de stoc, schimbările de preț și revizuirea loturilor au fost verificate pe schema izolată.

## Dependențe care condiționează acceptarea completă

- UniCredit necesită contractul sau feedul aprobat, acces de citire și sensul cotației comerciale folosite în conversii. Registrul manual cere dovadă și sens. Referința BNR rămâne separată.
- SmartBill necesită compania, accesul API, maparea fiecărei gestiuni la un depozit KM0, confirmarea GTIN ca identificator și decizia privind sistemul care deține soldul. Comparația cu extrasul furnizat de operator are audit și păstrează soldul canonic.
- Furnizorii au nevoie de fișiere reale, contracte de transport, formate și credențiale de integrare. Stagingul și aplicarea ofertelor confirmate funcționează pe contractul existent.
- Plățile, facturarea, rambursările și retururile contabile cer integrare și reguli de reconciliere. Registrul intern folosește referințe de business explicite.
- Calendarul orar folosește resursele, orarele și regulile înregistrate în atelier. Pentru automatizarea duratelor standard și derogările de la calificările obligatorii sunt necesare reguli aprobate. Analiza digitală are nevoie de acces la proprietatea de analytics și de definițiile indicatorilor.
- Autentificarea prin email a personalului non-admin, suspendarea conturilor din UI și permisiunile pentru integrarea externă cer politica de acces aprobată.
- Stocarea documentelor și certificărilor private are acces autorizat și upload în S3. Politicile de retenție și importurile automate de la producători depind de acordurile reale.

Vezi [matricea API](api-capability-matrix.md) și [registrul dependențelor](backend-gap-register.md).

## Adventure Hub · EST-92

The Adventure Hub registers are wired to the NestJS API and the existing KM0 navigation under Experiență digitală. Migration and seed were applied to local `km0_demo_local`. The verification inventory and limitations are recorded in [Adventure Hub workspaces](../adventure-hub/km0-workspaces.md) and [remaining work](../adventure-hub/remaining-work.md). Browser verification and run results are recorded in the [Adventure Hub implementation report](../adventure-hub/implementation-report.md).

### Studio editorial

Ghidul ATV este persistent în PostgreSQL și poate fi deschis în registrul Articole & Ghiduri și previzualizat prin rendererul WEB. Verificările locale, capturile și dependențele rămase sunt în [ghidul de autorare](../adventure-hub/editorial-authoring-guide.md).

### Equipment Review și exemplul de traseu

În Chromium am deschis editorul și previzualizarea autentificată pentru ATV, Maverick, Transalpina, Parâng, Shoei și Galed. Pe Shoei am verificat selectorul de specificații și istoricul adresei. Pe o ciornă separată am verificat crearea din șablon, editarea, reordonarea, salvarea, reîncărcarea, previzualizarea și arhivarea. API-ul privat răspunde cu 401 fără autentificare. Testul în tranzacție anulată verifică trimiterea, publicarea, păstrarea reviziei publice, redenumirea și protecția importului. WEB a fost verificat la 1920, 1440, 1024, 768 și 390 px pentru cele două analize și Parâng. Galerie, mărimi, cinci legături de produs, legături inverse, harta ilustrativă și profilul sincronizat au fost probate. Vezi [exemple și capturi](../adventure-hub/editorial-authoring-guide.md#analiză-echipament).
