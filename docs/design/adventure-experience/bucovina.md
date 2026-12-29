# Descoperă MTB-ul în Bucovina · EST-159

Propunere editorială în sens orar pe drumuri cartografiate, cu start și sosire la aceeași bifurcație. Traseul asociat „Printre pădurile Bucovinei” rămâne o sugestie separată. [Descrierea locală a Dealului La Toacă](https://suceava.online/activitati/drumetii/trasee-de-drumetie/gura-humorului-varful-toaca-varful-tocila-varful-bobeica-varful-scoruset-pasul-ciumarna-putna/) documentează reperul și panorama, fără a stabili accesul MTB.

## Geometrie și durate

[© OpenStreetMap contributors, ODbL](https://www.openstreetmap.org/copyright), [extras](https://api.openstreetmap.org/api/0.6/map.json?bbox=25.780,47.525,25.890,47.590) din 29 decembrie 2026. Linia derivată din OSM este disponibilă sub ODbL în [fișierul de coordonate](../../../apps/web/components/adventure/bucovina-mtb-planning-line.json). Ordinea drumurilor și versiunile folosite sunt 818580289 v5, 1508424487 v1, 218034374 v12, 1414889631 v1, 1436144509 v1, 1436144536 v1, 1436144537 v1, 1134737710 v2, 32779670 v8. Se parcurge doar porțiunea dintre intersecțiile succesive.

| Sector între noduri OSM | Lungime | Ritm de deplasare estimat pe uscat |
| --- | ---: | --- |
| [Start](https://www.openstreetmap.org/node/7644470588) → [La Toacă](https://www.openstreetmap.org/node/2562009032) | 2 196,28 m | 2–3 km/h cu împins pe rampe |
| La Toacă → [viraj spre est](https://www.openstreetmap.org/node/13200414732) | 1 669,08 m | 4–6 km/h la coborâre |
| Viraj → start | 1 726,17 m | 6–8 km/h inclusiv revenirea pe pietriș |

Suma distanțelor Haversine cu R = 6 371 km pentru 231 poziții este 5 591,53 m înainte de simplificare. Bucla are 230 de noduri distincte. Simplificare pe etape la toleranță de 3 m în plan local, apoi rotunjire la 6 zecimale. Linia simplificată rămâne închisă și fără autointersecții. Repere la indicii 0, 48 și 78. Săgeți la 14, 31, 60, 89 și 104.

Intervalul calculat de circa 74–108 minute a fost rotunjit la 75–110 minute în mișcare, cu 90 minute în fișă. Rezervă de trei ore cu pauze și exerciții. [Copernicus DEM GLO-30](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM), dala N47 E025, indică aproximativ 515 m la start și 833 m la ramificația de lângă vârf. Modelul include vegetația. Urcarea susținută și coborârea abruptă justifică nivelul solicitant. Fără diferență de nivel cumulată publicată.

Pe drumurile selectate nu apar bariere pe noduri, interdicții pentru biciclete sau sensuri unice contrare. Accesul și continuitatea în teren sunt de confirmat prin EST-160. Doar suprapunere orientativă, fără GPX sau navigație. Cele opt imagini sunt ilustrații generate, fără valoare de verificare a traseului. Sfatul rămâne propunere până la aprobare.

## Hartă pentru circuitul scurt

Fundalul local folosește [date OSM](https://api.openstreetmap.org/api/0.6/map.json?bbox=25.812,47.544,25.916,47.592) din 29 decembrie 2026 și [Copernicus GLO-30](https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N47_00_E025_00_DEM/Copernicus_DSM_COG_10_N47_00_E025_00_DEM.tif). Copernicus DEM © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018 provided under COPERNICUS by the European Union and ESA. All rights reserved. Curbele de nivel la 20 m sunt interpolate din modelul de suprafață. Drumurile, apele, construcțiile și vegetația sunt desenate din OSM. Regenerare cu numpy, rasterio și Pillow prin `python3 tools/cartography/build-toaca.py local.json dem.tif`.

Pagina și sfatul au fost aprobate după corectarea hărții. Importul folosește `node scripts/adventure-discovery/import-experience.cjs --bucovina --approved --dry-run` din apps/api înainte de aplicare.
