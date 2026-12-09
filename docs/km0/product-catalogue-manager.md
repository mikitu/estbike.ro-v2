# Managerul catalogului de produse KM0

`/operatiuni/produse` este punctul de intrare pentru catalog. Navigarea păstrează Produse, Variante, Completitudine, Sincronizare SmartBill, Operațiuni în masă și Rapoarte. Interfața folosește `PageHeader`, `SummaryCard`, `DataTable`, `Pagination`, `SearchInput`, `FilterToolbar`, controalele de acțiuni și sertarele KM0. Referința structurală este mock-up-ul aprobat, iar stilul folosește componentele existente ale Centrului de comandă.

- **Produse** prezintă un rând per părinte canonic, cu imagine, cod de produs, număr de variante, prețuri, sold fizic autorizat și stare. Rezultatul identificat exact după SKU, GTIN sau MPN duce în fișa SKU-ului. Miniaturile reutilizează referințele media autorizate. Acțiunea de previzualizare WEB apare pentru proiecțiile confirmate de fluxul existent.
- **Variante** prezintă variantele canonice. Identificarea prin GTIN și MPN, asocierea furnizorului și starea SmartBill sunt distincte. O asociere sau editare păstrează UUID-ul și SKU-ul intern. Datele demo pot fi consultate și filtrate.
- **Completitudine** filtrează semnale explicite de bază și trimite către tabul relevant. Eligibilitatea de publicare folosește regula SKU a API-ului. Atributele obligatorii pe categorii și un scor de completitudine mai larg necesită o configurație aprobată.
- **SmartBill** permite verificarea de nomenclator când adaptorul are o companie autorizată și codurile sunt confirmate ca GTIN. Starea importurilor, cantitățile și documentele rămân în domeniile lor.
- **Operațiuni în masă** pornesc din selecția paginii curente. API-ul verifică drepturile, versiunile și eligibilitatea, apoi cere confirmarea unei previzualizări valabile. Istoricul afișează operațiunile confirmate pentru contul curent.
- **Rapoarte și export** folosesc agregatele operaționale și CSV-ul serverului pentru pagina curentă sau selecția explicită. Un client de foi de calcul trebuie să importe coloana GTIN ca text.

Catalogul și fișa produsului citesc aceleași entități. Filtrele, sortarea și pagina sunt în URL. Coloanele și vizualizările personale folosesc preferințe aprobate pe cont. Vizualizările salvate conțin filtre structurate fără textul liber introdus în căutare. Schimbarea paginii sau a filtrelor golește selecția existentă. Datele confidențiale de cost și marjă lipsesc din proiecția catalogului.

Cele cinci carduri folosesc agregatele API pentru catalogul vizibil și deschid liste din același scop. În mediile cu date demonstrative, rezumatul afișează separat numărul de produse operaționale și demonstrative. Rapoartele operaționale folosesc agregatele dedicate.

Sertarul pentru produs nou creează o ciornă cu nume și categorie, plus marcă, universuri și descriere opționale. După salvare se deschide Centrul de comandă al noului produs. Catalogul oferă acces autorizat la importurile furnizorilor, prețuri și stocul fizic prin interfețele consacrate. Site-ul public păstrează contractele existente. Extinderea WEB cu disponibilul comercial sau identificatori publicați cere un contract public aprobat.

[Contracte API](catalogue-api.md) · [Matricea de capabilități](api-capability-matrix.md) · [Decizii și contracte rămase](backend-gap-register.md)
