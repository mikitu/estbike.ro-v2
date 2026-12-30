# Contractele API ale catalogului KM0

Rutele existente de produs, variante și publicare rămân compatibile. Noile rute sunt sub `/v1/staff/catalogue`, folosesc sesiunea personalului și returnează erorile standard. OpenAPI și clientul generat sunt sursele pentru semnături.

| Rută | Contract | Permisiuni |
| --- | --- | --- |
| `GET /products` | Un rând pe produs canonic. Proiecție cu fotografie, marcă, categorie, cod, SKU-uri, preț minim/maxim pe monedă, stoc și indicatori de bază. Total exact și paginare offset. | `products.read`. Prețuri cu `pricing.read`. Sold fizic din depozitele accesibile cu `inventory.read` și `locations.read`. |
| `GET /variants` | Un rând pe variantă. SKU, GTIN, MPN, mărime, culoare, fotografie specifică unde există, produs părinte, preț, sold și mapări autorizate. Parametrul `productId` restrânge la produs. | Aceleași granturi ca la produse. |
| `GET /summary` | Agregatele existente pentru catalogul operațional și numărul de produse demo. Obiectul `visible` adaugă totalurile pentru produse, publicate, ciorne, variante și variante fără GTIN din catalogul vizibil. | `products.read`. |
| `PATCH /variants/{id}/identity` | GTIN și MPN editate pe UUID-ul variantei. Primește versiunea părintelui, actualizează versiunea și scrie audit. Valoarea GTIN rămâne șir. | `products.manage`. |
| `POST /variants/{id}/suppliers` | Asociază explicit un furnizor și identificatorii săi opționali la un UUID canonic. Verifică versiunea, unicitatea în scopul furnizorului și auditul. | `products.read` și `suppliers.manage`. |
| `POST /export` | CSV UTF-8 pentru pagina filtrată sau selecția explicită, maximum 100. Identificatorii își păstrează cifrele. Valorile care ar putea deveni formule sunt neutralizate. | `products.read` și `catalogue.export`. |
| `POST /bulk-preview`, `POST /bulk` | Până la 100 de produse părinte cu versiune. Verifică impactul și emite previzualizare privată de 10 minute. Confirmă atomic, cu audit și reluare idempotentă cu același ID. | `products.read`, `catalogue.bulk` și `products.manage` sau `products.publish` după operațiune. |
| `GET /bulk` | Istoricul cronologic al operațiunilor confirmate de operatorul curent. | `products.read` și `catalogue.bulk`. |
| `GET/POST /views` | Configurație privată de vizualizare, cu revizie. Se păstrează filtrele structurate, coloanele, ordinea, dimensiunea paginii și opțiunea implicită. | `products.read`. |
| `GET /smartbill`, `POST /smartbill/variants/{id}/verify` | Stare de configurare și verificare individuală în nomenclatorul V3. Persistă rezultatul, referința și momentul verificării pentru variantă și companie. | Consultarea stării folosește `products.read`. Verificarea cere și `catalogue.smartbill.verify`. |

## Identitate, căutare și filtrare

GTIN-8, GTIN-12, GTIN-13 și GTIN-14 sunt validate prin cifra de control GS1. Codul se păstrează exact cum a fost introdus. Reprezentarea completată la 14 cifre servește exclusiv comparației și unicității. Căutarea după un GTIN valid deja atribuit acordă prioritate variantei canonice exacte. În rest se caută după nume, slug, cod produs, SKU, MPN și referințe de furnizor autorizate. Referințele furnizorilor sunt distincte de GTIN și SKU-ul intern, iar o asociere poate avea ambele câmpuri ale furnizorului necompletate. [Format GTIN GS1](https://support.gs1.org/support/solutions/articles/43000734355-what-is-the-required-format-of-gtin-in-gs1-edi-standards-)

Filtrele folosesc categorie directă sau descendenți la cerere, marcă, univers, furnizor, sold fizic pozitiv/zero/necunoscut, stare de publicare, scop operațional/demo, prezența GTIN și verificări de calitate. Sortarea este globală după nume, cod, marcă, categorie și stare. Totalul și pagina provin din aceeași interogare. Datele asociate mai grele se citesc pentru proiecția paginii. Un sold fizic necunoscut înseamnă că API-ul nu are poziții autorizate pe acel articol. Disponibilul de promis clientului, rezervările și stocul furnizorilor au semnificații separate.

`scope=all` aplică filtrul de stare la toate produsele vizibile în mediul curent. Pentru clienții existenți, filtrarea după stare fără un scop explicit rămâne operațională. Datele demo sunt incluse numai în mediile în care sunt activate.

## SmartBill

OpenAPI SmartBill V3 documentează nomenclatorul `GET /v3/companies/{cif}/products?code=…`. Parametrul `code` este codul intern, iar `id` este referința externă. Pentru EST BIKE, verificarea se activează numai când responsabilul integrării confirmă că nomenclatorul folosește exact GTIN ca `code`. Configurarea se face exclusiv în runtime cu `SMARTBILL_CATALOGUE_CODE_IS_GTIN=true`, CIF-ul companiei și tokenul V3. Verificarea este o citire țintită, cu timeout, fără urmarea URL-urilor de paginare sau de redirect. Confirmă o asociere de nomenclator. Sincronizarea stocului, mutațiile externe și autoritatea contabilă rămân în ADR-0011. [OpenAPI SmartBill](https://apidev.smartbill.ro/smartbill-api-spec.yaml)

## Operațiuni și audit

Execuția în masă presupune aceeași selecție explicită, același payload și aceeași versiune ca la previzualizare. Într-o singură tranzacție sunt blocate produsele, sunt validate regulile și se înregistrează operațiunea. Sunt disponibile categoria, marca, universurile, publicarea și retragerea. Publicarea reutilizează fluxul individual și nu include date demo. La schimbarea categoriei, specificațiile rămân asociate. Arhivarea, politica de modificare a prețurilor în masă și operațiunile pe toate rezultatele necesită decizii și contracte distincte.

## Conversia demo

`GET /products?scope=demo` acceptă și filtrele de publicare. Câmpurile `demoCategory` și `demoBrand` indică necesitatea înlocuirilor. Lista staff de mărci include `isDemo`.

`POST /bulk-preview` și `POST /bulk` acceptă `change.type=convertDemo` cu `categoryId` și `brandId` pentru referințele demo. Sunt necesare `products.read`, `products.manage` și `catalogue.bulk`. Orice produs real, versiune expirată, referință demo nerezolvată, sold înregistrat sau istoric de preț blochează întreaga selecție. Confirmarea păstrează SKU-urile și istoricul publicării, dezactivează publicarea și elimină valorile demo din produs și variante.

## EST-181 · Mărci și categorii demo

Conversia unei singure fișe necesită sesiune staff, acces la date demo, `products.read` și `products.manage`. Ambele cereri PATCH cer `confirm: true` și întorc ID-ul neschimbat.

- `/v1/staff/product-brands/{id}/convert-demo` verifică `expectedVersion` și incrementează versiunea mărcii.
- `/v1/staff/categories/{id}/convert-demo` verifică `expectedName` și `expectedParentId` (null la rădăcină). Toți strămoșii trebuie să fie reali.

O confirmare repetată, o revizie neactuală sau o dependență demo întorc 409. Auditul se scrie în aceeași tranzacție. Conversia nu modifică produsele, subcategoriile sau starea de publicare.
