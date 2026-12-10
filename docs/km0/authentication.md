# Autentificarea administratorilor KM0

## Vercel

Configurează `apps/km0` drept Root Directory și activează includerea fișierelor din afara lui pentru contractele și stilurile din `packages`. Variabilele se configurează separat pentru Preview și Production. [Monorepo pe Vercel](https://vercel.com/docs/monorepos/monorepo-faq)

| Variabilă de server | Valoare |
| --- | --- |
| `KM0_MODE` | `email` |
| `ESTBIKE_API_BASE_URL` | Endpointul HTTPS al API-ului. Folosește `ApiEndpoint` din stack-ul AWS pentru Preview sau domeniul API configurat, de exemplu `https://api.estbike.ro`. |
| `KM0_ORIGIN` | Adresa HTTPS stabilă a panoului KM0, fără slash la final. Aceeași valoare se configurează în API. |
| `KM0_AUTH_BRIDGE_SECRET` | Un secret de 32 de octeți în hex, comun cu API-ul, salvat ca variabilă sensibilă. |
| `KM0_SESSION_SECRET` | Un secret diferit de 32 de octeți în hex, păstrat exclusiv pe Vercel. Schimbarea lui invalidează cookie-urile existente. |
| `ESTBIKE_SITE_BASE_URL` | Originea magazinului public, folosită la deschiderea previzualizărilor de produs. |

Generează fiecare secret cu `openssl rand -hex 32`. Clientul HTTP din Next.js folosește aceste setări exclusiv pe server. API-ul rămâne responsabil pentru accesul la RDS, Secrets Manager și S3. Nu este nevoie de CORS sau credențiale AWS în Vercel pentru apelurile din KM0. [Variabile sensibile Vercel](https://vercel.com/docs/environment-variables/sensitive-environment-variables)

## API pe AWS

Stack-ul trial acceptă `Km0Origin`, `Km0SmtpHost`, `Km0SmtpFrom` și `Km0AuthSecretArn`. Pregătește în Secrets Manager un secret cu cheile JSON `bridgeKey`, `smtpUser` și `smtpPassword`, protejat cu cheia gestionată AWS pentru Secrets Manager. Execution role are acces numai la ARN-ul configurat. Codul folosește SMTP autentificat, cu STARTTLS pe portul 587. Pentru SES sunt necesare un expeditor verificat și accesul de trimitere potrivit mediului. Cât timp contul SES este în sandbox, destinatarii de test trebuie verificați. [Documentația SMTP SES](https://docs.aws.amazon.com/ses/latest/dg/send-email-smtp.html)

După aplicarea migrărilor, rulează din mediul API cu accesul său la bază `node dist/staff-admin.js enable <email> "<nume>"`. În AWS folosește un task ECS punctual cu aceeași definiție și această comandă. Local poți folosi și `npm run staff:admin -- enable <email> "<nume>"`. Subcomanda `disable <email>` retrage rolul și revocă sesiunile de email. Provisionarea se auditează sub identitatea de sistem, iar confirmarea și ieșirea se auditează sub administratorul autentificat. Fluxul de login nu creează conturi.

## Dezvoltare

Pornește SMTP-ul Mailpit cu `docker compose -f infrastructure/local/compose.yaml up -d mail`. SMTP ascultă la `127.0.0.1:1026`, iar inboxul la `http://127.0.0.1:8026`. Folosește exemplele `.env.example` pentru API și KM0. În API setează `KM0_EMAIL_LOGIN_ENABLED=true`, apoi aplică migrările și activează contul local de administrator. În KM0 setează `KM0_MODE=email`.

Pentru livrare reală în dezvoltare, setează `KM0_SMTP_HOST` la endpointul SES regional, `KM0_SMTP_PORT=587`, `KM0_SMTP_FROM` la expeditorul verificat și completează credențialele SMTP numai în mediul serverului API. Originea KM0 poate rămâne locală, iar conexiunea către SES folosește STARTTLS. În sandbox, adresa destinatarului trebuie verificată înainte de a putea primi coduri. Dacă SES respinge trimiterea cu 554 pentru ARN-ul unui destinatar verificat, include ARN-ul exact în politica SMTP și păstrează condițiile `ses:FromAddress` și `ses:Recipients`.

Formularul KM0 cere prin API un cod din șase cifre și reține temporar adresa într-un cookie criptat. Mesajul din formular confirmă înregistrarea cererii. API-ul consemnează separat acceptarea de către serverul SMTP sau motivul tehnic al eșecului. Operatorul introduce codul pe aceeași pagină. Codul expiră după 15 minute și se consumă la prima verificare validă. API-ul acceptă cel mult o trimitere pe minut și cinci încercări de verificare în 15 minute pe adresă, inclusiv după retrimitere. Un cod nou invalidează codul anterior. O eroare SMTP invalidează codul nestrimis. Sesiunea începe la confirmare și expiră după 24 de ore.

### Autentificare automată locală

Pornește API-ul pe loopback cu `NODE_ENV=development`, `ENVIRONMENT=development`, `DEV_STAFF_SESSIONS_ENABLED=true` și baza PostgreSQL locală. După build și migrări, înlocuiește `operator@example.test` cu adresa contului activ existent și emite un token pentru acel cont. Comanda nu creează conturi și nu modifică roluri, permisiuni sau alocări.

```sh
cd apps/api
npm run --silent staff:dev -- operator@example.test existing
```

Păstrează tokenul rezultat în `KM0_DEV_STAFF_TOKEN`, în mediul serverului KM0 sau în `apps/km0/.env.local` ignorat de Git. În același mediu setează, de exemplu:

```ini
KM0_MODE=local-api
KM0_DEV_AUTO_LOGIN=true
KM0_DEV_AUTO_LOGIN_EMAIL=operator@example.test
KM0_ORIGIN=http://127.0.0.1:3013
ESTBIKE_API_BASE_URL=http://127.0.0.1:3008
```

Pornește KM0 cu `npm run dev -- --port 3013` și deschide `http://127.0.0.1:3013` direct, fără proxy sau tunel. Folosește porturile celor două procese locale. KM0 validează adresa prin `/v1/staff/me` și cere sesiunea prin ruta locală existentă. Browserul primește un cookie semnat, HttpOnly și SameSite=Strict. Auditul de login și operațiile rămân asociate contului din API.

Cookie-ul se reînnoiește la următoarea navigare după 12 ore, cât timp tokenul API este încă activ. API-ul prelungește atunci valabilitatea tokenului la 24 de ore. Dacă expiră sau este revocat inclusiv prin ieșire, emite un token nou și repornește KM0. Pentru accesul manual local, setează `KM0_DEV_AUTO_LOGIN=false` și folosește codul separat `KM0_DEV_ACCESS_CODE`. Buildurile de producție și mediile Vercel folosesc exclusiv fluxul obișnuit prin email când este configurat.
