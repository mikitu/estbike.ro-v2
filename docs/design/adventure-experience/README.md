# Detaliu experiență

[Macheta aprobată, 1015 × 1549](reference.png) stabilește compoziția. Păstrează antetul și subsolul globale, fotografia panoramică, acțiunile, atributele compacte, introducerea cu fotografie sau video real, zilele lângă Adventure Map, echipament, sfat eligibil, acces, galerie, destinații, experiențe și lecturi canonice. Folosește [componenta comună](../../../apps/web/components/adventure/experience-feature.tsx) în toate universurile.

Compară capturi Chromium integrale la 1015, 1920, 1440, 1024, 768 și 390 px. Verifică decupajele, încărcarea, ordinea, tastatura, salvarea, distribuirea, kitul, atribuirea, zoomul, reperele, galeria și navigarea. Testează separat o propunere fără înscrieri și o experiență cu sesiuni. Verifică în KM0 ordonarea, revizia, accesul, drepturile și refuzul referințelor invalide. Repetă importul în izolare și verifică lipsa duplicatelor. Documentează diferențele fără scor estimat.

## Retezat · referință canonică aprobată, revizia 3

[Manifest](../../../apps/api/scripts/adventure-discovery/retezat-experience-v1.json) · [Import](../../../apps/api/scripts/adventure-discovery/import-experience.cjs) · [Skill](../../../.agents/skills/gpsu-experience-builder/SKILL.md)

Din apps/web, setează ESTBIKE_API_BASE_URL la API-ul local și ESTBIKE_EXPERIENCE_PREVIEW_MANIFEST la calea absolută a manifestului înainte de pornirea serverului de dezvoltare. Deschide /adventure-hub/experiente/tura-cu-cortul-retezat. În apps/api, după build, execută `node scripts/adventure-discovery/import-experience.cjs --dry-run` cu baza locală de dezvoltare. Opțiunea --apply cere acordul proprietarului. Testul experience-builder.test.cjs folosește EXPERIENCE_REHEARSAL=1 pentru copii temporare cu rollback. Nu se acordă permisiuni suplimentare rolului aplicației.

[Dosarul itinerarului, distanțele, ipotezele de timp și accesul](itinerary.md). Coperta ilustrativă existentă și cele opt ilustrații EST BIKE realizate cu OpenAI ImageGen au roluri distincte. Patru cadre apar în introducere, cele două zile și echipament. Celelalte patru deschid galeria. Relieful folosește Copernicus și ESA WorldCover. Sfatul „Proba cu bagajele pline” este publicat în registrul Nea Gică și asociat prin UUID. Ambele articole existente sunt disponibile prin API în producție.

Opțiunea explicită `--approved` pe manifestul inclus este rezervată aprobării simultane a fișei și sfatului. Rularea normală trimite fișa modificată în evaluare. În ECS, `--aws` cere identitatea taskului de import, RDS prin TLS, administrator activ și verificarea obiectelor S3 înaintea referințelor. Execută întâi simularea. Nu reutiliza aprobarea pentru alte fișe.

## Capturi canonice după import

[1015](preview-1015.webp) · [1920](preview-1920.webp) · [1440](preview-1440.webp) · [1024](preview-1024.webp) · [768](preview-768.webp) · [390](preview-390.webp)

Capturile integrale Chromium au aceleași dimensiuni înainte și după import, fără depășiri orizontale ori imagini lipsă. RMSE normalizat între capturile JPEG este între 0,00137 și 0,00267. Diferențele mici de pixeli nu schimbă compoziția. Macheta rămâne sursa de design. Pentru regresii compară cu randările de mai sus, inclusiv cardul unic de destinație și subsolul global.

Acceptanța locală acoperă 13 teste API și 15 teste web, import repetat fără modificări, reordonare de zile și etape în KM0 fără rescrierea fișei aprobate, galerie cu tastatura, expandare, zoom, salvare, copierea URL-ului, Build Your Kit și navigarea la destinație, trei experiențe și două ghiduri. În producție s-au verificat prin API cele două zile, sfatul asociat și egalitatea binară a celor opt fișiere. Fișa rămâne o propunere fără rezervare.
