module.exports = ({ block, image, recommend, relationship }) => {
  const comparison = block('tipuri','comparison-cards','Tipuri de ATV – care ți se potrivește?',{items:[
    {title:'ATV utilitar',icon:'tools',image:image('vehicles/manufacturer-nav/cfmoto-atv.webp','ATV de teren pentru activități practice'),
      description:'Potrivit pentru sarcini de lucru, transport ușor și deplasări în ritm moderat pe teren unde accesul este permis.',
      features:['Suporturi pentru încărcătură','Opțiuni de tracțiune pentru teren variat','Comenzi ușor de folosit în lucru']},
    {title:'ATV sport',icon:'flag',image:image('disciplines/atv-sport.webp','ATV sport pe teren accidentat'),
      description:'Conceput pentru răspuns prompt și pilotaj activ, pe teren dedicat. Verifică dacă poziția de condus și reacțiile ți se potrivesc.',
      features:['Poziție de condus activă','Suspensie orientată către control','Echipare axată pe pilotaj']},
    {title:'ATV recreațional',icon:'leaf',image:image('disciplines/atv-recreational.webp','Persoană pe un ATV într-un peisaj montan'),
      description:'Pentru ieșiri de agrement în care confortul, manevrabilitatea și spațiul pentru echipamentul de zi contează cel mai mult.',
      features:['Poziție confortabilă la ritm moderat','Echipare echilibrată pentru tură','Spațiu pentru bagaj ușor']},
  ]});
  const criteria = block('criterii','feature-grid','Criterii esențiale în alegerea unui ATV',{items:[
    {icon:'engine',title:'Puterea motorului',description:'Compară răspunsul la accelerație în raport cu terenul și sarcina obișnuită.'},
    {icon:'traction',title:'Tracțiunea',description:'Verifică modurile de tracțiune și indicațiile producătorului pentru fiecare.'},
    {icon:'suspension',title:'Suspensia',description:'Evaluează controlul și confortul cu greutatea pe care o vei transporta.'},
    {icon:'load',title:'Capacitatea de încărcare',description:'Consultă limitele declarate pentru suporturi, sarcină și remorcare.'},
    {icon:'helmet',title:'Echiparea',description:'Planifică protecția personală, bagajele și accesoriile compatibile.'},
  ]});
  const usage = block('utilizare','rich-text','Recomandări după modul de utilizare',{paragraphs:[
    'Pentru activități practice, notează ce transporți, cât cântărește și cât de des repeți sarcina. Compară limitele din manualul configurației exacte și verifică dacă ai acces la service și piese pentru consumabilele uzuale.',
    'Pentru o tură de zi, probează poziția la ghidon și accesul la comenzi cu mănuși. Imaginează-ți bagajul împachetat și verifică dacă mai poți deschide compartimentele și manevra vehiculul confortabil.',
    'Pentru sport, decide mai întâi unde și în ce condiții vei practica activitatea. Folosește regulile terenului dedicat și acordă timp acomodării cu răspunsul vehiculului. Cere o probă sau o orientare oferită de un instructor.',
  ]});
  const mistakes = block('greseli','checklist','Greșeli frecvente',{items:[
    {title:'Alegerea exclusiv după cilindree',description:'Notează greutatea, poziția și manevrele pe care le vei repeta des. Acestea pot conta mai mult decât o valoare de pe fișa tehnică.'},
    {title:'Presupunerea că orice model poate lua un pasager',description:'Verifică numărul de locuri și restricțiile pentru configurația exactă în documentația producătorului.',important:true},
    {title:'Calculul bugetului doar după prețul vehiculului',description:'Include echipamentul personal, întreținerea, transportul și accesoriile pe care le vei folosi efectiv.'},
    {title:'Planificarea unei ture după fotografii',description:'Confirmă separat dreptul de acces motorizat și condițiile de teren înainte de a stabili itinerarul.',important:true},
  ]});
  const products = recommend([
    ['shoei-hornet-adv-06','Probează casca împreună cu ochelarii sau viziera și verifică marcajele aplicabile.'],
    ['revit-fjt435','Verifică mobilitatea la ghidon și suprapunerea dintre geacă și pantaloni în poziția de pilotaj.'],
    ['revit-fgs159','Compară priza cu mănușile pe ghidon și accesul la comenzi.'],
  ]);
  const summary = 'Ghid pentru alegerea unui ATV în funcție de utilizare, teren și echipare, de la activități practice la sport și ture de agrement.';
  return {
    title:'Cum îți alegi ATV-ul potrivit – utilitar, sport sau recreațional?',
    subtitle:'Ghid complet pentru alegerea ATV-ului potrivit stilului tău de utilizare, de la activități practice la aventură, sport și recreație.',
    summary,template:'buying-guide',category:'ghid',primaryUniverse:'atv-ssv',universes:[],seasons:['primavara','toamna'],
    tags:['Alegere & Configurare'],featured:true,author:'Redacția EST BIKE Adventure',
    hero:image('editorial/ghid-atv.webp','Pilot cu echipament de protecție pe un ATV într-un peisaj montan, la apus'),
    focal:{x:82,y:48},
    seoTitle:'Cum îți alegi ATV-ul potrivit | EST BIKE Adventure',
    seoDescription:summary,
    highlights:[
      {icon:'layers',title:'Compară tipurile de ATV',description:'Utilitar, sport sau recreațional',blockId:comparison.id},
      {icon:'settings',title:'Criterii esențiale de alegere',description:'Putere, tracțiune, sarcină și echipare',blockId:criteria.id},
      {icon:'mountain',title:'Recomandări pentru teren',description:'Activități practice, ture și sport',blockId:usage.id},
      {icon:'shield',title:'Ce verifici înainte de alegere',description:'Echipament, buget și documentație',blockId:mistakes.id},
    ],
    relationships:relationship('event','ride-demo-atv-ssv-3'),
    blocks:[
      block('documentare','introduction','Cum pregătești documentarea',{paragraphs:[
        'Înainte de a alege un ATV, definește clar cum îl vei folosi: pentru muncă, ture de weekend sau pilotaj sportiv. Alege o activitate principală și descrie o zi obișnuită: terenul, bagajele, durata ieșirii și transportul până la punctul de plecare.',
        'Folosește aceste răspunsuri pentru a restrânge lista de modele. La o probă, urmărește cât de ușor ajungi la comenzi și cum manevrezi la viteză mică. Cere fișa configurației exacte înainte să compari capacitatea de transport sau accesoriile.',
      ]}),
      comparison,criteria,usage,mistakes,
      ...(products.length?[block('echipament','products','Echipament recomandat',{items:products})]:[]),
      block('concluzie','conclusion','Concluzie',{paragraphs:[
        'Un ATV utilitar are sens când sarcinile de lucru dictează configurația. Pentru sport, diferențele de poziție și răspuns se observă cel mai bine la o probă controlată. Pentru agrement, prioritizează confortul și spațiul necesar ieșirilor pe care deja le ai în plan.',
      ],takeaways:['Stabilește utilizarea principală înainte de a compara modele.','Cere documentația variantei exacte și include echipamentul în buget.'],
      cta:{label:'Explorează ATV & SSV',context:'universe'}}),
      block('lectura','related',undefined,{items:[]}),
    ],
  };
};
