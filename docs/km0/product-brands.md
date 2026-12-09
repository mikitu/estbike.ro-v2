# Mărci de produse

`/operatiuni/marci-produse` folosește același model listă–detaliu ca taxonomia. Lista caută după nume și identificator URL, filtrează după existența logo-ului și păstrează selecția prin `brandId`. `view` identifică Produse, Categorii și universuri, Furnizori sau Informații suplimentare. Rutele vechi de creare și editare deschid sertarele.

Marca produsului păstrează identitatea comercială și legătura prin `brandId`. Producătorii vehiculelor și furnizorii folosesc directoare și relații proprii. Un furnizor nu se deduce din numele mărcii, iar o categorie din portofoliu nu reprezintă o asociere explicită a mărcii.

## Contracte și operațiuni

- `GET /v1/staff/product-brands` citește identificatorul, numele, identificatorul URL, descrierea, versiunea și disponibilitatea logo-ului. `GET /v1/staff/product-brands/{id}/logo` servește referința existentă prin ruta autorizată KM0 `/marca-logo/{id}`. Sigla absentă are un substitut neutru.
- `POST /v1/staff/product-brands` creează o marcă cu nume, descriere și logo opțional. Identificatorul URL se generează în API. Sugestiile de nume asemănătoare sunt informative și nu reunesc mărci. `PATCH /v1/staff/product-brands/{id}` salvează câmpurile de profil cu `expectedVersion` și `expectedName`. Un conflict cere reîncărcare. Identificatorul, slug-ul și relațiile existente se păstrează.
- Permisiunea `products.read` acoperă directorul, portofoliul și logo-ul. `products.manage` este necesară pentru scrieri. API-ul folosește auditul comercial, iar istoricul mărcii nu este expus ca registru.
- Logo-urile folosesc fluxul existent al profilului de marcă. Formatele acceptate sunt PNG, JPEG și WebP de maximum 48 KB sau referință HTTPS. Înlocuirea și eliminarea devin efective la salvare. Previzualizarea unui fișier ales este temporară în browser. Migrarea la un obiect S3 gestionat cere un contract distinct pentru autorizare, confirmare și asociere. Nu se creează un serviciu nou de stocare.

## Portofoliu

Produsele provin din `GET /v1/staff/products?brandId=…` cu căutare, filtre de categorie și publicare și paginare. Codul afișat aparține produsului. Previzualizarea imaginii folosește media autorizată a fișei de produs pentru cele cel mult opt rânduri vizibile. Gestiunea produsului rămâne în editorul existent. Numerele din listă folosesc citirea limitată comună cu taxonomia, iar distribuția pe categorii provine din cel mult primele 500 de produse ale mărcii și este marcată când lista continuă.

## Contracte necesare

Rămân de definit logo-uri gestionate în S3 prin serviciul media existent, site oficial, aliasuri, furnizori și cataloage asociate, distribuția și aplicabilitatea în universuri, istoricul mărcii, arhivarea, reunirea controlată cu raport de dependențe și contractele de vizibilitate și SEO pentru magazin. Nu se modifică automat relațiile cu produse, SKU-uri, furnizori sau producători. Importurile vor avea nevoie de mapare explicită și revizuire pentru numele alternative.

[Matricea API](api-capability-matrix.md) · [Registrul de dependențe](backend-gap-register.md)
