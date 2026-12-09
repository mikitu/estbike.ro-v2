# Navigația operațională

`lib/navigation.ts` este sursa centrală pentru etichete, segmente, grupuri, disponibilitate și granturi. Shell-ul produce linkuri pentru desktop și mobil, fir de navigare și evidențierea secțiunii active. Grupurile pot fi extinse sau restrânse.

| Grup | Secțiuni conectate |
|---|---|
| General | Dashboard |
| Operațiuni comerciale | Solicitări și lead-uri, CRM |
| Showroom | Producători și modele de vehicule |
| Catalog și stocuri | Produse, categorii, compatibilitate, furnizori, import, stoc, preț, curs |
| Service și workshop | Solicitări și programări confirmate |
| Experiența digitală | Website și CMS, inventar pe rute, previzualizarea conținutului paginii și acces la modulele operaționale disponibile |
| Analiză | Raportul cererilor |
| Administrare | Magazine și locații |

Legăturile cu acces restricționat nu apar dacă lipsește grantul. Paginile se verifică și la URL direct. Secțiunile dependente de API au starea „În pregătire”. Variantele se gestionează în fișele modelelor și produselor. My Garage va apărea în contextul clientului și al atelierului. Căutarea globală în înregistrări, selectorul global de locație și notificările depind de contractele din registru.

Există căutare în secțiunile permise operatorului, cu potrivire fără diacritice. Meniul poate fi restrâns și pe desktop.

Fișa de produs are cinci grupuri, cu secțiunile grupului activ pe un al doilea rând. Rutele și parametrii existenți rămân referința pentru selecție. [Navigarea fișei de produs](product-command-centre.md#navigare)
