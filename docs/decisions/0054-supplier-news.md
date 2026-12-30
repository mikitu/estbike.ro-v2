# EST-183 · Separarea observațiilor de catalog

Decizie pentru KM0 local. Înregistrăm fiecare verificare și ultima referință pe furnizor și domeniu în PostgreSQL prin migrarea aditivă 063. Codurile furnizorului, GTIN și grupările de model nu sunt interschimbabile. O absență dintr-un export parțial nu este o retragere.

Propunerile rămân în registrul staff. API-ul cere permisiuni comerciale și verifică proprietarul configurat la fiecare decizie. O actualizare condiționată și auditul se fac în aceeași tranzacție. Versiunile înlocuite păstrează istoricul deciziilor. Nu există publicare din colector și nu se modifică fluxurile publice sau celelalte importuri. Nu se trimit secrete sau fișiere brute către WEB.

Colectarea asistată de Codex depinde de Mac, de disponibilitatea portalului și de sesiunea autorizată. Rularea în cloud necesită configurare separată. Vezi [procedura](../km0/supplier-news.md).
