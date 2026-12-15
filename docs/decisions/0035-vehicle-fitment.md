# Compatibilități în fișa modelului

## Decizie

Asocierile pe model folosesc registrul canonic `compatibility_assertions`. Migrația aditivă 039 păstrează identificatorii și reviziile existente. O asociere nouă are un identificator comun și câte o regulă pentru fiecare configurație selectată. Aplicabilitatea la model și la interval de ani se materializează pe configurațiile existente. Un an sau o configurație adăugată ulterior cere o revizie și o verificare. O operațiune acoperă modele cu cel mult 200 de configurații active. Schimbarea anului sau arhivarea unei configurații oprește aplicarea regulii confirmate pe acea configurație.

Editarea adaugă revizii auditate. O revizie nouă sau modificată intră în starea „De verificat”. Motorul aplică regula numai când revizia curentă este verificată și activă. Istoricul păstrează dovada și actorul. O asociere gestionată din Showroom se editează ca grup, inclusiv când este deschisă din fișa produsului.

Originea OEM provine din referințe OEM confirmate pentru SKU și configurație. Confirmarea fitmentului și originea comercială au decizii separate. Alegerea originii OEM în formular solicită confirmarea referințelor pe întreaga acoperire. Dovada atașată trebuie să acopere configurațiile selectate. Confirmarea sigilează acea versiune de document, inclusiv pentru o dovadă internă. Regulile despre echiparea personală rămân la clasificarea produsului și taxonomia canonică.

## Contracte și integrare

- Registrul, selectorul, detaliul și scrierea folosesc `/v1/staff/showroom-manager/models/{id}/fitment`. Citirea cere `vehicles.read`, `products.read` și `compatibility.review`. Crearea, editarea și verificarea cer și `vehicles.manage`.
- `GET /v1/public/vehicles/{id}/accessories?configurationId=…` proiectează potrivirile verificate pentru modele, configurații și produse publicate, cu filtru opțional de origine. Returnează verdictul condiționat, cerințele de montaj, SKU-urile componentelor necesare, prețul RON în unități minore și cantitatea disponibilă în depozite active. Valorile comerciale lipsă rămân nule. Proiecția exclude datele demonstrative și documentele ori notele interne.
- Verificarea simplă a perechii păstrează contractul anterior. Un rezultat condiționat rămâne necunoscut pentru clienții care citesc doar verdictul vechi.
- Configurația, Accesorii OEM și fișa produsului deschid registrul canonic. Piesele din atelier deschid fișa de compatibilitate a produsului. Atelierul nu deduce o configurație din denumirea liberă dintr-un ordin.
- WEB folosește astăzi referințele demonstrative din `apps/web/lib/vehicles/detail-data.ts`, iar `DetailAccessories` le rezolvă în catalogul demonstrativ și în calculatorul de ofertă. Integrarea ulterioară va furniza din WEB identificatorul canonic al modelului și al configurației și va păstra cererea de ofertă ca acțiune comercială.

## Date demonstrative locale pentru V-Strom 800DE

După migrarea API-ului și încărcarea catalogului demonstrativ existent, rulează din `apps/api` în mediul API local:

```sh
npm run seed:fitment-demo -- <adresa-operatorului-local>
```

Seed-ul cere `ENVIRONMENT=development`, o conexiune PostgreSQL loopback la o bază cu sufix `_local` și un operator local activ cu granturile Showroom și compatibilitate. Reutilizează cele trei configurații canonice din 2024 și produsele existente. Înregistrează 27 de asocieri și un SKU demonstrativ pentru suportul de proiector, cu audit în aceeași tranzacție. O rerulare păstrează reviziile și auditul deja înregistrat.

Referințele `DEMO-OEM-*` și dovezile contradictorii apar în registrul staff. Verificarea simulată păstrează motivul și actorul în audit și folosește aceleași condiții de aplicabilitate și control al reviziei. Migrația 040 exclude din regulile efective asocierile marcate demonstrativ și asocierile cu identități canonice demonstrative. Simularea nu sigilează documente de dovadă și nu creează referințe OEM confirmate.

## Catalog demonstrativ temporar pe AWS

`AWS_DEMO_CATALOGUE_ENABLED=true` permite API-ului AWS să afișeze temporar fixturile marcate demo prin rutele canonice de catalog și Showroom. Registrul KM0 afișează scenariile de fitment după aceleași verificări de acces. Rutele bootstrap pentru website și colecțiile demonstrative, sesiunile staff de dezvoltare și scripturile locale de seed își păstrează restricțiile de mediu. Regulile simulate rămân excluse din compatibilitatea efectivă prin migrația 040.

Importul temporar păstrează ID-urile catalogului și marcajele demo. Conturile locale, sesiunile, comenzile și fișierele private sunt în afara importului. Asocierile simulate importate sunt atribuite unui actor de import inactiv. Pentru a retrage vizibilitatea demo, elimină variabila din definiția taskului ECS sau seteaz-o la `false`.
