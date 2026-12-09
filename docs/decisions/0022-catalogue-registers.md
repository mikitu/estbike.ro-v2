# ADR-0022 — Registrele operaționale din catalog

**Status** Accepted.

KM0 avea operații pentru furnizori, importuri, stocuri și prețuri care cereau operatorului să copieze identificatori. Registrele staff folosesc datele persistate de domeniile catalog, showroom, furnizori, compatibilitate, prețuri și stoc. Selectoarele livrează numai identificatorul și eticheta necesare. Istoricul și soldul folosesc aceeași verificare de acces la depozit.

Listele au paginare și căutare. URL-urile existente pentru variante și loturi continuă să deschidă detaliile. Redenumirea categoriilor, mărcilor și furnizorilor este auditată și verifică denumirea citită anterior. Legăturile prin ID și identificatorii URL se păstrează. Tabelele existente conțin datele necesare, astfel încât instalarea cere doar actualizarea API și KM0.

Un preț afișat în registrul pe SKU reprezintă ultima înregistrare comercială și moneda acesteia. Sumele introduse în unități monetare și procentele se convertesc înainte de apel în unitățile întregi din contract. Ajustările de stoc continuă să folosească tranzacția și istoricul din domeniul inventar.
