# Verificare VELO · EST-127

## WEB și comparație vizuală

Pagina testată este `/descopera/trasee-velo`, cu datele servite de API și antetul și subsolul WEB existente. Referința originală are 1024 × 1536 px. Capturile Chromium acoperă pagina completă la 1920, 1440, 1024, 768 și 390 px. Au fost verificate încărcarea imaginilor și lipsa derulării orizontale.

Prima comparație a arătat că grila începea cu 19 px mai jos decât în referință. Hero-ul a fost scurtat, iar încadrarea bicicliștilor și a fotografiei din banner a fost ajustată. După corecție, primul card începe la 558 px față de aproximativ 557 px în referință. Au fost îmbunătățite lizibilitatea descrierilor, contrastul hărții și accesul la filtre pe mobil. A doua comparație păstrează ierarhia arătată în machetă până la ghiduri. Subsolul existent apare în captura integrală.

Fotografiile ilustrative au fost produse cu OpenAI ImageGen pentru 28 de cadre, folosind pozițiile bicicliștilor, anotimpul, suprafața și peisajul fiecărei compoziții drept direcție. Setul acoperă hero-ul, cele cinci file, 16 trasee și șase experiențe. Proveniența și descrierile alternative sunt înregistrate în importul Adventure. Imaginile ghidurilor provin din articolele canonice publicate.

Comparația păstrează diferențele impuse de conținut: fila se evidențiază la selectare, estimările de planificare sunt vizibile, iar marcajul hărții indică destinația. Urcarea cumulată, GPX, disponibilitatea ghidului, capacitatea și acțiunile de rezervare apar numai când fișele le susțin. Sistemul de favorite public nu are încă un tip pentru trasee și experiențe. Detaliul Piatra Craiului are capturi separate pe desktop și mobil pentru revizuirea compoziției.

## Funcțional

- Importul local a validat 28 de imagini și a păstrat în PostgreSQL 16 propuneri de traseu, șase experiențe și 17 destinații. Aplicarea repetată a lăsat neschimbate conținutul, media, relațiile, configurația și auditul.
- Testele din Chromium au acoperit căutarea, navigarea în istoricul browserului, sortarea, paginarea, combinarea filtrelor, legăturile canonice, harta, bannerul, ghidurile și suprafețele pentru MOTO, ATV & SSV, SNOW și WATER & MARINE.
- În KM0, Chromium a verificat configurarea bannerului și a ghidurilor, deschiderea fișei Piatra Craiului și salvarea suprafețelor și dificultății într-o ciornă de test separată. Ciorna de test a fost eliminată la final.
- Suitele API au raportat 83 de teste trecute și trei opționale sărite. Verificările includ eligibilitatea conceptelor, accesul GPX și asupra profilului de altitudine, izolarea înscrierilor și reviziile configurației. WEB și KM0 au trecut compilarea de producție. API și KM0 au trecut lint și verificarea tipurilor. Fișierele WEB modificate pentru această funcție au trecut ESLint.
- Două categorii canonice de echipament și un sfat VELO publicat lipsesc din baza locală. Considerațiile de echipament rămân în fișele de tură, iar legăturile pot fi adăugate când registrele au înregistrări eligibile.

## Sincronizarea AWS

Migrațiile 056 și 057 au fost aplicate pe RDS. Importul aprobat a scris 39 de fișe, 66 de relații între fișe și 37 de legături către ghiduri în detalii. Configurația paginii a primit patru ghiduri canonice publicate. O a doua simulare pe AWS a găsit 39 de fișe neschimbate și zero relații noi.

API-ul ECS folosește revizia 28. Probele publice au confirmat 22 de concepte, compatibilitatea adresei de detaliu pentru clienții existenți și răspunsurile pentru celelalte patru universuri. Conținutul celor 28 de imagini citite prin API a fost identic la nivel de octeți cu fișierele WebP de import. Publicarea proiectelor WEB și KM0 pe Vercel este separată.

Pe AWS, ghidul despre presiunea pneurilor de gravel are doar o fișă demonstrativă. Categoriile de echipament pentru căști și lumini de bicicletă nu au avut corespondent canonic. Configurația păstrează legăturile rezolvate în registrul de producție.
