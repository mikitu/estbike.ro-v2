# KM0 — Kilometrul Zero

Panoul intern EST BIKE, Next.js cu React și TypeScript. Domeniul țintă este `km0.estbike.ro`. NestJS este sursa pentru date și permisiuni. Swagger local rulează la `http://127.0.0.1:3003/docs`, iar contractul este `/openapi.json`.

## Dezvoltare locală

Rulează `npm ci` în `apps/km0`. `npm run dev` ascultă pe `127.0.0.1:3001`.

- Pentru prototipul izolat rulează `KM0_MODE=demo npm run dev`.
- Pentru integrare configurează `KM0_MODE=local-api` și `ESTBIKE_API_BASE_URL=http://127.0.0.1:3003` în fișierul local ignorat de Git sau în mediul procesului.
- Emite o sesiune cu `npm run staff:dev -- operator@example.test operator` din `apps/api`, folosind o bază locală și `DEV_STAFF_SESSIONS_ENABLED=true`. Configurează bearer-ul ca `KM0_DEV_STAFF_TOKEN` exclusiv pe server și generează un cod separat de minimum 32 de caractere pentru `KM0_DEV_ACCESS_CODE`, de exemplu cu `openssl rand -hex 24`. Introdu doar codul separat în formular. După validarea codului, cookie-ul și sesiunea API expiră la aceeași oră, după 24 de ore. Revenirea pe pagina de acces deschide panoul cât timp sesiunea este activă. Ieșirea revocă tokenul, deci emite o sesiune nouă pentru următorul acces.
- Pentru acces automat local cu un cont existent, urmează [configurarea dezvoltării KM0](../../docs/km0/authentication.md#autentificare-automată-locală).
- Pentru autentificare prin email folosește `KM0_MODE=email` și configurează variabilele de server. Modul prin email funcționează și în buildul de producție. [Configurare locală, Vercel și AWS](../../docs/km0/authentication.md)

## Rute și verificare

`/` afișează accesul. `/operatiuni` și subrutele sunt protejate și folosesc permisiunile din `/v1/staff/me`. Filtrele/paginarea sunt în URL, iar serverul KM0 transmite operațiile autorizate la NestJS.

Rulează `npm run typecheck`, `npm run lint` și `npm run build`. Folosește `KM0_TEST_URL=http://127.0.0.1:3011 node --test tests/local-http.test.mjs` pentru verificările HTTP împotriva unei instanțe locale de test pornite separat.

Vezi [arhitectura](../../docs/km0/architecture.md), [matricea API](../../docs/km0/api-capability-matrix.md), [starea implementării](../../docs/km0/implementation-status.md) și [registrul dependențelor](../../docs/km0/backend-gap-register.md).

## Conținutul site-ului

`/operatiuni/cms` inventariază rutele din `apps/web`. Configurează `ESTBIKE_SITE_BASE_URL` pentru linkurile către paginile publice. În mediu local, ecranul necesită grantul de bootstrap și citește conținutul paginii din API-ul public de website. [Detalii despre CMS și integrare](../../docs/km0/website-content.md).

## Proprietățile produselor din filtrele magazinului

Produsul configurează categoria, marca, universurile, tipul, materialul, stilul și precomanda. Mărimea și culoarea se introduc pe SKU. Fișa arată starea rezultată pentru toate filtrele magazinului, inclusiv prețul și promoția din fișa SKU, disponibilitatea bazată pe stoc, evaluarea și compatibilitatea. Informațiile fără sursă rămân necompletate.
