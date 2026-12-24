# 0038 — Solicitări de service de pe site

**Status:** Accepted

[EST-89](https://estbike.atlassian.net/browse/EST-89)

## Decizie

Wizardul WEB trimite o cerere multipart la `POST /v1/public/workshop/service-requests`, printr-o rută de aceeași origine care transmite sesiunea WEB din cookie-ul HttpOnly. API-ul verifică identitatea dacă sesiunea este prezentă. Profilul de cont disponibil furnizează adresa de e-mail. Clienții completează numele și telefonul.

Migrările păstrează `requests`, `service_requests` și `request_status_history` drept registre autoritative. Migrarea 043 adaugă referințele canonice, asocierea opțională cu contul WEB, data alternativă, flexibilitatea, metadatele atașamentelor și limitarea solicitărilor. Citirea catalogului exclude configurațiile arhivate, nepublicate și demonstrative. Locațiile provin din registrul de locații active cu capabilitatea `workshop`. Pentru categorii, site-ul folosește nomenclatorul Service existent și ordonează opțiunile în funcție de univers.

API-ul creează o solicitare în starea `awaiting_confirmation`, cu triajul `new` și canalul `website`. Referința SR din confirmarea WEB este aceeași cu referința din KM0. Confirmarea rămâne vizibilă la reîncărcarea aceleiași file. Personalul stabilește data și alocă resurse din fluxul KM0 existent. Nu se creează automat planificări, ordine de lucru sau notificări.

Pentru aceeași cheie de idempotency, același conținut și același cont când este prezent, API-ul returnează referința inițială. Conținutul modificat cu aceeași cheie este respins. Ambele rute istorice de creare publică a solicitărilor de atelier trimit HTTP 410 în producție. Fluxul de oferte din `/v1/requests` rămâne disponibil cu contractul existent.

## Configurare

- WEB primește cheia publică prin `RECAPTCHA_SITE_KEY` la runtime sau `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` la build. Cheia secretă rămâne în `RECAPTCHA_SECRET_KEY` numai pe API.
- API-ul cere `RECAPTCHA_EXPECTED_HOSTNAMES` cu domeniile exacte, separate prin virgulă. `RECAPTCHA_SCORE_THRESHOLD` are implicit valoarea 0.5. Verificarea include acțiunea `service_request_submit`, scorul, domeniul și vechimea tokenului. Lipsa configurației oprește trimiterea.
- Limitele PostgreSQL se aplică pe sursă de rețea, telefon și cont. Site-ul transmite solicitările prin proxy-ul WEB, deci limita de sursă se aplică în comun cererilor din aceeași instanță WEB. Nu se acordă încredere adreselor transmise arbitrar în antete. Fiecare proces API limitează la patru numărul solicitărilor multipart procesate simultan.
- Atașamentele JPG, PNG și PDF folosesc bucketul privat configurat pentru media. API-ul citește și scrie în `workshop/private-service-requests/` și poate șterge obiectele din acel prefix la rollback. Descărcarea este controlată de granturile `workshop.appointments.read` și `locations.all`, autorizează accesul la solicitarea părinte și forțează descărcarea fișierului. Site-ul acceptă până la cinci fișiere cu maximum 4 MB în total, lăsând loc pentru formularul multipart în limita Vercel. Modul local de programări acceptă până la cinci fișiere a câte 10 MiB, conform limitei API. [Limitele Vercel Functions](https://vercel.com/docs/functions/limitations) · [Limitele AWS HTTP API Gateway](https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-quotas.html)
- Pentru verificări locale folosește PostgreSQL pe loopback, bucket izolat pe simulatorul EST BIKE și date sintetice. Testul dedicat înlocuiește răspunsul furnizorului CAPTCHA numai în procesul de test. Verificarea cu Google real necesită chei v3 înregistrate pentru domeniul de test.
- La un rezultat incert al comenzii COMMIT sunt păstrate fișierele scrise. O reconciliere operațională poate compara obiectele private cu metadatele persistate înainte de orice ștergere.

[reCAPTCHA v3](https://developers.google.com/recaptcha/docs/v3) · [Verificarea tokenului](https://developers.google.com/recaptcha/docs/verify)

## Previzualizarea locală cu datele KM0

Setează `ESTBIKE_LOCAL_SERVICE_BOOKING=true` în procesele locale WEB și API pentru a testa fără Google. API-ul activează opțiunea numai cu `ENVIRONMENT=development`, `HOST=127.0.0.1` și o bază PostgreSQL de pe loopback cu nume terminat în `_local`. WEB afișează explicit mediul de test. În acest mod, wizardul poate folosi modelele din catalogul demonstrativ existent, fără configurațiile etichetate ca exemple, și locațiile locale cu capabilitatea `workshop`. Producția folosește catalogul publicat și verificarea Google.

## Copie opțională prin e-mail

În ultimul pas, opțiunea `sendCopy` este debifată implicit. Dacă este bifată, API-ul cere o adresă de e-mail validă. Migrarea 045 adaugă starea individuală a copiei în `service_requests`. API-ul salvează solicitarea și apoi revendică atomic expedierea pentru aceeași referință. Retrimiterile cu aceeași cheie nu trimit o a doua copie. Mesajul folosește referința și rezumatul datelor persistate, fără atașamente sau linkuri către fișiere private.

Copiile folosesc configurația SMTP WEB `ESTBIKE_WEB_SMTP_*`. Modul local pentru programări livrează doar către un server SMTP pe loopback. În caz de eșec SMTP, clientul primește referința validă și starea copiei. O expediere întreruptă după preluare rămâne neconfirmată pentru a evita trimiterea dublă când răspunsul SMTP intră în incertitudine.

Site-ul golește datele editabile după primirea referinței. Confirmarea este asociată adresei curente din fila browserului, astfel încât reîncărcarea o păstrează, iar o navigare nouă către programare pornește formularul.
