# Reguli vizuale pentru site-ul EST BIKE

- Folosește `.shell` pentru lățimea conținutului și păstrează Header și Footer din layout-ul public. Pentru cont, garaj, comenzi, favorite, kituri salvate și secțiunile personale Adventure Club, folosește `PersonalArea` cu aceeași navigare, titlu și spațiere.
- Folosește tokenurile site-ului pentru fundal, contur și text. `.site-panel` este suprafața comună pentru carduri și stări goale. `.site-page-title` și `.site-section-title` folosesc Barlow Condensed, iar textul și controalele folosesc Roboto Condensed.
- Folosește `.site-action` pentru acțiuni din carduri și formulare și `.site-action-primary` pentru acțiunea principală. Păstrează roșul EST BIKE pentru acțiuni, accentul lizibil pe fundal închis și dimensiunea de cel puțin 44 px pentru controalele frecvent folosite.
- Fotografiile își au locul atunci când orientează utilizatorul sau arată un produs ori un vehicul. Pe un antet ilustrat, verifică lizibilitatea titlului și a acțiunii pe toată lățimea.
- Pe mobil, meniul personal se pliază și conținutul curge într-o singură coloană. Indică pagina curentă cu `aria-current`. Verifică accesul din tastatură, focusul și lipsa derulării orizontale.
- Păstrează datele demonstrative etichetate lângă acțiunea relevantă. Formularele au etichete vizibile și feedback pentru așteptare, eroare și finalizare.

- Pentru configuratoare, reutilizează tipografia, suprafețele și controalele din paginile personale. Pe ecrane late, folosește spațiul pentru coloane și aliniere. Etichetele, iconurile și butoanele rămân la scara obișnuită a interfeței. Verifică la 1920 px și pe mobil.

- Pentru Sfatul zilei cu Nea Gică, folosește [specificația secțiunii și capturile de acceptare](nea-gica.md).

## Indexuri fotografice

Pentru un index fotografic folosește navigare compactă de univers, căutare și filtre orizontale, toolbar de rezultate, grilă pe toată lățimea și [paginarea canonică](pagination.md). Reprezentarea de hartă folosește Adventure Map și menține contextul. La lățimi mici, păstrează căutarea și universurile la vedere, iar filtrele suplimentare intră într-un panou accesibil. Folosește un sidebar atunci când complexitatea filtrelor justifică spațiul dedicat. [Referința aprobată](destination-discovery/README.md)

## Detaliul unei destinații

[Păstrează compoziția canonică aprobată a fișei Zărnești](adventure-destination/README.md). Menține cardurile de experiență compacte, cu acțiune clară spre fișa canonică. Folosește coperțile și atribuirea destinațiilor asociate. Afișează colecții și lecturi doar pentru relații publice relevante, cu spațiere adaptată la conținutul disponibil.

## Adventure Map — Canonical Cartographic Standard

Pentru hărțile WEB, folosește compoziția, paleta verde–măsliniu–gri, ierarhia geografică, marcajele și comenzile din [standardul canonic Adventure Map](adventure-map/README.md#adventure-map--canonical-cartographic-standard). Straturile folosesc cartografie documentată și atribuire vizibilă. Acțiunea principală din fișa selectată deschide entitatea canonică. Explorerul integrează hero-ul panoramic, filtrele din stânga și fișa plutitoare. Pe mobil, harta precedă panoul pliabil. Fișele contextuale desktop păstrează coloana din dreapta.


## Experiențe Adventure Hub

Pentru crearea, verificarea sau completarea unei experiențe, deschide împreună cu GPS-u’ `.agents/skills/gpsu-experience-builder/SKILL.md` și `docs/design/adventure-experience/README.md` din rădăcina checkoutului. Compară integral randarea cu `reference.png` și verifică separarea propunerilor de sesiunile organizate.

Referința canonică este [Retezat, revizia 3](adventure-experience/README.md). Păstrează ordinea secțiunilor, cronologia, echipamentul și sfatul din registru. Cardul unic are lățime limitată și fotografie laterală. Galeria prioritizează cadrele încă neafișate. Harta folosește numai geometrie eligibilă.

## Brand Experience Center

Pentru cele cinci taburi de producător, conform [standardului Brand Experience Center](brand-experience.md). Consultă secțiunile Despre, Tehnologii, Accesorii OEM, Documente și Service și garanție înainte de modificări.
