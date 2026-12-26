# 0048 · Descoperirea traseelor și experiențelor

Implementat pentru EST-127. VELO folosește prima compoziție a registrului comun.

## Model și contract

Rutele, destinațiile și experiențele păstrează identitățile și relațiile din Adventure Hub. Migrarea 056 adaugă clasificarea `editorial_concept`, taxonomia de descoperire pe univers, configurația paginii și legăturile la media, articole publicate și sfaturi Nea Gică. Disciplinelor și tipului de conținut li se aplică filtre distincte. Potrivirea pentru asistență electrică este un atribut al traseului. Suprafața, cele două tipuri de dificultate și intervalele de planificare sunt câmpuri validate ale fișei canonice.

`GET /v1/public/adventure/discovery` livrează configurația, filtrele disponibile și o pagină ordonată de rezultate. Fișa canonică include propunerile editoriale pentru clienții care trimit `includeConcepts=true`. Proiecția operațională păstrează cerințele pentru accesul pe traseu și pentru organizatori, sesiuni și participare. Previziunile editoriale, pozițiile destinațiilor și geometriile documentate provin din surse distincte.

Migrarea 057 atașează profilul de altitudine versiunii GPX. Profilul folosește altitudinile înregistrate pentru punctele din fișier. Distanța se cumulează în interiorul fiecărui segment. Fișele existente fără profil își păstrează geometria. Profilul, geometria și fișierul GPX sunt supuse eligibilității versiunii curente.

## Operare

KM0 folosește registrul Adventure și transportul staff. Salvările verifică rolul, revizia și relațiile canonice. Configurația experienței recomandate include o fereastră opțională de afișare. Citirile publice verifică eligibilitatea la fiecare cerere. Drepturile media și relațiile explicite controlează livrarea fotografiilor.

Importul inițial rezolvă identitățile pe destinația de date, validează fișierele și raportează legăturile lipsă înainte de aplicare. Reluarea păstrează fișele, reviziile și setările operate manual. Procedura de lucru și evidențele sunt în [importul VELO](../adventure-hub/velo-discovery-import.md).
