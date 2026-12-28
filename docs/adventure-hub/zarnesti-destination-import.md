# Zărnești și Piatra Craiului · propunere de destinație

[Propunerea v1](../../apps/api/scripts/adventure-discovery/zarnesti-destination-v1.json) vizează fișa locală canonică `zarnesti-brasov`, UUID `d2ed20e6-ef18-45e6-baf1-86f186a229b3`, revizia de bază 3. Fișa demonstrativă `zarnesti` are alt UUID. Relația canonică spre circuitul MTB nr. 5 există deja. Propunerea completează titlul afișat și fișa geografică fără să schimbe slugul. Confirmă ID-ul și slugul în fiecare mediu înainte de a pregăti o versiune pentru acel mediu.

| Zonă | Conținut propus și verificare |
| --- | --- |
| Hero | Panoramă documentară a masivului din Poiana Zănoaga, cu licență CC BY-SA 4.0. Textul păstrează creasta, pădurea și satele în rolul principal. |
| Atribute | Brașov pentru Zărnești, cu parcul întins și în Argeș. Intervalul de 735–2.238 m descrie relieful parcului din raportul administrației. Sezonul mai–octombrie este orientativ pentru ieșiri la poale. |
| Poveste și pregătire | Legăturile dintre Țara Bârsei, Prăpăstii, Măgura și Peștera. Informații despre transport, cazare, aprovizionare, vizitare, acces și condiții sezoniere. |
| Trasee | Circuitul canonic Piatra Craiului MTB, cu accesul și drepturile din contractul traseului. Distanța orientativă eligibilă rămâne cea a fișei. |
| Descoperire | Prăpăstii, La Table, Măgura, Peștera și Cabana Brusturet, cu puncte din OpenStreetMap și contextul administrației parcului. Cabana este un reper geografic. |
| Experiență | Conceptul publicat „Tură de weekend — Carpații pe două roți” include o zi la Piatra Craiului. Fișa experienței este informativă. |
| Natură și galerie | Urs brun prezentat cu fotografie ilustrativă de specie, plus cadre documentare cu cheile, așezările, creasta și iarna. Fiecare activ are credit, sursă, drepturi și descriere. |
| Relații suplimentare | Moieciu de Jos este o destinație vecină din culoarul Rucăr–Bran. Registrele locale de Adventure 365 și de articole conțin numai fișe demonstrative. |
| Consimțământ | Propunerea activează abonarea la actualizările destinației. Operatorii gestionează această opțiune și consultă înscrierile eligibile în KM0. |

Administrația parcului confirmă poziționarea, relieful, fauna și regulile vizitării. Centrul local de informare confirmă punctul de acces, transportul și opțiunile de cazare. Punctele OpenStreetMap au surse individuale în manifest. Limitele din fișă încadrează punctele pentru hartă și împrejurimi. [Localizare](https://www.pcrai.ro/localizare) · [Raportul de activitate 2022, p. 24](https://www.pcrai.ro/files/pdf/Raport%20anual%20de%20activitate%20-%202022.pdf#page=24) · [Reguli de vizitare](https://www.pcrai.ro/reguli-vizitare) · [Acces la Zărnești](https://www.visitzarnesti.ro/ro/cum-ajung)

Fișa folosește o fotografie centrală, fără sursă video autorizată. Pentru Cabana Brusturet lipsește o fotografie directă reutilizabilă. [Dosarul circuitului MTB nr. 5](piatra-craiului-mtb-traseu-real.md) urmărește separat acordul pentru geometrie, profil și GPX.

## Validare și aplicare autorizată

Din `apps/api`, compilează contractul curent și validează manifestul și fișierele media înainte de predare.

```sh
npm run build
node scripts/adventure-discovery/import-destination.cjs --validate
```

Arată [macheta de referință](../design/adventure-destination/README.md), previzualizarea editorială și rezultatele verificărilor conform [fluxului de autorare](adventure-authoring.md). După aprobarea conținutului și a importului local, execută simularea pe baza de dezvoltare migrată.

```sh
node --env-file=.env scripts/adventure-discovery/import-destination.cjs --dry-run
```

Simularea folosește o tranzacție PostgreSQL în citire. Rezolvă identitatea, revizia și relațiile canonice, validează contractul și media, caută duplicate și raportează datele lipsă. La conflict, actualizează propunerea pe baza diferențelor aprobate. Parametrul opțional după mod indică un alt manifest de destinație în același format.

```sh
node --env-file=.env scripts/adventure-discovery/import-destination.cjs --apply
node --env-file=.env scripts/adventure-discovery/import-destination.cjs --dry-run
```

Aplicarea se limitează la `km0_demo_local` pe `127.0.0.1:5432`. Scrie într-o singură tranzacție prin registrul media și contractul canonic Adventure, cu actorul administrativ activ și auditul existent. Folosește `ADVENTURE_IMPORT_ACTOR_ID` dacă actorul trebuie ales explicit. Relațiile sunt aditive. Revizia de bază protejează datele operatorului, iar reluarea aceleiași propuneri raportează `unchanged`. O fișă publicată trece în revizie la editare, conform fluxului KM0. Pentru publicare folosește aprobarea distinctă și acțiunea de publicare din KM0.

## Verificări ale candidatului

La 28 decembrie 2026, validatorul a confirmat cele opt fișiere foto și contractul propunerii. Probele negative au respins UUID-uri media și de traseu duplicate, un fișier lipsă și o imagine din afara fișei. Pe o copie PostgreSQL izolată a inventarului local, simularea în citire a identificat destinația și relațiile, iar importul de test a trecut la revizia 4 în starea `review`. Cele opt imagini, confirmarea documentară, traseul existent și experiența asociată au persistat. Reluările de simulare și aplicare au raportat `unchanged`. Probele negative au blocat suprascrierea unei revizii și a unei legende operate. Copia de test a fost eliminată după probă.

Codex CLI 0.179.0 a enumerat cele 15 skilluri ale repo-ului prin `skills/list` cu reîncărcare și a raportat Destination Builder activ, fără erori. Două sesiuni efemere noi, în citire, au verificat rutarea din rădăcina repo-ului și din dosarul de materiale. Ambele au deschis referința aprobată, specialiștii, contractul și importatorul. Sesiunea externă a navigat în checkoutul sursă pornind de la AGENTS.md al dosarului de materiale. Proprietarul a aprobat randarea vizuală. Rezultatul de persistență privește copia de test.
