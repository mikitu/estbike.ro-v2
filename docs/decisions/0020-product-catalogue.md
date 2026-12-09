# ADR-0020 — Filtre și editare de produse în KM0

**Status** Accepted.

Catalogul staff aplică toate filtrele înainte de paginare, astfel încât rezultatele să acopere tot inventarul. Extinderea păstrează cererile existente fără filtre și ordinea după denumire și ID. API-ul public păstrează interfața de listare.

Salvarea datelor descriptive verifică versiunea produsului în tranzacție și înscrie operația în audit. Migrarea 009 adaugă versiunea inițială pentru înregistrările existente. Slugul unei pagini publicate rămâne stabil, deoarece site-ul public îl folosește ca adresă. Prețul, SKU-urile și stocul păstrează fluxurile lor.
