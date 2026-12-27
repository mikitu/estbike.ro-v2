# Piatra Craiului MTB · circuitul oficial nr. 5

Propunere pentru fișa `piatra-craiului-mtb`, UUID `492e8f2b-24c4-58bd-88a2-e107de60c72e`. Traseul pleacă din Zărnești și trece prin Prăpăstii, La Table, Dâmbovicioara, Ciocanu, Șirnea, Peștera și Măgura. Dificultatea publicată de administrație este ridicată, cu marcaj negru. Linia din machetă prin Poiana Zănoaga nu face parte din acest circuit. [Fișa MTB a administrației](https://www.pcrai.ro/trasee-bicicleta) · [Cicloturism, Centrul de informare Zărnești](https://www.visitzarnesti.ro/ro/cicloturism)

## Verificarea accesului

Verificat documentar la 27 decembrie 2026. Planul integrat aprobat prin Ordinul nr. 3.226/2025 înscrie circuitul la art. 62 lit. e, cu accesul bicicletelor limitat la rutele desemnate prin art. 61. Art. 46 condiționează accesul turiștilor de deschiderea oficială a traseelor. Art. 51 prevede tariful de vizitare, cu excepțiile din regulament. Fișa de cicloturism a parcului descrie drumul prin chei până la La Table, continuarea prin Brusturet și revenirea din Șirnea prin Peștera și Măgura. Nu a fost identificat un anunț de închidere pentru circuit în sursele publice consultate. Starea traseului, lucrările temporare, restricțiile din teren și condițiile meteo rămân de verificat pentru data turei. [Art. 61–62](https://www.pcrai.ro/files/pdf/Plan%20management.pdf#page=312) · [Art. 46](https://www.pcrai.ro/files/pdf/Plan%20management.pdf#page=309) · [Art. 51](https://www.pcrai.ro/files/pdf/Plan%20management.pdf#page=310) · [Bilete](https://www.pcrai.ro/bilete)

Circuitul OSM nr. 6 a fost verificat ca alternativă cu date deschise. Între Șirnea și Peștera, linia acelei relații se abate local cu până la aproximativ 251 m de la GPX-ul oficial nr. 6. Marcajele disponibile nu confirmă ramura alternativă. Din acest motiv, previzualizarea folosește circuitul oficial nr. 5. [Relația OSM nr. 6](https://www.openstreetmap.org/relation/12991084) · [GPX nr. 6 al parcului](https://www.pcrai.ro/files/gpx/bike6.gpx)

## Geometrie și cote

Fișierul administrației pentru nr. 5 a răspuns HTTP 200, are 84.762 de octeți, șase segmente și 1.342 de puncte. A trecut parserul Adventure Hub și nu are cote de altitudine. SHA-256 este `bfa5ac6fd2923cf0bb38385dc3ae7f0f7f43c6f6a5e6bce87f8e4e12c76675ef`. [Descărcare oficială GPX nr. 5](https://www.pcrai.ro/files/gpx/bike5.gpx)

Previzualizarea folosește punctele din fișier, în ordinea de parcurgere, și trece de două ori pe drumul comun dintre Zărnești și intersecția de lângă Fântâna lui Botorog. Am păstrat discontinuitatea de 22,9 m dintre două segmente din fișier. Calculul Haversine exclude această discontinuitate și însumează 44,958 km pentru plecare și întoarcere în oraș. Suma segmentelor fișierului original este 41,501 km. Centrul de informare publică 41 km, 1.742 m urcare și o altitudine maximă de 1.397 m. [Fișa de cicloturism Zărnești](https://www.visitzarnesti.ro/ro/cicloturism)

Profilul local folosește cote estimate din modelul de suprafață Copernicus GLO-30. Am interpolat biliniar cotele în punctele traseului, le-am reeșantionat la aproximativ 25 m și le-am netezit cu o medie ponderată pe trei probe. Sunt estimate **1.974 m de urcare cumulată** și un interval de **719–1.382 m**. Cotele modelului țin de suprafața observată, inclusiv vegetația. [Documentația Copernicus DEM](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM)

Copernicus WorldDEM-30 © DLR e.V. 2010–2014 și © Airbus Defence and Space GmbH 2014–2018, furnizat în cadrul COPERNICUS de Uniunea Europeană și ESA. [Licența datelor](https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/DEM/resources/license/License-COPDEM-30.pdf)

## Previzualizare și decizie de import

Previzualizarea locală folosește compoziția WEB existentă cu linia de parcurs, profilul calculat, notele de acces și descărcarea directă de la APNPC. Baza PostgreSQL nu a fost modificată, iar fișa canonică rămâne la revizia 1. Dosarul de materiale `piatra-craiului-mtb-traseu-real` păstrează capturile, măsurătorile și referința fișierului. [Previzualizare locală](http://127.0.0.1:3155/adventure-hub/trasee/piatra-craiului-mtb)

Termenii APNPC cer acord scris pentru utilizarea datelor site-ului. Butonul din previzualizare trimite la adresa administrației. Publicarea liniei și găzduirea unei versiuni pe EST BIKE rămân condiționate de dreptul de reutilizare. Fluxul canonic cere și aprobarea acestei propuneri înainte de import, o relație de destinație verificată pentru Zărnești și verificarea accesului pe versiunea încărcată. În prezent, fișa Zărnești din baza locală este demonstrativă. Nu apare ca destinație canonică a propunerii. [Termenii APNPC](https://www.pcrai.ro/termeni-si-conditii) · [Fluxul de import](content-import.md) · [EST-130](https://estbike.atlassian.net/browse/EST-130)
