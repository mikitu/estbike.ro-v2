# Supplier Hub KM0

`/operatiuni/furnizori` afișează directorul paginat și fișa selectată. Căutarea după nume sau cod este realizată în API. Fișa se păstrează în adresă prin `supplierId`, iar `view` deschide una dintre cele șapte secțiuni. Rutele existente de creare și editare deschid același sertar.

## Identitate, profil și surse

Furnizorul este o entitate comercială. Marca de produs, contul comercial și conexiunea tehnică au identități distincte. Numele mărcii nu stabilește cine este furnizorul. Directorul curent expune numele, codul intern, profilul și identificatorul sursei. Crearea cere numai nume și cod. API-ul creează sursa inițială în aceeași tranzacție. Datele de contact, documentația și metoda preferată sunt opționale. Editarea folosește `expectedVersion` și `expectedName`, păstrând codul și sursa.

Preferința de trimitere prin CSV sau prin API nu dovedește existența unei conexiuni automate. Sursa existentă acceptă un lot manual CSV sau o cerere către API-ul EST BIKE cu text CSV sau rânduri JSON. Stagingul salvează rândurile primite, erorile și diferențele față de lotul anterior. În Importuri cataloage se verifică lotul complet, se rezolvă asocierile cu variantele canonice și se marchează revizuirea. După revizuire, aplicarea explicită actualizează ofertele furnizorului.

## Contracte și permisiuni

- `GET /v1/staff/suppliers`, `POST /v1/staff/suppliers`, `PATCH /v1/staff/suppliers/{id}` necesită `suppliers.manage`. API-ul păstrează auditul scrierilor de profil.
- `GET /v1/staff/supplier-sources` și `POST /v1/staff/supplier-sources/{id}/imports` necesită `imports.create`. Sertarul din fișa furnizorului folosește ID-ul sursei întors de director.
- `GET /v1/staff/imports` și `GET /v1/staff/imports/{id}/rows` necesită `imports.read` și `pricing.cost.read`. Registrul acceptă filtre exacte după furnizor și sursă. Catalogul furnizorului oferă o mostră din lot și afișează ofertele aplicate. Catalog, Sincronizări și Importuri folosesc aceeași stare a lotului, derivată din revizuire și data aplicării furnizate de API.
- `POST /v1/staff/imports/{id}/review` necesită `imports.review`; API-ul controlează conflictul pentru un lot deja revizuit.

## Dependențe

Conexiunile multiple, conturile comerciale, sursele configurabile, testarea de conexiune, înlocuirea secretelor, joburile, istoricul lor și documentele private așteaptă contracte NestJS. Secretele rămân write-only în sistemul de secrete aprobat și nu sunt returnate pentru afișare. Testele de conexiune trebuie să ruleze în backend, cu destinații aprobate, protecție la redirect și limite de timp și volum. Fișierele private vor folosi stocarea aprobată, AWS S3 în producție și simulatorul în dezvoltare, cu autorizare, retenție și validarea formatului. Contractul curent de staging primește text și nu creează obiecte în S3.

Aplicarea manuală confirmă identitatea variantei canonice prin API și persistă ofertele din lot. Catalogul extins al furnizorului, mapările de taxonomie, condițiile comerciale structurate și arhivarea rămân dependențe. EAN și referința furnizorului rămân câmpuri distincte, iar un identificator absent nu se completează cu valori deduse. Formatul CSV actual cere SKU de furnizor și marchează rândurile fără SKU ca invalide. Disponibilitatea furnizorului din lot rămâne diferită de stocul fizic EST BIKE. Prețurile păstrează moneda sursei și calculele rămân în Pricing Engine. SmartBill și recepțiile pot consuma ulterior identitatea confirmată. Sincronizarea automată depinde de un pilot cu un feed real și de confirmarea regulilor de operare.

## Registrul candidaților la integrare

| Candidat | Informație disponibilă | De confirmat |
|---|---|---|
| SECA | Disponibilitatea identificatorului client și a unei chei API a fost raportată | Documentația, adresa API, autentificarea și operațiunile permise. Integrarea nu a fost verificată. |
| REV'IT! | Disponibilitatea unor fișiere a fost raportată | Identitatea juridică, contractul, fișierele și schema reală. Integrarea nu a fost verificată. |
| SHOEI | Disponibilitatea unor fișiere a fost raportată | Identitatea juridică, contractul, fișierele și schema reală. Integrarea nu a fost verificată. |

Colectarea accesului și a mostrelor este urmărită în [EST-58](https://estbike.atlassian.net/browse/EST-58), [EST-59](https://estbike.atlassian.net/browse/EST-59), [EST-60](https://estbike.atlassian.net/browse/EST-60) și [EST-61](https://estbike.atlassian.net/browse/EST-61). Pilotul este urmărit în [EST-63](https://estbike.atlassian.net/browse/EST-63). [Matricea API](api-capability-matrix.md) · [Registrul de dependențe](backend-gap-register.md)
