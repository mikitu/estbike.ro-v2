# Activele grafice ale homepage-ului

Sursa aprobată este `estbike.ro-layout.png`, 1024 × 1536 px. Casetele de mai jos sunt coordonate în sursă. Toate titlurile, insignele, prețurile, etichetele și comenzile sunt reconstruite în HTML. Fotografiile sunt livrate local ca WebP. Fișierele cu sufixul `-hd` sunt reconstrucții ImageGen după decupajele indicate mai jos, exportate la rezoluția nativă a generatorului.

| Fișier în `public/assets/` | Sursă și instrucțiuni de producție |
| --- | --- |
| `brand/logo-estbike.png` | Fișierul PNG transparent furnizat de proprietar, 2172 × 724 px. Același fișier este folosit în antet și footer. |
| `brand/munte.svg`, `brand/tuse-portocalii.svg` | Trasare vectorială după vârfurile portocalii din antet și tușa sub slogan. |
| `hero/moto-apus.webp` | ImageGen, referință strictă la fotografia de sub antet. Aproximativ 3:1. Motociclistul cu valizele laterale metalice și echipamentul negru-portocaliu la x70%, din spate. Creste neregulate, drum stâncos, apus cald, praf în dreapta, stânga întunecată pentru titlu. |
| `universes/moto.webp` | ImageGen, fotografia primului banner. Prim-plan din spate, cască și umăr negru-portocaliu în dreapta, creste întunecate în stânga. Aproximativ 3:1. |
| `universes/velo.webp` | ImageGen, fotografia celui de-al doilea banner. Ciclist aplecat deasupra ghidonului în dreapta, pe coborâre pietroasă, creste în fundal. Aproximativ 3:1. |
| `categories/casti-hd.webp` | Referință produs x43–152, y584–663. Cască integrală gri, neagră și portocalie, la trei sferturi spre stânga. |
| `categories/imbracaminte-hd.webp` | x163–271, y584–663. Geacă frontală gri, cu umeri portocalii. |
| `categories/incaltaminte-hd.webp` | x282–389, y584–663. Pereche de cizme negre, văzute oblic. |
| `categories/manusi-hd.webp` | x401–507, y584–663. Mănuși negre suprapuse, pe diagonală. |
| `categories/protectie-hd.webp` | x519–626, y584–663. Ochelari negri cu lentilă portocalie, din față. |
| `categories/bagaje-hd.webp` | x638–743, y584–663. Geantă neagră cu accente portocalii, la trei sferturi. |
| `categories/accesorii-hd.webp` | x755–861, y584–663. Pinioane metalice iluminate frontal-oblic. |
| `categories/piese-consumabile-hd.webp` | x874–983, y584–663. Prim-plan anvelopă cu profil gros. |
| `products/shoei-hornet-adv-hd.webp` | Cască gri-portocalie la trei sferturi, x292–383, y731–807, pe gri pal. |
| `products/revit-sand-4-h2o-hd.webp` | ImageGen. Geacă frontală gri-negru în aceeași poziție și cu aceleași detalii ca x430–518, y726–807. Guler drept, mâneci ușor deschise, panouri gri pal și fundal gri. Umărul acoperit de insignă a fost reconstituit. |
| `products/sidi-adventure-2-hd.webp` | Pereche de cizme negre din profil, x565–656, y726–807, pe gri pal. |
| `products/kriega-r30-hd.webp` | Rucsac negru cu prinderi frontale, x715–806, y726–807, pe gri pal. |
| `products/trek-fuel-ex-8-hd.webp` | Bicicletă MTB gri-închis, profil lateral, x827–958, y726–807, pe gri pal. |
| `editorial/traseu-montan.webp` | ImageGen. Drum de pietriș curbat prin culmi carpatice, vedere din înălțime, în același unghi ca fotografia TRASEE. |
| `editorial/review-casca.webp` | ImageGen. Prim-plan cască neagră la dreapta, vizieră cu reflexii de munte, stânga defocalizată în nuanțe calde. |
| `editorial/ghid-mtb.webp` | ImageGen. Ciclist în roșu venind pe potecă printre copaci, în partea dreaptă a fotografiei GHID. |
| `community/ride-together.webp` | ImageGen. Grup pe creastă la apus, siluete de motocicliști și cicliști, biciclete și motocicletă. Grup între 30% și 72% din lățime. Cadru original panoramic, cu creste în straturi și cer portocaliu. |
| `stores/constanta-hd.webp` | x310–485, y1313–1407. Fațadă conceptuală neagră cu firmă portocalie, geamuri și cer cu nori. Ilustrație din machetă. |
| `stores/campina-hd.webp` | x650–828, y1313–1407. Fațadă conceptuală neagră cu vitraje, văzută din colț. Ilustrație din machetă. |
| `textures/topografie.webp`, `textures/beton.webp` | Mostre fără text din textura topografică și fundalul deschis al secțiunii Magazine. |
| `icons/kit.svg`, `icons/garage.svg`, `icons/map.svg`, `icons/club.svg` | Contururi portocalii trasate ca straturi, motocicletă, pin peste hartă pliată și grup de trei persoane. |

Pentru refacerea la rezoluție mai mare a decupajelor, păstrează subiectul, unghiul, încadrarea și lumina descrise mai sus. Folosește minimum 480 px lățime pentru categorii și produse, 900 px pentru articole și bannere, 2400 px pentru hero și panorama comunității. Păstrează fundalul produselor gri pal și fundalul categoriilor grafit. Realizează fiecare cadru separat, fără text de interfață, etichete, chenar sau butoane.

## Homepage V2 · Orice anotimp

Referința pentru această versiune este `layout-all-season.png`, 1024 × 1536 px. Fotografiile noi sunt reconstrucții ImageGen după zonele indicate, cu textul și comenzile refăcute în HTML.

| Fișier în `public/assets/` | Referința și indicațiile folosite pentru generare |
| --- | --- |
| `hero/aventura-orice-anotimp.webp` | Hero, y50–310. Patru peisaje separate oblic. Motociclist la x44%, SSV la x61%, snowmobil la x76%, jet ski la x91%. Valea întunecată din stânga oferă spațiu titlului. |
| `hero/aventura-extensie-munte.webp`, `hero/aventura-extensie-apa.webp` | Extensii ImageGen ale marginilor fotografiei centrale, cu vale montană în stânga și apă la apus în dreapta. Se suprapun peste marginile fotografiei doar pe ecrane mai late decât bannerul. |
| `universes/atv-ssv.webp` | Al treilea card din rândul universurilor, y345–496. SSV negru-portocaliu văzut din față, pe teren accidentat la lumină aurie. |
| `universes/snow.webp` | Al patrulea card. Snowmobil negru-portocaliu în viraj spre stânga, în zăpadă alpină cu urme de pulbere. |
| `universes/marine.webp` | Al cincilea card. Jet ski orientat spre stânga, cu rider în dreapta centrului, apus portocaliu și apă întunecată. |
| `seasons/primavara.webp` | Primul card Adventure 365. Ciclist la mijlocul unei poteci, vale verde și culmi în fundal. |
| `seasons/vara.webp` | Al doilea card Adventure 365. Jet ski negru și portocaliu din profil pe apă turcoaz, urmă albă. |
| `seasons/toamna.webp` | Al treilea card Adventure 365. SSV văzut din față la trei sferturi, pădure aurie cu frunze căzute. |
| `seasons/iarna.webp` | Al patrulea card Adventure 365. Snowmobil în dreapta cadrului și peisaj alpin în stânga, zăpadă în mișcare. |
| `editorial/ghid-atv.webp` | Al treilea card Adventure Hub. ATV cu rider îmbrăcat în roșu în partea dreaptă, pe un traseu stâncos prin pădure. |

Sigla PNG, fotografiile MOTO și VELO, categoriile și produsele HD, primele două imagini Adventure Hub, comunitatea, fațadele și texturile sunt reutilizate. Ghidul MTB rămâne accesibil în Adventure Hub. Pictogramele sezoniere sunt SVG în componenta Adventure 365.

## Universul MOTO

Referința paginii `/moto` este `universul-moto.png` (1024 × 1536 px). Fotografiile de mai jos sunt reconstrucții ImageGen independente. Traseele și produsele sunt ilustrative.

| Fișier în `public/assets/` | Referința și indicațiile folosite pentru generare |
| --- | --- |
| `hero/moto-hero.webp` | y50–353. Motociclist negru-portocaliu văzut din lateral, spre stânga, pe motocicletă cu valize metalice. Subiectul se află în dreapta, cu munți și lumină de apus în fundal. |
| `disciplines/moto-adventure.webp` | Primul card, y353–550. Motocicletă Adventure cu valize, orientată spre stânga, pe o potecă stâncoasă, cu munți înalți în fundal. |
| `disciplines/moto-touring.webp` | Al doilea card. Motocicletă touring privind spre stânga, văzută la trei sferturi, pe o șosea de munte. |
| `disciplines/moto-street.webp` | Al treilea card. Motocicletă naked neagră văzută lateral, în viraj spre dreapta. |
| `disciplines/moto-sport.webp` | Al patrulea card. Motocicletă sport portocaliu-negru, înclinată pe circuit cu bordură alb-roșie. |
| `disciplines/moto-off-road.webp` | Al cincilea card. Motocicletă enduro și rider spre dreapta, trecând prin praf, cu conifere în fundal. |
| `categories/moto-protectie.webp` | A cincea miniatură, y611–718. Armură neagră pentru trunchi și umeri, văzută frontal, pe grafit. |
| `categories/moto-bagaje.webp` | A șasea miniatură. Top case din trei sferturi, gri închis, cu benzi portocalii. |
| `categories/moto-accesorii.webp` | A șaptea miniatură. Unitate GPS moto în ramă neagră, prinsă de ghidon, cu ecran albastru-violet. |
| `categories/moto-piese.webp` | A opta miniatură. Pinion metalic singular, înclinat pe diagonală. |
| `products/cardo-packtalk-edge.webp` | Al cincilea card MOTO Picks. Intercom negru compact, la trei sferturi din față. Fundalul transparent permite afișarea pe suprafața gri pal a cardului. |
| `routes/transalpina.webp` | Primul card de traseu. Șosea cu viraj larg în S, pajiști alpine și creste albastre. |
| `routes/transfagarasan.webp` | Al doilea card. Serpentine într-o vale alpină verde, văzute de sus. |
| `routes/cheile-bicazului.webp` | Al treilea card. Șosea curbată între pereți stâncoși și conifere. |
| `routes/maramures-adventure.webp` | Al patrulea card. Șosea și culmi împădurite în lumină portocalie de apus. |
| `editorial/moto-bmw-r1300gs.webp` | Primul card editorial. Motocicletă adventure cu farul aprins, în dreapta, văzută frontal la trei sferturi. Riderul este parțial tăiat de marginea superioară. Munți și apus în fundal. |
| `editorial/moto-echipament-touring.webp` | Al doilea card editorial. Motociclist în echipament negru-portocaliu, văzut din spate, privind valea. |
| `editorial/moto-trasee-adventure.webp` | Al treilea card editorial. Șosea care intră în cadru din dreapta jos, printre culmi împădurite. |
| `community/moto-experience-panorama.webp` | Panoramă de apus. Rider la x55% cu casca în mână, văzut din spate, pe o creastă stâncoasă. |

Sigla PNG, tușa portocalie, patru imagini de categorie și patru fotografii din MOTO Picks sunt reutilizate din homepage.

## Universul VELO

Referința paginii `/velo` este `universul-velo.png` (1024 × 1536 px). Cele 27 de imagini sunt reconstrucții ImageGen independente, optimizate în WebP. Fotografiile produselor și imaginile de destinație sunt ilustrative.

| Fișier în `public/assets/` | Referința fotografică |
| --- | --- |
| `hero/velo-hero.webp` | y50–350. Ciclist negru-portocaliu în dreapta, coborând spre stânga pe un traseu stâncos, cu munți, conifere și lumină caldă. Valea din stânga rămâne întunecată pentru titlu. |
| `disciplines/velo-mtb.webp` | Primul card, y350–552. Ciclist MTB pe coborâre stâncoasă, fotografiat frontal la trei sferturi, cu pădure luminoasă în fundal. |
| `disciplines/velo-road.webp` | Al doilea card. Ciclist de șosea fotografiat din față, pe asfalt, cu parapet și creste alpine. |
| `disciplines/velo-gravel.webp` | Al treilea card. Ciclist pe bicicletă gravel, orientat spre dreapta pe drum neasfaltat, cu vegetație caldă în fundal. |
| `disciplines/velo-e-bike.webp` | Al patrulea card. Bicicletă electrică neagră din profil, orientată spre dreapta într-o vale alpină. |
| `disciplines/velo-urban.webp` | Al cincilea card. Ciclist cu cască portocalie, văzut din lateral în fața unor clădiri moderne. |
| `categories/velo-casti.webp` | Prima miniatură, y608–718. Cască de ciclism alb-negru, cu accent portocaliu. |
| `categories/velo-ochelari.webp` | Ochelari de ciclism din față, cu ramă neagră și lentilă portocalie. |
| `categories/velo-imbracaminte.webp` | Tricou scurt de ciclism, negru în față și portocaliu la mâneci. |
| `categories/velo-incaltaminte.webp` | Pantof de ciclism negru cu prindere rotativă, orientat spre stânga. |
| `categories/velo-manusi.webp` | Pereche de mănuși negre suprapuse, cu accente portocalii. |
| `categories/velo-rucsacuri.webp` | Rucsac gri de ciclism, văzut la trei sferturi. |
| `categories/velo-accesorii.webp` | Două lumini frontale de bicicletă, cu lentile albe și carcase negre. |
| `categories/velo-piese.webp` | Casetă de pinioane argintie, văzută aproape din față. |
| `products/garmin-edge-840.webp` | Ciclocomputer negru văzut din față, cu ecran gri închis și colțuri rotunjite. |
| `products/castelli-endurance-jersey.webp` | Tricou Castelli negru-portocaliu, văzut frontal, cu mâneci scurte. |
| `products/shimano-xc7.webp` | Pantof MTB negru, văzut din profil spre stânga. |
| `products/evoc-trail-pro-16.webp` | Rucsac EVOC gri închis, cu bretea vizibilă în dreapta. |
| `products/lezyne-pro-drive-1600.webp` | Două lumini compacte Lezyne, cea mică orientată spre stânga în planul apropiat. |
| `routes/velo-piatra-craiului.webp` | Primul card de traseu, y962–1108. Doi cicliști pe o potecă alpină, cel din dreapta în tricou roșu. |
| `routes/velo-transbucegi.webp` | Șosea curbată spre dreapta, printr-o pajiște verde, văzută de sus. |
| `routes/velo-apuseni.webp` | Drum de pietriș care intră într-un luminiș, printre copaci. |
| `routes/velo-delta-dunarii.webp` | Apă liniștită la apus, cu o pasarelă din lemn în dreapta. |
| `editorial/velo-trek-fuel-ex.webp` | Cadru de MTB și roată în prim-plan, cu munți luminați în planul îndepărtat. |
| `editorial/velo-alegere-bicicleta.webp` | Ciclist în profil spre dreapta, pe potecă la apus, cu munți și conifere. |
| `editorial/velo-trasee-romania.webp` | Potecă deschisă la culoare șerpuind prin pajiști alpine, din dreapta spre centru. |
| `community/velo-experience.webp` | Ciclist și bicicletă pe creastă, aproape de centru, în fața unui apus portocaliu și a crestelor întunecate. |

Sigla PNG, tușa portocalie, pictogramele, suprapunerile și dimensiunile cardurilor sunt reutilizate din homepage și MOTO.

## Universul ATV & SSV

Referința paginii `/atv-ssv` este `universul-atv.png` (1024 × 1536 px). Geometria cardurilor este dreptunghiulară. Cele 24 de imagini noi sunt reconstrucții ImageGen independente, livrate ca WebP.

| Fișier în `public/assets/` | Referința fotografică |
| --- | --- |
| `hero/atv-ssv-hero.webp` | y50–349. SSV negru-portocaliu mare în dreapta, ATV în spate spre centru, noroi în mișcare, lumini calde de pădure și munți. |
| `disciplines/atv-recreational.webp` | Primul card, y349–530. ATV cu pilot în echipament negru-portocaliu, aproape frontal, pe o potecă de pădure. |
| `disciplines/ssv-utility.webp` | Al treilea card. SSV utilitar văzut din spate, cu lemne în benă, pe un drum rural. |
| `disciplines/atv-sport.webp` | Al patrulea card. ATV sport portocaliu, în mișcare spre dreapta, cu pământ ridicat și pădure în fundal. |
| `categories/atv-casti.webp` | Prima miniatură, y588–694. Cască off-road cu vizieră ascuțită și grafică negru-portocalie. |
| `categories/atv-manusi.webp` | A cincea miniatură. Mănuși negre suprapuse, cu cusături și detalii portocalii. |
| `categories/atv-trolii.webp` | A șasea miniatură. Troliu electric negru cu un cârlig roșu. |
| `categories/atv-bagaje.webp` | A șaptea miniatură. Cutie rigidă de transport, cu chingi și detalii portocalii. |
| `categories/atv-iluminare.webp` | A opta miniatură. Bară LED orizontală, cu carcasă neagră și emitere albă. |
| `categories/atv-anvelope.webp` | A noua miniatură. Anvelopă de ATV întreagă, în poziție verticală, văzută la trei sferturi. |
| `categories/atv-suspensie.webp` | A zecea miniatură. Amortizor cu arc portocaliu pe diagonală, pe grafit. |
| `products/airoh-commander-2.webp` | Prima recomandare, y717–876. Cască adventure cu cozoroc și grafică portocalie, văzută la trei sferturi. |
| `products/klim-dakar-pro.webp` | Geacă gri-negru văzută din față, cu panouri gri deschis. |
| `products/warn-vrx-45.webp` | Troliu electric negru, cu tambur orizontal și cârlig roșu la dreapta. |
| `products/givi-trekker-outback-58l.webp` | Cutie rigidă Givi neagră, cu colțuri protejate și prinderi metalice. |
| `products/rigid-sr-series-20.webp` | Bară luminoasă neagră RIGID, cu reflectoare albe dispuse în linie. |
| `routes/atv-valea-doftanei.webp` | Primul card de destinație. ATV pe un drum forestier, cu lumini calde printre conifere. |
| `routes/atv-bucegi.webp` | Vedere largă asupra unei văi alpine, cu drumuri neasfaltate. |
| `routes/atv-calimani.webp` | ATV în dreapta cadrului, pe un drum prin pădure portocalie de toamnă. |
| `routes/atv-tara-lapusului.webp` | Drum de pământ care intră din dreapta jos într-o vale rurală la apus. |
| `editorial/atv-canam-maverick-review.webp` | SSV negru-portocaliu în dreapta, pe teren accidentat, cu pădure în fundal. |
| `editorial/atv-vs-ssv-guide.webp` | Prim-plan SSV la dreapta, cu apus și siluete de pini la stânga. |
| `editorial/atv-romania-offroad-routes.webp` | Drum de pământ sinuos, cu pajiști și creste în depărtare. |
| `community/atv-ssv-experience.webp` | SSV spre centru-dreapta, ATV mai la stânga, ambele pe o creastă stâncoasă, la apus. |

Pentru disciplina SSV este reutilizată fotografia `universes/atv-ssv.webp`. Ochelarii, geaca și ghetele refolosesc `categories/protectie-hd.webp`, `categories/imbracaminte-hd.webp` și `categories/incaltaminte-hd.webp`. Sunt reutilizate și sigla PNG, tușa portocalie și pictogramele comune. Scenele din fișele de traseu și imaginile de produs sunt ilustrative.

## Universul SNOW

Referința paginii `/snow` este `universul-snow.png` (1024 × 1536 px). Cele 27 de fișiere noi sunt reconstrucții ImageGen independente, livrate ca WebP. Imaginile produselor și ale destinațiilor sunt ilustrative.

| Fișier în `public/assets/` | Referința fotografică |
| --- | --- |
| `hero/snow-hero.webp` | y50–347. Snowmobil negru-portocaliu în dreapta, văzut la trei sferturi din față, cu schiuri vizibile, pulbere în mișcare, conifere și creste alpine. Valea din stânga rămâne întunecată pentru titlu. |
| `disciplines/snow-snowmobile.webp` | Primul card, y347–533. Snowmobil negru-portocaliu îndreptat spre stânga, la apus, cu schiuri și pulbere în prim-plan. |
| `disciplines/snow-equipment.webp` | Pilot în picioare, cu echipament izolat negru-portocaliu și ochelari albaștri, în fața crestelor înzăpezite. |
| `disciplines/snow-accessories.webp` | Prim-plan cu șenilă în diagonală din dreapta sus, cu zăpadă proiectată spre stânga. |
| `disciplines/snow-destinations.webp` | Traseu alb prin vale, cu urme în zăpadă, conifere înghețate și vârfuri alpine în depărtare. |
| `categories/snow-casti.webp` | Prima miniatură, y586–694. Cască de snowmobil negru-portocalie, cu cozoroc și deschidere pentru ochelari. |
| `categories/snow-ochelari.webp` | Ochelari de iarnă cu ramă neagră, lentilă portocalie și chingă alb-gri. |
| `categories/snow-imbracaminte.webp` | Geacă tehnică izolată, cu umeri și mâneci portocalii, văzută frontal. |
| `categories/snow-incaltaminte.webp` | Pereche de ghete negre de iarnă, cu tălpi groase și accente deschise. |
| `categories/snow-manusi.webp` | Mănuși izolate negre, suprapuse, cu cusături și detalii portocalii. |
| `categories/snow-protectie.webp` | Protecție tehnică de trunchi și umeri, văzută din față. |
| `categories/snow-rucsacuri.webp` | Rucsac tehnic de iarnă, în tonuri grafit, cu bretele căptușite. |
| `categories/snow-incalzire.webp` | Două branțuri negre dispuse diagonal, cu linii portocalii ilustrative pentru încălzire. |
| `categories/snow-piese.webp` | Șenilă ovală de snowmobil, văzută la trei sferturi, cu crampoane și nervuri interioare. |
| `products/airoh-aviator-3-snow.webp` | Prima recomandare, y718–875. Cască Airoh negru-portocalie, cu cozoroc, la trei sferturi spre stânga. |
| `products/klim-ripsa-jacket.webp` | Geacă Klim gri-negru, din față, cu panouri gri deschis. |
| `products/fxr-x-cross-boa.webp` | Ghetele FXR negre, cu închideri rotative, văzute la trei sferturi. |
| `products/bca-tracker-4.webp` | Dispozitiv negru și portocaliu cu ecran, dispus în diagonală. |
| `products/sena-50c-snow.webp` | Intercom negru Sena, cu buton circular în dreapta, văzut la trei sferturi. |
| `routes/snow-rodnei.webp` | Primul card, y930–1080. Snowmobil la distanță, cu urme care șerpuiesc într-o vale largă și înzăpezită. |
| `routes/snow-calimani.webp` | Pilot și snowmobil spre centru-dreapta, într-o vale între pini și munți înzăpeziți. |
| `routes/snow-harghita.webp` | Snowmobil pe o potecă de iarnă, cu conifere încărcate de zăpadă. |
| `routes/snow-parang.webp` | Snowmobil mic în dreapta, traversând un peisaj deschis de iarnă la apus. |
| `editorial/snow-skidoo-summit-review.webp` | Prim-plan cu un snowmobil negru-portocaliu, cu masiv montan albastru-alb în fundal. |
| `editorial/snow-equipment-guide.webp` | Pilot cu rucsac, văzut din spate, privind o panoramă montană de iarnă. |
| `editorial/snow-romania-routes.webp` | Panoramă de vârfuri alpine albe, vale și siluete de conifere în dreapta. |
| `community/snow-experience.webp` | Snowmobil și pilot văzuți din lateral, orientați spre dreapta pe o creastă, cu apus portocaliu și munți înzăpeziți în fundal. |

Sigla PNG, tușa portocalie, pictogramele și componentele fotografice sunt reutilizate. În fișele de destinație SNOW, accesul motorizat, restricțiile sezoniere și condițiile de iarnă sunt marcate ca neverificate.

## WATER & MARINE

Referința pentru `/marine` este `universul-water.png` (1024 × 1536 px). Cele 26 de imagini sunt reconstrucții fotografice independente, livrate ca WebP local. Fotografiile de produs și de destinație sunt ilustrații generate. Sigla aprobată, tușele portocalii, pictogramele, fundalurile comune și fotografia `universes/marine.webp` a cardului de pe homepage sunt refolosite din biblioteca existentă.

| Fișier | Compoziție din referință |
| --- | --- |
| `hero/marine-hero.webp` | y50–350. Jet ski negru-portocaliu și pilot cu vestă în dreapta, văzuți de la nivelul apei, cu stropi albi, munți în fundal, soare cald și spațiu întunecat în stânga. |
| `disciplines/marine-jet-ski.webp` | Primul card. Jet ski negru-portocaliu în profil la trei sferturi, coridor de apă albastră și stropi în prim-plan. |
| `disciplines/marine-boats.webp` | Al doilea card. Barcă albă cu inserții negre și portocalii, prova către dreapta, mal împădurit. |
| `disciplines/marine-watersports.webp` | Al treilea card. Sportiv cu vestă, pe o placă de wakeboard, cu coarda trasă sus spre stânga și siaj alb. |
| `disciplines/marine-accessories.webp` | Al patrulea card. Parâmă portocalie pe chei și echipare metalică, cu barcă albă în fundal. |
| `categories/marine-life-vest.webp` | Vestă nautică portocaliu-negru, din față, cu catarame și chingi negre. |
| `categories/marine-wetsuit.webp` | Costum de neopren negru, cu benzi portocalii pe mâneci și lateral. |
| `categories/marine-clothing.webp` | Geacă tehnică nautică neagră, cu fermoar vizibil și detalii gri. |
| `categories/marine-footwear.webp` | Pantof negru pentru apă, cu talpă portocalie, văzut de la trei sferturi. |
| `categories/marine-gloves.webp` | Mănuși nautice negre, dispuse în diagonală, cu accente portocalii. |
| `categories/marine-glasses.webp` | Ochelari sport în ramă neagră cu lentilă oglindă portocalie. |
| `categories/marine-dry-bag.webp` | Sac impermeabil portocaliu, cu chingi și închidere neagră. |
| `categories/marine-propeller.webp` | Elice marină metalică cu trei pale, văzută de la trei sferturi. |
| `products/seadoo-motion-vest.webp` | Vestă de flotabilitate negru-portocaliu, față, decupaj transparent. |
| `products/mares-flexa-54.webp` | Costum de neopren negru cu accente portocalii, decupaj transparent. |
| `products/gopro-hero13-black.webp` | Cameră sport dreptunghiulară, obiectiv în dreapta și ecran în stânga, decupaj transparent. |
| `products/ortlieb-dry-bag-30l.webp` | Sac impermeabil cilindric negru, cu închidere rulabilă, decupaj transparent. |
| `products/jl-audio-m3-650x.webp` | Pereche de difuzoare nautice negre, circulare, unul înclinat în spate, decupaj transparent. |
| `routes/marine-destination-delta-dunarii.webp` | Barcă de agrement pe un canal cu vegetație verde pe mal. Ilustrație de concept. |
| `routes/marine-destination-bicaz.webp` | Lac albastru între pereți de stâncă și versanți înalți. Ilustrație de concept. |
| `routes/marine-destination-colibita.webp` | Lac liniștit și dealuri împădurite, cu o ambarcațiune mică în depărtare. Ilustrație de concept. |
| `routes/marine-destination-marea-neagra.webp` | Jet ski în dreapta, apă deschisă și reflexie portocalie la apus. Ilustrație de concept. |
| `editorial/marine-seadoo-gtx-review.webp` | Jet ski de agrement pe apă albastră, orientat spre dreapta. Subiectul corectează barca din machetă, conform brief-ului. |
| `editorial/marine-jet-ski-selection-guide.webp` | Pilot văzut din spate, vestă portocalie, cu apusul reflectat pe apă în dreapta. |
| `editorial/marine-romania-destinations.webp` | Vedere aeriană asupra unor canale șerpuitoare între fâșii de vegetație verde. |
| `community/marine-experience-banner.webp` | Ultima panoramă. Cockpit cu volan și bord vizibil jos, apă albastră cu reflexia soarelui portocaliu și siluete de munți la orizont. |

## Despre noi

Referința paginii `/despre-noi` este `about.png`. Sigla, tușa portocalie, pictogramele vectoriale și cele cinci fotografii din secțiunea Povestea noastră provin din biblioteca proiectului. Fotografiile galeriei refolosesc `disciplines/moto-adventure.webp`, `disciplines/velo-mtb.webp`, `universes/atv-ssv.webp`, `universes/snow.webp` și `disciplines/marine-jet-ski.webp`.

| Fișier | Compoziție din referință |
| --- | --- |
| `hero/about-hero.webp` | Portret de brand de 2145 × 733 px. Buster este așezat în dreapta, în costum moto negru-portocaliu, lângă cască. Munți împăduriți, stâncă și apus în planurile din spate. |
| `community/about-manifesto-banner.webp` | Panoramă fără text cu apus cald în dreapta, siluete de conifere, culmi albastre și stâncă iluminată în prim-plan. |

Hero-ul a fost generat folosind `buster.png` ca referință pentru fizionomie și `about.png` pentru postură, echipament, iluminare și cadru. Scena rezultată este un portret creativ de brand. Fotografia originală rămâne în folderul cu machete.

Povestea și textele despre comunitate, selecție și suport sunt preliminare în `lib/about.ts` și necesită confirmarea echipei înainte de publicare.

## Magazin demonstrativ

Referința este `category-product-basket.png` (1536 × 1024 px). Cele trei interfețe sunt pagini separate. Biblioteca folosește sigla, tușa portocalie, pictogramele și fotografiile din cele cinci universuri, inclusiv echipamente pentru ciclism, ATV, iarnă și apă. Articolele fictive din aceeași categorie pot împărți aceeași fotografie ilustrativă.

| Fișier | Utilizare |
| --- | --- |
| `hero/catalogue-hero.webp` | Panoramă independentă cu motociclist în echipament negru-portocaliu în dreapta, munți și o vale întunecată în stânga. |
| `products/airoh-commander-2.webp` | Decupajul aprobat refolosit pentru fotografia principală a căștii negru-portocalii. |
| `products/shop-commander-2-front.webp` | Cască negru-portocalie, unghi frontal la trei sferturi, decupaj transparent. |
| `products/shop-commander-2-rear.webp` | Cască negru-portocalie, unghi posterior la trei sferturi, decupaj transparent. |
| `products/shop-commander-2-white.webp` | Variantă alb-negru, decupaj transparent. |
| `products/shop-commander-2-blue.webp` | Variantă negru-albastru, decupaj transparent. |
| `products/shop-commander-2-red.webp` | Variantă negru-roșu, decupaj transparent. |
| `products/shop-shoei-hornet-white.webp` | Cască albă cu dungi albastre și roșii, decupaj transparent. |
| `products/shop-klim-krios-pro.webp` | Cască grafit cu accente roșii, decupaj transparent. |
| `products/shop-bell-mx9-adventure.webp` | Cască neagră cu accente galben-verzui, decupaj transparent. |
| `products/shop-ls2-explorer-carbon.webp` | Cască grafit-portocaliu, decupaj transparent. |
| `products/shop-hjc-rpha71-adventure.webp` | Cască neagră mată cu vizieră, decupaj transparent. |
| `products/shop-schuberth-e2.webp` | Cască albă și grafit, decupaj transparent. |
| `products/shop-airoh-aviator-orange.webp` | Cască off-road alb-portocaliu-negru, decupaj transparent. |
| `products/shop-klim-dakar-pro-orange.webp` | Geacă de aventură negru-portocalie, vedere frontală, decupaj transparent. |

Fotografiile de catalog sunt ilustrații demonstrative. Galeria include unghiurile independente disponibile, fără un control 360°.

## Adventure Hub

Referința este `adventure-hub.png`. Interfața reutilizează fotografia Shoei și ghidul ATV de pe homepage, imaginea cu drumul montan, cele patru panorame sezoniere și biblioteca celor cinci universuri. Imaginile de destinație sunt ilustrații.

| Fișier | Compoziție |
| --- | --- |
| `hero/adventure-hub-hero.webp` | Panoramă de apus cu pilot așezat în dreapta, cască pe stâncă și versanți întunecați în stânga. |
| `editorial/hub-featured-transalpina.webp` | Motociclist văzut din spate pe o șosea alpină șerpuită, cu verdeață și vale amplă. |
| `editorial/journal-adventure-boots.webp` | Ghetele tehnice în prim-plan, pe rocă, în lumină ambientală. |
| `editorial/journal-three-day-equipment.webp` | Bagaje moto negre cu chingi portocalii, în decor natural. |
| `editorial/journal-mountain-camping.webp` | Tabără ilustrativă cu cort portocaliu și lumină caldă la apus. |
| `editorial/adventure-map-preview.webp` | Relief verde privit din aer. Linia și marcajele ilustrative sunt un SVG independent. |
| `community/adventure-club-banner.webp` | Panoramă de apus cu silueta unui pilot în dreapta și culmi montane suprapuse. |

## Service & Workshop

Referința este `service.png`. Hero-ul și fotografia atelierului sunt ilustrații conceptuale independente. Tușa portocalie este reutilizată, iar pictogramele sunt SVG.

| Fișier | Compoziție |
| --- | --- |
| `hero/service-hero.webp` | Mecanic în ținută neagră, lucrând la motorul unei motociclete adventure, cu atelier întunecat și accente portocalii. |
| `services/service-maintenance.webp` | Ulei auriu turnat în motor, cadru apropiat. |
| `services/service-brakes.webp` | Disc de frână perforat și etrier, detaliu lateral. |
| `services/service-suspension.webp` | Arc portocaliu și ansamblu de suspensie, cadru apropiat. |
| `services/service-diagnostics.webp` | Motor de motocicletă și componente mecanice, cadru apropiat. |
| `services/service-upgrades.webp` | Evacuare metalică, fotografiată lateral. |
| `services/service-seasonal.webp` | Anvelopă off-road, zăpadă și stropi de apă. |
| `services/service-workshop.webp` | Imagine conceptuală a unui atelier cu motociclete, ATV, elevatoare și dulapuri de scule. |
| `services/service-universes-banner.webp` | Motociclist cu bagaje la marginea unui platou, cu apus și munți în fundal. |
| `services/service-experience-banner.webp` | Panoramă cu siluete montane și soare jos la orizont. |

### My Garage

| Asset | Proveniență și compoziție |
| --- | --- |
| `hero/my-garage-hero.webp` | ImageGen, motocicletă adventure cu valize spre dreapta, cască pe stânci, cort portocaliu și creste împădurite la apus. Cadru panoramic cu partea stângă întunecată. |
| `garage/garage-ktm-890-adventure-r.webp` | ImageGen, motocicletă negru-portocalie în profil pe o creastă alpină. |
| `garage/garage-trek-fuel-ex-8.webp` | ImageGen, MTB negru-portocaliu în profil pe o creastă alpină. |
| `products/garage-motul-7100.webp`, `products/garage-brembo-pads.webp`, `products/garage-did-chain.webp`, `products/garage-kn-filter.webp` | ImageGen, patru imagini individuale cu fundal transparent pentru ulei, plăcuțe de frână, lanț și filtre. |
| `hero/adventure-hub-hero.webp`, `brand/tuse-portocalii.svg` | Reutilizate pentru bannerul de încheiere și tușele portocalii. |

Imaginile generate sunt ilustrații de prototip. Compoziția hero urmează macheta, cu o emblemă stilizată pe cort și cu poziționări ușor diferite ale elementelor din cadru.

### Build Your Kit

| Asset | Proveniență și compoziție |
| --- | --- |
| `hero/build-your-kit-hero.webp` | Generat cu ImageGen din macheta aprobată. Panoramă fotorealistă cu versanți întunecați în stânga, apus peste creste, motocicletă orientată spre stânga cu valize de aluminiu, cască, cizme și geantă spre dreapta. Fotografia nu include text de interfață. |
| `products/kit-moto-touring-trousers.webp` | Generat cu ImageGen din referința de produs. Pantaloni touring negri, vedere frontală, întărituri la genunchi, accente portocalii și fundal transparent. |
| `products/kit-moto-adventure-glove.webp` | ImageGen. Mănușă tehnică moto neagră cu cusături portocalii subtile, vedere la trei sferturi, izolată pe fundal transparent. Înlocuiește fotografia de categorie cu fundal întunecat în configurator. |
| `disciplines/*.webp`, `universes/snow.webp` | Ilustrațiile configurărilor Premium, Balanced și Budget folosesc fotografii existente potrivite universului selectat. |
| `hero/adventure-hub-hero.webp`, `brand/tuse-portocalii.svg` | Reutilizate în bannerul de consultanță și pentru tușa portocalie. |

Restul fotografiilor provin din catalogul comun. Pantalonii introduși pentru categorie sunt un produs generic demonstrativ. Prețurile, mărcile sugerate de machetă și configurația de pe pagină pot diferi în funcție de selecție, stoc și buget.

### Vehicle Discovery

| Asset | Proveniență și compoziție |
| --- | --- |
| `hero/vehicle-discovery-hero.webp` | ImageGen, din macheta aprobată. Pilotul și motocicleta negru-portocalie sunt orientate spre stânga pe o creastă stâncoasă, în dreapta cadrului. Apus portocaliu peste culmi, cu partea stângă întunecată pentru textul HTML. |
| `vehicles/honda-africa-twin-1100.webp`, `vehicles/suzuki-vstrom-800de.webp`, `vehicles/royal-enfield-himalayan-450.webp`, `vehicles/ktm-390-adventure.webp`, `vehicles/cfmoto-800mt-explore.webp` | Cinci fotografii independente ImageGen după cardurile din referință, vehiculul complet la trei sferturi spre stânga, peisaj alpin și roci în prim-plan. |
| `vehicles/urban-scooter-demo.webp` | ImageGen. Scuter urban generic, grafit cu accent portocaliu, fotografiat la punct de belvedere. Imagine reprezentativă pentru tipul de vehicul. |
| `garage/garage-ktm-890-adventure-r.webp`, `garage/garage-trek-fuel-ex-8.webp`, `disciplines/*.webp`, `universes/*.webp` | Fotografii existente pentru KTM 890, Trek și biblioteca reprezentativă a modelelor demonstrative din cele cinci universuri. |
| `hero/adventure-hub-hero.webp`, `brand/tuse-portocalii.svg` | Reutilizate în bannerul de consultanță și ca accent grafic. |

Fotografiile generate sunt ilustrații de prototip. Gamele suplimentare folosesc imagini reprezentative pe tipuri, iar mărcile sunt afișate ca text. Activele oficiale și cataloagele OEM pot fi atașate după aprobarea publicării.

<details>
<summary>Prompturile ImageGen pentru Build Your Kit și Vehicle Discovery</summary>

**`hero/build-your-kit-hero.webp`**

Photorealistic-natural wide cinematic WEB HERO photograph only. Recreate only the landscape and motorcycle photograph in the first visual band beneath navigation from attached approved layout. Exact layout: dark blue forested alpine slopes on left, orange sunset and mountain silhouettes just right of center, black-orange adventure touring motorcycle positioned across right half, facing left with natural front 3/4 proportions, silver aluminium rear and side cases. Freestanding black-orange full face helmet on rocky ledge at x54%, technical black touring boots standing in front of motorcycle at x75%, orange black luggage duffel at x92% at foreground. Composition all key gear within the central 60% vertical band for panoramic cropping. Black rocky foreground and quiet dark left 42% for HTML. Wide as possible, crisp, cinematic sunset. No interface, letters, captions, borders or buttons. Match the reference crop, lighting and arrangement.

**`products/kit-moto-touring-trousers.webp`**

Product-mockup photograph, one independent isolated product on truly transparent background. Front straight-on pair of black and dark charcoal adventure motorcycle touring trousers, one leg very slightly angled, with very small orange trim near pockets, reinforced black articulated knees and lower cuff, matte realistic heavy riding textile. Match the trousers in the center product card of the approved reference as closely as possible. Full length from waist to cuff, centered, generous safe margin for cropping. No mannequin/person, no background surface, no packaging, no text or labels. Catalogue quality edges and fine fabric texture.

**`products/kit-moto-adventure-glove.webp`**

Independent product photograph matching the black adventure motorcycle glove visible in the fourth light product card of the attached Build Your Kit design. One single black technical motorcycle glove with graphite padded armor and subtle orange seams, 3/4 angled close view, fingers pointing lower left, wrist upper right, realistic textile and leather, no official marks, no text. Completely transparent background with full glove silhouette, no dark rectangle or solid background. Center full product with safely cropped negative space, realistic studio soft light.

**`hero/vehicle-discovery-hero.webp`**

Photorealistic-natural WIDE cinematic web hero photograph only of the first photo in approved mockup. Dark alpine forested slopes at left 45% and large layered alpine peaks, warmly glowing orange sunset at x66%, dark blue depth, rugged rocks, black and vivid orange adventure motorcycle on right viewed from its left side facing left, rider seated on motorcycle facing left in orange and black jacket and helmet with backpack. Both wheels visible and natural motorcycle mechanical geometry and rider posture. Bike and rider from x65% to x95%, keep safely within vertical central band for panoramic crop. No text, UI, typography, borders, logos, badges or buttons. Preserve exact visual balance and sunset direction.

**`vehicles/honda-africa-twin-1100.webp`**

Card top row center reference Honda Africa Twin 1100 black and white and red tricolor upright ADV motorcycle facing left front-quarter close-to-side view. Recreate only the independent photorealistic vehicle photo in the referenced card. Clean panoramic 2.25:1 landscape with full parked motorcycle prominent x18–85%, two mechanically realistic wheels, blue rocky alpine ridges and valley under warm afternoon light, rocky grass foreground. Match camera height, colors, proportions. No rider, UI, letters, labels, added logos or badges. Entire vehicle in central vertical 70%.

**`vehicles/suzuki-vstrom-800de.webp`**

Card top row right reference Suzuki V-Strom 800DE yellow and black body with gold yellow wheel rims, rally front beak and windscreen, facing left front-quarter close-to-side view. Recreate only the independent photorealistic vehicle photo in the referenced card. Clean panoramic 2.25:1 landscape with full parked motorcycle prominent x18–85%, two mechanically realistic wheels, blue rocky alpine ridges and valley under warm afternoon light, rocky grass foreground. Match camera height, colors, proportions. No rider, UI, letters, labels, added logos or badges. Entire vehicle in central vertical 70%.

**`vehicles/royal-enfield-himalayan-450.webp`**

Card second row left reference Royal Enfield Himalayan 450 beige and black, simple round headlamp and black frame, facing left front-quarter close-to-side view. Recreate only the independent photorealistic vehicle photo in the referenced card. Clean panoramic 2.25:1 landscape with full parked motorcycle prominent x18–85%, two mechanically realistic wheels, blue rocky alpine ridges and valley under warm afternoon light, rocky grass foreground. Match camera height, colors, proportions. No rider, UI, letters, labels, added logos or badges. Entire vehicle in central vertical 70%.

**`vehicles/ktm-390-adventure.webp`**

Card second row center reference KTM 390 Adventure black and orange smaller compact ADV motorcycle, facing left front-quarter close-to-side view. Recreate only the independent photorealistic vehicle photo in the referenced card. Clean panoramic 2.25:1 landscape with full parked motorcycle prominent x18–85%, two mechanically realistic wheels, blue rocky alpine ridges and valley under warm afternoon light, rocky grass foreground. Match camera height, colors, proportions. No rider, UI, letters, labels, added logos or badges. Entire vehicle in central vertical 70%.

**`vehicles/cfmoto-800mt-explore.webp`**

Card second row right reference CFMOTO 800MT Explore slate grey and teal stripped black adventure touring motorcycle with top box, facing left front-quarter close-to-side view. Recreate only the independent photorealistic vehicle photo in the referenced card. Clean panoramic 2.25:1 landscape with full parked motorcycle prominent x18–85%, two mechanically realistic wheels, blue rocky alpine ridges and valley under warm afternoon light, rocky grass foreground. Match camera height, colors, proportions. No rider, UI, letters, labels, added logos or badges. Entire vehicle in central vertical 70%.

**`vehicles/urban-scooter-demo.webp`**

Realistic photographic scene for a demonstration vehicle listing: a generic urban maxi scooter with enclosed dark graphite and black scooter body, small two wheels, upright clear windscreen and a small muted orange accent, photographed stationary at a mountain overlook in clear late afternoon with blue alpine peaks behind. Camera near waist height, broad vehicle silhouette facing left in side/front 3/4 angle, no person, no manufacturer branding or text. Panoramic 2.2:1 product lifestyle image, accurate scooter wheelbase and mechanical geometry. This is a generic representative scooter asset.

</details>

### Vehicle Details — Suzuki V-Strom 800DE

- `vehicles/suzuki-detail/suzuki-logo.png` este elementul grafic extras transparent din captura furnizată. Este o imagine separată, suprapusă parțial fotografiei și legată de pagina producătorului.
- `vehicles/suzuki-detail/{main,front,dashboard,engine,wheel,action,black,white}.webp` conține fotografii independente ImageGen după macheta `vehicle-detail.png`. Setul include cadrul complet în peisajul montan la apus, farul, instrumentarul, motorul, roata față, cadrul în mișcare și variantele neagră și albă.
- `vehicles/suzuki-detail/{panniers,windscreen,skidplate,crashbars,seat}.webp` sunt ilustrații ImageGen ale accesoriilor din referință, pe fundal neutru. Topcase-ul Givi și bannerul de consultanță folosesc materialele existente.
- Imaginile de vehicule și accesorii sunt demonstrative. Galeria este pregătită pentru materialele oficiale aprobate și documentele publicabile ale producătorului.

### Manufacturer Experience

- `vehicles/manufacturers/suzuki-hero.webp` is a generated 2172 × 724 illustrative hero, regenerated from the Suzuki sunset trail composition in the approved manufacturer mockup.
- `vehicles/manufacturers/suzuki-{vstrom-1050de,gsx-s1000gx,gsx-8s,sv650,hayabusa}.webp` are distinct generated 1774 × 887 prototype catalog photographs referenced to the approved mockup. The existing V-Strom 800DE catalog photograph is shared across Vehicle Discovery, Vehicle Details and Manufacturer Experience.
- Suzuki reuses the established `vehicles/suzuki-detail/suzuki-logo.png` wordmark. `vehicles/manufacturers/suzuki-heritage.webp` is an independent generated rendering of the engine close-up from the mockup. The consultation banner reuses Vehicle Discovery artwork. Other makes use existing suitable model or universe artwork.
- Production assets should use authorised manufacturer photography for each subject. Keep a standalone wide Suzuki hero with the yellow-and-blue V-Strom and helmeted black/orange rider on the right, dust on a rocky trail, warm mountain sunset, and subdued scenery on the left. Hero text, wordmark and controls are rendered separately.

The canonical manufacturer experience is resolved through the shared vehicle repository and `vehicleBrandPath`. Future approved hostname aliases can resolve to the same brand slug and use that canonical route as their SEO target. This phase adds no host routing or deployment configuration.

### Manufacturers Directory

- `hero/manufacturers-directory-hero.webp` is a standalone 2172 × 724 generated interpretation of the approved `manufacturers-layout.png` panorama, with the rider at the far right.
- The consultation block reuses `hero/adventure-hub-hero.webp`. Manufacturer cards reuse the Suzuki wordmark and applicable photos from Vehicle Discovery, My Garage and the shared universe and discipline assets.
- The directory uses the approved wordmark when available and falls back to plain brand names for the other manufacturers. Manufacturer-specific directory imagery can be assigned by universe. When a manufacturer has no suitable model photo for the current selection, the directory uses an illustrative photograph for the relevant vehicle category.

### Account Mega Menu

- `account/account-menu-hero.webp` and `account/account-menu-garage.webp` are lightweight derivatives of the existing manufacturer panorama and My Garage hero.
- `account/account-menu-{shopping,club,settings}.webp` are independent photographic illustrations generated to match the approved account menu reference. All headings, controls, icons and transitions are rendered in the application.
- The approved account mockup is stored in the design workspace as `menu-my-account.png`.

### Adventure Club

- `club/adventure-club-hero.webp` (2172 × 724) and `club/club-gift.webp` are independently generated photographs based on the approved `adventure-club-layout.png`. The campfire group and gift are illustrations for the prototype.
- The benefit and reward cards, event previews, gallery, and closing panorama use existing equipment, universe, route, community, manufacturer and account imagery. The navigation screen comes from the Account Mega Menu assets. Icons and all interface elements are rendered separately.
- Calendar cards use the shared Ride Together demonstrations and their configured dates, so their subjects and dates can differ from the design image. The gallery depicts illustrative activities, and the closing banner uses four community themes in place of unverified statistics.

## Nea Gică

Portretul aprobat provine din [macheta Nea Gică](../../assets/screenshots/nea-gica/reference.png), la 1178 × 1335 px. Decupajul de la x24, y405, cu dimensiunea 429 × 255 px, este livrat ca `editorial/nea-gica-portrait.webp`. Cardul, avatarul și viitoarea arhivă reutilizează acest fișier. Textul și comenzile din card sunt HTML.

`editorial/nea-gica-workshop.webp` conține detaliul de atelier din dreapta, decupat de la x962, y463, cu dimensiunea 192 × 196 px.
