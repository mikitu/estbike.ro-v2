# Audit de consistență UI KM0

Registrul acoperă componentele și rutele operaționale existente. Corecțiile comune sunt în [sistemul de design](design-system.md) și [biblioteca de componente](component-library.md).

| Modul | Rută | Componentă inspectată | Abatere | Corecție | Prioritate | Stare |
| --- | --- | --- | --- | --- | --- | --- |
| Catalog produse | `/operatiuni/produse` | Workspace-ul de catalog, filtre, tabel configurabil și selecție | Registru simplu cu vizibilitate limitată asupra variantelor | Antet și indicatori comuni, șase spații, filtru lateral/sertar, imagini existente și proiecții paginate | P1 | Aplicată |
| Fișa produsului | `/operatiuni/produse/:id` | Media, prețuri, stoc, feedback, audit, selector relații și registru compatibilitate | Navigarea avea controale distincte pe taburi | Paginator comun pentru tabel, selector compact pentru relații, limite locale păstrate unde e necesar | P1 | Aplicată |
| Categorii și atribute | `/operatiuni/categorii` | Arbore, bibliotecă și produse ale categoriei | Panourile își preluau înălțimea reciproc. Listele eligibile nu ofereau dimensiunea paginii | Aliniere la început și paginator comun unde există paginare | P1 | Aplicată |
| Mărci de produse | `/operatiuni/marci-produse` | Panou de mărci, logo, portofoliu | Panourile se puteau întinde. Paginarea portofoliului folosea stilul vechi | Layout comun și paginator compact sau standard după context | P1 | Aplicată pentru layout și paginator |
| Compatibilitate globală | `/operatiuni/compatibilitate?view=vehicule` | Explorer, navigator produse, selector vehicul | Dropdown îngust, titlu tehnic, aplicare manuală redundantă și verdict sub listă | Picker cu căutare și paginare compactă, etichetă lizibilă, actualizare automată, selecție și verdict deasupra listei | P1 | Aplicată, limitele API sunt documentate |
| Furnizori | `/operatiuni/furnizori` | Director, surse și loturi | Directorul putea prelua înălțimea detaliilor, iar controalele de pagină erau greu de scanat | Layout comun și paginator compact pentru director | P2 | Aplicată pentru layout și paginator |
| Importuri cataloage | `/operatiuni/importuri` | Registru de loturi și filtru de stare | Paginare prin legături text și dimensiune fixă | Paginator comun și dimensiune din URL unde contractul permite | P2 | Aplicată |
| Stocuri | `/operatiuni/stocuri`, `/operatiuni/miscari` | Registrul fizic, locații, filtre și acțiuni pe SKU | Selector izolat și acces dificil la detalii și mișcări | Centru comun cu rezumat de depozit, cinci spații de lucru, filtre automate, paginare standard, acțiuni compacte și sertare reutilizate | P1 | Aplicată pentru operațiunile oferite de API |
| Prețuri | `/operatiuni/preturi` | Registrul prețuri și marje | Navigare și acțiuni cu dimensiuni diferite | Antet, tabel, câmpuri și paginator prin componentele comune | P2 | Aplicată în componentele comune |
| Showroom | `/operatiuni/producatori`, `/operatiuni/vehicule`, `/operatiuni/variante`, `/operatiuni/listari`, `/operatiuni/oem`, `/operatiuni/documente` | Șase registre și fișa modelului | Densitate, filtre și paginare diferite între registre | Grilă comună, căutare pe server, acțiuni directe, paginare standard și o singură vedere contextuală a configurațiilor | P1 | Aplicată și verificată în Chromium |
| Operațiuni comerciale | `/operatiuni/solicitari`, `/operatiuni/clienti` | Registrul solicitărilor și CRM | Paginare neuniformă și acțiuni cu stiluri locale în detalii | Registrele folosesc paginarea comună și filtre automate. Responsabilul se caută în selectorul partajat | P2 | Aplicată în componentele comune |
| Service și workshop | `/operatiuni/service`, `/operatiuni/programari` | Listele de solicitări și programări | Paginare veche și stare locală în liste și detalii | Paginator standard, căutare și filtre automate, grilă comună în solicitări, ordine, devize, piese și istoric. Calendarele păstrează navigarea pe perioade | P2 | Aplicată |

## Verificarea standardului v1.0

[Standardul KM0](../design/km0-ui-standards.md) fixează dimensiunile la sursă. Paginatorul standard are 12 px padding sus și jos. Când este în card, are și 16 px lateral. Selectorii compacti folosesc spațierea panoului lor. Tabelele, formularele și filtrele comune aplică aceleași tokenuri în toate secțiunile.

În Chromium, configurațiile V-Strom 800DE au fost verificate la 1920, 1600, 1440, 1280, 1024 și 390 px. Interfața a păstrat paddingul workspace-ului la 32, 24 sau 16 px după lățime și a derulat tabelul în regiunea proprie. S-au verificat căutarea după culoare, revenirea din listarea comercială cu filtrul păstrat, resetarea, trecerea la 10 rezultate pe pagină, pagina a doua, selecția Suzuki și deschiderea formularului de configurare. Testele de interacțiune au folosit datele din API-ul local și au rămas în fluxuri de citire.

Verificarea de randare a inclus cele șase registre Showroom, Catalog produse, Stocuri și locații, Solicitări service, Promoții și campanii, Categorii și atribute, Furnizori, Prețuri și marje, Comenzi și Clienți / CRM. Limitele evaluatorului intern și ale căutării după identificatori sunt în [registrul backend](backend-gap-register.md).

### Studio editorial · EST-92

Grupurile și elementele din checklist se extind în editorul de blocuri. Titlurile permit tragerea în interiorul listei. Săgețile oferă aceeași operație din tastatură. Referințele folosesc căutarea paginată existentă. Ciorne separate au verificat salvarea, reordonarea și preview-ul pentru pregătire, poveste și cumpărare.

## EST-92 · Studio editorial

Selectoarele comune afișează numele, regiunea și verificarea traseului. Colecția se ordonează prin tragere sau butoane accesibile. Câmpurile noi folosesc formularul existent și previzualizarea comună WEB. Verificarea pe ciornă și limitele datelor sunt în [raport](../adventure-hub/collections-acceptance.md). Rămâne de extins verificarea manuală a tuturor stărilor de eroare și a navigării exclusiv din tastatură în KM0.

### EST-92 · Carduri de echipament

Selectorul de categorii folosește căutarea existentă și legătură directă. Caracteristicile se filtrează după categorie, cu căutare și paginare. În Chromium am verificat reordonarea, salvarea unei ciorne Moto, reîncărcarea, previzualizarea și arhivarea. [Raport](../adventure-hub/snow-marine-acceptance.md).

EST-168 · Dashboard Adventure Hub. Filtru și opt indicatori sincronizați, cinci panouri, verificare Chromium 390–2116 px. Primele două sesiuni locale nu au copertă. Aprobarea vizuală este în așteptare.

EST-169 · [Fișa de experiență](../design/km0/experiente/README.md) folosește antet comun, 11 secțiuni, galerie, navigare internă și previzualizare WEB. Verificarea responsive include lățimi de 390, 768, 1024, 1280, 1440 și 1920 px. Acceptarea vizuală de către proprietar rămâne deschisă.

EST-171 și EST-172 · [Verificare și publicare](../design/km0/verificare-publicare/README.md), articole, sfaturi, destinații, trasee, experiențe, solicitări și organizatori. Verificări Chromium la 320, 390, 768, 1024, 1280, 1440 și 1660 px. Filtre pliabile și rânduri cu etichete pe telefon. Indicatorii păstrează universul și pornesc de la prima pagină.

### EST-178 · Showroom

Meniul folosește aceleași linkuri cu căutare, permisiune și stare activă ca registrul general. Scutere are prioritate la evidențiere față de Moto. În Documente, sursa externă și descărcarea privată sunt accesibile simultan. Verificat în Chromium la 1920, 1440, 1280 și 390 px.

EST-178 · Selectorul Tip vehicul refolosește componenta Drop. Verificat în Chromium la 1920, 1440, 1280 și 390 px, inclusiv navigarea între tipuri și paginarea.

## EST-180 · Alegeri disponibile în registre

Opțiunile afișează totalul între paranteze. O valoare cu zero rezultate este dezactivată. Eliminarea filtrului rămâne accesibilă. Sortarea, paginarea și selectoarele din formularele de editare își păstrează rolul. În Chromium la 1920, 1440, 1280 și 390 px, lista de discipline pentru MOTO și Honda a afișat Sport (4), Clasic (0) și Copii (0), ultimele două dezactivate. Selectarea datelor reale a schimbat totalul disciplinelor de la 42 la 35 și a păstrat selecția Sport. Au fost verificate și căutarea fără rezultate, schimbarea de pe pagina a doua și listele ATV, SSV și Scutere.
