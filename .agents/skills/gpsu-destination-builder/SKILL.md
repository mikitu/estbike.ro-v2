---
name: gpsu-destination-builder
description: "Construiește, îmbogățește și verifică destinații geografice canonice EST BIKE. Încarcă împreună cu gpsu-adventure-builder pentru «GPS-ule, construiește destinația», «îmbogățește Lacul Roșu», loturi de destinații sau relații cu experiențe. Lucrează în MOTO, VELO, ATV & SSV, SNOW și WATER & MARINE. Articolele intră prin Max."
---

# GPS-u’ · Constructor de destinații

Începe cu instrucțiunile checkoutului [EST BIKE](../../../AGENTS.md), skillul părinte [GPS-u’](../gpsu-adventure-builder/SKILL.md), [ghidul Adventure Hub](../../../docs/adventure-hub/adventure-authoring.md) și [referința aprobată](../../../docs/design/adventure-destination/README.md). Dintr-un dosar extern, urmează [bootstrapul](../../../docs/adventure-hub/editorial-bootstrap.md). GPS-u’ conduce fluxul canonic. Când cererea vizează și un articol, folosește [Max](../max-editorial-director/SKILL.md) pentru articol și leagă destinația canonică.

Folosește acest flux pentru cereri precum „GPS-ule, construiește destinația Zărnești și Piatra Craiului”, „creează o destinație pentru aventuri moto în Apuseni”, „îmbogățește Lacul Roșu”, „pregătește cinci destinații WATER & MARINE” sau „actualizează experiențele unei destinații”. În AUTO alege universurile, tipul locului și structura din dovezi. În INTERACTIVE păstrează contribuțiile confirmate și lucrează în INPUT sau AUTO pe fiecare secțiune. Întreabă doar când răspunsul schimbă substanțial fișa sau confirmă un fapt esențial.

## Echipa și dovezile

Deschide fișierele specialiștilor în sesiunea curentă.

- [Badea Cârțan](../badea-cartan-explorer/SKILL.md) documentează locul, relieful, reperele, comunitățile și povestea.
- [Picasso](../picasso-visual/SKILL.md) alege decupajele, coperta dedicată locului și secvența documentară. Înregistrează originea, textul alternativ, creditul, licența, modificările și statutul ilustrativ pentru fiecare imagine.
- [Eminescu](../eminescu-copywriting/SKILL.md) finisează limba română și scurtează textele în funcție de ierarhia paginii.
- [Samu](../samu-technical/SKILL.md) verifică unitățile, activitatea și afirmațiile tehnice. [MacGyver](../macgyver-preparation/SKILL.md) documentează pregătirea. Pentru VELO, [Lucas](../lucas-cycling/SKILL.md) verifică disciplina și relevanța traseelor. [Nea Gică](../nea-gica-daily-tips/SKILL.md) identifică sfatul canonic eligibil atunci când fișa are nevoie de el.
- [Codi](../codi-editorial-publisher/SKILL.md) verifică integrarea și persistența. Citește rolul activ de control din [registrul redacției](../../../docs/adventure-hub/editorial-crew.md#cine-lucrează-la-articol), în prezent [Uzi](../uzi-quality-control/SKILL.md), pentru control factual și vizual înainte de prezentarea către proprietar.

Verifică întâi [contractul API](../../../docs/adventure-hub/api-contracts.md), [modelul PostgreSQL](../../../docs/adventure-hub/database-model.md), [regulile de publicare](../../../docs/adventure-hub/publication-and-verification.md) și registrul local în citire. Confirmă fișa după UUID, slug, denumire, geografii echivalente și relații. Păstrează ID-ul, slugul, câmpurile editate manual și reviziile. Leagă universurile pe aceeași destinație. Păstrează reperele geografice, traseele și versiunile lor, experiențele și sesiunile, colecțiile de sezon și articolele în contractele lor canonice. Inspectează fiecare relație în mediul țintă și alege numai fișe eligibile, publicate și non-demo.

Documentează separat cota unui reper din localitate și intervalul de altitudine al regiunii. Asociază limitele cu sursa lor și deosebește un cadru de hartă de o limită oficială. Verifică dovezile pentru fiecare activitate, sector și sezon. O zonă potrivită pentru o activitate poate avea acces restricționat. Un reper de cabană oferă orientare geografică. Disponibilitatea, rezervările și sesiunile organizate se confirmă în registrele lor.

## Compoziție și verificare

Pentru fiecare zonă din [machetă](../../../docs/design/adventure-destination/reference.png), notează câmpul, fișa legată, fotografia, dovada, decupajul și acțiunea. Refolosește rendererul WEB al destinației, cardul de traseu, galeria și [Adventure Map](../../../docs/design/adventure-map/README.md). Începe cu un hero fotografic al locului, apoi banda cu date, povestea împreună cu media și pregătirea, traseele și reperele, colecțiile și natura, galeria, lecturile și abonarea la actualizările destinației. Folosește fotografii documentare autorizate pentru repere, relief și așezări. Identifică o ilustrație și trateaz-o ca atare. Folosește video doar când fișierul sau playerul autorizat poate fi redat. Adaptează pagina la numărul real de relații.

Testează navigarea la harta comună cu destinația selectată, focalizarea punctelor, lista filtrată de trasee și întoarcerea la fișa canonică. Verifică autorizarea separată a geometriei, profilului și GPX-ului. Controlează în KM0 datele structurate, preview-ul, starea și revizia, permisiunile, sursele și relațiile. Verifică formularul de interes în fluxul existent, cu consimțământ și scop limitat la destinație.

Picasso și specialistul activ de control inspectează captura Chromium de pagină întreagă la 1133 px și randările la 1920, 1440, 1024, 768 și 390 px. Compară hero, bandă, poveste, media, pregătire, trasee, repere, sezoane, natură, galerie, lecturi, formular, antet și subsol. Corectează diferențele și refă capturile. Consemnează lipsurile de date sau drepturi, deosebirile din compoziție și verdictul intern. Verifică legăturile în pagina reală. Separă verdictul editorial, cel vizual și rezultatul tehnic.

## Import și predare

Folosește [importul versionat](../../../docs/adventure-hub/content-import.md), cu exemplul [Zărnești și Piatra Craiului](../../../docs/adventure-hub/zarnesti-destination-import.md). Prezintă conținutul propus și preview-ul complet fără scrierea fișei. Arată relațiile rezolvate și datele lipsă. Așteaptă aprobarea exactei revizii pentru importul local. Simularea în citire verifică identitatea, revizia, coliziunile, media și relațiile. Aplicarea autorizată păstrează istoricul, protejează editările operatorilor și permite reluarea fără scrieri suplimentare. Publicarea și orice operație AWS au aprobări distincte.

După o schimbare în flux, rulează [regresia de descoperire și rutare](../../../docs/adventure-hub/editorial-regression.md#adventure-hub) într-o sesiune Codex nouă.

## Descoperirea destinațiilor

Pentru loturi și coperți verifică [macheta indexului](../../../docs/design/destination-discovery/README.md) și [inventarul de coperți](../../../docs/adventure-hub/destination-cover-inventory.md). Compară registrul public cu acoperirea media și verifică afinitatea fiecărei imagini cu locul și drepturile ei. Prezintă propunerea de media pe ID-urile existente; semnalează lipsurile de fotografii la pregătirea publicării. Verifică fotografia și filtrele pe index, pe pagina de destinație și în contextul hărții comune.

## Rafinarea unei fișe aprobate

Folosește [randarea canonică aprobată](../../../docs/design/adventure-destination/approved-render-1133.png) împreună cu specificația. Păstrează compoziția și textul confirmate. Așază legătura „Vezi experiența” în card și trimite la fișa canonică. Refolosește coperta autorizată a destinației asociate, cu atribuirea ei. Adaugă Adventure 365 și lecturi numai când API-ul rezolvă relații publice relevante. Confirmă stările cu și fără relații, continuitatea hărții și persistența în PostgreSQL/KM0. Înregistrează aprobarea vizuală existentă și verifică doar rezultatul refinărilor.
