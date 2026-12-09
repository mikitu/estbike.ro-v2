# Centrul de stocuri și locații KM0

Stocurile, locațiile, mișcările, rezervările și rapoartele au navigare comună. Stocurile și detaliile de locație au adrese directe în `/operatiuni/stocuri`. Registrul de mișcări continuă să folosească `/operatiuni/miscari`, inclusiv linkurile existente cu depozit și căutare. Înregistrările noi păstrează filtrul exact opțional `variant`, trimis către parametrul API `variantId`.

## Stoc fizic și identitate

- Ecranul afișează câte o poziție pentru fiecare SKU înregistrat în depozitul selectat. Căutarea se aplică în API după numele produsului sau SKU. Tastatura și scanerele care trimit Enter folosesc formularul existent. Căutarea după cod de produs, EAN/GTIN, MPN și referință de furnizor cere suport API.
- Identitatea poziției rămâne UUID-ul intern al variantei. KM0 folosește căutarea de catalog pentru candidați și verifică asocierea exactă a UUID-ului înainte de a afișa fișa, mărimea, culoarea sau imaginea existentă. Cu acces exclusiv la inventar, rândul poate fi consultat și ajustat în baza permisiunii dedicate și a identificatorului canonic.
- EAN/GTIN este un identificator comercial al variantei. Contractul curent nu expune un câmp canonic de EAN pentru inventar. Interfața afișează „EAN necunoscut”. Contractul viitor trebuie să livreze șirul complet și să păstreze zerourile de la început. SKU-ul intern, codul de produs, MPN și referințele furnizorului și SmartBill au semnificații distincte.
- Rezumatul fizic privește depozitul selectat și se calculează numai dacă API-ul a returnat integral stocul nefiltrat al acelui depozit într-un răspuns care nu mai are pagini. Depozitele cu un extras incomplet apar cu agregat indisponibil. Numărul locațiilor active se referă la directorul accesibil contului și se afișează doar dacă este complet.
- Un sold fizic zero este o poziție existentă. O poziție absentă are sold necunoscut. Cantitățile rezervate, disponibile pentru vânzare, în tranzit, deteriorate, în carantină și stocul furnizorilor sunt concepte distincte. Valoarea disponibilă trebuie livrată de API după aplicarea regulilor comerciale.
- Panoul de alerte prezintă soldurile zero observate din extrasul complet al depozitului. Pragurile și alertele configurabile au nevoie de o sursă API. Distribuția și rapoartele afișează situația fizică pentru un depozit, unde este disponibilă. Agregarea între depozite, evaluarea contabilă și exportul necesită contracte dedicate.

## Locații, mișcări și ajustări

Directorul listează locațiile active vizibile, cu nume, identificator URL și funcțiile suportate de API. Stocurile și mișcările sunt disponibile pentru locații cu funcția de depozit. Sertarul de creare transmite numele și funcțiile, iar API-ul generează identificatorul URL. Editarea, arhivarea și verificarea dependențelor necesită contracte separate.

Ajustarea folosește același formular și aceeași acțiune server ca fișa de produs. Operatorul alege un SKU fără a introduce un UUID, vede soldul fizic și valoarea propusă, introduce motivul și confirmă mișcarea. API-ul verifică identificatorul ultimei mișcări, validează cantitatea și înregistrează soldul, actorul, motivul și mișcarea atomic. La conflict, interfața reîncarcă soldul și cere revizuirea ajustării. Transferurile, recepția și numărarea fizică au nevoie de fluxuri tranzacționale autorizate în API.

Registrul comun prezintă SKU-ul, motivele, actorul și cantitățile înainte și după din API. Sertarul SKU folosește pozițiile pe depozite din contractul fișei produsului. Componentele folosite includ `PageHeader`, `SummaryCard`, `DataTable`, `Pagination`, `SearchInput`, `FilterToolbar`, `CataloguePicker`, `IconAction`, `TaxonomyDrawer` și formularul de ajustare al fișei.

## Proprietatea stocului și SmartBill

NestJS este sursa soldului fizic local și a registrului de mișcări. [ADR-0011](../decisions/0011.md) rămâne propus. Autoritatea asupra stocului contabil, recepțiilor, transferurilor, ajustărilor externe, rezervărilor, cantității care poate fi promisă clientului și reconcilierii trebuie stabilită împreună cu responsabilul comercial și contabil. Instanța API verificată nu oferă un adaptor SmartBill utilizabil de KM0, un contract de mapare a produsului sau depozitului, un job de sincronizare sau un istoric de reconciliere. Un GTIN al variantei și o mapare de depozit sunt date independente. Fluxul local de ajustare folosește exclusiv depozitul autorizat existent și registrul API.

## Integrarea cu celelalte canale

Fișa de produs și Centrul de comandă consumă inventarul din workspace-ul produsului. Centrul global folosește aceleași solduri și mișcări prin rutele de depozit. Supplier Hub păstrează cantitățile furnizorilor separat. Comenzile și atelierul au nevoie de rezervări și eliberări bazate pe UUID-ul variantei și pe documentele operaționale. Magazinul va putea consuma un contract public aprobat pentru disponibilitate, termene de livrare, rezervare, lipsă stoc și disponibilitate pe locație. Pozițiile interne, identificatorii de integrare și datele confidențiale ale furnizorilor rămân în contractele autorizate.
