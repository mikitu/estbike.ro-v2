# Motorul de compatibilitate EST BIKE

NestJS gestionează clasificarea, evaluările, vizibilitatea și istoricul. Tabul KM0 gestionează regulile fără să creeze vehicule sau să calculeze rezultatul pentru clienți.

## Clasificarea produsului

| Clasificare | Reguli |
|---|---|
| Neconfigurată | Starea inițială. Evaluările istorice pot fi consultate. Operatorul stabilește tipul înainte de a edita din fișa de produs. |
| Nu se aplică | Produsul are nevoie de specificații sau de mărime, după caz. Clasificarea cere arhivarea regulilor active înainte de salvare. |
| Universală | Pot fi înregistrate condiții de montaj, documentație, excluderi și verificări punctuale. Pentru un vehicul fără evaluare API-ul public întoarce verdictul necunoscut. |
| Specifică vehiculului | Regulile acoperă produsul sau un SKU individual și o variantă canonică de vehicul cu anul ei. |

Nu există clasificări implicite pe categorie sau configurare pe grup de variante. O regulă proprie SKU-ului are prioritate față de o regulă pe produs pentru aceeași variantă canonică de vehicul. Un rezultat necunoscut pe SKU are aceeași prioritate. Arhivarea unei excepții lasă regula de produs aplicabilă, când există. Fiecare schimbare păstrează evaluările anterioare. Pentru un alt an, operatorul alege o altă variantă canonică.

Registrul rămâne vizibil înainte de clasificare și afișează numărul de reguli din API. După alegerea „Nu se aplică”, afișează specificațiile și variantele produsului ca destinații, plus acces la reguli arhivate dacă există. În tabel, starea regulii arată dacă este activă sau arhivată, iar potrivirea arată verdictul verificării. La adăugare, KM0 verifică dacă există o regulă activă pentru aceeași variantă de vehicul și aplicabilitate. Pentru o excepție pe SKU, confirmarea semnalează și eventuala regulă comună pe care o înlocuiește.

## Contract și acces

- `GET /v1/staff/products/{id}/compatibility` întoarce tipul, rezumatul, regulile paginate, anii și mărcile. Poate filtra după text, marcă, an, rezultat, domeniu și arhivare. Rezumatul distinge modelele acoperite de reguli și numărul regulilor.
- `PATCH /v1/staff/products/{id}/compatibility` actualizează clasificarea cu versiunea produsului. Cere `products.manage` și `compatibility.review`.
- `POST /v1/staff/products/{id}/compatibility/rules` adaugă o regulă sau salvează o nouă revizie, inclusiv arhivarea. `expectedRuleId` previne dublurile și scrierile concurente. O referință pentru dovadă este obligatorie. Condițiile tehnice sunt text separat.
- `GET /v1/staff/products/{id}/compatibility/history` listează reviziile unei perechi variantă vehicul și domeniu al produsului, cu operator, dată și dovadă. Lista și istoricul cer `compatibility.review`, la fel ca revizuirea regulilor.
- `GET /v1/public/compatibility` folosește aceeași precedență pentru varianta canonică din query, cu produs și vehicul publicate. Rezultatul public conține un singur verdict. O potrivire cu condiții tehnice apare ca necunoscută în contractul public curent. Dovada și referința rămân disponibile în KM0.

My Garage, Build Your Kit și Workshop pot folosi verdictul existent prin identificatorii canonici, fără a copia regulile. Integrarea experiențelor individuale, afișarea publică a tipului și condițiilor și filtrele din magazin necesită contracte suplimentare. Fluxul de import ar trebui să treacă prin staging, potrivire canonică și revizuire. Importul, produsele necesare, aprobarea separată și grupurile de variante sunt descrise în registrul de dependențe.
