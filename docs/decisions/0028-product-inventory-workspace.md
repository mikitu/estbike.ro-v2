# ADR-0028 — Inventarul produsului în KM0

**Status:** Accepted for the local inventory workspace.

API-ul însumează exclusiv pozițiile fizice din depozitele autorizate. Un sold zero este un rând existent, iar lipsa rândului este necunoscută. Tabelul de locații include locațiile vizibile, chiar dacă funcția de depozit nu a fost configurată. Stocul pe SKU și pe locație folosește identificatorii canonici.

Ruta existentă de mișcări permite filtrarea exactă după SKU și ajustări cu identificatorul ultimei mișcări. O ajustare validează accesul la depozit, blochează poziția și salvează noul sold, mișcarea și auditul în aceeași tranzacție. Istoricul redă operatorul, motivul și cantitățile înainte și după.

Locațiile demonstrative rămân vizibile numai în dezvoltare. Proiecția magazinului demonstrativ folosește instantaneul importat când soldurile provin exclusiv din depozite demo. Rolul SmartBill, mapările, sincronizarea și rezolvarea diferențelor rămân deschise în [ADR-0011](0011.md).

