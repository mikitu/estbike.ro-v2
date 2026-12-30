# ADR-0020 — Filtre și editare de produse în KM0

**Status** Accepted.

Catalogul staff aplică toate filtrele înainte de paginare, astfel încât rezultatele să acopere tot inventarul. Extinderea păstrează cererile existente fără filtre și ordinea după denumire și ID. API-ul public păstrează interfața de listare.

Salvarea datelor descriptive verifică versiunea produsului în tranzacție și înscrie operația în audit. Migrarea 009 adaugă versiunea inițială pentru înregistrările existente. Slugul unei pagini publicate rămâne stabil, deoarece site-ul public îl folosește ca adresă. Prețul, SKU-urile și stocul păstrează fluxurile lor.

## EST-179 · Conversia produselor demo

Operatorii trebuie să poată păstra produsul și SKU-urile după verificare. KM0 folosește selecția explicită, iar NestJS extinde operațiunile existente cu `convertDemo`. Nu este necesară o migrare. Cererile vechi rămân valabile.

Confirmarea este legată de operator, selecție, versiuni și referințele alese. Conversia păstrează UUID-urile și istoricul publicării, retrage produsul de la publicare și elimină valorile comerciale simulate. Soldurile înregistrate și istoricul prețurilor blochează conversia. Marca și categoria demo necesită înlocuitori reali, fără modificarea entităților partajate. Auditul pe produs și variantă permite reîncărcarea datelor demo fără rescrierea fișelor convertite.
