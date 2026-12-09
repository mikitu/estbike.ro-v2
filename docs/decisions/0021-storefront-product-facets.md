# ADR-0021 — Proveniența filtrelor de produs

**Status** Accepted.

Categoria și marca sunt relații canonice. Universurile, tipurile, materialele, stilurile și opțiunea de precomandă sunt configurate în catalog. Mărimile și culorile aparțin SKU-urilor. Prețul de referință se înregistrează alături de prețul în RON. Disponibilitatea se derivează din stocul înregistrat. Evaluarea și compatibilitatea se afișează din sursele existente. Un produs fără sursă de evaluare nu primește o valoare inventată.

Migrarea 010 adaugă câmpuri fără a face obligatorii date necunoscute ale produselor existente. Contractele de editare existente rămân compatibile la omiterea câmpurilor noi. Scrierile de opțiuni SKU folosesc versiunea comună a produsului și auditul. În dezvoltare, API-ul website completează fișele importate cu proprietățile și valorile comerciale persistate. Proiecția publică a produselor noi necesită fluxul de publicare al site-ului.
