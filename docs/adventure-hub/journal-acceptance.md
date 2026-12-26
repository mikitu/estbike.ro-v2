# Verificare vizuală și funcțională · EST-92

Referințele au 1024 × 1536 px. Capturile sunt pagini locale reale din Chromium, cu fonturile și imaginile încărcate. În comparații macheta este în stânga și implementarea în dreapta. Coloana „Pagina completă” include și conținutul de sub primul ecran. Acceptarea vizuală aparține proprietarului.

| Articol | Machetă | Ecran 1024 × 1536 | Pagina completă | Comparație | Desktop | Mobil | Studio |
| --- | --- | --- | --- | --- | --- | --- | --- |
| [Tura de 3 zile](http://127.0.0.1:3002/adventure-hub/articole/echipament-tura-trei-zile) | [Original](../../assets/screenshots/editorial/echipament-tura-trei-zile-reference.png) | [Captură](../../assets/screenshots/editorial/echipament-tura-trei-zile-viewport.png) | [1024 × 1589](../../assets/screenshots/editorial/echipament-tura-trei-zile-1024.png) | [Alăturate](../../assets/screenshots/editorial/echipament-tura-trei-zile-comparison.jpg) | [1440](../../assets/screenshots/editorial/echipament-tura-trei-zile-1440.png) | [390](../../assets/screenshots/editorial/echipament-tura-trei-zile-390.png) | [KM0](../../assets/screenshots/editorial/km0-echipament-tura-trei-zile-preview.png) |
| [O noapte la 2.000 m](http://127.0.0.1:3002/adventure-hub/articole/o-noapte-la-2000-m) | [Original](../../assets/screenshots/editorial/o-noapte-la-2000-m-reference.png) | [Captură](../../assets/screenshots/editorial/o-noapte-la-2000-m-viewport.png) | [1024 × 1615](../../assets/screenshots/editorial/o-noapte-la-2000-m-1024.png) | [Alăturate](../../assets/screenshots/editorial/o-noapte-la-2000-m-comparison.jpg) | [1440](../../assets/screenshots/editorial/o-noapte-la-2000-m-1440.png) | [390](../../assets/screenshots/editorial/o-noapte-la-2000-m-390.png) | [KM0](../../assets/screenshots/editorial/km0-o-noapte-la-2000-m-preview.png) |
| [Ghid MTB](http://127.0.0.1:3002/adventure-hub/articole/ghid-mtb) | [Original](../../assets/screenshots/editorial/ghid-mtb-reference.png) | [Captură](../../assets/screenshots/editorial/ghid-mtb-viewport.png) | [1024 × 1609](../../assets/screenshots/editorial/ghid-mtb-1024.png) | [Alăturate](../../assets/screenshots/editorial/ghid-mtb-comparison.jpg) | [1440](../../assets/screenshots/editorial/ghid-mtb-1440.png) | [390](../../assets/screenshots/editorial/ghid-mtb-390.png) | [KM0](../../assets/screenshots/editorial/km0-ghid-mtb-preview.png) |

## Ecrane foarte late

Pentru compozițiile de jurnal verificate în EST-120, compară ghidul de trei zile la 1440, 1920 și cel puțin 3008 px CSS, plus mobil. Pe ecrane foarte late, antetul editorial, reperele și coloanele de conținut rămân centrate. La atingerea lățimii maxime a machetei se oprește și scalarea titlului, fotografiei și spațierii.

## Ce s-a schimbat după comparații

- Pregătire. Am redus înălțimea rândurilor, am limitat fotografia la prima treime din card și am realiniat lista, comenzile și panoul Build Your Kit. Cele cinci grupe au câte cinci elemente. Totalul inițial este 25, apoi se recalculează când utilizatorul alege „Nu se aplică”. Meniul fiecărei intrări separă pregătirea de intenția de cumpărare. Pe mobil, lista interactivă urmează introducerii.
- Poveste. Am ajustat lățimea titlului, poziția taberei în antet, decupajele panoramei și răsăritului, fotografiile din dreapta și dimensiunile cardurilor. Textul ficțional, capitolele și produsele disponibile determină lungimea reală a coloanelor. Cuprinsul nu inventează un capitol de concluzii. Ride Together duce la experiența comunității.
- MTB. Am mutat focalizarea pentru a păstra casca în cadru, am ajustat comparația cu diagrama și am mărit fotografiile disciplinelor pe mobil. Explicațiile despre geometrie sunt extensibile și se deschid și din cuprins. SVG-urile nu conțin cote universale. Filtrul comun al celor patru discipline este MTB. Diagrama și recomandările de probă înlocuiesc un tabel de mărimi fără suport de producător.

## Diferențe rămase

Fotografiile secundare sunt ilustrative, realizate pentru aceste articole sau preluate din biblioteca proiectului. Decupajele, pictogramele și textele nu sunt identice cu machetele. Antetul și subsolul comune păstrează navigația și conținutul real, inclusiv linkurile suplimentare. Data publicării și durata calculată vin din API. Nu am transformat numerele de vizualizări, prețurile ori ratingurile din machete în date publice.

În Showroom este disponibil Trek Fuel EX 8. Garmin Edge 840, Castelli Endurance Jersey și Shimano XC7 sunt ascunse în magazinul local. Cardurile ilustrează categoriile canonice, fără oferte de vânzare. Nu există produse publice de camping potrivite în setul local. Traseele VELO și testul Trek sunt prototipuri nepublicate. Recomandările folosesc articole deja publicate. Navigarea caruselului apare doar dacă există conținut suplimentar.

## Verificări

- PostgreSQL local. Cele trei înregistrări inițiale nu aveau UUID editorial. Importul a păstrat cheia sursă, slugul, titlul și universul. Legătura canonical_id a fost completată o singură dată. Reimportul a păstrat UUID-urile și reviziile. Migrarea 053 a fost executată repetat.
- API. Patru teste editoriale trecute. Testul de progres folosește două identități efemere în tranzacție anulată. Acoperă izolarea conturilor, sesiunea absentă, identificatorii invalizi, scrieri repetate, conflictul de versiune, revizia nouă, elementele retrase, resetarea și protecția ciornelor. Nu a fost trimis niciun e-mail de autentificare. Nu s-a testat un cont real în browser.
- Chromium. Lățimi de 390, 768, 1024, 1440 și 1920 px pentru cele trei articole, fără depășirea orizontală a paginii sau imagini lipsă. Am verificat indexul, adresele canonice, legăturile, diagrama SVG, mărirea fotografiilor și navigarea de la tastatură. Pentru pregătire am verificat progresul la reîncărcare, excluderea unui element, anularea și confirmarea resetării, transferul căștii deținute spre Kit Builder și PDF-ul de o pagină cu diacritice și starea curentă.
- KM0. Am deschis cele trei articole publicate. Pe ciorne separate am verificat crearea din șablon, editarea, mutarea blocurilor, salvarea, reîncărcarea și previzualizarea. Am creat și reordonat elemente de pregătire. Am arhivat ciornele de control. Previzualizarea nu scrie progresul personal.
- Regresie. ATV, Maverick, Transalpina, Parâng, Shoei și Galed s-au deschis în WEB și în previzualizarea Studio. Ghidul MTB și ghidul ATV folosesc aceeași implementare buying-guide. Build API cu regenerare OpenAPI, build WEB, build KM0, lint API și lint pentru fișierele frontend modificate au trecut. Producția nu a fost modificată.
