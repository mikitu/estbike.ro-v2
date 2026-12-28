# Destinație Adventure Hub · referință vizuală aprobată

[Macheta originală, 1133 × 1388 px](reference.png) reprezintă detaliul destinației **Zărnești și Piatra Craiului**. Pentru implementări și rafinări, folosește [captura integrală aprobată de proprietar la 1133 px](approved-render-1133.png) ca referință canonică de randare. Fișele canonice, sursele și drepturile stabilesc ce poate apărea pentru fiecare loc.

| Zonă | Compoziție și comportament |
| --- | --- |
| Hero | Antet global, breadcrumb, fotografie cinematică, gradient natural în spatele titlului, text compact și cele două acțiuni către trasee și Adventure Map. |
| Bandă de atribute | Panou lat de cărbune cu pictograme, separatoare și valori adaptate câmpurilor documentate. Distinge altitudinea localității de intervalul regional. |
| Poveste și pregătire | Trei coloane la desktop cu povestea în stânga, cadrul editorial în mijloc și rândurile compacte de pregătire în dreapta. Utilizează galeria când cadrul este o fotografie. |
| Trasee și descoperire | Carduri fotografice la stânga și repere fotografice compacte la dreapta. Folosește traseele legate canonic și pozițiile documentate. |
| Colecții și natură | Cardurile Adventure 365 ocupă zona lată. Panoul lateral are o imagine regională și text suprapus. Doar colecțiile eligibile ale destinației apar aici. |
| Galerie și lecturi | Refolosește galeria foto și cardurile editoriale WEB. Legăturile merg la articolele publicate. |
| Abonare | Un singur panou compact cu titlu, text legat de destinație, nume, email, acord de confidențialitate și acțiune. |
| Identitate | Antet și subsol globale, suprafețe de cărbune, titluri condensate, roșu WEB și densitatea referinței. KM0 păstrează stilul administrativ portocaliu. |

La mobil, stivează zonele în ordinea lor de lectură și păstrează decupajele, ierarhia, acțiunile și aria de interacțiune. Inspectează pagina Chromium integrală la 1133 px și compară cu macheta pentru fiecare zonă. Verifică separat 1920, 1440, 1024, 768 și 390 px. Înregistrează justificarea secțiunilor pentru care registrul nu are conținut eligibil.

[Fluxul GPS-u’ pentru destinații](../../../.agents/skills/gpsu-destination-builder/SKILL.md) · [Harta Adventure Map aprobată](../adventure-map/README.md) · [Candidatul versionat Zărnești](../../adventure-hub/zarnesti-destination-import.md)

## Verificarea implementării Zărnești

Previzualizarea WEB folosește fișa publicată `zarnesti-brasov` și candidatul versionat, numai în dezvoltare pe loopback și numai când UUID-ul și slugul coincid. Lansează WEB cu `ESTBIKE_API_BASE_URL` către API-ul local și `ESTBIKE_DESTINATION_PREVIEW_MANIFEST` către calea absolută a manifestului. Deschide `/adventure-hub/destinatii/zarnesti-brasov`. Harta folosește același candidat când aceste condiții sunt îndeplinite. Previzualizarea KM0 citește revizia salvată prin API-ul autorizat.

| Verificare | Rezultat |
| --- | --- |
| Chromium la 1133, 1920, 1440, 1024, 768 și 390 px | Capturi integrale, antet și subsol, fără derulare orizontală sau imagini vizibile neîncărcate. Pagina folosește antetul și subsolul WEB comune. |
| Comparație cu macheta la 1133 px | Au fost corectate spațiul gol sub fotografia traseului, proporțiile panoului de pregătire, dimensiunea cardului experienței și textul mobil al acestuia. Panourile păstrează aspectul compact, iar fotografia documentară arată creasta din Poiana Zănoaga. Galeria și reperele folosesc cadre din regiune, cu credite. |
| Date asociate | Registrul public local are un traseu, o experiență editorială și o destinație înrudită propusă. Galeria ocupă poziția colecțiilor când lipsesc colecțiile eligibile. Lecturile apar dacă există articole canonice publicate. Previzualizarea folosește o fotografie pentru introducere. |
| Navigare și interacțiuni | Verificate filtrul de trasee, linkul spre fișa MTB, deschiderea și revenirea din hartă, selecția Prăpăstiilor Zărneștilor, atribuirea hărții, galeria, detaliile de vizitare și validarea formularului. |
| PostgreSQL, API și KM0 | Migrarea a trecut două execuții. API-ul a validat relațiile de traseu, experiență și colecție în date izolate, verificarea, drepturile media și consimțământul pentru abonarea unică. Au trecut 81 de teste API și șase teste separate de regresie Adventure Hub. KM0 a salvat o fișă izolată și i-a redat previzualizarea autorizată. |
| Candidat și skill | Manifestul a verificat imaginile și relațiile. Simularea și reaplicarea în baza izolată au confirmat idempotența și protejarea reviziilor operate. Două sesiuni Codex proaspete au găsit skill-ul și sursele. |

Proprietarul a aprobat vizual compoziția. Importul în registrul local canonic este o operație distinctă. Permisiunea pentru geometria, profilul și fișierul GPX aferente circuitului MTB nr. 5 rămâne în fluxul de verificare a accesului. Jira a răspuns cu 403 la căutarea proiectului, deoarece aplicația conectată nu este instalată pe instanță.

Refinarea păstrează textele aprobate și reduce spațiul sub zona de experiențe. Cardul informativ deschide fișa canonică prin „Vezi experiența”. Cardul Moieciu de Jos folosește fotografia documentară din [inventarul de coperți](../../adventure-hub/destination-cover-inventory.md) în previzualizarea locală, cu trimitere la sursă și licență. În randarea publică, coperțile provin din fișele asociate. Relațiile Adventure 365 și lecturile deja publicate rămân disponibile când registrul le furnizează.

Verificarea de după aprobare a deschis CTA-ul experienței, fotografia și creditul Moieciu de Jos, galeria și harta din Chromium. O colecție creată strict pentru test a apărut în card și s-a deschis la slugul său canonic. Verificarea HTTP a confirmat drepturile media și abonarea unică cu consimțământ, iar KM0 a salvat, redat și arhivat o ciornă pe copia locală. După acceptanța detaliului au fost reverificate indexul, paginarea, filtrele și navigarea prin hartă.
