# ADR-0025 — Atribute reutilizabile pentru specificațiile produselor

**Status:** Accepted.

Operatorul caută atribute existente direct în fișa produsului. O denumire nouă devine disponibilă în catalog după salvarea fișei. Fiecare produs asociază o valoare și o poziție fiecărui atribut. Eliminarea unui rând desprinde asocierea și păstrează definiția pentru reutilizare.

PostgreSQL separă definițiile din `product_attribute_definitions` de valorile din `product_specifications`. Identitatea definiției este unică în fiecare catalog, operațional sau demonstrativ. Cheia ignoră majusculele, spațiile repetate și diacriticele românești. Denumirea stocată rămâne cea din definiție. Migrarea importă mai întâi lista deja salvată pe produs, inclusiv o listă goală, iar în lipsa ei preia instantaneul demonstrativ. Importurile demo ulterioare inițializează produsele care încă nu au specificații gestionate.

KM0 caută prin `GET /v1/staff/products/{id}/attribute-choices` cu permisiunea `products.read`. La salvare, editorul transmite ID-ul selectat sau denumirea introdusă, împreună cu valoarea și revizia produsului. NestJS reutilizează definiția sau creează una singură, apoi salvează asocierile, ordinea și auditul în aceeași tranzacție. Corpul PATCH acceptă în continuare perechi denumire–valoare. Proiecția publică păstrează formatul existent al specificațiilor. Filtrele comerciale și atributele SKU își folosesc în continuare modelele dedicate.

