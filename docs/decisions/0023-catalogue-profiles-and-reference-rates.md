# ADR-0023 — Profiluri de catalog și cursul EUR/RON

**Status** Accepted.

KM0 afișează valorile atributelor din produsele și variantele canonice. Se pot consulta pe categorie, cu număr de produse distincte. Editarea valorilor de magazin se face în fișa produsului sau a variantei.

Migrarea 011 adaugă descrierea și imaginea mărcii, profilul furnizorului și versiunile necesare la editare. Contractele acceptă și cereri vechi de creare sau redenumire. Fișierele mici de logo se păstrează cu marca, iar adresele HTTPS pot indica imagini mai mari. Citirea imaginilor încărcate trece prin sesiunea KM0. Contactele și preferințele de integrare ale furnizorului rămân private. API-ul de import acceptă fie un CSV, fie rânduri JSON de la un client autorizat cu `imports.create`. Ambele intră în aceeași revizuire de lot.

În formularele KM0, API-ul alocă identificatorii URL în tranzacția de creare, folosind denumirea și un sufix numeric în caz de coliziune. Clienții existenți pot încă furniza un identificator explicit. La editarea produselor, omiterea lui păstrează adresa.

Procesul NestJS cu `BNR_IMPORT_ENABLED=true` preia cursul de referință EUR/RON la pornire și verifică zilnic după ora 14 în România. Verificările au loc la intervale de 30 de minute până la primirea cotației zilei. În weekend se păstrează data de referință din XML. Fiecare curs are o cheie unică pe pereche, sursă și dată. O corecție publicată de bancă poate actualiza valoarea aceleiași zile la o nouă importare. Eșecurile lasă istoricul intact. [Fluxul XML oficial BNR](https://curs.bnr.ro/nbrfxrates.xml).
