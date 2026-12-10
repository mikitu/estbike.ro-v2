# Registre KM0 pentru Showroom și Service

## Decizie

KM0 folosește aceiași producători, modele, configurații, listări și identificatori de catalog ca API-ul public. Stările de publicare nule din rândurile anterioare păstrează comportamentul existent. O asociere OEM identifică varianta vehiculului, SKU-ul comercial și versiunea de document folosită ca dovadă. Fișierele private sunt livrate numai după verificarea permisiunilor în API.

Solicitarea service, programarea și ordinul au referințe operaționale separate și păstrează legăturile canonice. Calendarul, programările și echipa folosesc aceleași orare, excepții și resurse. Intervalele sunt exprimate în ora Europe/Bucharest și verificate în aceeași tranzacție cu alocarea. Resursele existente păstrează un loc simultan implicit. O capacitate mai mare se aplică numai după configurare. Orarele cu valabilitate au prioritate în perioada definită. Modificarea programului de bază păstrează valorile vechi în istoric.

Cerințele de competență și certificare sunt configurate per serviciu și atelier, iar certificarea trebuie să fie valabilă la data alocării. Rolul de atelier nu modifică permisiunile și nu creează un cont. Capacitatea de echipă reprezintă minute de lucru configurate după excepții, deduplicate pe persoană și zi. Timpul programat, ordinele deschise, manopera estimată și timpul efectiv sunt afișate separat.

Rezervarea unei piese blochează disponibilitatea. Eliberarea produce ieșirea fizică, înregistrarea consumului păstrează soldul de la eliberare, iar returul utilizabil produce o intrare auditată. Devizul calculează totalurile în API, cu TVA și referința declarate pentru poziție. Istoricul de service reține un snapshot la predare. Corecțiile și recomandările se adaugă fără a rescrie sursa.

## Verificare

Migrațiile 030–037 sunt aditive. Testele folosesc scheme PostgreSQL izolate. Testul integrat de atelier pornește de la o solicitare și verifică recepția, manopera și controlul final, inclusiv stocul, acordul clientului și istoricul generat la predare.
