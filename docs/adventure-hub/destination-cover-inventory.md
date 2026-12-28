# Inventarul de coperți pentru destinații

La 28 decembrie 2026, registrul local de descoperire a inclus **18 destinații canonice publicate**. Auditul a folosit copia locală de acceptanță și a verificat identitatea, revizia, universurile și rolul media. Toate cele 18 aveau nevoie de o copertă. Toate erau încadrate în VELO în acel registru. Alte universuri apar în interfața de descoperire și folosesc relațiile persistate când devin disponibile pentru aceste locuri.

[Manifestul v1](../../apps/api/scripts/adventure-discovery/destination-covers-v1.json) completează toate cele 18 identități. Fișa canonică Zărnești folosește UUID-ul și coperta fotografică din [îmbogățirea destinației](zarnesti-destination-import.md). Fișa demonstrativă cu slugul `zarnesti` și fișa tehnică arhivată din copia de acceptanță sunt în afara lotului.

| Destinație | Cadru documentar propus |
| --- | --- |
| Zărnești și Piatra Craiului | [Creasta din Poiana Zănoaga](https://commons.wikimedia.org/wiki/File:Piatra_Craiului_Mountains.jpg) |
| Albac | [Poarta din valea Arieșului Mare](https://commons.wikimedia.org/wiki/File:Albac,Alba-DSCF1749.JPG) |
| Babadag | [Panoramă a orașului și dealurilor](https://commons.wikimedia.org/wiki/File:Babadag_panoramik.jpg) |
| Bistrița Bârgăului | [Lacul Colibița, în comuna Bistrița Bârgăului](https://commons.wikimedia.org/wiki/File:RO_BN_Colibita_lake_1.jpg) |
| Brașov | [Centrul vechi, Biserica Neagră și muntele Tâmpa](https://commons.wikimedia.org/wiki/File:Panorama_of_Bra%C8%99ov_old_town_with_the_Black_Church_and_Mount_T%C3%A2mpa_(2025).jpg) |
| Breb | [Gospodării, fânețe și biserica de pe deal](https://commons.wikimedia.org/wiki/File:Breb_5.jpg) |
| Bunești | [Biserica evanghelică fortificată](https://commons.wikimedia.org/wiki/File:RO_BV_Bunesti_fortified_church_1.jpg) |
| Cheia | [Mănăstirea Cheia](https://commons.wikimedia.org/wiki/File:Cheia_Monastery,_Prahova,_Romania_01.jpg) |
| Chilia Veche | [Biserica din localitate](https://commons.wikimedia.org/wiki/File:ChiliaVeche.jpg) |
| Gârda de Sus | [Pajiști și păduri în Apuseni](https://commons.wikimedia.org/wiki/File:Apuseni_Mountains_2016.JPG) |
| Gura Humorului | [Centrul orașului](https://commons.wikimedia.org/wiki/File:Centrul_ora%C8%99ului_Gura_Humorului.jpg) |
| Moieciu de Jos | [Gospodării și dealuri](https://commons.wikimedia.org/wiki/File:Moieciu_de_Jos_(2).jpg) |
| Moroeni | [Dealurile împădurite din zonă](https://commons.wikimedia.org/wiki/File:Moroeni.jpg) |
| Novaci | [Centrul orașului](https://commons.wikimedia.org/wiki/File:Orasul-novaci-gorj-2.jpg) |
| Orșova | [Gura Cernei](https://commons.wikimedia.org/wiki/File:Cerna_river_mouth,_Or%C8%99ova.jpg) |
| Râu de Mori | [Cetatea Colț la Suseni, în comuna Râu de Mori](https://commons.wikimedia.org/wiki/File:Suseni_Cetatea_Colt_(1).jpg) |
| Saschiz | [Satul și biserica, văzute de peste fânețe](https://commons.wikimedia.org/wiki/File:Saschiz3.jpg) |
| Sinaia | [Castelul Peleș în peisajul său](https://commons.wikimedia.org/wiki/File:Peles_Castle_-_Sinaia,_Romania_-_panoramio.jpg) |

Imaginile sunt WebP în biblioteca WEB, cu creditul, licența și descrierea exactă a locului în manifest. Modificarea este redimensionarea și conversia în WebP. Fișierele CC BY-SA păstrează licența sursei. Pentru cadrele din domeniul public sau CC0, sursa confirmă statutul. Panoul de credite din index leagă atribuirea la fotografia afișată.

## Validare, aprobare și import

Deschide [fluxul GPS-u’](adventure-authoring.md) și [referința indexului](../design/destination-discovery/README.md). Confirmă absența substituenților în preview, decupajul real, drepturile și legătura canonică. Dacă o destinație este deja publicată și are coperta lipsă, pregătește completarea și păstrează starea curentă.

Din `apps/api`, compilează codul curent și verifică fișierele și contractul propunerii.

```sh
npm run build
node scripts/adventure-discovery/import-destination-covers.cjs --validate
```

Prezintă lotul în preview înainte de aplicare. După aprobarea importului local, execută simularea în citire și verifică lista de adăugări, destinațiile păstrate și conflictele.

```sh
node --env-file=.env scripts/adventure-discovery/import-destination-covers.cjs --dry-run
```

Aplicarea este o singură tranzacție doar pe `km0_demo_local`. Scrie numai media lipsă în registrul Adventure, cu audit pentru fiecare destinație. Coperta deja operată rămâne în fișă. Un conflict de identitate, revizie sau media blochează aplicarea până la reconfirmare. Folosește un cont PostgreSQL local autorizat să opereze registrul Adventure. Pentru alegerea operatorului activ din audit, definește `ADVENTURE_IMPORT_ACTOR_ID` când este necesar.

```sh
node --env-file=.env scripts/adventure-discovery/import-destination-covers.cjs --apply
node --env-file=.env scripts/adventure-discovery/import-destination-covers.cjs --dry-run
```

Acest lot păstrează UUID-urile, slugurile, relațiile, reviziile și starea publicată. Dacă a fost salvată mai întâi îmbogățirea Zărnești în starea `review`, confirmă starea destinației înainte de aplicarea întregului lot de coperți. Importul reutilizează același UUID media pentru Zărnești și poate fi reluat fără dublarea copertei. Folosește KM0 pentru editări și verifică acoperirea de copertă la pregătirea publicării. [Registrul și aprobarea](publication-and-verification.md)

## Rezultatele probelor

Validarea statică a trecut pentru toate cele 18 coperți. Pe o copie PostgreSQL izolată, simularea a propus 18 adăugări. Aplicarea de test a persistat cele 18 imagini cu metadate și audit. Reluarea simulării și a aplicării a raportat 18 fișe neschimbate, cu aceleași identități, sluguri, revizii și stări publicate. O legendă operată a blocat aplicarea, iar o copertă existentă cu alt ID a fost păstrată. Copia de test a fost eliminată după verificare.
