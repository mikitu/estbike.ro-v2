# Redactarea sfaturilor Nea Gică

Pentru Sfatul zilei și răspunsuri scurte de atelier, deschide [skillul Nea Gică](../../.agents/skills/nea-gica-daily-tips/SKILL.md). Pentru un articol, deschide [fluxul Editorial Crew](editorial-crew.md#intrare-obligatorie), inclusiv când articolul include un sfat.

## De la cerere la ciornă

1. Identifică situația, universul, categoria și acțiunea utilă. Fluxul acoperă sfaturi individuale, loturi, pregătire de sezon, verificări la plecare, mituri, greșeli frecvente și întrebări din comunitate.
2. În AUTO, pregătește direct textul pe baza datelor disponibile. În INTERACTIVE, folosește observația furnizată sau cere informația care schimbă îndrumarea. Păstrează textul confirmat când proprietarul cere o revizie punctuală.
3. Citește în română fiecare titlu și sfat. Verifică gestul concret, condițiile și ce urmează dacă verificarea indică o problemă. Pentru un lot, elimină repetițiile de abordare și respectă ordinea cerută.
4. Predă textul în formatul din [contractul Daily Tips](../../apps/api/src/modules/adventure/daily-tips.contract.ts). `headline` are o singură linie și cel mult 100 de caractere. `content` are cel mult 600. `universe` este `moto`, `velo`, `atv-ssv`, `snow` ori `marine`. `category` este `equipment`, `maintenance`, `riding` ori `preparation`. Ține sursele și observațiile de verificare lângă ciornă, iar versiunile pentru social sau notificări în câmpuri separate de conținutul trimis API-ului.

Redactarea nu pornește operațiuni de publicare, programare sau trimitere de notificări. Pentru o operațiune solicitată explicit, [fluxul KM0](../km0/daily-tips.md) stabilește drepturile de evaluare, publicare, programare și retragere. Când revizuiești un sfat existent, verifică ID-ul și versiunea curentă. Publicarea programată folosește calendarul Europe/Bucharest.

## Relația cu articolele și WEB

Rezolvă sfaturile din articole prin `dailyTipId` al unui sfat public eligibil. Omiterea cardului sau un blocaj consemnat intern păstrează fluxul corect când sfatul potrivit nu e disponibil. Homepage-ul și arhiva `/nea-gica` folosesc proiecția publică Daily Tips. Identitatea aprobată folosește același portret în secțiunea extinsă și widgetul restrâns. Un sfat nou actualizează indicatorul după ID, păstrând alegerea de afișare a vizitatorului.
