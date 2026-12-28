# 0051 · Fișa de destinație Adventure Hub

## Decizie

Adventure Hub păstrează o singură fișă canonică pentru fiecare destinație. Universurile, traseele, experiențele, colecțiile și lecturile folosesc registrele și relațiile existente. Extindem contractul validat al fișei pentru geografie, repere, pregătirea vizitei, poveste, media, informații naturale și proveniență. WEB folosește randarea comună, iar KM0 salvează prin API cu revizie așteptată.

Migrarea `059_adventure_destination_experience.sql` adaugă istoricul verificării editoriale, câmpul de licență media, detașarea reversibilă a unei imagini și unicitatea abonării pentru aceeași destinație și adresă de e-mail. Destinațiile vechi păstrează UUID-ul, slugul și conținutul. Câmpurile noi sunt opționale.

Previzualizarea unei fișe salvate este accesibilă operatorilor cu permisiunea de citire Adventure. Fișele publice și harta aplică eligibilitatea canonică. Geometria disponibilă pentru hartă cere versiune aprobată și acces verificat. Datele abonării sunt accesibile numai operatorilor cu permisiunea pentru solicitări și se păstrează cu scopul și versiunea informării acceptate.

## Validare

Migrarea a fost rulată de două ori pe o copie PostgreSQL locală. Testul HTTP acoperă previzualizarea, publicarea, permisiunile, relațiile cu trasee, experiențe și colecții, media, filtrarea și abonarea concurentă. Conținutul primei fișe urmează [fluxul de aprobare și import](../adventure-hub/zarnesti-destination-import.md).
