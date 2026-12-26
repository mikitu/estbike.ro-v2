const keys=['moto-viziere-si-ochelari','moto-bagaje-moi-si-rigide'];
const optics={
  title:'Vizieră sau ochelari pentru o cască adventure?',tag:'Echipament & Accesorii',prefix:'optics',
  summary:'Află ce se potrivește stilului tău de mers. Compară viziera integrată, ochelarii de protecție și posibilitatea de a alterna între ele pe parcursul unei ture.',
  hero:'Motociclist cu ochelari portocalii și cască adventure pe malul unui lac',
  highlights:[['helmet','Confort și protecție','În condiții variate'],['goggles','Vizieră vs. ochelari','Avantaje și limite'],['mountain','Pe teren și pe șosea','Praf, ploaie, soare'],['settings','Compatibilitate','Cască, accesorii, sistem'],['shield','Recomandări practice','În funcție de stilul tău']],
  lead:'Pe scurt: ce alegere ți se potrivește?',
  intro:'Pe șosea, o vizieră închisă te ferește de curent. La viteză mică, pe o potecă prăfuită, contează cum se așază ochelarii pe față. Începe cu manualul căștii tale. Unele modele permit ambele variante, altele au o singură configurație.',
  heading:'Vizieră vs. ochelari — principalele diferențe',
  options:[
    ['visor','Vizieră','Vizieră (integrată în cască)','piese-consumabile',['Reduce curentul de aer și stropii de ploaie.','Se manevrează ușor la opriri.','Poate accepta o inserție antiaburire dedicată.','Ventilația depinde și de prizele căștii.']],
    ['goggles','Ochelari','Ochelari (goggles)','ochelari',['Spuma se așază în jurul ochilor.','Ventilație utilă la efort, pe teren dificil.','Etanșarea depinde de forma ramei și a feței.','La unele modele poți schimba lentila.']]
  ],
  scenarios:[
    ['road','route','Vizieră — pentru touring și drumuri lungi','Utilă la drum întins, când vântul și ploaia îți schimbă confortul.'],
    ['trail','mountain','Ochelari — pentru off-road și praf','Probează rama în deschiderea căștii. Verifică presiunea pe nas și câmpul vizual.'],
    ['both','helmet','Combinația ideală — flexibilitate','Alternează doar dacă producătorul permite. Verifică poziția vizierei și a curelei.']
  ],
  criteria:[
    ['vant','weather','Vânt și ploaie','high','low','Viziera acoperă o zonă mai mare a feței.'],
    ['aer','leaf','Ventilație','variable','high','Contează prizele de aer și ritmul de mers.'],
    ['praf','mountain','Praf și noroi','variable','high','Spuma trebuie să urmeze conturul feței.'],
    ['touring','route','Confort la touring','high','variable','Contează presiunea pe față la drum lung.'],
    ['lentile','layers','Opțiuni de lentile','variable','variable','Verifică seria și transmisia luminii.'],
    ['cost','coins','Cost și întreținere','variable','variable','Include inserțiile și piesele de schimb.']
  ],
  checks:[['stil','Alege între touring, off-road și ture mixte.'],['vreme','Ia în calcul praful, vântul și ploaia.'],['casca','Verifică modelul și generația căștii.'],['lentila','Alege o lentilă potrivită luminii. Verifică limitele lentilelor fumurii.'],['buget','Include consumabilele în buget.'],['insert','Verifică prinderile și codul inserției antiaburire.']],
  accessory:'Compară codul vizierei cu cel din fișa căștii. O inserție Pinlock trebuie să corespundă exact vizierei.',
  accessoryPhoto:'clear',accessoryAlt:'Vizieră transparentă',kit:'Pregătește casca, protecția pentru ochi și mănușile pentru tura ta.',kitPhoto:'journal-three-day-equipment',
  equipment:'Recomandări de viziere și ochelari',
  related:['shoei-hornet-adv-review','moto-bmw-r1300gs','echipament-tura-trei-zile'],
  conclusion:'Pentru touring, încearcă întâi viziera. Pentru mers lent în praf, probează ochelarii împreună cu casca. Verifică vizibilitatea în poziția de mers și compatibilitatea fiecărei piese înainte de cumpărare.'
};
const cases={
  title:'Bagaje moi sau cutii rigide pentru o tură moto?',tag:'Echipament & Touring',prefix:'cases',
  summary:'Află ce soluție de bagaje se potrivește turelor tale. Compară gențile moi, cutiile rigide și sistemele mixte după greutate, prindere, cost și modul în care călătorești.',
  hero:'Motocicletă de touring cu o geantă rulată peste cutiile laterale',
  highlights:[['bag','Alegerea potrivită','În funcție de tură și stil'],['layers','Moale vs. rigid','Avantaje și compromisuri'],['mountain','Pe șosea și off-road','Confort și rezistență'],['settings','Compatibilitate','Suporturi și prinderi'],['shield','Recomandări practice','Pentru configurația ta']],
  lead:'Pe scurt: ce tip de bagaj ți se potrivește?',
  intro:'La o tură scurtă pe pietriș, o geantă compresibilă poate fi suficientă. Într-o călătorie lungă cu pasager, accesul la bagaje și închiderea cu cheie pot conta mai mult. Pune pe cântar și suporturile, chiar dacă mergi cu gențile goale.',
  heading:'Bagaje moi vs. cutii rigide — diferențele esențiale',
  options:[
    ['soft','Bagaje moi','Bagaje moi (soft luggage)','bagaje',['Greutate proprie de obicei mai mică.','Volum reglabil cu ajutorul chingilor.','Ușor de comprimat pe drumuri dificile.','Pot necesita suport și protecție termică.']],
    ['hard','Cutii rigide','Cutii rigide (hard cases)','bagaje',['Pereți rigizi în jurul obiectelor fragile.','Formă constantă și organizare ușoară.','Unele modele se pot încuia.','Necesită verificarea plăcii sau a cadrului.']]
  ],
  scenarios:[
    ['trail','mountain','Bagaje moi — pentru adventure și off-road','Comprimă încărcătura și verifică distanța față de evacuare, roată și lanț.'],
    ['road','route','Cutii rigide — pentru touring și confort','Utile la opriri dese. Verifică lățimea totală și locul pentru pasager.'],
    ['both','layers','Combinație — echilibru și versatilitate','O geantă deasupra cutiilor laterale cere puncte de ancorare și sarcină disponibilă.']
  ],
  criteria:[
    ['masa','load','Greutate','high','variable','Compară masa cu tot cu suporturi.'],
    ['impact','shield','Protecție la impact','variable','high','O cutie rigidă își păstrează mai bine forma.'],
    ['ploaie','weather','Impermeabilitate','variable','variable','Verifică închiderea, husa și sacul interior.'],
    ['volum','bag','Capacitate și formă','high','high','Volum reglabil sau formă constantă.'],
    ['cheie','settings','Securitate','variable','high','Verifică dacă sunt incluse încuietorile.'],
    ['cost','coins','Costul sistemului','variable','variable','Include cadre, adaptoare și plăci.']
  ],
  checks:[['stil','Stabilește tipul de tură și terenul.'],['volum','Verifică dacă volumul e pe bucată sau pe set.'],['masa','Include pilot, pasager, suporturi și bagaje în sarcina totală.'],['limite','Respectă limita fiecărui suport și a fiecărei cutii.'],['prinderi','Confirmă prinderile și spațiul la comprimarea suspensiei.'],['buget','Calculează costul întregului sistem.']],
  accessory:'Verifică modelul, anul și varianta motocicletei, apoi codurile cadrului, plăcii și cutiei în instrucțiunile producătorului.',
  accessoryPhoto:'hard',accessoryAlt:'Cutie laterală pe suport',kit:'Alege motocicleta și verifică separat bagajele, suporturile și sistemele de prindere.',kitPhoto:'cases-both',
  equipment:'Recomandări de bagaje pentru adventure',
  related:['echipament-tura-trei-zile','moto-bmw-r1300gs','moto-trasee-adventure'],
  conclusion:'Alege sistemul după traseu și încărcătură. Înainte de prima tură, montează toate piesele conform manualelor, verifică distribuția greutății și fă o probă cu bagajele încărcate.'
};

async function build(db,key,{block,image,recommend,relatedArticles},stableId){
  const d=key===keys[0]?optics:cases;
  const {rows:[source]}=await db.pool.query("SELECT payload->>'title' AS title FROM frontend_demo_records WHERE collection='articles' AND source_key=$1",[key]);
  if(source?.title!==d.title)throw Error('Verifică articolul sursă '+key);
  const {rows}=await db.pool.query("SELECT id,slug FROM product_categories WHERE is_demo AND slug=ANY($1)",[['bagaje','ochelari','piese-consumabile','accesorii']]);
  const category=slug=>({kind:'category',id:rows.find(r=>r.slug===slug).id});
  const id=code=>stableId(key+':'+code);
  const photo=(file,alt)=>image('editorial/'+file+'.webp',alt);
  const scene=(file,alt)=>photo(d.prefix+'-'+file,alt);
  const hero=scene('hero',d.hero);
  const blocks=[];
  const add=(anchor,type,heading,content,placement)=>blocks.push({...block(anchor,type,heading,content),placement});
  const levels={high:'Avantaj tipic',low:'Mai puțin potrivit în anumite condiții',variable:'Depinde de configurație'};
  add('intro','introduction',d.lead,{mediaSide:'right',image:scene('intro','Motociclist în munți'),paragraphs:[d.intro]});
  add('optiuni','comparison-cards',d.heading,{presentation:'use-cases',items:d.options.map(([file,subtitle,title,slug,features],index)=>({
    itemId:id(file),subtitle,title,categories:[category(slug)],features,image:scene(file,title),
    criteria:d.criteria.map(row=>({key:row[0],level:row[3+index],label:levels[row[3+index]]}))
  }))});
  add('utilizare','comparison-cards','Când să alegi fiecare opțiune?',{presentation:'compact',items:d.scenarios.map(([file,icon,title,description])=>({title,description,icon,image:scene(file,title)}))});
  add('comparatie','comparison-table','Comparație rapidă',{fromCards:true,byCriterion:true,columns:d.criteria.map(([key,icon,title,,,observation])=>({key,icon,title,observation})),rows:[]});
  const kit={context:'kit',activity:'adventure',label:'Creează kitul tău'};
  const selection=d===optics?{items:recommend([
    ['shoei-piesa-17250001','Vizieră transparentă'],['shoei-piesa-17250031','Vizieră fumurie'],
    ['knmoto-seca-gogle-mach-black-os-d4682617276e','Ochelari moto'],['shoei-piesa-17250041','Vizieră cu finisaj oglindă']
  ])}:{items:[],discovery:[['roll','Geantă de șa'],['side','Genți laterale moi'],['box','Cutie rigidă'],['pair','Set de cutii laterale']].map(([file,topic])=>({topic,reference:category('bagaje'),image:scene(file,topic),cta:{...kit,label:'Vezi în kit'}}))};
  if(d===optics){
    const {rows:fit}=await db.pool.query(`SELECT s.product_id,a.id FROM product_specifications s
      JOIN product_attribute_definitions a ON a.id=s.attribute_id JOIN products p ON p.id=s.product_id
      WHERE p.is_demo AND s.visible_on_website AND a.name='Modele SHOEI compatibile' AND s.product_id=ANY($1)`,[selection.items.map(i=>i.reference.id)]);
    for(const item of selection.items)item.fitAttributeId=fit.find(f=>f.product_id===item.reference.id)?.id;
  }
  add('echipament','products',d.equipment,{carousel:true,...selection});
  add('concluzie','conclusion','Concluzie',{banner:true,paragraphs:[d.conclusion]});
  add('lista','preparation',undefined,{compact:true,title:'Checklist de alegere',activity:'adventure',groups:[{groupId:id('grup'),icon:'shield',title:'Înainte de alegere',
    entries:d.checks.map(([code,title])=>({itemId:id('check-'+code),title,requirement:'recommended'}))}]},'sidebar');
  add('accesorii','cta',undefined,{title:'Compatibilitate și accesorii',description:d.accessory,image:scene(d.accessoryPhoto,d.accessoryAlt),
    cta:d===cases?{...kit,label:'Verifică în kit'}:{context:'equipment',catalogueSearch:'CNS-2',label:'Exemplu de serie · CNS-2'}},'sidebar');
  add('kit','cta',undefined,{title:'Build Your Kit — MOTO',description:d.kit,image:photo(d.kitPhoto,'Bagaje pentru tură'),cta:kit},'sidebar');
  add('comunitate','cta',undefined,{title:'Ride Together',description:'Descoperă trasee, ieșiri și oameni cu aceeași pasiune pentru două roți.',image:photo('boxer-3','Grup de motocicliști pe un drum de munte'),cta:{context:'ride-together',label:'Intră în Ride Together'}},'sidebar');
  add('lectura','related','Continuă lectura',{items:relatedArticles(d.related).map(reference=>({reference}))});
  return {title:d.title,subtitle:d.summary,summary:d.summary,titleBreaks:[d===optics?3:5],hero,ogMedia:hero,focal:{x:82,y:10,desktopWidth:96},seoTitle:d.title,seoDescription:d.summary,author:'Redacția Adventure Hub',
    composition:'magazine',template:'buying-guide',primaryUniverse:'moto',universes:[],seasons:['primavara','vara','toamna'],tags:[d.tag],category:'ghid',featured:false,blocks,sidebar:[],relationships:[],
    highlights:d.highlights.map(([icon,title,description])=>({icon,title,description}))};
}
module.exports={keys,build};
