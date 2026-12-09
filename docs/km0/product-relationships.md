# Produse asociate

Fișa produsului gestionează două grupuri direcționale, Produse similare și Completează-ți echipamentul. API-ul verifică fiecare listă independent. Un produs poate apărea în ambele grupuri, iar asocierea în sens invers se configurează separat. Selectarea propriului produs și dublurile din același grup sunt respinse.

## Selectare și salvare

Selectorul folosește catalogul paginat prin `GET /v1/staff/products/{id}/choices` și `products.read`. Caută după nume, cod sau marcă și filtrează după marcă, categorie, subcategorie, univers, publicare și disponibilitate. Cardurile folosesc ID-ul canonic pentru legătura către fișa produsului, imaginea principală curentă, prețul RON, prețul de referință și disponibilitatea când există.

Confirmarea din selector aplică produsele în editor. Salvarea fișei trimite ambele liste ordonate prin `PATCH /v1/staff/products/{id}/workspace`, secțiunea `relations`. Scrierea cere `products.manage` și versiunea produsului. Mutarea cu mouse-ul, cu săgețile pe mâner sau prin meniul cardului schimbă ordinea grupului. Eliminarea unui card scoate asocierea din grup după salvare. Auditul produsului înregistrează scrierea.

## Previzualizare și vizibilitate

Previzualizarea arată configurația salvată și ordinea nesalvată când diferă. Pagina demonstrativă publică folosește proiecția importată, care poate afișa articole demo cu stare de ciornă în catalogul canonic. Starea de publicare și proveniența demonstrativă sunt afișate separat. Fuziunea cu catalogul de producție necesită o proiecție publică și reguli de eligibilitate pentru recomandări la produsele canonice. Stocul scăzut singur nu ascunde un card.

Accesoriile obligatorii necesită reguli tehnice în motorul de compatibilitate, cu domeniu produs, SKU sau vehicul. Nu există încă o asociere obligatorie editabilă prin API-ul produsului. Build Your Kit poate folosi în viitor aceleași surse de produs și compatibilitate. Produsele vizualizate recent aparțin istoricului magazinului.
