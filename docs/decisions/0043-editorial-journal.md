# 0043 · Ghiduri de pregătire, povești și ghiduri de cumpărare

Implementat local pentru Adventure Hub, EST-92.

Articolele din colecția inițială aveau chei stabile, fără UUID editorial alocat. Importul verifică adresa și legătura existentă înainte de publicare. Aceleași chei se regăsesc în registrul Adventure, fără copii pe univers. Șabloanele folosesc contractul editorial v1. Variantele de prezentare sunt opționale, iar ghidurile ATV și MTB au ambele tipul buying-guide.

O singură definiție de pregătire produce categoriile, lista interactivă, recomandările, selecțiile pentru kit și documentul PDF. Identitatea unui element este independentă de poziție. Migrarea 053 adaugă o instanță privată pe cont, articol și bloc. Identitatea contului provine exclusiv din sesiunea WEB. API verifică proprietarul, revizia publică și elementele, serializează scrierile și refuză suprascrierile pe versiuni vechi. Rolul API necesită SELECT, INSERT și UPDATE pe website_preparations. Citirea publică și Studio nu conțin instantanee personale.

Conținutul personal rămâne separat de catalog și de fluxul de publicare. Importul în cont necesită acțiune explicită. La schimbarea reviziei se păstrează identificatorii comuni, elementele noi pornesc nebifate, iar cele retrase sunt filtrate. Instantaneul anterior este înlocuit la următoarea salvare. Resetarea nu șterge definiția editorială. Datele de transfer către kit rămân în sesiunea filei timp de cel mult un minut pentru consum, fără parametri personali în adresă. Nu se adaugă variante în coș.

Datele narative rămân text și imagini ilustrative. Diagramele sunt resurse locale statice accesate ca imagini. Formularele nu acceptă SVG inline sau CSS executabil. Alegerea mărimii rămâne la nivel de explicație generală. Linkurile de descoperire urmează segmentul configurat în Showroom.
