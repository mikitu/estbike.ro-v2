# Descoperirea destinațiilor Adventure Hub · referință aprobată

[Macheta originală, 1199 × 1312 px](reference.png) stabilește compoziția indexului public. Randarea folosește fișele, relațiile, atributele și totalurile canonice din Adventure Hub.

| Zonă | Compoziție și comportament |
| --- | --- |
| Hero | Antet global, breadcrumb, panoramă cinematică a unui peisaj și gradient natural sub titlul condensat. Ilustrația EST BIKE `vehicle-discovery-hero.webp` prezintă o vale montană, cu motociclistul în plan secund. |
| Universuri | Șase butoane compacte, cu pictogramă și etichetă, pe cărbune. Selecția folosește un contur roșu și o tentă discretă. Universurile rămân în navigare, cu stare accesibilă. |
| Filtre | Căutare și selectoare de regiune, activitate și sezon într-un rând orizontal. La îngustare, câmpurile suplimentare intră într-un panou accesibil. Sunt disponibile filtre din datele actuale, acțiunea de aplicare și resetarea când condițiile sunt active. |
| Rezultate | Numărul din metadatele API, sortarea suportată, comutatorul carduri/listă și acțiunea către Adventure Map cu context. |
| Grilă | Trei coloane pe desktop, două sau trei la lățime intermediară și una pe ecrane mici. Cardurile păstrează fotografia, universurile, numele, geografia, descrierea, totalurile eligibile și legătura canonică. |
| Paginare | Paginatorul comun centrat, compact, cu butoane neutre și pagina curentă în roșu. [Standardul platformei](../pagination.md) |
| Subsol | Subsolul WEB global, cu navigare și stilurile existente. |

Indexul păstrează filtrele, sortarea, pagina și vizualizarea în URL. Când setul se schimbă, pagina revine la 1. Cardul folosește fotografia verificată a destinației. Confirmă drepturile, atribuirea și decupajul din Chromium pe fiecare rând. [Planul și inventarul fotografic](../../adventure-hub/destination-cover-inventory.md)

Inspectează pagina întreagă în Chromium la 1199 px în paralel cu macheta, apoi la 1920, 1440, 1024, 768 și 390 px. Verifică din interfață că paginarea păstrează criteriile și că harta primește universul, activitatea, regiunea și selecția aplicabile. Dimensiunile vizuale și valorile de inventar se verifică separat.

## Previzualizare și acceptare locală

Deschide `/adventure-hub/destinatii` într-o sesiune de dezvoltare WEB conectată la API-ul local. Setează `ESTBIKE_DESTINATION_COVERS_PREVIEW_MANIFEST` la calea absolută a candidatului pentru coperți. Propunerea folosește perechea canonică UUID și slug, cu creditele vizibile sub rezultate. Numărul de rezultate și totalurile cardurilor provin din PostgreSQL. Persistența coperților urmează aprobării proprietarului.

| Verificare | Rezultat |
| --- | --- |
| Comparație la 1199 px | Hero panoramic, șase universuri fără fotografii, filtre orizontale, bară de rezultate, grilă de trei coloane și navigator centrat. Decupajul hero și lățimea primei file au fost corectate după comparație. |
| Date și fotografii | Registrul local are 18 destinații publicate în trei pagini. Cele 18 coperți documentare din candidat corespund locurilor din registru. Numerele de trasee, experiențe și fotografii din galerie sunt calculate din relații publice. Denumirile, imaginile și totalurile din machetă sunt ilustrative. |
| Chromium | Capturi integrale la 1199, 1920, 1440, 1024, 768 și 390 px. Nicio derulare orizontală și nicio imagine vizibilă neîncărcată. Grila folosește trei, două sau o coloană, în funcție de lățime. |
| Interacțiuni | Verificate rezultatele fără potriviri, pe o singură pagină și pe mai multe pagini, căutarea, regiunea, activitatea, sortarea, alternarea carduri/listă, URL-ul, revenirea din fișă și filtrele păstrate pe Adventure Map. |
| Standardul de paginare | Verificat în index, în cataloage WEB și în registre KM0. Cazul Ride Together este documentat în [audit](../pagination-audit.md). |
| PostgreSQL și KM0 | API-ul verifică eligibilitatea relațiilor și a galeriei, valorile oferite de filtre și ordinea. Suita API include un caz cu 61 de destinații și verifică filtrarea sezonieră cu date persistate izolat. KM0 arată lipsa copertei și cere o fotografie cu drepturi pentru prima publicare. |
