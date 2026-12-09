# Recenzii și întrebări

Fișa KM0 folosește `GET /v1/staff/products/{id}/workspace` și permisiunea `products.read`. Contractul furnizează agregatul importat prin `rating` și `count`, plus două liste separate de exemple prin `reviews` și `questions`. Căutarea, filtrarea după rating și paginarea se aplică exemplelor importate. Airoh Commander 2 are media demonstrativă 5/5 din 182 evaluări, două recenzii exemplu și o întrebare exemplu. Numărul din tab reflectă exemplele accesibile. Distribuția și evoluția cer date complete sau statistici validate de la API.

Previzualizarea folosește aceleași recenzii și răspunsuri demonstrative ca pagina de magazin importată, când fișa are o astfel de pagină. Conținutul original este afișat cu proveniența lui și detaliile folosesc câmpurile declarate în contractul staff. Autorii, datele, achizițiile, fotografiile și stările de moderare nu sunt câmpuri declarate în contractul KM0 actual.

## Dependențe pentru feedback operațional

- Serviciul de feedback trebuie să gestioneze recenziile reale, eligibilitatea și legătura cu o comandă pentru achizițiile verificate. Serverul trebuie să calculeze media, distribuția și evoluția din evaluările eligibile.
- Moderarea are nevoie de stări, un motiv auditat, permisiuni explicite și de separarea publicării de consultarea internă. Sunt necesare căutare și paginare pe server, audit, reguli de confidențialitate, export autorizat și operațiuni în masă.
- Operatorii au nevoie de răspunsuri oficiale distincte de recenzii, aprobarea și publicarea răspunsurilor, alocarea întrebărilor și note interne cu vizibilitate privată. Atașamentele clienților au nevoie de un flux dedicat de verificare și publicare.
- Datele demo trebuie să rămână separate de operațiunile reale. Crearea unei recenzii de client de către operator nu face parte din flux.
