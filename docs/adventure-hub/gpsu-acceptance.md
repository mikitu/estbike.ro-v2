# Acceptanța GPS-u’ · EST-128

## Descoperire și rutare Codex

Într-un worktree curat bazat pe EST-127, Codex CLI 0.179.0 a listat prin App Server `skills/list` 14 skilluri active de repo, inclusiv `gpsu-adventure-builder` cu numele de afișare `GPS-u’`. Interogarea pentru dosarul de materiale nu a listat skilluri de repo. O sesiune efemeră pornită acolo a urmat `AGENTS.md` extern până în checkoutul sursă și a citit efectiv GPS-u’, Lucas, Badea Cârțan și instrucțiunile comune.

Opt sesiuni efemere, în mod de citire, au parcurs [matricea Adventure Hub](editorial-regression.md#adventure-hub). Au ales Route Builder AUTO pentru MTB, Destination Explorer pentru Piatra Craiului, Experience Builder INTERACTIVE pentru tura MOTO prin Apuseni, Collection Builder pentru WATER & MARINE, Route Verification pentru ATV și SSV și Route Builder pentru SNOW. Proba GPX a respins coordonata din afara intervalului. Proba de articol pe Transalpina a intrat prin Max, cu Lucas. Verificarea frontmatterului și cele 27 de teste ale controlului editorial de previzualizare au trecut.

O probă independentă SNOW și SSV a propus trei idei și a lăsat accesul și geometria neconfirmate. A arătat că o destinație din datele demo poate fi confundată cu una reutilizabilă. După corecția din skill, o sesiune nouă a păstrat relațiile propuse fără UUID și a identificat separat lipsa disciplinelor SNOW și folosirea paginii `landing` în acel univers. Afișarea unei colecții filtrabile acolo depinde de configurarea registrului și a paginii.

## Prima colecție · VELO

Au fost refolosite [manifestul EST-127](../../apps/api/scripts/adventure-discovery/velo-v1.cjs), fișele din `km0_demo_local`, imaginile existente și [compoziția aprobată](velo-discovery-acceptance.md). Standardele lui Lucas, Badea Cârțan și Picasso au ghidat verificarea activității, contextului și prezentării. Fișele reprezintă propuneri editoriale. Inventarul confirmă 16 trasee (4 MTB, 5 Gravel, 4 Road și 3 Touring), 17 destinații și cele cinci experiențe prevăzute la §14 din brief.

| Experiență | Slug canonic |
| --- | --- |
| Tură de weekend — Carpații pe două roți | `tura-de-weekend-carpatii-pe-doua-roti` |
| Bikepacking prin Transilvania | `bikepacking-prin-transilvania` |
| O zi de gravel în Apuseni | `o-zi-de-gravel-in-apuseni` |
| Descoperă MTB-ul în Bucovina | `descopera-mtb-ul-in-bucovina` |
| Weekend pe bicicletă în Dobrogea | `weekend-pe-bicicleta-in-dobrogea` |

„Tură cu cortul — Retezat” (`tura-cu-cortul-retezat`) este a șasea experiență din manifest. Apare în grila machetei proprietarului, alături de traseele recomandate. Fișa a fost păstrată împreună cu cele cinci. PostgreSQL confirmă 66 de relații de conținut, 44 de legături la ghiduri în detalii și 5 în pagina de descoperire. Simularea importului a validat 28 de imagini și a găsit 39 de fișe neschimbate, cu zero fișe sau legături de creat. Baza și API-ul local au fost folosite în mod de citire. Verificarea nu a efectuat importuri, publicări sau deploy-uri.

## Verificare WEB și API

- Chromium a verificat pagina de descoperire la 1920, 1440, 1024, 768 și 390 px. Au fost probate căutarea, filtrele combinate, sortarea, paginarea, navigarea înainte și înapoi și legăturile canonice. Comparația la 1024 px a urmărit ordinea și proporțiile din machetă. Stările de filtru, valorile măsurate, favoritele și acțiunile depind de datele și funcțiile disponibile.
- Toate cele 22 de detalii au fost randate la 1440 și 390 px (44 verificări). Imaginile s-au încărcat, paginile nu au depășit lățimea viewportului, iar subsolurile au fost prezente. Capturile integrale ale paginii de descoperire, ale traseului Piatra Craiului MTB și ale experienței recomandate au fost inspectate vizual. La 390 px, gradientul și decupajul experienței recomandate estompează cicliștii din fotografie, iar fișele practice apar înguste.
- API-ul de descoperire a livrat cele 22 de concepte. Detaliile cu `includeConcepts=true` au expus relațiile canonice. Toate cele 16 trasee afișează repere geografice fără geometrie navigabilă, GPX sau profil de altitudine. Experiențele sunt informative, fără organizatori sau sesiuni. Trei teste existente, fără scrieri în bază, au verificat filtrele invalide, segmentele GPX și profilul de altitudine.
- Au rămas nerezolvate două categorii opționale de echipament, `casti-ciclism` și `lumini-bicicleta`. Cele 22 de concepte au imagini de copertă cu drepturi clarificate în registru. Cele 17 localități preexistente nu au coperte proprii. La o revizie editorială ulterioară, merită corectate acordul din „în jurul urcărilor lungi și a unui amestec” în fișa Piatra Craiului și schimbarea de persoană de la „Alege” la „reveniți” în experiența din Bucovina.

Capturile și rezultatele brute ale verificării locale sunt în `gpsu-velo-acceptance` din dosarul de materiale EST BIKE. [Jira EST-128](https://estbike.atlassian.net/browse/EST-128) · [Jira EST-127](https://estbike.atlassian.net/browse/EST-127).
