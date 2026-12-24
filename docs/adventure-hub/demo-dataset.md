# Adventure Hub · Dataset demonstrativ persistent

Datasetul `adventure-demo-v1` este instalat în `km0_demo_local`. Cele patru destinații SNOW din seed-ul anterior păstrează ID-urile și URL-urile. Datele QA anterioare rămân în registre, distincte de datasetul raportat mai jos.

- [WEB local](http://127.0.0.1:3222/adventure-hub)
- [KM0 local](http://127.0.0.1:3221/operatiuni/adventure-hub)
- [OpenAPI local](http://127.0.0.1:3223/openapi.json)

## Instalare și arhivare locală

Pornește simulatorul media local descris în [Fotografii de produs](../km0/product-media-management.md). Din `apps/api`, cu PostgreSQL local și cu catalogul demo existent:

```sh
export ENVIRONMENT=development NODE_ENV=development
export DATABASE_URL=postgresql://127.0.0.1:5432/km0_demo_local
export AWS_ENDPOINT_URL=http://127.0.0.1:4567 AWS_S3_BUCKET=estbike-media-dev
export AWS_REGION=eu-central-1 AWS_ACCESS_KEY_ID=test AWS_SECRET_ACCESS_KEY=test

npm run build
npm run migrate
npm run seed:adventure-demo
```

`ADVENTURE_SEED_ACTOR` poate selecta un administrator local existent. `ADVENTURE_DEMO_EPOCH` poate stabili data de referință la prima instalare. Valoarea folosită este `2026-12-24`. Seed-ul scrie identificatori stabili, înregistrează instalarea în aceeași tranzacție și lasă modificările operatorului intacte la reluare. Obiectele ilustrative sunt servite din simulator prin ruta media autorizată.

Pornește API-ul de dezvoltare pe `127.0.0.1:3223` cu `ADVENTURE_WEB_DEMO_ENABLED=true`. WEB folosește același flag și `ESTBIKE_API_BASE_URL=http://127.0.0.1:3223`; KM0 folosește configurarea `local-api` și o sesiune de dezvoltare pentru contul local.

`npm run seed:adventure-demo -- --archive` arhivează numai fișele publicate, marcate cu datasetul și lăsate la prima revizie. Istoricul, obiectele media și fișele modificate de operator rămân în KM0. Arhivarea nu a fost rulată pe datasetul livrat.

Migrațiile `048` și `049` extind tabela editorială, adaugă o proiecție locală de citire și înregistrează instalarea seed-ului. Proiecția de producție și fluxul de solicitări reale rămân pe `adventure_public_content`. Geometria sintetică este în afara României, vizibilă doar în KM0 și fără fișier GPX public. Datele de contact aparțin domeniului rezervat `example.invalid`.

## Volum pe univers

| Univers | Destinații WEB | Trasee WEB | Experiențe | Articole | Evenimente | Sesiuni | Organizatori | Solicitări în lucru | Participări | Recomandări pe experiențe |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| MOTO | 6 | 5 | 4 | 6 | 4 | 8 | 2 | 5 | 8 | 20 |
| VELO | 6 | 5 | 4 | 6 | 4 | 8 | 2 | 5 | 8 | 20 |
| ATV & SSV | 6 | 5 | 4 | 6 | 4 | 8 | 1 | 5 | 8 | 20 |
| SNOW | 6 | 5 | 4 | 6 | 4 | 8 | 1 | 5 | 8 | 20 |
| WATER & MARINE | 6 | 5 | 4 | 6 | 4 | 8 | 2 | 5 | 8 | 20 |
| Total | **30** | **25** | **20** | **30** | **20** | **40** | **8** | **25** | **40** | **100** |

Registrul conține și o destinație în ciornă, un traseu în evaluare și un traseu arhivat. Cele 65 de solicitări includ 25 în lucru și 40 închise, necesare pentru 30 de participări confirmate și 10 anulate. Patru colecții adaugă nouă recomandări și 50 de legături. Există 203 legături editoriale în total.

## Matrice de acoperire

| Entitate | Țintă | Actual | API și relații | WEB | KM0 | Media și dependențe |
| --- | ---: | ---: | --- | --- | --- | --- |
| Destinații | 30 | 31 | Fișe, universuri, poziții și relații | 30 vizibile | Registru și editare | Parțial, 20 cu hero. Manifest media. |
| Trasee | 25 | 27 | Fișe, versiuni, dovezi și destinații | 25 schițe demonstrative | Registru, geometrie și dovezi | 25 hero. Accesul real cere aprobare. |
| Experiențe | 20 | 20 | Organizator, destinație, traseu, sesiuni și echipament | Operațional ca demonstrație | Registru și operare | 20 hero și 20 galerii. |
| Articole | 30 | 30 | Tip editorial în registrul canonic și relații | Journal, listare, filtrare și detaliu | Editor dedicat absent | 30 hero. Contract intern lipsă pentru editare în KM0. |
| Evenimente | 20 | 20 | Sesiuni selectate pentru Ride Together, cu referință la experiență | Calendar și hartă | Calendarul existent | 20 hero ale experiențelor. |
| Sesiuni | 40 | 40 | Calendar și capacitate | Stări, date și tarife demonstrative | Calendar și fișă de sesiune | Au imaginea experienței în calendarul Ride Together. |
| Organizatori | 8 | 8 | Profil canonic legat de experiență și sesiune | Nume fictiv în fișa experienței | Registru și profil | Aprobarea identității și operațiunilor reale este separată. |
| Adventure 365 | 4 | 4 | Colecții cu relații către fișele existente | Pagini de sezon | Editor dedicat absent | 4 hero. Contract intern lipsă pentru editare în KM0. |
| Echipament | 100 | 109 | Referințe la produse canonice, incluzând nouă asocieri de sezon | Imagini și prețuri demo din catalogul existent | Fișa experienței | Referințe editoriale. Oferta comercială și compatibilitatea urmează contractele de catalog. |
| Repere Adventure Map | 30 | 30 | Coordonate editoriale din destinații, reutilizate ca repere pentru celelalte tipuri | Grilă geografică și filtre | Poziția în fișa destinației | Hartă de bază cartografică absentă. Dependență externă. |
| Solicitări | 25 | 65 | 25 în lucru și 40 închise, legate după caz de destinație, experiență sau sesiune | Calendar demonstrativ | Coadă și fișă de solicitare | Contractul personal Adventure Club este în [EST-96](https://estbike.atlassian.net/browse/EST-96). |
| Participări | 40 | 40 | 30 confirmate și 10 anulate, cu capacitate și prezență | Stări agregate ale sesiunilor | Detaliu solicitare și calendar | Activitatea personală în Club este în [EST-96](https://estbike.atlassian.net/browse/EST-96). |

## Matrice WEB verificată

Endpointurile din tabel folosesc prefixul `/v1/public/adventure`. `browse` acceptă filtre și paginare. Asocierea către Build Your Kit reutilizează contextul de univers. O configurație completă de kit dependentă de experiență este un contract separat.

| Pagini | Endpoint și entitate | Acoperire | Stare |
| --- | --- | --- | --- |
| `/` | `browse` pentru articole și sezoane, `sessions` pentru Ride Together | Articole, patru colecții și activitatea selectată | Operațional în demo |
| `/adventure-hub`, `/descopera/trasee-snow` | `content` pentru destinații, trasee și experiențe | Legături către registre și fișe | Operațional în demo |
| `/adventure-hub/exploreaza` și `/adventure-hub/{destinatii,trasee,experiente}` | `browse` pe tip | 30, 25 și 20 fișe vizibile | Operațional în demo, media destinațiilor parțială |
| `/adventure-hub/{destinatii,trasee,experiente}/:slug` | `content/:kind/:slug` și `sessions?experienceId=…` | Relații până la articol, echipament, kit și calendar | Operațional în demo. Traseele sunt schițe fără navigare. |
| `/adventure-hub/articole`, `/adventure-hub/articole/:slug` | `browse?kind=article` și `content/article/:slug` | 30 articole demo cu hero, text și relații | Operațional în demo. URL-urile prototipurilor editoriale anterioare rămân disponibile. |
| `/adventure-hub/adventure-365`, `/adventure-hub/adventure-365/:season` | `browse?kind=season`, `content/season/:slug`, detalii asociate și sesiuni | 4 colecții, fiecare cu universuri, repere, evenimente și echipament | Operațional în demo |
| `/evenimente` | `sessions?events=true` | 20 sesiuni evidențiate, inclusiv deschise, complete, încheiate și anulate | Operațional în demo |
| `/adventure-map`, `/descopera/adventure-map` | `browse` și `sessions?events=true` | 30 destinații, plus filtre de trasee, experiențe și evenimente | Parțial. Grilă de coordonate fără hartă de bază. |
| `/adventure-club` | `sessions?events=true&status=open` | Previzualizare calendar din aceleași sesiuni | Parțial. Contul personal nu are contract Adventure. |
| `/moto`, `/velo`, `/atv-ssv`, `/snow`, `/marine` | `browse` filtrat pe univers | Aceleași fișe canonice de traseu sau destinație, articole și experiențe | Operațional în demo |

## Validare

- Chromium a deschis 32 de pagini la 1440 și 390 px. Toate cele opt spații KM0 au fost verificate pe ambele dimensiuni.
- În WEB am verificat paginarea, filtrarea și navigarea destinație → experiență → echipament → Kit Builder → articol.
- În KM0 am verificat filtrarea, sortarea, editarea, salvarea și reîncărcarea unei ciorne. Am verificat tranzițiile ciornă → evaluare → ciornă și afișarea dovezilor contradictorii.
- API a trecut 68 de teste, cu două integrări opționale omise în această rulare. Testele generale au folosit o bază separată, iar testul Adventure a folosit propriile identificatoare temporare și a păstrat datasetul persistent.
- Cu flagul WEB oprit, același PostgreSQL nu a returnat fișele demonstrative. Cererea pentru detaliul unui traseu demonstrativ a returnat 404.
- Reexecutarea seed-ului a raportat că datasetul este deja instalat. Datele rămân disponibile în `km0_demo_local`.
