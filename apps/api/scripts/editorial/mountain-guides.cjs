const traffic = { label:'Consultă INFOTRAFIC', url:'https://politiaromana.ro/ro/info-trafic' };
const valcea = { label:'Consiliul Județean Vâlcea · documentație turistică', url:'https://cjvalcea.ro/images/cjvalcea/anunturi/2022/ORIZONT2030_11-10-2022.pdf#page=326' };
const petrosani = { label:'Primăria Petroșani · documentația zonei de agrement Parâng', url:'https://primariapetrosani.ro/dm_petrosani/portal.nsf/1701B074F08D3F75C225871F003BDD60/%24FILE/Memoriu-Prezentare_PUZ-PARANG.pdf#page=20' };
const author = 'Redacția EST BIKE Adventure';

function transalpina({block,image,recommend,relationship,relatedArticles}) {
  const [urdele] = relationship('destination','pasul-urdele');
  const [ranca] = relationship('destination','ranca');
  const [route] = relationship('route','dosarul-serpentinelor-de-la-urdele');
  const hero = image('editorial/hub-featured-transalpina.webp','Motociclist pe o șosea alpină, cu munți în depărtare');
  const road = image('routes/transalpina.webp','Imagine ilustrativă cu o șosea montană și serpentine');
  const dusk = image('hero/moto-apus.webp','Lumină de seară peste un peisaj montan');
  const lake = image('routes/marine-destination-bicaz.webp','Peisaj lacustru montan, imagine ilustrativă');
  const story = block('povestea','introduction','Povestea Transalpinei',{image:road,mediaSide:'right',ratio:'5 / 2',paragraphs:[
    'DN67C, cunoscut ca Transalpina, trece prin zona înaltă a Munților Parâng. Succesiunea de pădure, curbe și porțiuni deschise schimbă perspectiva pe măsură ce urci. Pasul Urdele este reperul alpin, iar Rânca și Obârșia Lotrului apar frecvent în comunicările despre sectorul de altitudine.',
    'O tură reușită lasă timp și pentru opriri. În loc să fixezi o oră rigidă pentru traversare, alege punctele pe care vrei să le vezi și pregătește o variantă de întoarcere. Lumina, temperatura și vizibilitatea pot fi diferite sus față de locul de plecare.',
  ]});
  const special = block('ce-o-face-speciala','rich-text','De ce este specială?',{
    image:hero,mediaSide:'left',ratio:'5 / 2',paragraphs:[
      'Șoseaua urmărește relieful, iar trecerea dintre pădure și golul alpin deschide priveliștea spre culmi și văi. Pe două roți, acest contrast se simte și prin schimbările de temperatură și vânt.',
    ],sections:[{type:'unordered',items:[
      'Priveliști deschise în zona alpină','Serpentine care cer un ritm adaptat condițiilor','Repere distincte pentru opriri scurte','Peisaje diferite spre Valea Lotrului',
    ]}],
  });
  const points = block('repere','comparison-cards','Ce poți descoperi în zonă',{items:[
    {title:'Lacul Vidra',icon:'leaf',image:lake,description:'Reper de explorat separat, în zona Voineasa, spre Valea Lotrului. Ia în calcul devierea și verifică accesul înainte de a o adăuga în plan.'},
    {title:'Pasul Urdele',icon:'mountain',image:road,reference:urdele,description:'Reperul de altitudine al șoselei. Pentru fotografii, caută un loc de oprire permis cu vizibilitate bună și spațiu în afara carosabilului.'},
    {title:'Rânca',icon:'compass',image:image('editorial/traseu-montan.webp','Peisaj montan reprezentativ pentru o tură moto'),reference:ranca,description:'Reper pentru organizarea urcării dinspre Novaci. Confirmă local programul și serviciile de care depinzi înainte de plecare.'},
    {title:'Obârșia Lotrului',icon:'flag',image:dusk,description:'Punct de orientare pentru continuarea sau întoarcerea din tura ta. Verifică sectorul exact pe care vrei să îl parcurgi.'},
  ]});
  const geography = block('harta','geography','Transalpina pe hartă',{
    reference:route,fallbackReference:urdele,image:road,
    note:'Pasul Urdele este afișat ca reper geografic. Pentru planificarea deplasării, consultă informațiile despre sectorul rutier ales.',
  });
  const prep = {...block('pregatire','checklist','Pregătirea pentru tură',{items:[
    {title:'Confirmă starea DN67C pentru segmentul ales',important:true},
    {title:'Verifică prognoza la altitudine și vizibilitatea',important:true},
    {title:'Verifică motocicleta conform manualului înainte de plecare'},
    {title:'Pregătește un strat termic, apă și mănuși de rezervă'},
    {title:'Planifică opririle, alimentarea și o alternativă de întoarcere'},
  ]}),placement:'side'};
  const access = block('starea-drumului','access-conditions','Starea drumului',{
    reference:route,source:traffic,
    note:'Starea actuală a sectorului trebuie confirmată înainte de plecare. Restricțiile pot diferi între Rânca, Obârșia Lotrului și sectoarele adiacente. Caută DN67C în informările oficiale și urmează semnalizarea din teren.',
  });
  const products = recommend([
    ['shoei-hornet-adv-06','Compară potrivirea căștii și câmpul vizual cu viziera coborâtă.'],
    ['revit-fjt435','Alege o geacă ce permite mișcarea brațelor și folosirea straturilor.'],
    ['revit-fgs159','Probează mănușile la comenzi și ține rezerva ușor accesibilă.'],
    ['revit-fbr072','Verifică mobilitatea la comenzi și confortul la opriri.'],
    ['knmoto-richa-plecak-paddock-black-os-48b0cdd24bb0','Planifică spațiu pentru apă și un strat uscat. Verifică fixarea și limitele de încărcare.'],
  ]);
  const summary = 'Ghid editorial Transalpina cu repere din Parâng, Pasul Urdele, pregătire pentru o tură moto și surse pentru verificarea stării DN67C.';
  return {
    title:'Transalpina – legenda drumului dintre nori',subtitle:'Serpentine, culmi deschise și repere din Parâng pentru o tură moto pe șoseaua de altitudine.',
    summary,template:'destination-guide',category:'destinatii',primaryUniverse:'moto',universes:[],seasons:['vara','toamna'],
    tags:['Tură moto','DN67C'],featured:true,author,hero,focal:{x:72,y:57},seoTitle:'Transalpina – ghid de destinație | EST BIKE Adventure',seoDescription:summary,
    relationships:[urdele,ranca,route,...relatedArticles(['ghid-atv'])].filter(Boolean),
    highlights:[
      {icon:'compass',title:'Un drum de legendă',description:'DN67C, de la pădure spre golul alpin',blockId:story.id},
      {icon:'mountain',title:'Peisaje deschise',description:'Serpentine și priveliști spre culmi',blockId:special.id},
      {icon:'flag',title:'Repere pentru opriri',description:'Urdele, Rânca și Valea Lotrului',blockId:points.id},
      {icon:'shield',title:'Tură pregătită',description:'Starea drumului și condițiile locale',blockId:access.id},
    ],
    sidebar:[
      {type:'destination',title:'Pasul Urdele',description:'Descoperă reperul alpin din fișa Adventure Hub.',reference:urdele,image:road},
      {type:'map',description:'Localizează Pasul Urdele ca reper informativ.',reference:urdele},
      {type:'events',description:'Explorează activitățile moto publicate în comunitate.'},
      {type:'club',description:'Ghiduri și experiențe pentru comunitatea EST BIKE.'},
    ],
    blocks:[story,special,points,geography,prep,access,
      ...(products.length?[block('echipament','products','Echipament recomandat pentru Transalpina',{items:products})]:[]),
      {...block('concluzie','conclusion','Concluzie',{title:'Lasă loc pentru opriri',image:dusk,paragraphs:[
        'Alege o zi în care poți schimba planul dacă vremea, vizibilitatea sau restricțiile se modifică. Când ai confirmat sectorul, echipamentul și alternativa de întoarcere, ai mai mult timp să te bucuri de peisaj.',
      ]}),placement:'wide'},
      block('surse','rich-text','Surse',{paragraphs:[],sections:[{type:'paragraph',parts:[{text:valcea.label,url:valcea.url}]}]}),
      block('lectura','related',undefined,{items:[]}),
    ],
  };
}

function parang({block,image,recommend,relationship,relatedArticles}) {
  const [massif] = relationship('destination','snow-parang');
  const [ranca] = relationship('destination','ranca');
  const hero = image('editorial/parang-ssv.webp','Grup de SSV-uri pe un drum montan la apus, ilustrație');
  const valley = image('editorial/atv-romania-offroad-routes.webp','Peisaj ilustrativ cu o vale montană și un drum de pământ');
  const cabin = image('editorial/journal-mountain-camping.webp','Scenariu ilustrativ de popas în munți');
  const lake = image('routes/marine-destination-colibita.webp','Peisaj lacustru montan, imagine ilustrativă');
  const ridge = image('routes/transalpina.webp','Peisaj ilustrativ din zona montană');
  const intro = block('prezentare','introduction','Prezentarea traseului',{image:valley,ratio:'5 / 2',paragraphs:[
    'În Parâng, distanța în linie dreaptă spune puțin despre timpul petrecut între două văi. Alege întâi zona, verifică accesul pentru vehiculul tău și stabilește unde te întorci. Circuitul fictiv de mai jos arată cum poți împărți o zi în etape.',
  ]});
  const technical = block('detalii','route-details','Detaliile traseului',{
    fields:[],example:'circuit-v1',profileHeading:'Profil de altitudine',stagesHeading:'Etapele traseului',
    note:'Simulare pe relief fictiv · fără legătură cu drumurile din Parâng. Nu folosi pentru navigație.',
  });
  const points=block('repere','comparison-cards','Puncte de interes în zonă',{items:[
    {title:'Lacul Mija',icon:'leaf',image:lake,description:'Lac alpin. Verifică separat accesul pietonal.'},
    {title:'Munții Parâng',icon:'mountain',image:valley,reference:massif,description:'Panorame de la vale până la creastă.'},
    {title:'Zona Cabana Rusu',icon:'compass',image:cabin,description:'Reper montan dinspre Petroșani.'},
    {title:'Rânca',icon:'flag',image:ridge,reference:ranca,description:'Stațiune pe latura sudică, lângă DN67C.'},
  ]});
  const conditions=block('conditii','access-conditions','Acces și condiții',{
    source:{label:'Verifică INFOTRAFIC',url:traffic.url},
    note:'Confirmă accesul cu administratorul fiecărui sector și verifică prognoza înainte de plecare.',
  });
  const prep=block('pregatire','checklist','Pregătire și recomandări',{image:image('editorial/moto-echipament-touring.webp','Motociclist la un punct de belvedere'),items:[
    {title:'Confirmă accesul pentru fiecare segment și vehicul',important:true},
    {title:'Verifică vremea la altitudine și stabilește o alternativă',important:true},
    {title:'Pregătește vehiculul potrivit instrucțiunilor producătorului'},
    {title:'Alege echipamentul personal și fixează bagajele'},
    {title:'Împarte cu grupul reperele, ora de întoarcere și contactele utile'},
  ]});
  const products=recommend([
    ['shoei-hornet-adv-06','Probează casca cu ochelarii sau viziera pe care îi vei folosi.'],
    ['revit-fjt435','Verifică libertatea de mișcare cu toate straturile purtate.'],
    ['revit-fgs159','Probează accesul la comenzi și ia mănuși de schimb dacă este necesar.'],
    ['knmoto-seca-gogle-mach-black-os-d4682617276e','Verifică potrivirea cu propria cască.'],
    ['knmoto-richa-plecak-paddock-black-os-48b0cdd24bb0','Fixează rucsacul înainte de plecare.'],
    ['revit-fbr072','Verifică stabilitatea la oprire și mobilitatea la comenzi.'],
  ]);
  const summary='Parâng Expedition, ghid editorial ATV & SSV cu repere din masiv, verificarea accesului, pregătirea unei ieșiri și echipament.';
  return {
    title:'Traseu montan – Parâng Expedition',subtitle:'Creste alpine, lacuri și văi adânci. Descoperă reperele Parângului și pregătește o ieșire cu ATV-ul sau SSV-ul, pe sectoare cu acces confirmat.',
    summary,template:'route-guide',category:'trasee',primaryUniverse:'atv-ssv',universes:['moto'],seasons:['vara','toamna'],
    tags:['Tură montană','Ghid editorial'],featured:true,author,hero,focal:{x:82,y:60},seoTitle:'Parâng Expedition – ghid editorial ATV & SSV | EST BIKE Adventure',
    seoDescription:summary,relationships:[massif,ranca,...relatedArticles(['transalpina-legenda','ghid-atv','echipament-esential-off-road'])].filter(Boolean),
    highlights:[
      {icon:'mountain',title:'Munții Parâng',description:'Repere pentru orientare',blockId:points.id},
      {icon:'compass',title:'Planificarea traseului',description:'Alege sectoarele pe baza documentării',blockId:technical.id},
      {icon:'shield',title:'Acces de confirmat',description:'Verifică separat fiecare sector',blockId:conditions.id},
      {icon:'tools',title:'Pregătire pentru tură',description:'Vreme, echipament și întoarcere',blockId:prep.id},
    ],
    sidebar:[
      {type:'map',title:'Munții Parâng pe hartă',description:'Vezi reperul geografic real în Adventure Map.',reference:massif},
      {type:'events',image:hero,description:'Descoperă activitățile ATV & SSV publicate.'},
      {type:'club',description:'Ghiduri și experiențe pentru comunitatea EST BIKE.'},
    ],
    blocks:[intro,technical,points,{...conditions,placement:'sidebar'},prep,
      ...(products.length?[{...block('echipament','products','Echipament recomandat',{items:products}),placement:'wide'}]:[]),
      {...block('concluzie','conclusion','Concluzie',{image:image('hero/moto-apus.webp','Peisaj la apus'),paragraphs:[
        'Pornește de la repere și confirmă apoi ruta cu sursele potrivite. O zi bună se construiește din distanțe realiste, un ritm potrivit grupului și o alternativă clară de întoarcere.',
      ]}),placement:'wide'},
      block('surse','rich-text','Surse',{paragraphs:[],sections:[{type:'paragraph',parts:[{text:petrosani.label,url:petrosani.url}]}]}),
      block('lectura','related',undefined,{items:[]}),
    ],
  };
}

module.exports = [['transalpina-legenda',transalpina],['traseu-montan',parang]];
