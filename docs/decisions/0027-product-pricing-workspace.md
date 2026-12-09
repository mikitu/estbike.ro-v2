# ADR-0027 — Prețurile variantelor în fișa produsului

**Status:** Accepted.

KM0 folosește registrul existent de prețuri pe SKU. Citirea extinsă a fișei returnează prețul de bază din import, ultimul preț per monedă, proveniența și diferența față de baza în aceeași monedă. NestJS calculează diferențele în unități minore. Un preț din import sau egal cu baza nu implică moștenire. Un preț de referință din registru nu indică o promoție programată.

Contractul existent pentru înregistrarea prețului acceptă opțional `expectedPriceId`. Valoarea nulă indică lipsa unei înregistrări pentru moneda respectivă. NestJS serializează scrierile pe SKU și răspunde cu 409 dacă ultima înregistrare s-a schimbat. Apelurile existente fără câmpul opțional continuă să emită o înregistrare. Istoricul furnizează autorul și data, cu acces controlat de `pricing.read`.

Prețul de bază editabil, moștenirea, operațiile în lot, TVA-ul, costurile și ciclul de viață al promoțiilor rămân dependențe ale domeniului comercial.

