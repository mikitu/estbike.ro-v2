# ADR-0029 — Specificații publice și legături cu filtrele

**Status:** Accepted.

Migrarea 015 adaugă vizibilitatea la asocierea specificației cu produsul. Ordinea rămâne în aceeași asociere. Proiecția magazinului afișează numai specificațiile vizibile, în ordinea salvată. Ascunderea păstrează valoarea și utilizările în catalog.

Tip, Material și Utilizare pot avea o relație explicită cu câmpurile de filtrare existente. Migrarea leagă numai perechile cu valori echivalente, astfel încât diferențele istorice să poată fi revizuite fără suprascriere. API-ul sincronizează ambele reprezentări într-o singură tranzacție. Modificarea unui filtru actualizează specificația legată. Modificarea specificației legate actualizează filtrul cu valoarea rezultată. Eliminarea filtrului păstrează specificația. Eliminarea specificației păstrează valoarea filtrului. Cititorii existenți pot folosi în continuare `catalogue_facets`.

Atributele categoriei sunt calculate din valorile folosite efectiv de produsele categoriei în același catalog, operațional sau demo. Lista de valori observate poate fi căutată. API-ul păstrează ortografia canonică observată și elimină dublurile după normalizare. Schemele tipizate pe categorie, valori obligatorii, unități, reguli de comparație, includerea per produs și rolul de evidențiere comercială necesită un contract separat.

`ProductEditorHeader` folosește imaginea confirmată cu rol de fotografie principală din galeria produsului. Aceeași proiecție alimentează antetul indiferent de tab. O modificare salvată în Media actualizează imaginea din antet după refresh.

