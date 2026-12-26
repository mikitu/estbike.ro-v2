const source = {
  label:'Documentația Can-Am · Maverick Trail 2025',
  url:'https://can-am.brp.com/off-road/us/en/models/previous-models/2025/maverick-trail.html',
};

module.exports = ({block,image,recommend,showroom,relatedArticles}) => {
  const {model,configuration} = showroom('can-am','maverick-trail','demo-can-am-maverick-trail-v1');
  if (!model || !configuration) throw new Error('Fișa Showroom Maverick Trail și configurația Standard sunt necesare.');
  const hero = image('editorial/atv-canam-maverick-review.webp','SSV portocaliu și negru într-un cadru montan la apus');
  const touring = image('disciplines/ssv-utility.webp','Scenariu ilustrativ de explorare cu un SSV în teren');
  const leisure = image('community/atv-ssv-experience.webp','Scenariu ilustrativ de ieșire off-road');
  const practical = image('universes/atv-ssv.webp','Scenariu ilustrativ pentru universul ATV și SSV');
  const trail = image('hero/atv-ssv-hero.webp','Peisaj și vehicul reprezentative pentru universul ATV și SSV');
  const overview = block('prezentare','introduction','Prezentare generală',{paragraphs:[
    'Can-Am Maverick Trail este un side-by-side compact pentru explorare și agrement. Arhitectura cu două locuri și caroseria îngustă îl fac interesant pentru echipe de două persoane care pun accent pe dimensiuni și pe organizarea unei ture.',
    'Analiza pornește de la documentația Can-Am și de la fișa Showroom. Pentru un exemplar concret contează anul, pachetul și echiparea cu care este configurat.',
  ]});
  const uses = block('utilizare','comparison-cards','Pentru ce este potrivit?',{items:[
    {title:'Ture și explorare',icon:'compass',image:touring,description:'Pentru două persoane care vor să parcurgă un traseu permis, cu opriri și bagaj de zi. Compară amprenta vehiculului cu spațiul disponibil pentru trecere, întoarcere și transport.'},
    {title:'Activități recreaționale',icon:'flag',image:leisure,description:'Cele două scaune pun șoferul și pasagerul alături. La vizionare, probați împreună accesul în cabină, poziția scaunelor și vizibilitatea.'},
    {title:'Utilizare ușoară',icon:'load',image:practical,description:'Zona de încărcare poate fi luată în calcul pentru echipamentul unei ieșiri scurte. Pentru muncă repetată, compară sarcina și remorcarea din fișa exactă cu un SSV utilitar.'},
  ]});
  const ergonomics = block('ergonomie','rich-text','Design și ergonomie',{image:hero,mediaSide:'right',ratio:'5 / 2',
    paragraphs:[
      'Can-Am descrie postul de conducere Ergo-Lok ca o soluție de a folosi spațiul cabinei fără să lărgească vehiculul. La o probă statică, urmărește dacă poți regla poziția pentru acces firesc la pedale și la volan, iar pasagerul se așază confortabil cu echipamentul complet.',
      'Verifică accesul la afișaj, vizibilitatea laterală și spațiul rămas pentru obiecte după ce ambele locuri sunt ocupate. Poziția la bord și accesul la comenzi merită verificate pe exemplarul ofertat.',
    ]});
  const handling = block('manevrabilitate','rich-text','Pe teren · Manevrabilitate și control',{image:touring,mediaSide:'left',ratio:'4 / 3',
    paragraphs:[
      'Formatul îngust este un argument de gabarit pe trasee strâmte, acolo unde accesul este permis. Pe teren denivelat contează și spațiul de întoarcere, încărcarea, anvelopele și reglajele configurației exacte. Compară aceste elemente pe ruta pe care chiar intenționezi să o parcurgi.',
      'Pentru gama 2025, documentația Can-Am descrie tracțiune selectabilă și versiuni cu direcție asistată DPS. Cere confirmarea echipării pe fișa exemplarului înainte de a compara pachetele.',
    ]});
  const specs = {
    ...block('specificatii','vehicle-specifications','Specificații generale',{
      reference:configuration,fields:['locuri','tractiune'],source,
      notes:'Valorile sunt afișate pentru configurația indicată în Showroom. Cere fișa tehnică a exemplarului pentru motor, transmisie și capacități.',
    }),placement:'side',
  };
  const balance = block('avantaje-limitari','pros-cons','Avantaje și limitări',{
    advantages:['Gabarit compact, relevant pentru transport și accesul prin spații înguste.','Două locuri alăturate pentru o ieșire în doi.','Spațiu pentru echipamentul de zi, în limitele declarate ale configurației.'],
    limitations:['Două locuri limitează ieșirile în grup la un singur pasager per vehicul.','Pentru sarcini frecvente, merită comparat cu un model utilitar dedicat.','Dotările de direcție, transmisie și tracțiune trebuie verificate pe varianta ofertată.'],
  });
  const gallery = block('galerie','gallery','Galerie foto',{layout:'strip',items:[
    {...hero,caption:'Cadru editorial Maverick Trail'},
    {...touring,caption:'Scenariu de explorare'},
    {...leisure,caption:'Ieșire recreațională'},
    {...practical,caption:'Echipare pentru teren'},
    {...trail,caption:'Peisaj off-road'},
  ]});
  const equipment = recommend([
    ['shoei-hornet-adv-06','Probează casca împreună cu ochelarii sau viziera și verifică cerințele din manual.'],
    ['revit-fjt435','Verifică libertatea de mișcare când porți geaca în poziția de condus.'],
    ['revit-fgs159','Testează priza pe volan și accesul la comenzi cu mănușile puse.'],
    ['revit-fbr072','Verifică mobilitatea la pedale și stabilitatea la coborârea din cabină.'],
  ]);
  const verdict = block('verdict','conclusion','Verdictul editorial',{
    title:'Pentru cine este potrivit?', image:hero, paragraphs:[
      'Maverick Trail merită pus pe listă dacă ieși în doi, ai nevoie de un SSV compact și îți planifici turele pe trasee cu acces permis. Înainte de ofertă, măsoară spațiul de transport, stabilește ce bagaj vei lua și probează poziția celor doi ocupanți.',
      'Dacă sarcina principală este transportul frecvent de materiale, pune alături o configurație utilitară și compară capacitățile din documentație.',
    ],cta:{label:'Vezi configurațiile în Showroom',reference:model},
  });
  const summary = 'Analiză editorială pentru Can-Am Maverick Trail: utilizări, ergonomie, specificațiile configurației din Showroom și echipamentul de luat în considerare.';
  return {
    title:'Can-Am Maverick Trail – agil, compact și versatil?',
    subtitle:'Un SSV compact pentru explorare în doi. Analizăm situațiile în care gabaritul, cabina și configurația lui pot conta.',
    summary,template:'vehicle-review',category:'review',primaryUniverse:'atv-ssv',universes:[],seasons:['primavara','vara','toamna'],
    tags:['Analiză editorială'],featured:false,author:'Redacția EST BIKE Adventure',
    hero,focal:{x:72,y:26},
    seoTitle:'Can-Am Maverick Trail – analiză editorială | EST BIKE Adventure',seoDescription:summary,
    highlights:[
      {icon:'compass',title:'Format compact',description:'Pentru explorare pe trasee permise',blockId:uses.id},
      {icon:'settings',title:'Cabină pentru doi',description:'Ergonomie și acces la comenzi',blockId:ergonomics.id},
      {icon:'traction',title:'Control în teren',description:'Ce verifici pe configurația ofertată',blockId:handling.id},
      {icon:'mountain',title:'Ieșiri de agrement',description:'Bagaj, transport și utilizare',blockId:verdict.id},
    ],
    relationships:[model,...relatedArticles(['ghid-atv','atv-vs-ssv-guide','echipament-esential-off-road'])],
    blocks:[overview,uses,ergonomics,handling,specs,balance,gallery,verdict,
      ...(equipment.length?[{...block('echipament','products','Echipament recomandat',{items:equipment}),placement:'wide'}]:[]),
      block('lectura','related',undefined,{items:[]}),
    ],
  };
};
