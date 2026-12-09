# Fișa de produs KM0

Ruta `/operatiuni/produse/{id}` deschide fișa canonică. Parametrul `tab` identifică secțiunea și permite accesul direct. Numele produsului, fotografia, codul și cele două informații despre publicare și proveniență se afișează în shell-ul existent.

| Secțiune | Operații și sursă |
|---|---|
| Prezentare generală | Centrul de comandă cu galerie, date de bază, prețuri, stoc, publicare și acțiuni rapide. Identitatea se editează în sertar. [Centrul de comandă și navigarea](product-command-centre.md) |
| Imagini și media | Galerie filtrabilă, imagine principală confirmată, ordonare, roluri și culori, încărcare cu progres, înlocuire cu păstrarea metadatelor și eliminarea asocierilor. |
| Specificații și atribute | Tabel de specificații cu editare în sertar, ordine, vizibilitate și previzualizare. Atributele reutilizabile au autocomplete, iar Tip, Material și Utilizare pot fi legate de filtrele magazinului. Atributele de filtrare se editează în identitate, iar dimensiunile variantelor în SKU. Registrul categoriei arată valorile folosite. |
| Variante SKU | Rezumat, opțiuni, matrice și listă filtrabilă. Sertarele acoperă detaliile SKU, mărimile, culorile comerciale, filtrele și crearea selectivă a variantelor pe ciornă. |
| Prețuri și promoții | Prețul de bază importat, diferențele calculate de API, tabel filtrabil în RON sau EUR, editare individuală cu verificarea ultimei înregistrări și istoric pe SKU cu operator. |
| Stocuri și locații | Rezumat al soldurilor fizice autorizate, distribuție pe depozite, filtre și istoric pe SKU. Ajustările se confirmă din fișă și intră în registrul de mișcări. Stocul demo și cantitatea importată din magazin au etichete explicite. |
| Compatibilitate | Clasificare pe produs și registru paginat cu indicatori, căutare și filtre. Regulile leagă varianta canonică de vehicul de produs sau SKU, cu dovadă, condiții și istoric. [Motorul de compatibilitate](compatibility-engine.md) |
| Produse asociate | Două grupuri de carduri cu fotografie și preț curent, selector paginat, ordonare prin tragere sau tastatură, eliminare și previzualizare. [Produse asociate](product-relationships.md) |
| Recenzii și întrebări | Agregat demonstrativ separat de exemplele importate, căutare, filtru de rating, detalii și previzualizare demonstrativă. [Recenzii și întrebări](customer-feedback.md) |
| SEO și publicare | Titlu, descriere și distribuire cu valori automate sau personalizate, URL și canonical, previzualizări, publicare și retragere cu istoric. [SEO și publicare](product-seo-publishing.md) |
| Istoric | Cronologie și listă, căutare, filtre și detalii pentru extrasul de până la 100 de evenimente furnizate de API. [Istoric și audit](product-audit.md) |

## Contract și concurență

KM0 autentifică operatorul pe server. Citește `GET /v1/staff/products/{id}` și `GET /v1/staff/products/{id}/workspace`. Editorul verifică egalitatea reviziilor. `PATCH /v1/staff/products/{id}/workspace` acceptă o singură secțiune și `expectedVersion`. API-ul validează, blochează rândul produsului și scrie modificarea și auditul în aceeași tranzacție. Un conflict întoarce HTTP 409 și păstrează editarea în formular. Salvarea nu schimbă slugul și nu regenerează SKU-uri.

`GET /v1/staff/products/{id}/choices` limitează rezultatele și întoarce cardurile produselor. Pentru un produs provenit din magazinul demo se folosesc cheile sursă originale. Proiecția paginii publice aplică editările și furnizează cardurile recomandate în ordinea salvată. Istoricul personal de navigare rămâne responsabilitatea magazinului.

`PATCH /v1/staff/products/{id}/colour-components` asociază una sau mai multe culori de filtrare unei opțiuni comerciale. Cheia comercială este folosită și pentru imagine și mărimi. Filtrarea identifică produsul o singură dată, indiferent câte variante SKU conțin culoarea.

Vezi [stocarea și importul fotografiilor](product-media-management.md), [verificarea datelor Airoh](product-data-parity.md) și [funcțiile încă indisponibile](backend-gap-register.md).


Antetul comun al celor unsprezece taburi folosește fotografia principală confirmată din galeria produsului. [Componente KM0](component-library.md)
