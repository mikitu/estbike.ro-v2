# Centrul global de compatibilitate KM0

`/operatiuni/compatibilitate` are patru secțiuni. Reguli este vederea implicită, cu navigator de produse și detaliul produsului ales. Explorerul verifică o pereche canonică vehicul–SKU. Verificări afișează regulile produsului cu rezultat necunoscut și oferă acces separat la istoricul reviziilor pe SKU. Importuri documentează capabilitatea absentă și oferă acces autorizat la importurile comerciale existente.

## Reguli și dovezi

Navigatorul folosește `GET /v1/staff/products`, cu paginare, căutare după nume, cod produs sau SKU și filtrele API pentru marcă, categorie și publicare. Adresa păstrează produsul, filtrele și pagina. Pentru pagina vizibilă se citesc modalitatea și numărul de reguli active pe produs, plus imaginea autorizată din workspace. Aceste numere nu sunt totaluri globale. Un produs fără clasificare rămâne neconfigurat până când un operator autorizat îl clasifică. Echipamentul personal configurat ca neaplicabil trimite operatorul la specificații și variante.

Centrul global și fișa de produs reutilizează același registru și aceleași sertare pentru configurare, creare, editare, istoric, arhivare și previzualizarea regulii. Salvarea trece prin rutele `/v1/staff/products/{id}/compatibility`, `/rules` și `/history`. Regulile leagă UUID-uri canonice, pot fi comune sau pe SKU, iar API-ul aplică precedența și controlează concurența. Rezultatul, starea activă sau arhivată și dovada sunt afișate ca informații distincte. Se poate înregistra o regulă cu dovadă și condiții text. Verificarea independentă, documentele, tipurile de dovadă și componentele obligatorii necesită modele API. Rutarea `/nou?variant=…` păstrează fluxul existent pentru linkurile SKU.

## Explorer și secțiunile operaționale

- Selectorul folosește `GET /v1/staff/catalogue-options/vehicle-variants`. API-ul întoarce identificatorul variantei și eticheta canonică, cu marcă, model, configurație, cod și an.
- `GET /v1/public/compatibility` returnează verdictul efectiv pentru varianta de vehicul și SKU-ul selectat. Evaluarea reflectă vizibilitatea publică și regulile API-ului. Un rezultat necunoscut poate apărea pentru o regulă absentă, condiționată sau pentru un vehicul nepublicat. Explorerul nu calculează precedența și nu declară un produs universal compatibil implicit.
- Coada pe produs folosește filtrul `verdict=unknown` din registrul de reguli. Istoricul global existent listează revizii pe SKU, fără a fi sursă pentru numere de reguli active sau conflicte.
- Permisiunea `compatibility.review` controlează accesul, regulile și istoricul. Pentru navigator este necesar și `products.read`. Configurarea cere suplimentar `products.manage`. API-ul păstrează autorul și momentul reviziei.

## Contracte API necesare

Sunt necesare o proiecție globală paginată a regulilor și totalurilor, evaluare staff și căutare inversă vehicul–produse, o coadă de solicitări și conflicte cu atribuiri și rezolvare, plus import tehnic etapizat. Importul de catalog existent nu este import de compatibilitate. Contractul local nu expune EAN/GTIN, MPN sau mapările furnizorului pentru căutarea din acest registru. Regulile continuă să folosească identificatorii interni și pot fi create pentru SKU-uri fără EAN. Integrarea cu My Garage, Build Your Kit și Workshop păstrează motorul comun și așteaptă contractele consumatorilor. Magazinul nu face parte din acest schimb.

[Motorul de compatibilitate](compatibility-engine.md) · [Matricea API](api-capability-matrix.md) · [Dependențe](backend-gap-register.md)

## Explorer vehicule

Selecția vehiculului folosește rezultate din catalogul canonic, cu căutare și paginare compactă. Marca și modelul formează titlul. Varianta și anul rămân la vedere, iar codul de referință are un detaliu pliabil. Opțiunile de vehicul furnizează o etichetă și un ID. Pictograma este folosită când contractul nu oferă fotografie.

Căutarea produsului se actualizează automat cu 350 ms și păstrează vehiculul și SKU-ul selectat. Produsul selectat și verificarea perechii apar înaintea listei, iar verificarea folosește un UUID de SKU din produsul selectat. Pentru o fișă fără variante, Explorer trimite către tabul de variante. Pentru o ciornă, registrul de reguli rămâne disponibil. Verdictul efectiv provine din evaluatorul public și poate fi necunoscut.
