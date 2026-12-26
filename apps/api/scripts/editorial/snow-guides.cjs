const keys=['snow-equipment-guide','snow-romania-routes'];
async function build(db,key,{block,image,relatedArticles,relationship,showroom},stableId) {
  const routes=key===keys[1];
  const {rows:[source]}=await db.pool.query("SELECT payload->>'title' AS title FROM frontend_demo_records WHERE collection='articles' AND source_key=$1",[key]);
  const title=routes?'Top 5 trasee de snowmobile din România':'Cum îți alegi echipamentul potrivit pentru snowmobile?';
  if(source?.title!==title)throw Error('Verifică articolul sursă '+key);
  const photo=(path,alt)=>image(path+'.webp',alt);
  const hero=routes?photo('editorial/winter-routes','Doi rideri cu un snowmobil pe fundalul crestelor la apus'):photo('editorial/winter-portrait','Rider cu cască și ochelari lângă un snowmobil în munți');
  const summary=routes?'Cinci zone de iarnă între păduri de brad și creste înzăpezite. Află ce să întrebi înainte de a rezerva o tură de snowmobil cu ghid.':'Ghid practic pentru alegerea echipamentului de snowmobil, de la straturile de îmbrăcăminte și protecții până la accesoriile utile în zăpadă.';
  const blocks=[];
  const id=name=>stableId(key+':'+name);
  const add=(anchor,type,heading,content,placement)=>blocks.push({...block(anchor,type,heading,content),placement});
  const features=rows=>rows.map(([icon,title,description])=>({icon,title,description}));
  const {rows}=await db.pool.query(`SELECT c.slug,c.id,a.name,a.id AS attribute FROM product_categories c
    JOIN products p ON p.category_id=c.id AND p.is_demo JOIN product_specifications s ON s.product_id=p.id
    JOIN product_attribute_definitions a ON a.id=s.attribute_id AND a.is_demo
    WHERE c.is_demo AND c.slug=ANY($1) AND a.name IN ('Material','Utilizare','Ventilație','Vizieră') GROUP BY c.id,a.id`,
    [['casti','imbracaminte','ochelari','manusi','incaltaminte']]);
  const category=slug=>({kind:'category',id:rows.find(r=>r.slug===slug).id});
  const gear=(slug,title,description,purpose,icon,index,article)=>({
    title,description,purpose,icon,itemId:id('card-'+index),category:category(slug),
    attributeIds:rows.filter(r=>r.slug===slug).map(r=>r.attribute).sort(),
    image:photo('editorial/winter-card-'+index,title+' pentru snowmobil'),article:article&&relatedArticles([article])[0],
    cta:{context:'kit',label:'Pregătește kitul'}
  });
  if(!routes){
    add('alegere','introduction','De ce contează echipamentul?',{
      paragraphs:['Pe o urcare activă transpiri. La prima oprire, vântul răcește hainele umede. Alege straturi care lasă umezeala să iasă și păstrează o piesă izolatoare pentru pauze. Probează protecțiile la ghidon. Ai nevoie de libertate de mișcare și de vizibilitate când vremea se schimbă.'],
      image:photo('community/snow-experience','Snowmobil la apus pe o culme înzăpezită')});
    add('straturi','equipment-cards','Sistemul în straturi – baza confortului',{presentation:'layers',items:[
      gear('imbracaminte','Stratul de bază','Conduce umezeala de la piele spre exterior.','Încearcă o bluză și colanți din fibre sintetice sau lână merinos, aproape de piele, fără să strângă. Alege o țesătură mai subțire la efort intens. Schimbă piesele ude la oprire.',undefined,0,'snow-stratificare-iarna'),
      gear('imbracaminte','Stratul intermediar','Păstrează căldura când scade ritmul.','Un polar subțire permite mișcarea brațelor. Pentru opriri lungi ia o jachetă izolată. Scoate sau adaugă o piesă după efort și temperatură.',undefined,1,'snow-stratificare-iarna'),
      gear('imbracaminte','Stratul exterior','Ține vântul și zăpada la distanță.','Caută croială pentru snowmobil, material respirabil, manșete etanșe și ventilații reglabile. Un combinezon sau o jachetă cu izolație poate îndeplini două roluri. Adaptează numărul de piese la vreme.',undefined,2,'snow-stratificare-iarna')
    ]});
    add('esential','equipment-cards','Echipamentul esențial',{presentation:'essentials',items:[
      gear('casti','Cască','Fixare, ventilație și loc pentru ochelari.','Verifică utilizarea declarată de producător și mărimea. Casca trebuie să stea ferm, fără puncte de presiune. Probeaz-o cu propria cagulă și protecție pentru ochi.','helmet',3),
      gear('casti','Ochelari / vizieră','Câmp vizual larg și controlul aburirii.','Alege lentila după lumină și verifică protecția UV în fișa ei. Probează rama cu casca. Verifică etanșarea, aerisirea și compatibilitatea vizierei înainte de cumpărare.','goggles',4,'snow-ochelari-aburire'),
      gear('imbracaminte','Jachetă','Protecție la vânt și aerisiri accesibile.','Verifică rezistența la umezeală, întăriturile și suprapunerea peste pantaloni. Deschide fermoarele cu mănușile puse.','jacket',5),
      gear('imbracaminte','Pantaloni','Genunchi mobili și talie acoperită.','Probează pantalonii sau salopeta în șezut și în picioare. Caută întărituri în zonele de frecare, izolație potrivită și parazăpezi care acoperă ghetele.','shield',6),
      gear('manusi','Mănuși','Izolație și priză bună pe ghidon.','Testează comenzile cu motorul oprit. Alege manșete care împiedică intrarea zăpezii, material rezistent la apă și o pereche uscată de rezervă.','gloves',7),
      gear('incaltaminte','Ghete / cizme','Izolație și sprijin la gleznă.','Probează încălțămintea cu șosete de iarnă. Verifică aderența tălpii, protecția la umezeală și spațiul pentru degete. Călcâiul trebuie să rămână stabil.','footwear',8)
    ]});
    add('stil','comparison-cards','Cum alegi în funcție de stilul tău',{presentation:'profiles',items:[
      ['Freeride','Mobilitate, ventilație reglabilă și protecții pentru efort intens.','mountain','universes/snow','mountain'],
      ['Touring','Izolație, protecție la vânt și loc pentru bagaje la drum lung.','route','routes/snow-harghita','trail'],
      ['Expediție','Straturi de rezervă, navigație și resurse pentru opriri lungi.','mountain','disciplines/snow-snowmobile','expeditie']
    ].map(([title,description,icon,file,activity])=>({title,description,icon,image:photo(file,'Snowmobil în mers · '+title),categories:['casti','ochelari','imbracaminte','manusi'].map(category),cta:{context:'kit',activity,label:'Kit pentru '+title}}))});
  }else{
    add('descopera','introduction','De ce să descoperi România cu snowmobile?',{
      paragraphs:['Între pădurile Harghitei și culmile Parângului, zăpada se schimbă de la o vale la alta. Cele cinci zone sunt repere pentru planificare. Înainte de rezervare, cere ghidului un itinerar autorizat, potrivit experienței tale și snowmobilului ales. Zăpada nu conferă drept de acces.'],
      mediaSide:'right',image:photo('disciplines/snow-snowmobile','Snowmobil pe fundalul crestelor la apus')});
    const entries=[
      ['snow-masivul-calimani','Masivul Călimani','Culmi vulcanice și păduri de conifere. Cere ghidului limitele zonei protejate și punctul de întoarcere.','Panorame','routes/snow-calimani'],
      ['vatra-dornei','Vatra Dornei','O depresiune între munți împăduriți. Verifică locul de întâlnire și dacă organizatorul oferă instructaj.','Peisaj de vale','disciplines/snow-destinations'],
      ['snow-muntii-rodnei','Munții Rodnei','Creste vizibile din văile Maramureșului. Potecile turistice nu dovedesc accesul motorizat.','Fotografie','routes/snow-rodnei'],
      ['snow-muntii-harghita','Munții Harghita','Pădurile dese schimbă vizibilitatea. Întreabă unde se regrupează participanții și ce variantă scurtă există.','Păduri de brad','routes/snow-harghita'],
      ['snow-parang','Munții Parâng','Din Valea Jiului se deschid perspective spre creste. Confirmă cu ghidul alternativa pentru vreme nefavorabilă.','Priveliști alpine','routes/snow-parang']
    ].map(([slug,title,summary,context,file])=>({title,summary,context,itemId:id(slug),reference:relationship('destination',slug)[0],image:photo(file,'Peisaj de iarnă ilustrativ · '+title)}));
    add('zone','route-collection','Cele 5 zone de explorat',{compact:true,numbered:true,entries,
      fields:['region','context','type','activity'],comparisonTitle:'Comparația zonelor',
      columns:['region','type','context','distance','maximum','difficulty','duration']});
    add('sfaturi','steps','Sfaturi pentru o tură reușită',{presentation:'icons',items:features([
      ['tools','Pregătește snowmobilul','Verifică șenila, schiurile, frâna și carburantul conform manualului.'],
      ['weather','Urmărește vremea','Confirmă vizibilitatea și starea zăpezii la plecare.'],
      ['map','Planifică traseul','Verifică accesul, dificultatea, rezerva și drumul de întoarcere.'],
      ['team','Mergi în grup','Stabiliți semnale, roluri și opriri de regrupare.'],
      ['leaf','Respectă natura','Respectă ariile protejate, fauna, proprietățile și ceilalți vizitatori.']
    ])});
    add('harta','collection-map','Harta zonelor',{relief:true,tracks:false,actionLabel:'Vezi zonele pe hartă'},'sidebar');
  }
  const checks=[
    ['control',routes?'Verifică snowmobilul și echipamentul.':'Verifică starea căștii și a protecțiilor.','Închide catarama și verifică viziera.','casti','helmet'],
    ['meteo','Consultă prognoza și condițiile locale.','Pentru teren cu risc de avalanșă, verifică buletinul local actual. Fiecare membru are nevoie de instruire și practică cu detector, sondă și lopată. Echipamentul singur nu elimină riscul.'],
    ['straturi','Alege straturile după vreme și efort.','Păstrează un strat uscat pentru opriri.','imbracaminte','jacket',routes?keys[0]:'snow-stratificare-iarna'],
    ['accesorii','Ia apă, trusă de urgență, GPS și mijloace de comunicare.','Protejează telefonul de frig. Descarcă harta și ia o baterie de rezervă.',undefined,undefined,'snow-rucsac-iarna'],
    ['proba',routes?'Confirmă itinerariul și permisiunile de acces.':'Testează comenzile cu mănușile puse.',routes?'Verifică restricțiile temporare și ora de întoarcere.':'Ia și o pereche de rezervă.',routes?undefined:'manusi',routes?undefined:'gloves']
  ];
  const heading=routes?'Cum te pregătești pentru traseu':'Check-list înainte de tură';
  add('pregatire','preparation',heading,{compact:true,title:heading,season:'iarna',
    groups:[{groupId:id('verificari'),title:'Pregătire',icon:'snowflake',entries:checks.map(([key,title,description,slug,kitSlot,article])=>({
      itemId:id('pregatire-'+key),title,description,requirement:'recommended',category:slug&&category(slug),kitSlot,article:article&&relatedArticles([article])[0]}))}],
    kit:{title:'Build Your Kit — Snow',actionLabel:'Creează kitul tău',description:'Configurează echipamentul pentru freeride, touring sau expediție.',image:photo('editorial/gear-example-7','Rucsac pentru ture de iarnă')}},'sidebar');
  add('produse','products',routes?'Echipament recomandat':'Recomandări de produse',{carousel:true,items:[],discovery:[
    ['casti','editorial/gear-example-0','Verifică ventilația'],['imbracaminte','editorial/gear-example-1','Compară straturile'],
    ['manusi','editorial/gear-example-2','Testează priza'],['incaltaminte','products/fxr-x-cross-boa','Verifică talpa']
  ].map(([slug,file,reason])=>({reference:category(slug),allUniverses:true,image:photo(file,'Exemplu de echipament de iarnă'),reason}))});
  add('comunitate','cta',undefined,{title:'Ride Together',image:photo('editorial/winter-group','Grup de rideri pe snowmobile'),description:'Descoperă evenimente de iarnă și întâlnește alți pasionați de snowmobile.',cta:{context:'ride-together',label:'Intră în Ride Together'}},'sidebar');
  if(!routes)add('accesorii','checklist','Sfaturi rapide',{presentation:'tips',items:[
    'Probează casca împreună cu ochelarii.','Acoperă fața și verifică vederea laterală.','Reglează ventilația înainte de urcare.','Ține mănușile de rezervă la îndemână.'
  ].map(title=>({title}))},'sidebar');
  add('concluzie','conclusion','Concluzie',{banner:true,paragraphs:[routes?
    'Alege zona după peisaj, apoi confirmă traseul cu organizatorul. Cere detalii despre acces, zăpadă și pregătirea necesară. Dacă se schimbă condițiile, fii gata să amâni ieșirea.':
    'Începe cu proba la ghidon. Dacă poți întoarce capul, folosi comenzile și regla aerisirile fără să scoți mănușile, mai rămâne să alegi izolația pentru cea mai lungă pauză.']});
  add('lectura','related','Continuă lectura',{items:relatedArticles(['snow-skidoo-summit-review',routes?keys[0]:'snow-stratificare-iarna',routes?'snow-rucsac-iarna':'snow-ochelari-aburire']).map(reference=>({reference}))});
  const highlights=features(routes?[
    ['mountain','5 zone de iarnă','Păduri, văi, creste'],['snowflake','Pentru snowmobile','Ture cu ghid'],['levels','Nivel de experiență','Ce întrebi la rezervare'],['map','Detalii utile','Zone și repere'],['trees','Sfaturi pentru tură','Echipare, vreme']
  ]:[
    ['helmet','Protecție completă','Cască și protecții'],['layers','Sistem în straturi','Căldură și confort'],['snowflake','Echipament tehnic','Pentru zăpadă'],['goggles','Vizibilitate optimă','Ochelari și vizieră'],['backpack','Accesorii esențiale','Hidratare și orientare']
  ]).map((h,i)=>({...h,blockId:id((routes?['zone','descopera','sfaturi','harta','pregatire']:['esential','straturi','stil','esential','pregatire'])[i])}));
  const {model}=showroom('ski-doo','summit','demo-ski-doo-summit-v1');
  return {title,titleBreaks:routes?[4]:[3,5],summary,subtitle:summary,hero,ogMedia:hero,seoTitle:title,seoDescription:summary,
    focal:{x:80,y:routes?13:10,desktopWidth:routes?78:90},author:'Redacția Adventure Hub',composition:'magazine',template:routes?'route-collection-guide':'buying-guide',
    primaryUniverse:'snow',universes:[],seasons:['iarna'],tags:routes?[]:['Ghid complet'],category:routes?'trasee':'ghid',
    featured:false,blocks,sidebar:[],relationships:model?[model]:[],highlights};
}
module.exports={keys,build};
