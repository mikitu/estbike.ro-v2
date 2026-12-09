# Arhitectura KM0

KM0 este aplicația Next.js pentru echipa EST BIKE. Brantul vizual, borna și layout-ul de bază sunt comune celor două moduri locale. Server Components încarcă datele operaționale și Server Actions trimit mutații către NestJS. API-ul controlează permisiunile, validarea, regulile și persistența PostgreSQL.

Browser → Server Next.js → NestJS → PostgreSQL. Browserul primește doar datele necesare ecranelor accesibile. KM0 nu are o conexiune la baza de business. Nu există proxy arbitrar și nu se transmit bearer tokens în răspunsuri sau bundle.

- `app/page.tsx` — acces demo, acces API local sau ecran protejat în funcție de mediu.
- `app/(management)/operatiuni/[[...slug]]` — router operațional protejat, filtre în URL, stări de eroare și încărcare.
- `components` — shell, tabele, formulare, feedback, identitate vizuală.
- `features` — dashboard, solicitări, CRM și catalog, operațiuni stoc/preț/import și demo izolat.
- `lib/staff-api.ts` — adaptor cu tipuri din `packages/contracts/api.d.ts`, care reutilizează `packages/api-client` pentru no-store, anulare, timeout, normalizare de erori și ID de corelare.
- `lib/commands.ts` — validări de formular, verificare înainte de apel și mapare la comenzi NestJS.

Actualizarea contractului se pornește din `apps/api` cu `npm run generate:contracts`. Apoi se rulează typecheck, lint, build și testele KM0. POST-urile staff nu primesc retry automat. Next controlează originea Server Actions, iar sesiunile de dezvoltare folosesc un cookie semnat HTTP-only și SameSite=Strict pe loopback.

## Spații de lucru de catalog

[Centrul global de compatibilitate](global-compatibility-centre.md) reutilizează motorul și regulile din fișa produsului. [Supplier Hub](supplier-hub.md) separă profilul furnizorului, sursa, analiza lotului și revizuirea comercială. Captarea și operarea conexiunilor externe aparțin serviciilor autorizate din API.
