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
