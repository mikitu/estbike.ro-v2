# Verificare vizuală · Piatra Craiului MTB

Fișa canonică `piatra-craiului-mtb` folosește o compoziție WEB dedicată, alimentată prin API-ul Adventure Hub. Celelalte fișe păstrează compoziția pe care o foloseau. Verificarea a folosit PostgreSQL local în mod read-only și a păstrat fișa la revizia existentă.

## Comparație cu macheta

Macheta furnizată are 853 × 1280 px. În dosarul de materiale EST BIKE, folderul `piatra-craiului-mtb-acceptance` conține originalul `referinta.jpg`, comparația `comparatie-finala.jpg` și capturile integrale `final-853.png`, `final-1440.png` și `final-390.png`. Comparația păstrează lățimea și înălțimea de referință înainte de redimensionarea pentru prezentarea alăturată.

| Secțiune | Poziție verticală în referință | Poziție verticală în Chromium, 853 px |
| --- | ---: | ---: |
| Hero | 39 px | 39 px |
| Datele traseului | 248 px | 249 px |
| Descriere, hartă și suprafață | 321 px | 322 px |
| Detalii, etape și puncte de interes | 545 px | 545 px |
| Fotografii | 742 px | 742 px |
| Pregătire, kit și sfat de planificare | 869 px | 867 px |
| Trasee și articole | 1004 px | 1008 px |

Prima comparație a evidențiat trecerea abruptă dintre copertă și fundal, o etichetă de hartă prea compactă și înălțimea rândului de pregătire. Iterația finală a ajustat decupajul și gradientul copertei, a despărțit numele reperului de explicație, a redat sfatul de acces lângă hartă și a păstrat echipamentul în panoul de pregătire. La 390 px, grilele principale se așază pe o coloană. Site-ul păstrează antetul și subsolul comune la toate lățimile.

## Date și imagini

- Fișa are intervale orientative de 25–40 km și 4–6 h, două etape propuse și un reper asociat. Harta indică Moieciu de Jos. Altitudinile, profilul, procentele de suprafață, variantele de acces și linia circuitului din machetă ar necesita date suplimentare. Acțiunea principală deschide harta cât timp nu este disponibil un GPX eligibil.
- Banda de fotografii folosește două imagini ilustrative existente pentru Piatra Craiului, marcate ca atare. Compoziția afișează media canonică de tip galerie atunci când este publicată. Folosește cele două trasee și două articole legate de fișă. Coperta canonică existentă pentru articolul despre trusa de pană a fost preluată fără modificări din biblioteca de lucru EST BIKE.
- Ilustrația `mtb-kit-illustration.webp` a fost generată cu ImageGen pentru compoziția panoului Build Your Kit. Arată tipuri de echipament, fără legături către produse sau afirmații de compatibilitate. Butonul deschide configuratorul în contextul VELO/MTB.
- Fișa nu are un sfat Nea Gică publicat și asociat. În acea poziție apare textul canonic despre sezon. Când există un sfat eligibil asociat, componenta îl redă cu portretul aprobat.

## Probe funcționale

Chromium a verificat la 853, 1440 și 390 px încărcarea imaginilor, lipsa derulării orizontale și subsolul. Au fost probate saltul la hartă, zoom-ul, deschiderea Adventure Map, copierea linkului canonic și afișarea lui când clipboardul este blocat, Build Your Kit și legăturile către trasee și articole. „Salvează” păstrează fișa în browserul curent. Fișele conceptuale rămân în afara endpointului operațional, fără geometrie publică ori GPX.

ESLint pe fișierele schimbate, TypeScript și buildul de producție cu webpack au trecut. Buildul implicit Turbopack nu a putut rezolva dependențele legate simbolic din worktree-ul de verificare. Nu s-au executat importuri sau deploy-uri. [EST-129](https://estbike.atlassian.net/browse/EST-129).
