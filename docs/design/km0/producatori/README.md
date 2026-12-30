# KM0 Showroom Entity Management Standard

[Referința vizuală furnizată de Mihai](reference.png) stabilește compoziția fișei de producător. Acceptarea implementării se face separat, pe capturile din Chromium. Aplică extensia de mai jos împreună cu [standardul comun KM0](../../km0-ui-standards.md).

## Fișele Showroom

Pentru producători, modele, configurații și variante, listări comerciale, accesorii OEM și documente asociate, păstrează entitatea curentă în prim-plan. În antet grupează imaginea, numele, producătorul, identificatorul lizibil, universurile și stările disponibile. Afișează data modificării numai dacă există. Păstrează contextul registrului, tabul și permisiunile la navigare și salvare.

Pe desktop, sub antetul compact și taburile cu pictograme, folosește două coloane în proporție aproximativă de 2 la 1. În stânga apar informațiile editabile, indicatorii și asocierile suplimentare. În dreapta apar identitatea vizuală și validarea. Pe ecrane înguste, treci la o coloană, repliază indicatorii și păstrează taburile accesibile prin derulare și tastatură. Refolosește EditorTabs, EditorCard, StudioPanel, StudioMetric, ShowroomImage și MutationForm din KM0. Folosește lățimi potrivite conținutului, descrieri în fontul aplicației și acțiuni grupate lângă formularul afectat.

Un indicator arată totalul API, inclusiv zero. O valoare absentă rămâne distinctă. Pentru modele, variante, listări, documente și accesorii OEM, folosește registrul canonic filtrat după producător. Eticheta „Listări active” exprimă indicatorul, iar „Vezi listările” deschide toate listările producătorului. Păstrează accesul la media în contextul fișei. Evită dublarea linkurilor.

## Resurse

- Logo-urile, simbolurile și mărcile tipografice se văd integral. Folosește contain sau scale-down, păstrează proporțiile, transparența și spațiul interior într-o zonă limitată. Verifică forme orizontale, pătrate și verticale. Distinge lipsa asocierii de fișierul inaccesibil.
- Fotografiile de produs și vehicul folosesc galeria și regulile de încadrare ale galeriei. O fotografie principală nu poate ține locul unui logo.
- Documentele păstrează tipul, accesul, versiunea, proveniența și asocierile disponibile. Separă retragerea unei asocieri de arhivarea unui fișier. Folosește biblioteca pentru metadate și asocieri.

## Date comerciale și conversie

Existența în catalog, relația comercială, calitatea de dealer autorizat, furnizorul, configurația și oferta sunt concepte independente. Nu deduce disponibilitatea din model sau din existența unei listări. Separă marcajul demo, verificarea, validarea pentru publicare și starea editorială.

Afișează o singură acțiune „Transformă în date reale” în antet pentru fișele eligibile. Explică dependențele și păstrează confirmarea, revizia, permisiunile, validarea și auditul serverului. Arată rezultatul confirmat. Conversia producătorului păstrează identitatea și trece fișa în ciornă. Modelele și configurațiile se convertesc individual, în ordinea dependențelor. Relația și publicarea se decid explicit.

## Particularitățile producătorului și corecții față de imagine

1. Prezentarea generală păstrează singura acțiune de conversie în antet. Editorul activ permanent afișează Salvare și Anulare la modificare. Protejează schimbările nesalvate. Păstrează tranzacțiile separate.
2. Afișează numai logo-ul asociat. Nu copia sigla, site-ul, descrierea, datele, stările, numărul de modele sau universurile din exemplul Arctic Cat. Universurile configurate și cele moștenite din modele au surse distincte.
3. Descrierea este text simplu de maximum 4.000 de caractere conform contractului actual. Evită bara de formatare până când API și WEB acceptă același format. Păstrează identificatorul existent și validează HTTPS.
4. Date comerciale separă clasificarea și capabilitățile locațiilor. „Neclasificată” indică absența unei clasificări în KM0. SEO și publicare folosește metadatele salvate, blocajele și tranzițiile reale. Starea de validare se calculează automat.
5. Documente separă biblioteca de fișierele încărcate direct. Istoric și audit rămâne doar pentru citire, cu evenimente traduse și detalii tehnice la cerere. Explică restricțiile demo în taburile afectate.

## Brand Experience Center

Pentru administrarea conținutului de producător, conform [standardului Brand Experience Center](../../brand-experience.md). Consultă secțiunile Despre, Tehnologii, Accesorii OEM, Documente și Service și garanție înainte de modificări.
