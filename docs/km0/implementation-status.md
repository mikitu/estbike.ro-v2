# Starea implementării KM0

[Inventarul celor 57 de rute și verificările sprintului](remaining-work-validation.md).

| Domeniu | Stare | Funcții |
|---|---|---|
| Identitate staff | Disponibilă în dezvoltare | Validare profil, expirare, ieșire și revocare |
| Identitate | Implementat | Cod de email cu utilizare unică pentru administratori, valabil 15 minute, și sesiune revocabilă de 24 de ore. Activarea pe mediul extern necesită configurarea SMTP și provisionarea conturilor. |
| Dashboard și raport | Parțial | Două totaluri API, solicitări recente și raport filtrabil |
| Solicitări și atelier | Parțial | Listă, status, fișă, istoric, alocare și confirmare versionate |
| CRM | Parțial | Listă, fișă și creare contact |
| Producători, vehicule, produse și categorii | Parțial | Listare, creare și publicații unde sunt permise; variante pe fișele de produs/model. Produsele au căutare și filtre server-side, editor separat și proprietățile folosite de filtrele din magazin |
| Furnizori și import | Parțial | Surse, staging CSV, filtre exacte pe furnizor și sursă, date normalizate și revizuire. Aplicarea lotului cere contract suplimentar. |
| Catalog operațional | Parțial | Referință BNR și istoric, preț pe monedă cu revizie, reguli de marjă, stoc pe locații și detaliile mișcării. |
| Locații | Disponibil | Listă autorizată și creare |
| Website și CMS | Parțial | Inventarul tuturor paginilor, previzualizare read-only a conținutului paginii și linkuri spre operațiile domeniului. Salvarea și publicarea așteaptă API-ul CMS. |
| Comerț, operații editoriale Adventure, audit și căutare globală | Backend necesar | Meniu în pregătire, fără operații simulate în modul API |
| Demo | Disponibil la opt-in local | Date demonstrative izolate în browser |

## Editorul de produse

Editorul local are unsprezece secțiuni adresabile, mutații versionate pe secțiune, galerie cu upload verificat în LocalStack EST BIKE și filtrare după culorile componente. Cele șapte fișiere ale produsului de referință au fost inventariate. Migrarea lor coordonată în object storage rămâne deschisă. [Fișa de produs](product-management.md) · [Paritate verificată](product-data-parity.md)

## Prețuri și promoții în fișa produsului

Rezumatul folosește baza din import, diferențele calculate în API și ultima înregistrare. Tabelul permite selecție, filtre și editare individuală în RON și EUR. Istoricul SKU este disponibil din sertar. Baza operațională, TVA-ul, costurile, acțiunile în lot și promoțiile programate rămân dependențe ale API-ului.

## Stocuri și locații în fișa produsului

Fișa afișează stocul fizic autorizat pe depozit și SKU, inventarul pe locații și mișcările cu motiv și operator. Ajustările pot fi confirmate din sertarul variantei. La cerere, Airoh a primit în baza locală 24 de unități fizice demonstrative, distribuite egal în locațiile demo existente Constanța și Câmpina, plus un exemplu de sold zero. Instantaneul public importat a fost verificat după prepopulare. Furnizorii, rezervările, disponibilul comercial și SmartBill nu au intrări inventate.

## Specificații, filtre și antet comun

Fișa oferă previzualizare, editare focalizată, ordonare, vizibilitate și filtre cu valori normalizate. Antetul comun afișează fotografia principală în toate taburile. Airoh are din nou șase specificații din importul original, inclusiv Ventilație. Legăturile pentru Tip, Material și Utilizare au fost validate pe datele existente.

Tabul media folosește aceeași stocare privată pentru upload și înlocuire. Tabul „Compatibilitate” afișează registrul filtrabil și starea clasificării. Adăugarea unei reguli canonice verifică dublurile înainte de confirmare și păstrează dovada în istoricul API. [Media](product-media-management.md) · [Compatibilitate](compatibility-engine.md)

„Produse asociate” folosește recomandări direcționale cu ordonare, salvare și previzualizare. „Recenzii și întrebări” afișează agregatul importat și exemplele demonstrative pentru consultare. [Produse asociate](product-relationships.md) · [Recenzii și întrebări](customer-feedback.md)

„SEO și publicare” citește și salvează metadate versionate și folosește dialogul comun pentru publicare și retragere cu audit. Indexarea efectivă și aplicarea metadatelor în magazin rămân la integrarea WEB. [SEO și publicare](product-seo-publishing.md)

„Istoric și audit” oferă cronologie, listă, filtre și inspecție pentru extrasul autorizat. Identificatorii, sursa, schimbările de câmp și paginarea pe server au nevoie de contract extins. [Istoric și audit](product-audit.md)

Fișa are cinci grupuri de navigare și un rând persistent de secțiuni, cu acces direct pe rutele existente. Centrul de comandă folosește date din NestJS și acțiunile comune. [Capabilități și dependențe](product-editor-capabilities.md)

## Categorii și atribute

Arbore cu selecție persistentă în URL, contorizare directă limitată de contract, creare, redenumire, atribute observate și produse. Biblioteca permite căutarea și consultarea definițiilor și valorilor existente. [Taxonomia catalogului](catalogue-taxonomy.md)

## Mărci de produse

Listă și fișă de marcă, căutare, filtrare după logo, portofoliu de produse și categorii derivate. Crearea și editarea folosesc descrierea, logo-ul și versiunea existente în contract. [Mărci de produse](product-brands.md)

## Centrul global de compatibilitate

Navigator paginat, reguli pe produs și SKU, verificări pe produs, istoric SKU și Explorer pentru perechi publice. Secțiunea Importuri afișează legătura autorizată către importul comercial existent. [Centrul global](global-compatibility-centre.md)

## Supplier Hub

Director paginat, profil cu editare concurentă, onboarding cu sursă, staging CSV, contract de trimitere JSON, previzualizare pentru rândurile lotului și navigare către revizuire. Celelalte secțiuni afișează datele disponibile și dependențele API. [Supplier Hub](supplier-hub.md)
