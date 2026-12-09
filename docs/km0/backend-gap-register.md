# Registrul dependențelor de backend

Contractele propuse sunt puncte de discuție pentru sesiunea API. Nu sunt folosite de KM0 și nu reprezintă rute implementate.

| Prioritate | Cerință și ecran | Capabilitate lipsă | Contract propus | Dependențe și soluție curentă |
|---|---|---|---|---|
| P0 | Activare externă pentru `km0.estbike.ro` | Configurarea instanțelor și validarea trimiterii SMTP în mediul țintă | Contractul codului prin email, rolul admin și sesiunile revocabile sunt implementate | [Configurarea Vercel și AWS](authentication.md). Livrarea locală a fost testată în Mailpit. |
| P1 | Solicitări și lead-uri | Director operatori eligibili, filtre după alocare, pipeline, note și oferte | Listă paginată operatori eligibili, filtre de alocare, comenzi versionate pe stările aprobate și endpoint dedicat ofertelor | Roluri, date de locație și politici comerciale. Alocare prin UUID și istoric disponibil. |
| P1 | Service | Acces pe locație, agendă, capacitate, ordine de lucru, devize și istoric | Liste autorizate pe locații, calendar pe interval, entități versionate pentru lucrări și devize | Locații, echipă și reguli de programare. Momentan doar cereri și confirmare. |
| P1 | Centrul de import | Versiuni de comparație, publicare și rollback | Liste paginabile după sursă/status, detaliu cu rezumat, snapshot anterior, acțiuni auditate de publicare și revenire | Proprietatea câmpurilor, maparea produselor și politica de publicare. Directoare căutabile pentru furnizori, surse și loturi. Revizuire CSV disponibilă. |
| P1 | Showroom și catalog | Editare showroom, retragere din publicare, mărci/atribute, documente și listări independente | Fișe și comenzi versionate, filtre pe identificatori canonici, asocieri cu media, producători și categorii | Schema de publicare și media. Există creare, listare, SKU/variante și publicare. Produsele au căutare și filtre server-side și editare versionată. |
| P1 | CRM și workshop | Profil client consolidat, vehicule deținute, istoric și consimțăminte | Relații autorizate client–vehicul–solicitare, secțiuni paginate și entități editabile | Politică de acces la date private și identitate client. Fișă contact disponibilă. |
| P1 | Stoc, preț și compatibilitate | Transferuri, rezervări și simularea regulilor de preț | Liste paginate pentru registre, mișcări și validare/previzualizare pe API; operațiuni tranzacționale cu referință | Autoritate SmartBill și curs, audit și reguli comerciale. Există registre pentru mișcări, solduri, reguli, cursuri și dovezi de compatibilitate. |
| P1 | Comenzi, retururi și promoții | Modele, plăți, livrare, facturi și flux de retur | Liste și fișe autorizate, comenzi de stare auditate, surse verificate ale stărilor de plată/livrare | Furnizori externi, stoc, date comerciale și decizii. |
| P1 | CMS, Adventure, Ride Together, Club, Kit și media | Editare, moderare, publicare, media, reguli Kit și registru loialitate | Resurse structurate cu versiuni, permisiuni, stări de publicare, upload autorizat și referințe canonice | Object storage, politici editoriale, recompense și privacy. |
| P2 | Audit, activitate, notificări și integrații | Rute de vizibilitate, jobs, stare integrare și jurnal de audit | Fluxuri paginate și filtrate, fără secrete; alerte de job și reluare cu chei stabile | Modele de evenimente, dead-letter, configurarea providerilor și permisiuni. |
| P2 | Utilizatori, roluri și locații | Listă staff, roluri/granturi, revocare administrativă și paginare locații | Directoare cu scope, acțiuni privilegiate auditate, API de sesiuni active | Emitere sesiuni și politica de roluri. Locațiile au listă plafonată și creare. |
| P2 | Rapoarte și căutare | Indicatori operaționali suplimentari, căutare pe entități și sarcini | Rate și agregări definite în domeniu, căutare paginată cu rezultate restrânse de permisiuni | Modele de joburi, CRM/commerce, semantica metricilor. Dashboard-ul include cele două totaluri disponibile. |

Inventarul din KM0 și cerințele editoriale care deblochează scrierile sunt descrise în [Website și CMS](website-content.md).

## Dependențe rămase în fișa produsului

| Domeniu | Acoperire actuală | Dependență pentru extindere |
|---|---|---|
| Publicare și SEO | Publicare și retragere versionate, slug stabil după publicare, metadate automate și personalizate, imagine socială, preferință de indexare și istoric | Programare, arhivare, redirecturi, canonical personalizat, șabloane globale, Search Console, sitemap bazat pe vizibilitate și consumul metadatelor în WEB. [Contract](product-seo-publishing.md) |
| Specificații | Definiții reutilizabile, autocomplete, vizibilitate publică, ordine și valori de filtrare care pot fi legate de Tip, Material și Utilizare | Dicționar de definiții tipizate pe categorie cu unități, enumerații, obligativitate, vizibilitate și proveniență. |
| Media | S3 privat, upload, asociere cu produsul și culoarea, galerie, banner și audit | Migrarea coordonată a originalelor, asociere la un singur SKU, înlocuire atomică și politică de retenție pentru eliminarea fizică a obiectelor finale orfane. |
| Variante și prețuri | Creare atomică pentru variante selectate pe ciornă, coduri SKU explicite, redenumire pentru mărime și culoare, preț și istoric | Regulă aprobată pentru generarea SKU, definiții explicite pentru dimensiuni pe categorie, EAN/GTIN și cod producător structurate, stare activ/inactiv, retragere cu păstrarea referințelor, asocieri furnizor, operații comerciale în lot, promoții cu perioadă și politici de acces la cost și marjă. |
| Stoc și compatibilitate | Sold fizic pe locație, ajustări și evaluări cu dovezi | Rezervat, disponibil fizic net, în tranzit, transfer/reconciliere și SmartBill. Compatibilitatea are clasificare pe produs, reguli comune, excepții SKU și istoric. Rămân clasificarea implicită pe categorie, grupurile de variante și intervalele de ani, condițiile structurate, documentele și tipurile de dovadă, produsele obligatorii pentru montaj, revizuirea și aprobarea separată, operațiunile în masă, importul cu staging și prezentarea publică explicită a clasificării și condițiilor. |
| Clienți și audit | Agregate demo și extras de audit al produsului cu acțiune, nume operator și dată | Recenzii și întrebări reale cu achiziție verificată, moderare, răspunsuri oficiale, distribuție, media clienților, audit de feedback și export autorizat. [Recenzii și întrebări](customer-feedback.md) |

## Prețul produsului și promoțiile

| Capacitate | Stare în API |
|---|---|
| Bază comercială, moștenire și override | Baza din import este disponibilă la citire. Catalogul are registru pe SKU, fără bază operațională editabilă, contract de moștenire și resetare. |
| Operații în lot și calcule | Scriere individuală cu verificarea ultimei revizii per monedă. Diferențele față de baza în aceeași monedă sunt calculate în API. Loturile atomice, simularea, costul net, marja și adaosul aplicat produsului au nevoie de contracte. |
| Cost, curs și TVA | Costurile de import și cursurile sunt în registre separate. Fișa nu are cost de achiziție asociat, curs de conversie aplicat, categorie/rata TVA sau convenție de includere. Registrul de curs afișează sursele efectiv configurate. |
| Promoții | Prețul de referință există pe înregistrarea SKU. Programarea, sfera, activarea, expirarea și prețul anterior eligibil necesită un model de promoții. |
| Istoric | Actualizările SKU au sumă, monedă, referință, autor și dată. Istoricul bazei, motivul și legăturile cu importurile sau promoțiile nu sunt disponibile. |

## Inventarul produsului

| Capacitate | Stare în API |
|---|---|
| Stoc fizic | Solduri autorizate, totaluri, depozite, ajustări și istoric cu operator. API-ul diferențiază soldul zero de lipsa unei poziții. |
| Disponibil comercial, rezervat, blocat și stoc în tranzit | Câmpurile, regulile de eligibilitate și pragurile de stoc redus necesită modelul de alocare și recepție. |
| Transfer și reconciliere | Mutarea tranzacțională între depozite, inventarierea și reconcilierea necesită operații dedicate. |
| Furnizori | Există importuri de furnizor. Lipsește legătura aprobată ofertă–SKU, inclusiv prospețimea, termenul și prevenirea dublei numărări. |
| SmartBill | Mapările de produse și locații, statusul și istoricul sincronizărilor, reconcilierea și autoritatea soldurilor așteaptă decizia din ADR-0011. |

Pentru atribute rămân deschise schemele tipizate pe categorie cu unități și valori aprobate, regulile de completitudine obligatorie, includerea individuală în filtre și rolul de evidențiere comercială. Panoul categoriei arată utilizarea observată, iar diferențele istorice între valori sunt păstrate până la modelarea explicită. Migrarea 015 păstrează ordinea salvată și adaugă vizibilitatea. Ventilație exista în instantaneul original Airoh și lipsea din lista salvată ulterior în KM0. Valoarea originală a fost restaurată prin API în baza demo locală.

Accesoriile obligatorii, asocierea recomandărilor pe SKU și proiecția publică a recomandărilor pentru produse canonice au nevoie de contracte suplimentare. [Produse asociate](product-relationships.md)

Auditul produsului are nevoie de ID-uri de eveniment, ID-uri și tipuri de actori, sursă, referințe către entitățile afectate, diferențe autorizate, corelare cu operațiuni, paginare și agregare pe server. Exportul, snapshoturile și registrul global rămân dependențe de platformă. [Istoric și audit](product-audit.md)

Centrul de comandă depinde de un model de completitudine pe categorie, de statistici de produs autorizate, de totalul auditului, de promoții active și de stoc disponibil net. Panourile curente folosesc valorile existente în contract. [Sursele centrului de comandă](product-command-centre.md)

## Taxonomia catalogului

Pentru categorii lipsesc totalurile exacte pe nod și ramură, mutarea, vizibilitatea, universurile și arhivarea. Pentru atribute lipsesc administrarea globală a definițiilor și a valorilor permise, asocierile directe și moștenite pe categorie, regulile de utilizare, evaluarea impactului asupra publicării, istoricul taxonomiei și legătura cu mapările furnizorilor. [Contracte și comportament actual](catalogue-taxonomy.md)

## Mărci de produse

Lipsesc totaluri exacte pe marcă și distribuția pe universuri, logo-uri S3 atașate mărcii, site oficial, aliasuri, mapări explicite de furnizor, arhivare, reunire cu validarea dependențelor, configurația SEO, vizibilitatea publică și auditul consultabil al mărcii. [Contracte și comportament actual](product-brands.md)

## Centrul global de compatibilitate

Lipsesc căutarea globală și totalurile de reguli active, căutarea inversă vehicul–produse, verdictul efectiv pentru operatori, solicitările și conflictele cu rezolvare și atribuiri, importul tehnic etapizat, documentele și cerințele structurate pe reguli și căutarea prin resolver EAN/GTIN, MPN și cod de furnizor. [Contractele utilizate](global-compatibility-centre.md)

## Supplier Hub

Rămân conturile comerciale, relațiile furnizor–marcă, conexiunile multiple, secretele write-only, testarea în backend, sursele configurabile, stocarea privată, catalogul persistent de oferte, mapările și resolverul de identitate, filtrul exact de loturi după furnizor sau sursă, condițiile comerciale structurate, joburile, arhivarea și auditul consultabil. [Contracte și candidați](supplier-hub.md)

## Explorer vehicule KM0

| Capabilitate lipsă | Efect în KM0 |
| --- | --- |
| Evaluarea efectivă autorizată a perechii pentru produse în ciornă sau vehicule nepublicate | Explorer consumă evaluatorul public existent pentru perechea canonică. Regulile și dovezile interne se pot consulta în registrul de produs. |
| Fotografie, univers și câmpuri structurale în opțiunile canonice pentru variantă vehicul | Selectorul folosește eticheta API, marca/modelul plus informațiile secundare disponibile și pictograma neutră. Selectarea păstrează ID-ul canonic. |
| Căutare autorizată declarată pentru EAN/GTIN, MPN și referință de furnizor în căutarea curentă a catalogului | Explorer oferă căutarea după nume, cod de produs și SKU. Identificatorii suplimentari depind de contractul de căutare din API. |

## Centrul global de inventar

| Ordine | Contract necesar | Efect |
| --- | --- | --- |
| P1 | Inventar paginat cu filtre autorizate pentru depozite, stare, categorie, marcă, univers, EAN/GTIN, MPN și furnizor. Rânduri cu UUID de produs și variantă, opțiuni, media autorizată, identificatori canonici și metadate. | Căutarea actuală acceptă nume și SKU. Contextul vizual se rezolvă prin catalog și se verifică după UUID-ul variantei. Pentru lipsa EAN se afișează starea explicită. |
| P1 | Agregate pe locații și filtre, cu total, solduri pozitive și zero confirmat. | Centrul calculează situația numai dintr-o listă nefiltrată completă pentru un depozit. Distribuția între depozite și capătul listelor cu număr necunoscut așteaptă date autoritative. |
| P1 | Rezervări, disponibil comercial, stoc în tranzit, deteriorat și în carantină. | Nu se poate calcula disponibilul din soldul fizic. |
| P1 | Transfer, recepție, numărare și reconciliere cu lifecycle auditat, concurență, autorizare și politici de discrepanță. | Ajustarea locală rămâne singura mutație fizică expusă în centru. |
| P1 | Decizie de inventar contabil și fizic, adaptor SmartBill, mapare per GTIN și depozit, status, joburi, retry și reconciliere. | Starea externă și istoricul sincronizării sunt indisponibile. |
| P2 | Editarea/arhivarea locației și verificarea dependențelor. | Directorul oferă consultare și creare autorizată. |
| P2 | Alerte configurabile, istoric și valorizare contabilă, export cu grant și câmpuri permise. | Interfața arată solduri zero observate și situația fizică disponibilă pe depozit. |

## Contracte rămase după Managerul catalogului

| Capabilitate | Dependență pentru implementare |
| --- | --- |
| Scor de completitudine și atribute obligatorii pe categorii | Taxonomia existentă expune atribute observate. Este necesară o configurație aprobată a regulilor obligatorii și a excepțiilor de aplicabilitate. Verificările de bază și condiția SKU sunt deja disponibile. |
| Disponibil comercial, în tranzit, rezervări și disponibilitate furnizor | Contractele și politicile de inventar sunt distincte. Filtrele actuale lucrează cu sold fizic local și maparea canonică la furnizor. |
| SmartBill pe date reale, reconciliere și sincronizare de stoc | Compania trebuie să confirme că GTIN este codul de produs și să configureze credențiale V3 autorizate. Verificatorul de nomenclator este implementat. Autoritatea contabilă, sincronizarea și mutațiile externe rămân în ADR-0011. |
| Arhivare, actualizare de preț în masă și selecția tuturor rezultatelor | Reguli explicite de arhivare, preț și suprascriere, plus execuție durabilă pentru operațiuni de amploare. Execuția atomică actuală lucrează cu maximum 100 de produse identificate explicit. |
| Vizualizări de echipă, rapoarte istorice, dimensiuni media dedicate și exporturi de volum mare | Politică de partajare și acces, surse istorice, o proiecție media optimizată și contract de job pentru export integral. |

## Promoții și campanii

| Contract rămas | Efect |
| --- | --- |
| Agregate globale și listare după starea efectivă | Centrul listează stările efective din paginile configurate și marchează totalurile necunoscute. |
| Căutare globală în campanii, coduri și politici, respectiv căutare în CRM și în directoarele de mărci și categorii | Filtrarea campaniilor folosește starea configurată. Selectoarele fără căutare în API permit paginare. |
| Rezolvare completă a etichetelor pentru liste de ID-uri, previzualizare de eligibilitate și lookup contextual produs/marcă | Centrul folosește identificatori canonici și legături contextuale. Eligibilitatea rămâne în API. |
| Utilizări individuale, raport pe cod sau perioadă, export, audit global și diferențe între revizii | Sunt disponibile agregatele pe campanie/partener și evenimentele per campanie. |
| Atașamente pentru aprobări, verificare prealabilă a conflictelor, explicații de marjă și eligibilitate pe linie | KM0 păstrează referința aprobării și afișează verdictul expus de API. |
| Comenzi, plăți, cost, TVA, livrare, retururi, Adventure Club, SmartBill și aprobare comercială | Lansarea comercială, reconcilierea și checkoutul cer integrarea acestor sisteme. |

[Arhitectura motorului](../architecture/promotion-engine.md)
