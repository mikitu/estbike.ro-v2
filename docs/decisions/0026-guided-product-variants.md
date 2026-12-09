# ADR-0026 — Crearea variantelor din opțiunile produsului

**Status:** Accepted.

KM0 afișează mărimile, culorile și celelalte dimensiuni observate în SKU-urile canonice. Pentru două dimensiuni afișează matricea completă. Lista afișează și produsele simple, variantele incomplete și produsele cu mai multe dimensiuni. Valorile apar în opțiunile produsului după crearea unei variante care le folosește.

Ruta `POST /v1/staff/products/{id}/variants` continuă să accepte corpul pentru un SKU existent în contract. Varianta extinsă primește `expectedVersion` și până la 50 de combinații confirmate, fiecare cu SKU și atribute. NestJS derivă denumirea din produs și opțiuni, verifică unicitatea combinațiilor și salvează lotul și auditul într-o tranzacție. Constrângerea unică din PostgreSQL verifică SKU-ul. Crearea rămâne permisă pentru ciorne. Generarea automată de SKU are nevoie de o regulă comercială aprobată.

`PATCH /v1/staff/products/{id}/workspace` acceptă secțiunea `variantOption` pentru redenumirea unei mărimi sau culori. Operațiunea păstrează identificatorii și denumirile individuale ale SKU-urilor existente. Redenumirea unei culori mută asocierile cu fotografiile și culorile de filtrare. Eliminarea opțiunilor legate de SKU-uri necesită o politică de retragere a variantelor.

