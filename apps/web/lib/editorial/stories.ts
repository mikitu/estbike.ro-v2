import type { SeasonId, UniverseId } from "../adventure";
import type { EditorialCategory, EditorialSeed } from "./types";

const library = {
  moto: ["editorial/moto-echipament-touring.webp", "Motociclist echipat, privind o vale montană"],
  velo: ["disciplines/velo-mtb.webp", "Ciclist pe o potecă de pădure"],
  "atv-ssv": ["editorial/ghid-atv.webp", "Pilot de ATV pe un drum forestier"],
  snow: ["editorial/snow-equipment-guide.webp", "Pilot de snowmobil în fața unei creste înzăpezite"],
  marine: ["editorial/marine-romania-destinations.webp", "Vedere aeriană ilustrativă a unor canale și păduri"],
} as const satisfies Record<UniverseId, readonly [string, string]>;

type Topic = readonly [slug: string, category: EditorialCategory, title: string, tag: string, summary: string, firstTitle: string, first: string, secondTitle: string, second: string, season?: SeasonId];

const topics = {
  moto: [
    ["viziere-si-ochelari", "Ghid", "Vizieră sau ochelari pentru o cască adventure?", "căști", "Vizibilitatea depinde de felul în care alternezi asfaltul, praful și ploaia.", "Închidere și etanșare", "Probează casca cu mănuși și verifică dacă poți manevra viziera. Dacă folosești ochelari de vedere, testează dacă ramele rămân stabile și dacă ai suficient câmp vizual.", "Ce cureți la oprire", "Ține o lavetă curată la îndemână și folosește metoda recomandată de producător. Lasă praful să se înmoaie înainte de ștergere pentru a evita zgârieturile.", "primavara"],
    ["bagaje-moi-si-rigide", "Review", "Bagaje moi sau cutii rigide pentru o tură moto?", "bagaje", "Comparăm criteriile de alegere pentru două sisteme de transport, fără a evalua un produs anume.", "Volum util", "Măsoară obiectele voluminoase pe care le vei lua efectiv. Un recipient cu formă regulată ajută la organizare, în timp ce o geantă textilă admite mai ușor echipament de forme diferite.", "Fixare și distribuție", "Consultă limitele de încărcare ale motocicletei și ale suporturilor. Verifică accesul la evacuare, distanța față de roată și modul în care deschizi bagajul când motocicleta este parcată."],
    ["naveta-pe-ploaie", "Ghid", "Pregătirea echipamentului pentru naveta moto pe ploaie", "ploaie", "Un kit de navetă poate rămâne ușor de folosit dacă împarți echipamentul între protecție și haine de schimb.", "Îmbrăcare și depozitare", "Un strat de ploaie pus înainte să te uzi protejează mai bine hainele de dedesubt. Păstrează-l separat de echipamentul pe care vrei să îl găsești uscat la destinație.", "Uscare înainte de retur", "Aerisește mănușile și deschide buzunarele la destinație. Urmează etichetele materialelor și evită sursele de căldură care pot deteriora membranele.", "toamna"],
    ["control-inainte-de-tura", "Ghid", "Verificarea motocicletei înainte de o tură lungă", "întreținere", "O rutină simplă în garaj lasă timp pentru lucrurile care cer service.", "Inspecție pe lumină", "Caută modificări evidente la pneuri, lumini și comenzi. Pentru presiuni, uzură și intervale de întreținere folosește manualul și indicațiile service-ului.", "Ultima probă", "După ce ai fixat bagajele, fă o ieșire scurtă în condiții obișnuite. Dacă observi o problemă la frânare, direcție sau fixare, clarifică situația înainte de plecare."],
    ["cheile-bicazului-moto", "Destinații", "Cheile Bicazului, o oprire fotografică în Carpații Orientali", "Cheile Bicazului", "O propunere editorială pentru cei interesați de peisaje stâncoase și pauze foto.", "Ritmul vizitei", "Rezervă timp pentru opriri și lasă spațiu pentru schimbări de plan. Oprește doar în locuri amenajate și păstrează carosabilul liber.", "Verifică informațiile", "Peisajul din fotografie este ilustrativ. Consultă situația drumului, parcările și regulile zonei înainte de o vizită.", "toamna"],
    ["pauza-la-refugiu", "Povești", "Ultima oră de lumină la refugiul de pe creastă", "campare", "Poveste fictivă despre doi prieteni care învață să renunțe la o etapă prea lungă.", "Norii peste vale", "În scenă, Anca scoate termosul, iar Radu se uită din nou la cer. Ultimul segment poate aștepta. Au timp să noteze unde s-a prelungit prima parte a zilei.", "O alegere pentru mâine", "În caiet rămân trei lucruri: pauza de masă, drumul ocolitor și conversația pe care au amânat-o până la refugiu. Dimineața, planul are un punct de întoarcere mai devreme."],
  ],
  velo: [
    ["presiune-pneuri-gravel", "Ghid", "Cum adaptezi presiunea pneurilor de gravel?", "pneuri", "Presiunea depinde de anvelopă, greutate, teren și indicațiile jantei.", "Pornește de la limite", "Verifică marcajele de pe anvelopă și jantă. O configurație cu cameră și una tubeless pot avea limite diferite, chiar dacă dimensiunea pneului pare identică.", "Compară pe același drum", "Schimbă câte un singur lucru și notează ce simți pe pietriș și asfalt. Păstrează suficient suport în viraje și verifică riscul de lovire a jantei.", "primavara"],
    ["trusa-pana", "Ghid", "Trusa de pană pentru o tură pe bicicletă", "reparații", "Un set mic are sens dacă toate piesele se potrivesc echipamentului tău.", "Compatibilitate înainte de greutate", "Potrivește camera cu diametrul și lățimea roții. Încearcă pompa cu tipul de valvă montat și verifică dacă levierele sunt potrivite pentru jantă.", "O probă în garaj", "Exersează demontarea roții înainte de tură. Pune consumabilele într-un loc la care ajungi fără să golești întregul bagaj."],
    ["lumini-velo", "Review", "Ce compari la luminile pentru bicicletă?", "iluminare", "Autonomia și forma fasciculului sunt mai utile decât o cifră mare pe ambalaj.", "Utilizare diferită", "Pe drum public contează un fascicul orientat astfel încât să nu orbească. Pe poteci, urmărește cât de clar distingi schimbările de relief la viteza ta obișnuită.", "Autonomie în practică", "Verifică autonomia declarată în modul pe care îl vei folosi. Ia în calcul frigul, durata turei și posibilitatea de încărcare."],
    ["apa-tura-velo", "Ghid", "Cum planifici apa pentru o tură de o zi", "hidratare", "Capacitatea de transport ar trebui să țină cont de temperatură și de distanța dintre punctele de reaprovizionare.", "Planifică opririle", "Marchează localitățile prin care treci și verifică programul punctelor de oprire. Sursele din teren pot fi sezoniere sau nepotabile.", "Ajustează după traseu", "Pe o bicicletă mică poate fi utilă o geantă ori un rucsac compatibil cu un rezervor. Testează dacă poți scoate bidonul fără să te întinzi peste ghidon.", "vara"],
    ["cheile-bicazului-velo", "Destinații", "Peisaje de descoperit în Cheile Bicazului", "șosea", "O idee de documentare pentru bicicliști interesați de un cadru stâncos și de opriri foto.", "Gândește ieșirea pe segmente", "Evaluează din surse actuale traficul, vizibilitatea și opțiunile de oprire. O vizită într-un loc spectaculos nu are nevoie de o buclă lungă.", "Alternativa", "Planifică un obiectiv la altitudine mai mică pentru vreme instabilă. Orice fotografie asociată este ilustrativă și nu arată condițiile curente."],
    ["transmisie-dupa-noroi", "Ghid", "Îngrijirea transmisiei după o tură cu noroi", "întreținere", "Curățarea după o tură umedă te ajută să observi mai devreme uzura.", "Lucrează blând", "Îndepărtează noroiul cu apă la presiune redusă și perie moale. Evită jeturile în zona rulmenților și folosește produse compatibile cu transmisia.", "Verifică înainte de a unge", "Lasă lanțul să se usuce și inspectează-l pentru zale rigide. Aplică lubrifiantul recomandat și șterge surplusul."],
    ["geanta-cadru", "Review", "Geantă de cadru sau geantă de șa la bikepacking?", "bikepacking", "Punctele de prindere și obiectele transportate schimbă felul în care folosești cele două tipuri de bagaj.", "Spațiul dintre tuburi", "Verifică dimensiunile cadrului și accesul la bidoane. Fermoarul unei genți de cadru trebuie să rămână accesibil în poziția de pedalare.", "Mișcarea laterală", "O geantă de șa prea plină se poate mișca în picioare. Probează montajul, mai ales dacă ai o tijă de șa telescopică sau spațiu mic deasupra roții."],
    ["urcare-ritm-propriu", "Povești", "Urcarea în care grupul a schimbat ritmul", "ture de grup", "Poveste fictivă despre o tură MTB în care ritmul ales contează mai mult decât timpul final.", "Prima pauză", "Daria se oprește la marginea poienii și grupul își dă seama că au trecut două ore fără să discute cum se simte fiecare.", "Un punct comun", "Își aleg ca următoare oprire cabana, unde pot sta la masă și pot scurta bucla dacă e nevoie. Restul urcării începe cu o conversație."]
  ],
  "atv-ssv": [
    ["prinderi-bagaje", "Ghid", "Fixarea bagajelor pe un ATV sau SSV", "bagaje", "Volumul transportat și felul în care îl prinzi influențează accesul la comenzi și distribuția greutății.", "Verifică suportul", "Respectă limitele producătorului și punctele de ancorare declarate. Ține obiectele grele cât mai jos în limitele spațiului permis.", "Fă o probă", "Verifică dacă ai acces la echipamentul de urgență fără să desfaci întreaga încărcătură. După o porțiune scurtă, inspectează din nou chingile."],
    ["anvelope-atv", "Review", "Profil mixt sau agresiv pentru anvelope ATV?", "anvelope", "Diferențele de profil devin interesante când ai o idee clară despre teren și utilizare.", "Compatibilitate", "Pornește de la dimensiunile admise și de la sarcina vehiculului. Un profil diferit poate influența zgomotul, uzura și reacțiile pe suprafețe dure.", "Alege criteriile corecte", "Notează cât timp vei petrece pe teren compact, pietriș sau noroi. Nu extrapola comportamentul unui pneu de la o singură ieșire."],
    ["ssv-cabina", "Ghid", "Pregătirea cabinei unui SSV pentru ieșiri recreaționale", "accesorii", "Câteva verificări de organizare îți păstrează comenzile vizibile și accesibile.", "Vizibilitate", "Curăță suprafețele transparente cu produse potrivite materialelor. Scoate obiectele care pot aluneca spre pedalier ori spre manete.", "Pasageri", "Folosește echiparea obligatorie precizată de producător și verifică accesul la centuri. Bagajele pot fi grupate separat de zona pasagerilor."],
    ["paduri-maramures", "Destinații", "Peisajele Maramureșului pentru un jurnal off-road", "Maramureș", "O temă fotografică despre dealuri și marginea pădurii, cu accesul motorizat în verificare.", "Cadre de căutat", "Alternanța dintre poieni și pădure poate deveni firul vizual al unei documentări. Planifică opriri în locuri permise, fără să ocupi drumuri agricole.", "Verificări locale", "Abordează separat statutul drumului și permisiunea de acces. Pagina nu oferă itinerar sau recomandări de circulație.", "toamna"],
    ["praf-instalatie", "Ghid", "Ce inspectezi la un ATV după o zi cu mult praf", "întreținere", "O inspecție în lumină bună ajută la observarea zonelor care au nevoie de curățare.", "Compartimentele expuse", "Urmează manualul pentru verificarea filtrului și a zonelor de răcire. Evită să împingi praful în mufe sau în zonele etanșate.", "Notează schimbările", "Dacă observi zgomote, mirosuri sau martori noi, notează când apar și programează o verificare înainte de următoarea ieșire."],
    ["drumul-inapoi", "Povești", "Drumul înapoi înainte de ploaie", "decizii în grup", "Poveste fictivă despre o echipă care scurtează o ieșire pe teren accidentat.", "Un plan scurt", "Imaginea cerului se schimbă la ultima pauză. Matei pune pe masă opțiunea întoarcerii și ceilalți compară rapid timpul rămas.", "Alegerea comună", "Grupul se întoarce pe porțiunea deja parcursă și păstrează restul planului pentru altă zi. La final, notează de unde a venit întârzierea."],
  ],
  snow: [
    ["stratificare-iarna", "Ghid", "Trei straturi pentru echipamentul de iarnă", "îmbrăcăminte", "Alege straturile după ritmul activității, vânt, umezeală și durata pauzelor.", "Stratul de bază", "Țesătura trebuie să rămână confortabilă sub echipamentul exterior. Verifică la probă libertatea de mișcare și zonele unde cusăturile se suprapun.", "Stratul exterior", "Lasă loc pentru izolație fără să comprimi restul stratului. Verifică închiderea de la mâneci și gât când porți mănușile și casca."],
    ["ochelari-aburire", "Ghid", "Ochelari de iarnă și controlul aburirii", "ochelari", "Potrivirea dintre mască și cască contează pentru aerisire și câmpul vizual.", "Potrivire", "Probează împreună rama, casca și protecția de gât. Spațiile mari pot lăsa vântul să intre, iar materialul strâns peste ramă poate bloca ventilația.", "Îngrijirea lentilei", "Urmează instrucțiunile stratului antiaburire și evită să freci lentila udă. Păstrează o husă curată pentru transport."],
    ["manusi-rezerva", "Review", "O pereche de rezervă sau mănuși încălzite?", "mănuși", "O comparație de utilizare între izolație pasivă și echipament cu alimentare.", "Dexteritate", "Testează fermoarele și comenzile cu mănușile pe care vrei să le porți. O pereche groasă ajută la pauze și poate fi mai greoaie când manevrezi echipamentul.", "Rezervă", "Ține perechea uscată într-un sac distinct. Pentru sistemele încălzite, consultă autonomia și condițiile de utilizare declarate."],
    ["fotografie-rodnei", "Destinații", "Lumina de iarnă în peisajele Rodnei", "Munții Rodnei", "Inspirație fotografică pentru cadre cu zăpadă, fără recomandări de acces motorizat.", "Planul fotografic", "Gândește subiectul în funcție de contrast, siluete și lumină. Un cadru cu pădure de la distanță poate fi mai potrivit decât o deplasare spre creastă.", "Informații pentru o vizită", "Condițiile de zăpadă, accesul și riscurile sunt neverificate. Pentru o vizită reală consultă surse locale actuale și regulile ariei."],
    ["echipament-dupa-iarna", "Ghid", "Depozitarea echipamentului tehnic după sezon", "depozitare", "O revizie la final de sezon clarifică ce poți folosi din nou și ce trebuie reparat.", "Uscare completă", "Scoate căptușelile doar dacă manualul permite. Depozitează hainele fără umezeală în zonele de pliere și închidere.", "Pregătirea următoarei ieșiri", "Separă bateriile conform instrucțiunilor și notează piesele uzate. La următoarea probă verifică din nou închiderile, legăturile și compatibilitatea."],
    ["rucsac-iarna", "Ghid", "Organizarea rucsacului pentru o ieșire de iarnă", "rucsac", "Echipamentul des folosit ar trebui să fie la îndemână chiar când porți mănuși.", "Saci separați", "Separă obiectele uscate de cele ude. Pune lângă deschidere stratul de rezervă și lucrurile pe care le vei folosi la opriri.", "Ordinea de sus în jos", "Păstrează greutatea aproape de spate și evită obiectele libere. Verifică dacă rucsacul rămâne stabil în poziția în care îl vei folosi."],
    ["rasarit-in-alb", "Povești", "Dimineața în care zăpada a schimbat planul", "iarnă", "Poveste fictivă despre o echipă care alege o zi la bază după schimbarea condițiilor.", "Pregătirile", "Mara pune cana pe scara cabanei și vede cât de repede a acoperit vântul urmele din seara precedentă. Echipa oprește plecarea și caută o actualizare locală.", "O zi câștigată", "Restul dimineții îl folosesc pentru echipament și fotografii de lângă cabană. Planul inițial rămâne în caiet pentru o altă dată."],
  ],
  marine: [
    ["vesta-de-probat", "Ghid", "Ce verifici când probezi o vestă pentru activități pe apă", "veste de salvare", "Croiala, închiderea și documentația de produs trebuie evaluate împreună.", "Potrivirea", "Folosește tabelul producătorului și verifică dacă poți mișca brațele confortabil. Testează curelele în configurația indicată pentru tipul de activitate.", "Documentația", "Verifică flotabilitatea și destinația declarată în fișa oficială. Imaginile și fișele comerciale din prototip au rol ilustrativ."],
    ["neopren-straturi", "Review", "Ce compari la costumele de neopren de grosimi diferite", "neopren", "Flexibilitatea, temperatura apei și etanșarea sunt criterii distincte.", "Zonele de mișcare", "La probă, ridică brațele și verifică tensiunea din umeri. Sistemul de închidere poate schimba confortul când porți și vestă.", "Condițiile de utilizare", "Consultă recomandările producătorului și condițiile locale. Grosimea luată singură nu spune cât de potrivit va fi costumul într-un anumit context."],
    ["sac-pe-apa", "Ghid", "Cum îți organizezi electronicele într-un sac uscat", "bagaje", "Închiderile se comportă diferit în funcție de încărcare și de cât de des desfaci sacul.", "Grupează pe activități", "Pregătește un compartiment pentru obiecte folosite des și unul pentru rezervă. O husă secundară poate limita umezeala transferată atunci când deschizi bagajul.", "Verificarea închiderii", "Lasă spațiu pentru a rula materialul conform instrucțiunilor. Nu atribui unui sac o protecție la imersie pe care producătorul nu o declară."],
    ["colibita-cadru", "Destinații", "Colibița în caietul unui fotograf de peisaj", "Lacul Colibița", "O propunere ilustrativă pentru fotografii de pe mal, cu accesul documentat separat.", "Ritmul luminii", "Un cadru larg poate evidenția marginea pădurii și reflexiile care se schimbă pe măsură ce se ridică norii. Caută puncte publice de observare din surse actuale.", "Poziția echipei", "Stabilește cum ajungi la locul de fotografiere și dacă accesul este permis. Fotografia asociată nu reprezintă o locație verificată pentru lansare."],
    ["ingrijire-dupa-sare", "Ghid", "Îngrijirea echipamentului după o zi la mare", "întreținere", "Sarea și nisipul pot rămâne în zonele de închidere și în fibrele textile.", "Separă materialele", "Verifică eticheta înainte de a clăti neoprenul, vestele sau accesoriile. Deschide fermoarele potrivite și inspectează cu atenție zonele în care se adună nisip.", "Uscare la umbră", "Așază echipamentul astfel încât aerul să circule pe ambele părți. Verifică înainte de depozitare dacă au rămas compartimente umede."],
    ["accesorii-ponton", "Ghid", "Parâme și organizarea echipamentului de ponton", "accesorii marine", "Materialul, lungimea și starea accesoriilor merită verificate înainte de a ajunge la apă.", "Ce spune documentația", "Potrivește materialele și dimensiunile cu indicațiile ambarcațiunii și ale portului. Înlocuiește accesoriile deteriorate conform recomandărilor relevante.", "Depozitare la bord", "Ține parâmele organizate și departe de pasajele folosite de pasageri. Păstrează o zonă accesibilă pentru echipamentele care se folosesc la acostare."],
    ["ultima-ora-pe-ponton", "Povești", "Ultima oră pe ponton", "apus", "Poveste fictivă despre o seară în care vântul schimbă planul unei echipe de fotografi.", "Lumina din larg", "Ilinca scoate camera, dar grupul rămâne pe ponton după ce vede că vântul se întărește. Alternativa era deja pe lista simplă pregătită la plecare.", "O imagine diferită", "În locul unui cadru din larg, rămâne o serie cu reflexiile de lângă mal și un caiet cu observații pentru următoarea vizită."],
  ],
} satisfies Record<UniverseId, readonly Topic[]>;

const equipmentByTopic: Record<string, string> = {
  "viziere-si-ochelari": "casti",
  "bagaje-moi-si-rigide": "bagaje",
  "naveta-pe-ploaie": "imbracaminte",
  "trusa-pana": "piese-consumabile",
  "lumini-velo": "iluminare",
  "geanta-cadru": "bagaje",
  "prinderi-bagaje": "bagaje",
  "anvelope-atv": "anvelope",
  "stratificare-iarna": "imbracaminte",
  "ochelari-aburire": "ochelari",
  "manusi-rezerva": "manusi",
  "vesta-de-probat": "veste-salvare",
  "neopren-straturi": "costume-neopren",
  "sac-pe-apa": "bagaje",
  "accesorii-ponton": "accesorii",
};

export const topicsArticles: EditorialSeed[] = (Object.keys(topics) as UniverseId[]).flatMap((universe) =>
  topics[universe].map(([slug, category, title, tag, summary, firstTitle, first, secondTitle, second, season], index) => ({
    slug: universe + "-" + slug,
    category,
    title,
    summary,
    universes: [universe],
    minutes: 5 + index % 6,
    image: library[universe][0],
    imageAlt: library[universe][1],
    tags: [tag],
    equipmentCategory: equipmentByTopic[slug],
    seasons: season ? [season] : undefined,
    body: [
      { id: "pregatire", title: firstTitle, text: first },
      { id: "detalii", title: secondTitle, text: second },
    ],
  })),
);

const frontImageAlt = {
  transalpina: "Imagine generată cu motociclist pe o șosea alpină sinuoasă",
  boots: "Ghete moto tehnice, fotografiate pe piatră",
  equipment: "Bagaje textile negre prinse cu chingi portocalii",
  camping: "Tabără ilustrativă, cu cort la apus în munți",
};

export const frontArticles: EditorialSeed[] = [
  {
    slug: "transalpina-legenda",
    title: "Transalpina — legenda șoselelor de altitudine",
    summary: "Ghid complet: traseu, atracții, perioadă optimă și recomandări de echipament.",
    category: "Destinații", featured: true, minutes: 14, views: 3820, universes: ["moto"], seasons: ["vara", "toamna"],
    tags: ["Transalpina", "șosea de altitudine", "touring"], equipmentCategory: "imbracaminte",
    image: "editorial/hub-featured-transalpina.webp", imageAlt: frontImageAlt.transalpina,
    relatedDestinationSlugs: ["transalpina"],
    body: [
      { id: "peisaj", title: "O șosea definită de relief", text: "Alternanța dintre pădure și zonele deschise face ca experiența să se schimbe de la un segment la altul. Pentru fotografii, gândește opririle în funcție de spațiile în care poți ieși complet de pe carosabil." },
      { id: "sezon", title: "Perioada și condițiile de verificat", text: "Alege o perioadă compatibilă cu starea drumului și vremea anunțată. Pentru o călătorie reală, verifică restricțiile și alertele actuale înainte de plecare. Acest articol este o mostră editorială fără traseu verificat." },
      { id: "echipament", title: "Echipament pentru diferențe de temperatură", text: "Ia în calcul vântul din zonele deschise și răcoarea la opriri. Un strat termic accesibil, mănuși potrivite și un mod de a separa echipamentul ud fac pauzele mai ușor de gestionat." },
    ],
  },
  {
    slug: "ghete-galed-adventure-gtx",
    title: "Test: Galed Adventure GTX — confort și protecție reală",
    summary: "O fișă demonstrativă despre criteriile de probă ale unei perechi de ghete adventure.",
    category: "Review", minutes: 6, views: 1860, universes: ["moto"], tags: ["încălțăminte", "ghete"], equipmentCategory: "incaltaminte",
    image: "editorial/journal-adventure-boots.webp", imageAlt: frontImageAlt.boots,
    body: [
      { id: "proba", title: "Ce observi la probă", text: "Probează ghetele cu șosetele folosite la tură. Verifică sprijinul gleznei, spațiul pentru degete și cât de ușor poți acționa cataramele." },
      { id: "fisa", title: "Ce trebuie confirmat", text: "Denumirea din machetă este ilustrativă și necesită verificare. Prototipul nu atribuie modelului rezultate de test, certificări sau specificații comerciale." },
    ],
  },
  {
    slug: "echipament-tura-trei-zile",
    title: "Echipamentul esențial pentru o tură de 3 zile",
    summary: "Organizează bagajele în jurul etapelor, opririlor și lucrurilor pe care le folosești zilnic.",
    category: "Ghid", minutes: 9, views: 2970, universes: ["moto"], tags: ["bagaje", "touring"], equipmentCategory: "bagaje",
    image: "editorial/journal-three-day-equipment.webp", imageAlt: frontImageAlt.equipment,
    body: [
      { id: "bagaje", title: "Împarte bagajul după acces", text: "Pune stratul de ploaie, apa și trusa de bază într-un loc ușor accesibil. Ține obiectele de la cazare separat, astfel încât să le poți lua fără să golești toată motocicleta." },
      { id: "proba", title: "O probă înainte de plecare", text: "Montează bagajele cu o zi înainte și verifică limitele suporturilor. O tură scurtă îți arată dacă o chingă se slăbește sau dacă accesul la ceva important este incomod." },
    ],
  },
  {
    slug: "o-noapte-la-2000-m",
    title: "O noapte la 2.000 m — lecții despre echipă și răbdare",
    summary: "Poveste fictivă despre o noapte în care echipa a ales să schimbe planul.",
    category: "Povești", minutes: 11, views: 3340, universes: ["moto"], seasons: ["vara"], tags: ["campare", "echipă"],
    image: "editorial/journal-mountain-camping.webp", imageAlt: frontImageAlt.camping,
    body: [
      { id: "lumina", title: "Ultima lumină peste creastă", text: "În această poveste, Ioana vede cum lumina se stinge pe celălalt versant. Echipa a ajuns mai târziu decât estimase și își împarte sarcinile pentru a termina pregătirile înainte de întuneric." },
      { id: "dimineata", title: "Ce rămâne după noapte", text: "Dimineața, locul se vede altfel. Își iau timp să strângă tabăra, verifică terenul și notează cum vor decide împreună când o etapă trebuie scurtată." },
    ],
  },
];
