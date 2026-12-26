# Pilot import furnizori de echipamente

Evaluare din 16 decembrie 2026 · [EST-63](https://estbike.atlassian.net/browse/EST-63)

## Ordinea de lucru

| Furnizor | Date verificate | Condiții pentru stagingul ofertelor |
|---|---|---|
| SHOEI | Două XLSX din 7 decembrie, cu identificatori, descrieri și prețuri. Actualizări la colecții noi, de regulă de două ori pe an, rareori de trei ori. | Confirmă distribuitorul B2B, referința de comandă, cantitățile disponibile, regula de rotunjire, semnificația statusurilor și a absenței din extras. Începe cu căștile. [EST-60](https://estbike.atlassian.net/browse/EST-60) |
| REV’IT! | Exporturi JSON și XML datate 7 decembrie în Drive. Mostra JSON include produse, culori, mărimi, coduri de variantă, coduri de bare, imagini și prețuri de produs în mai multe monede. | Confirmă distribuitorul, costul B2B net cu moneda și tratamentul TVA, plus cantitatea pe variantă. Verifică schema completă, frecvența, drepturile de utilizare a imaginilor și semnificația absenței din extras. [Fișierele din Drive](https://drive.google.com/drive/u/0/folders/1O213VpJIkW2MuR2sGwizZTaD8uwj1wUn) · [EST-59](https://estbike.atlassian.net/browse/EST-59) |
| SECA | Portalul B2B KN MOTO este identificat. Ticketul cere documentație și un răspuns de probă. | Rotește cheia și parola din Jira, predă accesul de citire prin canalul de secrete agreat și confirmă endpointul, autentificarea, limitele, datele disponibile și frecvența cu persoana de contact tehnică. [Portalul KN MOTO](https://knmoto.com/) · [EST-58](https://estbike.atlassian.net/browse/EST-58) |
| Ceilalți furnizori | Ticketul de colectare este deschis. | Prioritizează 2–3 candidați activi după relevanța comercială și disponibilitatea unui extras cu schemă, prețuri și stoc. [EST-61](https://estbike.atlassian.net/browse/EST-61) |

SHOEI este prima alegere pentru pilot deoarece lista de căști are un cod de articol distinct și un EAN valid pentru fiecare dintre cele 855 de variante, iar prețul net este etichetat în fișier. Dacă alt furnizor livrează primul un extras complet și acces aprobat, pilotul poate începe cu acea sursă.

## Verificarea SHOEI

| Fișier | Rânduri de articol | Coduri distincte | Observații |
|---|---:|---:|---|
| Căști | 855 | 855 | 855 EAN-13 valide și distincte. |
| Piese de schimb | 1.842 | 1.253 | 346 de coduri repetate cu date de articol identice în listele pe modele. Șapte coduri de articol au EAN invalid și un EAN este partajat de două coduri. |

Ambele fișiere au prețuri de achiziție nete și prețuri retail brute afișate în EUR. Păstrăm precizia din sursă și confirmăm conversia la cenți cu distribuitorul. Valorile TVA și statusurile A/D sunt date din sursă. Niciun fișier nu are coloană de stoc. PDF-ul rămâne referință de produs.

Propunere de mapare pentru căști. Păstrăm `Article Code` și `Supplier Code` ca valori distincte, iar EAN ca text. Confirmăm cheia comercială cu distribuitorul. Pentru `Article Code`, eliminarea spațiilor în copia destinată importatorului păstrează unicitatea în extrasele curente. La piese consolidăm repetările identice, păstrăm toate asocierile cu modelele și trimitem EAN-urile cu probleme la revizuire.

## Validare executată

- Am rulat parserul KM0 în memorie pe toate cele 2.697 de rânduri de articol, în grupuri independente folosite doar pentru validare. După normalizarea de probă a codului și consolidarea repetărilor, toate cele 2.108 articole distincte rămân invalide în contractul curent din cauza cantității lipsă. Am verificat și că parserul respinge un lot de 501 de rânduri.
- Testele CSV și testul HTTP local KM0 au trecut. Acesta a verificat stagingul, controlul accesului, asocierea cu varianta, revizuirea și aplicarea pe date de test, apoi compararea cu un al doilea lot și lipsa modificărilor de stoc fizic sau de preț public.
- Validarea inițială a fișierelor reale a rulat în citire. Pilotul local de catalog descris mai jos folosește o schemă separată de fluxul de oferte.

## Rezultatul pilotului local pentru căști

În `km0_demo_local`, schema `shoei_catalogue_pilot` conține 855 de variante din lista SHOEI de căști din 7 decembrie. Cantitatea este `NULL` la toate variantele. Tabela `helmet_rows` păstrează rândul din Excel, codul articolului, referința furnizorului, descrierea, EAN-ul și statusul din sursă.

Vederea `helmet_matches` face asocierea exactă prin EAN/GTIN normalizat la 14 cifre. La rulare au rezultat 0 potriviri și 855 de variante fără corespondent după EAN. Catalogul local avea 2.036 de variante, dintre care 3 cu GTIN. Verificarea măsoară acoperirea după identificator în baza locală. Un produs fără GTIN poate exista deja sub alt identificator. Schema pilotului păstrează rândurile pentru repetarea verificării după completarea GTIN-urilor canonice.

## Execuția pilotului

1. Confirmă formatul cu distribuitorul și obține două extrase de date pentru același set de variante, cu momente diferite și cantități reale. Alege pentru început un set de căști cu mai multe mărimi și culori și asociază variantele existente prin EAN verificat sau mapare aprobată.
2. Încarcă ambele extrase succesiv în QA pe aceeași sursă de test și compară noile articole, schimbările, rândurile neschimbate, lipsă și invalide. Contractul curent compară fiecare lot cu lotul precedent al sursei și acceptă maximum 500 de rânduri. Pentru importul complet, validează suportul unui extras logic mai mare înainte de a împărți fișierul. Încărcarea succesivă a unor fragmente distincte pe aceeași sursă ar raporta dispariții false.
3. Revizuiește conflictele și regulile pentru articole dispărute. Aplică primul lot real după aprobarea explicită a pilotului, apoi verifică ofertele și auditul. Dacă sursa livrează doar catalog, pilotează un flux de catalog cu disponibilitate necunoscută înainte de a integra ofertele.
