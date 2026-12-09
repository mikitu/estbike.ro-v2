# Categorii și biblioteca de atribute

Ruta `/operatiuni/categorii` afișează arborele și categoria selectată. Parametrul `categoryId` păstrează selecția, `view=produse` deschide produsele, iar `tab=biblioteca` deschide biblioteca. Legătura `?tab=atribute&categoryId=…` din fișa produsului deschide în continuare atributele categoriei. Căutarea după nume, identificator URL sau cale păstrează părinții rezultatelor.

## Categorii și produse

- Arborele folosește identificatorii și relațiile `parentId` din `GET /v1/staff/categories`. Săgețile apar pentru nodurile care au copii în răspuns.
- `POST /v1/staff/categories` creează categorii principale sau cu un părinte existent. NestJS generează identificatorul URL. `PATCH /v1/staff/categories/{id}` redenumește categoria cu `expectedName` și păstrează identificatorul și relațiile. Pentru modificări este necesar `products.manage`, iar pentru consultare `products.read`. Scrierile folosesc auditul comercial existent. API-ul nu expune istoricul categoriei ca registru în această secțiune.
- `GET /v1/staff/products?categoryId=…` filtrează produsele atribuite direct. Încărcarea contorizează maximum cinci pagini de câte 100 de produse. Totalurile din arbore sunt afișate dacă aceste pagini acoperă catalogul. Pentru cataloage mai mari, KM0 citește doar o pagină pentru categoria selectată și afișează «peste 100» când mai există rezultate. Când cererea eșuează, numărul este indisponibil. API-ul nu expune totaluri pe ramuri.
- Produsele se deschid în editorul existent. Lista reutilizează catalogul staff și directorul mărcilor. Imaginea principală nu este inclusă în lista staff a produselor.

## Definiții, utilizare și valori

- Biblioteca citește definițiile de specificații din `GET /v1/staff/products/{id}/attribute-choices`. Produsul de referință selectează catalogul demonstrativ sau operațional și influențează ordinea. Definițiile rămân globale în catalogul respectiv și includ identificatorul canonic și numele. Când ambele cataloage au produse reprezentante se poate comuta între ele. Catalogul operațional are prioritate implicit.
- `GET /v1/staff/product-attributes` returnează valori folosite, grupate pe nivel, cheie și valoare, cu numărul distinct de produse pe valoare. Categoria arată atribute observate în această proiecție, iar biblioteca oferă o vedere separată a valorilor. Totalul de atribute observate este afișat numai când pagina cu valori acoperă toată selecția.
- Editorul produsului păstrează atribuirea valorilor, vizibilitatea specificațiilor și dimensiunile variantelor, conform [ADR-0025](../decisions/0025-product-specification-attributes.md). Salvarea unei specificații noi reutilizează definiția existentă sau creează una prin contractul fișei. Valorile produsului, culorile de filtrare și codurile SKU păstrează contractele existente.

## Contracte rămase

API-ul necesită rute pentru modificarea părintelui cu validare anti-ciclu, vizibilitate, arhivare, universurile categoriei și impactul asupra adreselor. Pentru taxonomia atributelor sunt necesare definiții globale cu tip și unitate, valori permise și aliasuri, asocieri pe categorie, surse de moștenire, reguli de obligativitate, filtrare, afișare, comparare, eligibilitate pentru variante, ordine, impact asupra publicării și audit interogabil. Regulile acestor operațiuni trebuie aplicate în NestJS. Mapările furnizorilor necesită identificatori canonici, stadiu de revizuire și trasabilitatea valorii originale. Magazinul și Product Editor pot consuma ulterior configurația efectivă expusă de API.

[Matricea API](api-capability-matrix.md) · [Registrul de dependențe](backend-gap-register.md)
