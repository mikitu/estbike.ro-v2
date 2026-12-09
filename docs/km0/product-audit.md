# Istoric și audit pentru produse

Tabul „Istoric” afișează extrasul `history` din `GET /v1/staff/products/{id}/workspace`. NestJS cere `products.read` pentru fișă și `products.manage` pentru extras. Sunt disponibile până la 100 de evenimente prin asocierea resursei de audit cu produsul sau cu o variantă existentă. Contractul actual furnizează codul acțiunii, numele afișat al operatorului și timestampul.

## Consultare în KM0

Cronologia și lista folosesc același extras și aceeași selecție. Totalurile, căutarea, intervalul, filtrele de categorie și operator și paginarea se aplică extrasului disponibil. Numărul de operatori indică nume distincte afișate. API-ul nu expune ID-uri de operator în acest extras. Ziua și ora sunt prezentate pentru Europe/Bucharest.

Categoriile sunt etichete pentru codurile cunoscute. Panoul de detalii păstrează codul efectiv și oferă navigare la secțiunea relevantă. Rândurile cu același timestamp rămân selectabile separat pe baza poziției în extras. Legăturile directe către evenimente necesită identificatorul autoritativ. Ordinea evenimentelor cu timestamp identic este cea din răspunsul disponibil.

## Date istorice și limite

Valorile înainte și după, sursa, clasificarea actorilor și entitatea exactă nu sunt expuse în contract. KM0 nu reconstruiește informații istorice din datele curente. Corelarea cu importuri de la furnizori, SmartBill și alte operațiuni cere referințe autorizate și redacție în NestJS. Prețurile confidențiale, atașamentele istorice, datele clienților și acreditările trebuie excluse unde operatorul nu are dreptul de acces.

Centrul de audit este read-only. Registrul global, exporturile, snapshoturile și restaurarea rămân dependente de contractele platformei. Orice restaurare aprobată trebuie să creeze o operație nouă cu propriul audit. [Registrul de dependențe](backend-gap-register.md)
