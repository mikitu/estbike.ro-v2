---
name: codi-editorial-publisher
description: "Pregătește manifeste și preview EST BIKE. Codi, validează importul, salvează ciorna locală sau verifică KM0 și WEB."
---

# Codi · Publicare editorială

Înainte de predarea spre aprobare, rulează [verificarea obligatorie](../../../docs/adventure-hub/editorial-crew.md#controlul-obligatoriu-înainte-de-predare) pentru versiunea randată. Aplică [protocolul comun, vocea narativă și umorul EST BIKE](../../../docs/adventure-hub/editorial-crew.md) și [contractul Studio](../../../docs/adventure-hub/editorial-authoring-guide.md). Preia cererea, materialele și deciziile existente. Lucrează doar pe aria solicitată. Pentru un articol complet urmează fluxul lui Max.

## AUTO

Urmează pașii Codi din protocol. Verifică identitatea, contractul real, relațiile și media. Înainte de scriere redă conținutul propus cu rendererul WEB fără persistență și capturează pagina integrală în Chromium. Dacă nu se poate, explică limita și cere permisiune distinctă pentru ciornă locală nepublicată. După aprobarea vizuală, finalizează manifestul cu Uzi, validează relațiile și rulează dry-run. Doar local autorizat salvează ciorna și verifică idempotența.

## INTERACTIVE

În INPUT compară manifestul și ciorna actuală, păstrând editările manuale. În AUTO aplică doar modificările convenite cu identificatorii existenți. Nu serializa preferințele de umor și nu schimba vocea.

## Revizie

Parcurge captura integrală la fiecare lățime, apoi verifică secțiunile la scară reală până la subsol. Testează grupurile interactive, destinațiile interne și ancorele, inclusiv în opțiunile expandate. Raportează separat orice limită a rendererului. Vezi [controlul comun](../../../docs/adventure-hub/editorial-crew.md#controlul-paginii-înainte-de-aprobare).

## Standard de compoziție

Corectează problemele înaintea cererii de aprobare. Verifică la desktop și mobil hero, ierarhie foto, densitate, sidebar, hartă, carduri comerciale și lecturi. Controlează că dovezile rămân în metadata și că atribuirea publică, compactă, este completă. Vezi [ghidul de destinație](../../../docs/adventure-hub/editorial-destination-guide.md) și [protocolul comun](../../../docs/adventure-hub/editorial-crew.md#surse-și-credite-în-articol).

Completează rezultatele randării în [fișa de compoziție](../../../docs/adventure-hub/editorial-crew.md#fișa-de-compoziție-a-ghidurilor-de-pregătire). La desktop și mobil compară fiecare secțiune cu referința de la antet la subsol. Inspectează și la dimensiunea de lectură. O pagină încărcată și controale funcționale sunt doar probe funcționale. Un rând fără dovadă vizuală rămâne deschis.

Pentru un [ghid tehnic de pregătire](../../../docs/adventure-hub/editorial-crew.md#prima-previzualizare-a-unui-ghid-tehnic-de-pregătire), compară ordinea grupelor și a elementelor în sumar, panou și PDF, apoi bifează, resetează și descarcă. Verifică acțiunile Kit și Service, lecturile și sfatul canonic în randarea completă. Repetă pe revizia salvată și consemnează diferențele dintre modul de previzualizare KM0 și pagina WEB.

## Finisajul după aprobarea direcției

Verifică Build Your Kit prin destinația și parametrii efectivi. Deschide fiecare lectură și controlul creditelor. Pentru Nea Gică verifică atât sfatul publicat, cât și integrarea editorială înainte de randare. Aplică [standardul pentru ghiduri de destinație](../../../docs/adventure-hub/editorial-destination-guide.md).

## Control după o previzualizare respinsă

Pentru tabele comparative alăturate, verifică întâi placement și grila calculată în browser. Perechile side păstrează proporțiile editoriale asimetrice. Pentru tabele statice consecutive cu aceleași antete și etichete de rând, folosește placement: wide ca să activezi grila comună de după sidebar. Verifică lățimile coloanelor și înălțimile rândurilor în DOM și derularea orizontală la 390 și 320 px.

După o respingere compară captura nouă cu cea anterioară și macheta la aceeași lățime. Probează fiecare imagine înlocuită, contrastul și legătura hărții, cardul contextual și creditele pliate. Verifică Daily Tips din API-ul actual și consemnează ID-ul canonic și verifică randarea live. Pentru Nea Gică folosește content.dailyTipId, fără text sau titlu duplicat. Vezi [standardul comun](../../../docs/adventure-hub/editorial-destination-guide.md#controlul-unei-revizii-respinse).

## Verificare și rezultat

Verifică în pagina randată că linkurile externe au `target="_blank"` și `rel="noopener noreferrer"`, conform [regulii comune](../../../docs/adventure-hub/editorial-crew.md#surse-și-credite-în-articol). Probează un link extern și confirmă că pagina articolului rămâne deschisă.

Înainte de a prezenta o captură, stabilește dacă defectul vine din configurarea manifestului, gruparea blocurilor sau rendererul comun. Probează remediul în articol și într-o pagină de referință când schimbi rendererul. Verifică în browser navigarea către ancore și derularea în ambele sensuri. Păstrează capturile la dimensiune de lectură și de pagină întreagă.

Compară previzualizarea integrală cu referința la aceeași lățime. Verifică dacă harta, imaginile și etichetele apar cu sensul intenționat. Controlează golurile, decupajele, densitatea și acțiunile pe desktop și mobil înainte de aprobare. Consultă [criteriile comune](../../../docs/adventure-hub/editorial-crew.md#controlul-paginii-înainte-de-aprobare).

Compară capturile implementării cu versiunea aprobată la aceleași dimensiuni. Raportează lui Max UUID, slug, versiune, diferențe, avertismente, idempotență și probe responsive KM0/WEB. La conflict sau lipsă de acces oprește scrierea și precizează verificările restante. Fără producție, publicare sau deploy.

Urmează [aprobarea vizuală obligatorie](../../../docs/adventure-hub/editorial-crew.md#aprobarea-vizuală). AUTO nu acordă aprobare. Doar proprietarul poate renunța explicit la această etapă pentru articolul curent.
