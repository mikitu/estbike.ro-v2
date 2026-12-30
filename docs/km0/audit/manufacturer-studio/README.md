# EST-177 · Fișa producătorului

Implementare locală pentru verificarea lui Mihai. [Referința și corecțiile](../../../design/km0/producatori/README.md) descriu direcția aprobată. Capturile arată interfața implementată, în așteptarea verdictului vizual.

| Tab | Arctic Cat · demo | Daytona · real | Mobil demo | Mobil real |
|---|---|---|---|---|
| Prezentare generală | [1672 px](1672-general.png) | [1672 px](1672-real-general.png) | [390 px](mobile-general.png) | [390 px](mobile-real-general.png) |
| Date comerciale | [1672 px](1672-relatie.png) | [1672 px](1672-real-relatie.png) | [390 px](mobile-relatie.png) | [390 px](mobile-real-relatie.png) |
| SEO și publicare | [1672 px](1672-publicare.png) | [1672 px](1672-real-publicare.png) | [390 px](mobile-publicare.png) | [390 px](mobile-real-publicare.png) |
| Documente | [1672 px](1672-documente.png) | [1672 px](1672-real-documente.png) | [390 px](mobile-documente.png) | [390 px](mobile-real-documente.png) |
| Istoric și audit | [1672 px](1672-audit.png) | [1672 px](1672-real-audit.png) | [390 px](mobile-audit.png) | [390 px](mobile-real-audit.png) |

## Rezultate

- Chromium, pagini complete. Meniul lateral este restrâns prin butonul KM0 în capturile mobile. Au fost verificate cele cinci taburi la 1920, 1672, 1440, 1280, 1024, 768 și 390 px pentru Arctic Cat și la 1672, 1440 și 390 px pentru Daytona. În toate cele 50 de combinații, lățimea documentului a coincis cu cea a ferestrei.
- Referința are un logo lat, un site și o dată. Datele locale Arctic Cat nu oferă aceste valori în fișă. Compoziția păstrează antetul, coloanele, cardurile, pictogramele și taburile. Există o singură conversie și un singur editor, cu salvare contextuală. Acțiunile comune sunt pe indicatori. Shellul KM0 păstrează bara de sesiune și meniul existent.
- Pe date locale izolate, cu API NestJS, PostgreSQL și S3 local, Chromium a verificat editarea și recitirea descrierii, validările de slug și HTTPS, blocarea conversiei pe modificări nesalvate, refuzul și confirmarea conversiei, ciorna reală neclasificată, [evenimentul de audit](isolated-audit.png), salvarea relației și SEO și publicarea explicită. Probe PNG neutre de 900 × 170, 400 × 400 și 160 × 480 au verificat încărcarea, înlocuirea, proporțiile cu scale-down și eliminarea. Nicio probă nu a fost atașată datelor utilizatorului.
- Anularea a restaurat valoarea salvată. Navigarea cu săgeată și Enter a păstrat filtrul demo. Toate cele șase destinații au răspuns cu HTTP 200 în contextul producătorului. Pentru imaginile modelelor a fost pornit WEB local pe portul 3000.
- API Showroom și frontend-bootstrap au trecut 6/6 teste, inclusiv operațiuni pe documente, concurență, permisiuni și conversia individuală în ordinea dependențelor. KM0 local-http a trecut 4/4 cu rol limitat. Au trecut compilarea API, regenerarea și compararea contractelor, TypeScript, ESLint și buildul de producție KM0.
- Domeniul verificat acoperă fluxurile Showroom indicate. Nu s-a rulat întreaga suită a monorepo-ului. Pentru logo s-au testat în browser fișiere PNG. Nu s-a verificat individual fiecare codec. Nu s-a făcut deploy sau merge.

## Fișiere

În apps/km0/features/showroom, manufacturer-studio.tsx și manufacturer-studio.css definesc structura și stilurile, manufacturer-fields.tsx editorul și protecția formularelor, manufacturer-logo.tsx și controls.tsx gestionarea imaginilor. detail.tsx, forms.tsx, library.tsx și showroom.css păstrează operațiunile existente în noul aranjament. În apps/km0/components, entity-editor.tsx acceptă pictograme și URL-uri cu filtre. Standardul este legat din apps/km0/AGENTS.md, Picasso, Uzi și docs/design/km0-ui-standards.md.
