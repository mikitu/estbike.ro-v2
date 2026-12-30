# KM0 · Noutăți furnizori

În Catalog și stocuri → Noutăți furnizori, registrul separă inventarul inițial de diferențele ulterioare. Un SKU fără asociere în KM0 nu dovedește data apariției sale. „Complet” descrie doar domeniul exportului indicat. Verifică data exportului, domeniul și avertismentele înainte de a decide. Un produs absent nu se șterge.

## Rularea locală EST BIKE

Automatizarea Codex „Noutăți furnizori EST BIKE” rulează pe Mac la 06:00 Europe/London, adică 08:00 în România. Necesită dispozitivul și Codex disponibile, acces la baza locală, rețea și sesiuni B2B valide. Nu este un serviciu AWS. Mașina trebuie să aibă Python 3, Node și dist din ultima compilare API. După schimbarea codului compilează din apps/api cu npm run build. Pentru o instalare nouă aplică migrarea 063 cu fluxul local npm run migrate. SUPPLIER_NEWS_OWNER_ID este identificatorul contului staff al proprietarului din mediul respectiv. Dacă lipsește, nimeni nu poate decide.

La fiecare rulare citește lista curentă de furnizori din KM0. Verifică sursele folosind ghidurile locale estbike-supplier-import, estbike-velo-catalog și estbike-orbea-kide. Materialele din ~/Documents/personal/estbike.ro/import-velo indică sursele autorizate și formatele. Nu relansa operațiunile istorice de import sau publicare. Folosește doar download-uri oficiale și acces autorizat, fără a expune datele de contact, parolele, cookie-urile sau linkurile de dealer. Nu modifica sau accesa date din afara catalogului. Oprește accesul la o sursă care cere o confirmare umană și continuă cu restul.

Lucrează în ~/.local/share/estbike/supplier-news cu permisiuni 0700 pe director și 0600 pe fișiere. Scrie atomic exporturile noi, validate. Păstrează separat versiunile datate. Nu rescrie un fișier vechi ca să pară recent. Nu depozita credențiale în proiect.

| Cod | Ce se verifică | Fișier de intrare privat |
|---|---|---|
| bike-expert | Bike Expert → Feeds → XML Biciclete | bikes.xml |
| cross-bike | Cross Bike → flux XML general, inclusiv produse fără stoc | cross.xml |
| sprint-sports | Sprint Sports → export XML general | sprint.xml |
| orbea | Kide România → EPOS. Descarcă fișierele curente, separă opțiunile MyO și folosește normalizarea orbea.py din skill pe o copie izolată a datelor | catalogue.json |
| rom-euro-trade | Descărcări B2B pentru Shimano, componente. Raportează separat lipsa accesului Scott | components.json |
| kross | Portalul Kross, categorii de biciclete, toate mărimile disponibile | portal-1176.json |
| woom | Portalul Woom, lista Bikes și culorile, inclusiv paginarea | portal-81.json |

Numele celor două fișiere portal sunt fixe, fără limită la numărul istoric de poziții. Pentru XML, dacă există un link oficial de feed reutilizabil, îl poți configura în fișierul privat feeds.json, mapare cod furnizor → URL HTTPS pe domeniul acceptat de collect.py. Nu stoca linkuri temporare expirate. Dacă se lucrează prin portal și nu există link direct, exportul local rămâne semnalat ca atare. Descărcările XML nu urmează redirecturi. Pentru alte formate folosește schema JSON normalizată de mai jos și păstrează același domeniu de comparație. Pentru surse fără acces, raportează blocajul și lasă vizibilă data ultimei observații.

Din apps/api rulează pentru toți furnizorii:

    node --env-file=.env scripts/supplier-news/check.cjs

Pentru o singură sursă adaugă --only orbea. --offline citește numai fișierele locale. Codul 2 semnalează surse vechi, indisponibile sau cache. Verifică separat registrul și starea fiecărei surse. Nu interpreta datele parțiale ca disponibilitate pentru întregul catalog. O sursă mai veche decât ultima observație acceptată este respinsă.

## Format de schimb

Pentru furnizorii fără adaptor XML poți furniza un fișier privat numit după codul din KM0, de exemplu exemplu.json. Acesta are prioritate asupra fișierului istoric. Extrage numai identificatori și date de catalog. Folosește o singură acoperire stabilă pe furnizor. Momentul observed trebuie să fie data reală a consultării. Nu transmite URL-uri semnate. Pentru imagini și specificații folosește amprente stabile. Păstrează numele atributelor din exemplele locale dacă folosești un adaptor existent.

```json
{"scope":"Catalog VELO","observed":"2026-12-30T08:00:00+02:00","complete":false,"entries":[{"sku":"EX-01","name":"Exemplu","type":"product","model":"EX","gtin":"4006381333931","price":"100 RON","stock":"2"}]}
```

type este bike pentru biciclete complete, product pentru piese și echipamente. Păstrează SKU și GTIN ca text. Nu deduce moneda sau stocul lipsă. Un feed incomplet, gol sau redus cu peste 20% nu generează retrageri. O versiune modificată a unei propuneri necesită o nouă decizie. Registrele nu publică, nu modifică stocuri sau prețuri și nu înlocuiesc verificarea comercială și editorială. Numai o versiune curentă aprobată poate fi preluată ulterior în fluxul manual de catalog. Accesul la modul necesită suppliers.manage, imports.read și pricing.cost.read, iar decizia necesită și imports.review și identitatea configurată. Nu decide în numele proprietarului.
