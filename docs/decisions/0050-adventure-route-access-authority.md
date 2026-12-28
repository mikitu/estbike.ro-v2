# 0050 · Confirmarea accesului și contactul autorității

Implementat pentru [EST-135](https://estbike.atlassian.net/browse/EST-135).

## Decizie

KM0 păstrează răspunsul în registrul de verificări Adventure, cu data comunicată, instituția, contactul intern, tronsonul, referința dovezii, valabilitatea și operatorul. Pentru o fișă fără GPX, dovada se aplică reviziei editoriale curente și activității definite în acea revizie. O nouă revizie sau o versiune GPX cere reevaluarea. O dovadă de acces permis pe un tronson nu acordă drept de navigație pe întregul traseu.

Contactul public de verificare este editabil separat de fișa editorială și de dovezi, cu grantul de publicare. Migrarea adaugă contactul instituțional cunoscut pentru Transbucegi Road. Când accesul devine indisponibil, un traseu publicat care are contact rămâne consultabil în fișa informativă. Descărcarea, geometria și profilul rămân condiționate de eligibilitatea versiunii GPX. Accesarea telefonului sau a site-ului nu modifică verificarea.

API-ul public redă numai instituția, data și condițiile declarate publice pentru confirmarea valabilă. Stările parțial, expirat și neconfirmat redau contactul instituțional disponibil. Persoana de contact, notițele, referința și operatorul rămân în KM0. Verificările istorice fără o dată de răspuns își păstrează rolul în eligibilitatea GPX și nu oferă o dată instituțională dedusă.

## Validare

Fluxul HTTP local verifică drepturile, contactul, schimbarea reviziei, expirarea, izolarea datelor interne și eligibilitatea GPX. Contactul Transbucegi este disponibil pentru întrebări de acces. Confirmarea este urmărită separat în [EST-134](https://estbike.atlassian.net/browse/EST-134).
