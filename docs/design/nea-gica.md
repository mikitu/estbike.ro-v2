# Sfatul zilei cu Nea Gică

## Amplasare și interacțiune

`NeaGica` se montează pe homepage imediat înainte de `AdventureUniverses`. Cardul folosește portretul aprobat, grafitul de atelier, chenarul roșu și fonturile EST BIKE WEB. Data publicării se afișează în română, în fusul orar Europe/Bucharest. Pe mobil, textul și comenzile apar sub portret.

Butonul X eliberează spațiul cardului și transferă focusul la widget. Redeschiderea mută focusul la titlu și aduce secțiunea în cadru când este necesar. Tranziția de redeschidere durează 180 ms și respectă preferința pentru mișcare redusă.

Cheia `estbike.nea-gica` din `localStorage` păstrează separat starea restrânsă și ultimul ID canonic văzut. Un alt ID afișează punctul roșu în widgetul restrâns. Titlul sfatului marchează ID-ul ca văzut când cel puțin jumătate din el este vizibilă în fila activă. Preferința se propagă între file și rămâne valabilă când conținutul se schimbă.

Widgetul rămâne în stânga jos cu spațiu pentru zonele de siguranță ale ecranului. Pe mobil, meniul și notificarea coșului au prioritate. Nu există un banner de consimțământ sau o bară de navigație inferioară în homepage-ul curent. Controalele viitoare care ocupă partea inferioară pot seta `--discovery-bottom-offset` pe un element părinte sau semnala un panou activ prin `data-discovery-bottom-overlay`. Componenta se poate monta ulterior pe pagini de descoperire aprobate.

## Sursa de publicare și arhiva

[Registrul KM0](../km0/daily-tips.md) alimentează homepage-ul și arhiva de la `/nea-gica` prin proiecția publică Daily Tips. Homepage-ul afișează sfatul public al zilei curente, după calendarul Europe/Bucharest, și ascunde secțiunea în zilele fără sfat. Arhiva include fiecare sfat programat începând de la miezul nopții în ziua rezervată. CTA-ul deschide arhiva. Arhiva refolosește portretul aprobat, afișează textul integral și paginează sfaturile publicate. Retragerea elimină sfatul din ambele suprafețe. Corectarea unui sfat păstrează ID-ul folosit pentru indicatorul de citire.

## Acceptare vizuală locală

[Referință originală](../../assets/screenshots/nea-gica/reference.png) · 1178 × 1335 px.

| Ecran Chromium | Card deschis | Widget restrâns |
| --- | --- | --- |
| Desktop, 1178 × 1335 | [Captură](../../assets/screenshots/nea-gica/desktop-expanded.png) | [Captură](../../assets/screenshots/nea-gica/desktop-collapsed.png) |
| Mobil, 390 × 844 | [Captură](../../assets/screenshots/nea-gica/mobile-expanded.png) | [Captură](../../assets/screenshots/nea-gica/mobile-collapsed.png) |

Capturile provin din homepage-ul real rulat local, cu textul ilustrativ al machetei și o adresă de arhivă injectate exclusiv într-o copie temporară a aplicației. Al doilea ID de test simulează o publicare nouă și afișează punctul roșu în captura mobilă a widgetului. Build-ul local, verificarea TypeScript și ESLint au trecut. Diferențele din antet, hero și universuri provin din pagina existentă. În card, comparația a dus la ajustarea dimensiunii titlului și la întunecarea imaginii din dreapta. Fonturile și culoarea urmează tokenurile existente. CTA-ul are o zonă de apăsare de 44 px, iar X-ul folosește spațiul de lângă dată.

Verificările Chromium au acoperit ordinea secțiunilor, eliberarea spațiului, Enter și Space, transferul focusului, redeschiderea din afara cadrului, mișcarea redusă, reîncărcarea, navigarea către coș și înapoi, păstrarea stării la schimbarea ID-ului, dispariția punctului roșu și absența widgetului în coș, checkout și autentificare. Au mai fost verificate vizitele ulterioare, sincronizarea între file și tranziția de 180 ms. Pe mobil au fost verificate lățimile de 320 și 390 px, meniul real și prioritatea simulată a notificării coșului și a unui panou inferior de consimțământ.
