# Cum adaptezi presiunea pneurilor de gravel? · Audit editorial

Lucas conduce revizia VELO. Verificarea tehnică urmează criteriile Samu, iar evaluarea celor trei capturi urmează criteriile Picasso. Articolul sursă este `ghid-presiune-gravel/presiune-anvelope-gravel.md` din dosarul de materiale. Capturile de acolo arată versiunea cu patru tabele. În repo, intrarea `presiune-pneuri-gravel` din [stories.ts](../../apps/web/lib/editorial/stories.ts) este textul scurt de rezervă, fără cifre. Căutarea în registrul PostgreSQL local după presiune sau gravel nu a găsit o înregistrare a ghidului. Auditul păstrează sursa și capturile intacte.

**Verdict.** Păstrează titlul, masa totală explicată, reglajul separat pe roți și verificarea compatibilității. Înlocuiește cele patru tabele înainte de predarea spre aprobare. Tabelele juxtapun metode și condiții diferite sub aceeași promisiune de comparație la 85 kg.

## Ce se poate reproduce

| Reper din text | Verificare | Decizie de audit |
| --- | --- | --- |
| 40 mm | BikeRadar publică pentru 700 × 40C două rânduri apropiate, la 80 și 90 kg, pentru categoria Vittoria gravel endurance pe teren și în condiții mixte. Interpolarea în bar reproduce exact rândul mixt la precizia afișată. Sursa nu livrează rânduri la 85 kg pentru compact sau afânat. | Leagă reperul mixt de ipoteza de interpolare dacă rămâne în documentarea internă. Nu prelua cele trei rânduri drept rezultate Vittoria. [BikeRadar](https://www.bikeradar.com/advice/workshop/gravel-tyre-pressure) |
| 45 mm | Blue Cycles publică exemple gravel la 80 și 90 kg pentru tubeless, uscat, compact, jantă cu cârlig și distribuție 46/54. Mediile aritmetice în PSI ale celor două rânduri reproduc 29,5 față și 33,5 spate. Pagina descrie modelul gravel ca extensie proprie a unei metode pentru anvelope de șosea. | Clasifică rândul compact drept interpolare din exemple rotunjite. Setul complet de intrări și o ieșire de calculator la 85 kg nu sunt consemnate în articol. [Blue Cycles](https://www.bluecyclesonline.com.au/service/tyre-pressure-calculator/) |
| 50 mm | Rândul compact coincide cu exemplul RidePrecision. Sursa mai fixează lățimea măsurată, carcasa de greutate medie, gravel uscat de categoria 2 și viteza medie de 24 km/h. | Păstrează perechea numai în scenariul citat complet. Folosește și lățimile de 40 și 45 mm din același scenariu pentru o comparație validă. [RidePrecision](https://www.rideprecision.fit/blog/gravel-bike-tire-pressure-guide) |
| 55 mm | Înmulțirea reperului de 50 mm cu 50/55 reproduce în bar perechea compactă la precizia afișată. Sursa se oprește la 50 mm. | Elimină rândul numeric. Compatibilitatea roții și spațiul disponibil în cadru și furcă trebuie verificate separat dacă articolul menționează 55 mm. [RidePrecision](https://www.rideprecision.fit/blog/gravel-bike-tire-pressure-guide) |
| Teren mixt și afânat | Toate cele patru tabele folosesc aceleași diferențe de −0,05 și −0,08 bar pentru ambele roți, raportat la compact. Chiar la 40 mm aceste diferențe nu apar în sursa BikeRadar. Tipul terenului, viteza, muchiile și sprijinul carcasei pot schimba direcția ajustării. | Elimină corecția universală. Înlocuiește-o cu semne observabile și o probă graduală, în limitele montajului. [BikeRadar](https://www.bikeradar.com/advice/workshop/gravel-tyre-pressure) · [RidePrecision](https://www.rideprecision.fit/blog/gravel-bike-tire-pressure-guide) |

Controlul conversiei a acoperit 24 de perechi. La 45 mm față, conversia directă a valorilor deja afișate dă 29,4 psi pentru 2,03 bar și 28,7 psi pentru 1,98 bar, cu 0,1 psi sub text. Diferența este compatibilă cu rotunjirea independentă a valorilor neafișate. Nu schimbă verdictul de fond. Pentru o revizie, păstrează PSI ca intrare de referință în tabelul ales și derivează coloana în bar o singură dată. Transformarea matematică nu validează o estimare fizică.

Ghidul SRAM/Zipp explică datele necesare unui calcul și dă acces la estimatorul AXS. Linkul din introducere nu dovedește proveniența celor patru tabele. Michelin folosește tabele proprii, pe modele și categorii de greutate ale ciclistului. Folosește-l pentru disciplina ajustării, fără să echivalezi aceste categorii cu masa totală de 85 kg. [SRAM/Zipp](https://www.sram.com/en/zipp/learn/how-to-calculate-tire-pressure) · [Michelin](https://www.michelinman.com/bicycle/bicycle-tips-and-advice/bike-tire-pressure-guide/the-michelin-bike-tire-pressure-guide)

## Comparație consolidată propusă

Un singur exemplu ilustrativ. Sistem de 85 kg, 700C, jante cu cârlig de 25 mm lățime internă, anvelope tubeless cu carcasă de greutate medie, lățime măsurată, gravel uscat de categoria 2 și 24 km/h viteză medie. Sursa oferă perechi față/spate fără a publica distribuția exactă a maselor în acest exemplu. Nu deduce un procent din raportul dintre presiuni. Perechile de mai jos aparțin acelui scenariu și nu stabilesc compatibilitatea sau intervalul permis pentru o bicicletă reală. [Exemplul RidePrecision](https://www.rideprecision.fit/blog/gravel-bike-tire-pressure-guide)

| Lățime măsurată | Față (psi / bar) | Spate (psi / bar) |
| --- | ---: | ---: |
| 40 mm | 35,3 / 2,43 | 36,9 / 2,54 |
| 45 mm | 29,9 / 2,06 | 31,2 / 2,15 |
| 50 mm | 25,7 / 1,77 | 26,8 / 1,85 |

Coloanele în bar sunt derivate din valorile publicate în PSI. La 40 mm față, exemplul publică 2,44 bar alături de 35,3 psi. Conversia consecventă din PSI dă 2,43 bar. Diferența de 0,01 bar arată efectul rezoluției de publicare și nu permite deducerea unei precizii suplimentare.

Ordine propusă pentru `technical-guide`:

1. Deschide cu diferența dintre lățimea de pe flanc și lățimea montată. Arată ce cântărește cititorul și ce măsoară separat pe roți.
2. Pune filtrul de siguranță înaintea tabelului. Verifică modelul, dimensiunea și montajul aprobat pentru janta exactă, inclusiv hookless. Folosește intersecția limitelor aplicabile și limita superioară cea mai mică. Dacă lipsește o limită necesară sau documentația intră în conflict, verifică la producător sau atelier. [Continental](https://www.continental-tires.com/tire-knowledge/tire-rim-combinations-etrto-standards/) · [Schwalbe](https://www.schwalbe.com/en/technology-faq/hookless/) · [Zipp](https://www.sram.com/en/zipp/campaigns/hookless-tire-compatibility)
3. Folosește un singur bloc `comparison-table` cu trei coloane vizuale și o notă scurtă pentru scenariu. Separă datele de exemplu de reglajele cititorului. Modifică rezumatul care promite un reper numeric pentru 55 mm.
4. Încheie cu manometrul, aceeași porțiune familiară, o singură roată ajustată pe rând și notarea reglajelor față/spate. La plierea anvelopei, pierdere de aer ori lovirea jantei, oprește proba și verifică montajul și componentele înainte să continui. [BikeRadar](https://www.bikeradar.com/advice/workshop/gravel-tyre-pressure) · [Michelin](https://www.michelinman.com/bicycle/bicycle-tips-and-advice/bike-tire-pressure-guide/the-michelin-bike-tire-pressure-guide)

## Compoziție și relații

Captura desktop lasă hero-ul fără fotografie și consumă coloana principală cu patru tabele similare. Pe tabletă și mobil, cuprinsul și tabelele repetate amână vizual explicația despre limite. Păstrează cuprinsul și fă din scenariul consolidat punctul de comparație. Pentru etapa de producție, Picasso poate folosi un cadru de gravel cu terenul lizibil în hero, un detaliu documentar de flanc și măsurare cu șublerul înaintea tabelului și un cadru cu manometrul lângă proba practică. Dacă imaginea este ilustrativă, evită citiri sau marcaje tehnice fictive care ar părea dovezi. Verifică spațierea și ordinea la cele trei lățimi, inclusiv lizibilitatea tabelului pe mobil. Nicio imagine nouă nu a fost produsă pentru acest audit.

Păstrează universul VELO. În revizie verifică legături canonice către echipament de măsurare sau atelier și un ghid înrudit, dacă adaugă valoare. Folosește Bicycle Showroom, My Garage, Build Your Kit, Adventure Map, Ride Together sau Nea Gică numai dacă o relație verificată răspunde unei nevoi din articol.

## Estimator interactiv

Contractul actual are `comparison-table`, cu rânduri, coloane și notă, și suport pentru simularea declarată a unui traseu. Simularea ține de `route-details` și nu definește un model de presiune. Folosește tabelul existent și, când e util, trimite cititorul la estimatorul extern documentat. [Contract API](../../apps/api/src/modules/adventure/editorial.contract.ts) · [Renderer WEB](../../apps/web/components/editorial/article.tsx)

Un estimator reutilizabil poate fi reevaluat după alegerea unei metode cu proveniență, permisiune de utilizare și domeniu validat. Criteriile minime sunt intrări distincte pe roți, sursa fiecărei compatibilități și limite, conversii testate, cazuri de referință reproductibile și rezultate suprimate când configurația e incompatibilă, datele sunt insuficiente sau modelul cade în afara domeniului. Semnalarea unei ieșiri în afara limitelor trebuie să fie explicită. Un plafon aplicat în tăcere nu transformă rezultatul într-o recomandare validă.

Auditul este material intern, anterior asamblării și aprobării. Nu constituie o previzualizare aprobată, un manifest final ori o autorizație de import sau publicare.
