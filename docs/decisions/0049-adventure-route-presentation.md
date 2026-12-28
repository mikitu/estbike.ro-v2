# 0049 · Prezentarea fișei Adventure Route Detail

Implementat în fluxul de acceptare [EST-133](https://estbike.atlassian.net/browse/EST-133).

## Problemă

Referința Adventure Route Detail are o compoziție fotografică de pregătire și distribuie informația lângă etapa, harta sau sursa relevantă. Fișa comună afișa fotografia de kit doar pentru MTB, ascundea informația de acces în panoul pliat și aduna alte legături într-o secțiune generică. Asocierea dintre repere și fotografii era calculată separat în fișă și în Adventure Map.

## Decizie

Fișa comună alege fotografia autorizată a kitului după univers și activitate. Activul Road este o ilustrație de categorie EST BIKE realizată cu ImageGen pe baza compoziției aprobate MTB. Ambele imagini rămân asociate numai disciplinelor pentru care au fost pregătite. Imaginea Road arată o cască de șosea, un strat antivânt, un bidon, o trusă de pană și o lumină. Funcția comună pentru fotografiile reperelor folosește fișiere documentare din biblioteca publică a fișei și potrivește numele din legendă cu reperul din contract.

Fișele de traseu acceptă câmpul opțional `details.heroFocalPoint`, cu valori procentuale `x` și `y` validate între 0 și 100. Randarea folosește acest punct focal pe desktop și decupajul comun pe mobil. Fișele fără câmp folosesc decupajele existente. PostgreSQL păstrează datele în structura JSON a fișei, fără migrare. Editarea KM0 păstrează valorile existente din JSON. Contractul staff generat include noul câmp. Drepturile de acces, relațiile canonice și eligibilitatea imaginilor, profilului și GPX-ului păstrează regulile existente.

Accesul esențial este vizibil lângă suprafață. Zona de orientare găzduiește legăturile cu destinațiile și răspunsurile despre traseu. Clipurile apar lângă galerie. Compoziția compactă se aplică după conținutul disponibil și folosește șablonul comun.

## Verificare

Se compară referința vizuală și randarea desktop și mobil pentru traseul revizuit, un traseu MTB cu fotografie și o fișă cu date puține. Se verifică relațiile și stările media prin Adventure Map și clicurile reale către destinații și kit. Se probează contractul focal cu valori valide și în afara intervalului. Aprobarea proprietarului precedă importul fișei revizuite.
