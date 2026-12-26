const guide='echipament-tura-trei-zile';
const story='o-noapte-la-2000-m';
const gear={
  helmet:['shoei-hornet-adv-06','Cască pentru touring'],
  jacket:['revit-fjt435','Geacă pentru vreme schimbătoare'],
  boots:['knmoto-seca-buty-x-adv-brown-0a83b68323e8','Încălțăminte pentru tură'],
  pack:['knmoto-richa-plecak-paddock-black-os-48b0cdd24bb0','Rucsac pentru opriri'],
  pouch:['knmoto-richa-torba-crgo-fitted-hipbag-black-os-ae835768a81c','Acte la îndemână'],
  gloves:['revit-fgs159','Pentru zile cu ploaie'],
};

async function build(db,key,{image,block,recommend,relatedArticles},stableId) {
  const {rows:[source]}=await db.pool.query("SELECT payload FROM frontend_demo_records WHERE collection='articles' AND source_key=$1 AND is_demo",[key]);
  if (source?.payload.slug!==key) throw new Error('Verifică identitatea sursei '+key);
  const {title,author,universes,seasons,kitConfiguration}=source.payload;
  const doc={title,author,primaryUniverse:universes[0],universes:universes.slice(1),seasons,featured:true,
    hero:image(source.payload.image,source.payload.imageAlt),relationships:[],blocks:[],sidebar:[]};
  const add=(anchor,type,heading,content,placement)=>doc.blocks.push({...block(anchor,type,heading,content),placement});
  const links=(...slugs)=>relatedArticles(slugs).map(reference=>({reference}));
  const features=rows=>rows.map(([icon,title,description])=>({icon,title,description}));
  const photo=(n,alt)=>image('editorial/'+(key===guide?'preparation':'story')+'-'+n+'.webp',alt);
  if(key==='ghid-mtb'){
    const {rows}=await db.pool.query("SELECT id,slug FROM product_categories WHERE is_demo AND slug=ANY($1)",[['accesorii','imbracaminte','incaltaminte','manusi']]);
    const {rows:[bike]}=await db.pool.query(`SELECT v.id,d.payload->>'image' AS image,d.payload->>'segment' AS segment FROM vehicles v
      JOIN frontend_demo_records d ON d.canonical_id=v.id AND d.collection='vehicles'
      WHERE v.slug='fuel-ex-8' AND v.universe='velo' AND v.is_demo AND d.payload->>'brandId'='trek'`);
    const model={kind:'vehicle',id:bike.id};
    const activity=bike.segment;
    const visual=(id,alt)=>image('editorial/cycling-'+id+'.webp',alt);
    const discovery=(slug,asset,alt)=>({reference:{kind:'category',id:rows.find(c=>c.slug===slug).id},image:image('products/'+asset+'.webp',alt)});
    const intro='De unde începi';
    Object.assign(doc,{template:'buying-guide',composition:'magazine',category:'ghid',tags:[],focal:{x:76,y:3},summary:source.payload.summary,
      highlights:features([['mountain','MTB (Mountain Bike)','Teren variat, poteci, coborâri'],['target','Stil de mers','XC / Trail / Enduro / Downhill'],['layers','Elemente cheie','Cadru, suspensii, frâne'],['size','Mărime corectă','Confort și control'],['scale','Buget','Alege în funcție de nevoi']])});
    add('criterii','introduction',intro,{paragraphs:['Alege după traseele pe care le faci des. Cât urci și cât de tehnice sunt coborârile? Dacă ești la început, probează pe un teren cunoscut. Vezi cum te simți la ghidon, cât de ușor virezi și cât îți rămâne din buget pentru întreținere.'],image:visual(0,'Bicicletă de munte pe o culme la apus')});
    add('discipline','comparison-cards','Tipuri de MTB și cui i se potrivesc',{presentation:'overlay',items:[
      ['XC (Cross-Country)','Pedalare eficientă la urcări și pe ture lungi.',visual(1,'Ciclist XC pe o potecă în pădure')],
      ['Trail','Echilibru între urcări și control pe coborâri.',visual(2,'Viraj pe o potecă prin pădure')],
      ['Enduro','Coborâri tehnice și urcări de legătură.',visual(3,'Ciclist pe o pantă stâncoasă')],
      ['Downhill','Pentru coborâri rapide, cu transport la start.',image('disciplines/velo-mtb.webp','Coborâre pe o potecă abruptă')],
    ].map(([title,description,image])=>({title,description,image,cta:{context:'showroom',activity,label:'Vezi bicicletele MTB'}}))});
    add('suspensie','comparison-cards','Hardtail vs Full Suspension',{presentation:'compact',items:[
      {title:'Hardtail',image:visual(4,'Furcă cu suspensie pe față'),features:['Furcă amortizată, spate rigid','Întreținere mai simplă','Pedalare directă la urcare','Potrivit pe poteci line']},
      {title:'Full Suspension',image:visual(5,'Amortizor spate în cadru'),features:['Suspensie față și spate','Aderență pe teren denivelat','Confort pe poteci lungi','Mai multe piese de întreținut']},
    ]});
    add('marime','rich-text','Cum alegi mărimea corectă',{illustration:true,image:image('editorial/frame-geometry.svg','Reach este distanța orizontală de la pedalier la partea de sus a tubului de direcție. Stack este diferența de înălțime dintre aceleași repere.'),
      paragraphs:['Compară înălțimea și lungimea interioară a piciorului cu tabelul producătorului. Probează modelul în poziția în care pedalezi.'],
      moreTitle:'Geometrie, suspensie și componente',sections:[
        'Reach măsoară pe orizontală distanța de la centrul pedalierului la partea de sus a tubului de direcție. Stack măsoară diferența pe verticală. Când stai în picioare, vezi dacă ai spațiu să te miști fără să întinzi complet brațele.',
        'Un unghi mai culcat al direcției poate aduce stabilitate la viteză. Compară și cum intri în viraje strânse. Roțile mai mari pot trece mai ușor peste rădăcini, dar contează și profilul anvelopelor, presiunea și reglajul suspensiei.',
        'Cursa suspensiei arată cât se poate deplasa roata. Verifică destinația cadrului înainte să alegi pentru coborâri. La probă urmărește cât de ușor dozezi frânele, dacă transmisia are un raport suficient de scurt la urcare și dacă o tijă telescopică îți permite să cobori șaua pe pante.',
      ].map(text=>({type:'paragraph',parts:[{text}]}))},'side');
    const target=anchor=>doc.blocks.find(b=>b.anchor===anchor).id;
    add('verificare','steps','Ghid rapid: alegerea în 5 pași',{presentation:'process',items:[
      ['mountain','Stilul tău','XC, Trail, Enduro sau DH','discipline'],['trees','Terenul','Poteci, urcări, coborâri','criterii'],['settings','Configurația','Cadru, suspensie, roți, frâne','suspensie'],['ruler','Mărimea','Verifică ghidul producătorului','marime'],['coins','Bugetul','Include revizii și echipament'],
    ].map(([icon,title,description,anchor])=>({icon,title,description,link:anchor?{label:title,blockId:target(anchor)}:undefined}))});
    add('echipament','products','Echipament recomandat',{carousel:true,items:[],discovery:[
      {reference:model,image:image('products/trek-fuel-ex-8-hd.webp','Trek Fuel EX 8')},discovery('accesorii','garmin-edge-840','Computer de bicicletă'),
      discovery('imbracaminte','castelli-endurance-jersey','Tricou pentru ciclism'),discovery('incaltaminte','shimano-xc7','Pantof pentru MTB'),
    ]});
    add('concluzie','conclusion','Concluzie',{paragraphs:['Bicicleta potrivită îți dă încredere pe terenul pe care mergi des. Compară geometria și echiparea, probează două mărimi dacă ești între ele și lasă loc în buget pentru revizii.']});
    add('ghid-marimi','cta',undefined,{title:'Ghid de mărimi MTB',image:image('editorial/rider-fit.svg','Înălțimea și lungimea interioară a piciorului'),description:'Cum compari cadrul cu măsurătorile tale.',cta:{label:'Vezi ghidul de mărimi',blockId:target('marime')}},'sidebar');
    add('kit','cta',undefined,{title:'Build Your Kit',description:'Configurează-ți kitul complet pentru MTB, direct din magazin. Adaugă, compară și salvează configurația.',image:visual(6,'Cască de ciclism și rucsac'),cta:{context:'kit',activity,label:'Creează kitul tău'}},'sidebar');
    add('explorare','feature-grid','Continuă explorarea',{navigation:true,items:[
      ['bike','Modele MTB din magazin','showroom'],['tools','Accesorii și echipamente MTB','equipment'],['route','Trasee pe Adventure Map','map'],['team','Ride Together – ieșiri și comunitate','ride-together'],
    ].map(([icon,title,context])=>({title,icon,link:{label:title,context,activity}}))},'sidebar');
    add('comunitate','cta',undefined,{title:'Ride Together',description:'Alătură-te comunității EST BIKE Adventure. Descoperă trasee, ieșiri și oameni cu aceeași pasiune.',image:visual(7,'Doi cicliști pe o potecă de munte'),cta:{context:'ride-together',label:'Intră în Ride Together'}},'sidebar');
    add('lectura','related','Continuă lectura',{items:links('velo-trek-fuel-ex','velo-trasee-romania','echipament-tura-trei-zile','transalpina-legenda','o-noapte-la-2000-m').slice(0,3)});
    doc.highlights.forEach((h,i)=>h.blockId=target(['criterii','discipline','suspensie','marime','verificare'][i]));
  } else if(key===guide) {
    const {rows}=await db.pool.query("SELECT id,slug FROM product_categories WHERE slug=ANY($1)",[['casti','imbracaminte','incaltaminte','manusi','bagaje','iluminare','piese-consumabile']]);
    const category=slug=>slug?{kind:'category',id:rows.find(c=>c.slug===slug).id}:undefined;
    Object.assign(doc,{template:'adventure-preparation-guide',category:'ghid',tags:['Pregătire tură'],focal:{x:65,y:52},
      summary:'Organizează bagajele în jurul etapelor, opririlor și lucrurilor de care ai nevoie zilnic, fără să cari inutil.',
      highlights:features([['calendar','Durată','3 zile / 2 nopți'],['route','Tip tură','Asfalt + off-road ușor'],['weather','Sezon recomandat','Primăvară – Toamnă'],['bag','Nivel experiență','Începător – Avansat'],['scale','Focus','Echipament, organizare, greutate']])});
    add('planificare','introduction','De ce contează o planificare bună',{paragraphs:['O tură de 3 zile nu înseamnă mult bagaj, ci bagaj potrivit. Alege ce iei după vreme, unde dormi și cât de des te poți opri pentru apă și provizii.']});
    const entry=(code,title,requirement='recommended',options={})=>({itemId:stableId(key+':'+code),title,requirement,...options});
    const group=(icon,title,index,alt,entries,slug)=>({groupId:stableId(key+':group:'+icon),title,icon,image:photo(index,alt),entries,category:category(slug)});
    const camping=(code,title)=>entry(code,title,'conditional',{condition:'Doar dacă dormi la cort. Dacă ai rezervat o cameră, alege „Nu se aplică”.'});
    add('echipament','preparation','Lista de echipamente, pe categorii',{
      title:'Checklist tură de 3 zile',description:'Tot ce ai nevoie, organizat logic, cu recomandări și exemple din magazin.',
      activity:kitConfiguration.activitate,season:kitConfiguration.sezon,days:3,
      kit:{title:'Build Your Kit',description:'Creează-ți propriul kit pentru tura ta de 3 zile, direct din magazin. Adaugă, compară și salvează configurația.',actionLabel:'Creează kitul tău',image:photo('kit','Bagaje etanșe și accesorii de camping la apus')},
      groups:[
        group('helmet','Protecție & siguranță',0,'Cască moto la apus',[
          entry('casca','Cască (adventure / touring)','required',{kitSlot:'helmet',category:category('casti'),recommendations:recommend([gear.helmet]),article:relatedArticles(['shoei-hornet-adv-review'])[0]}),
          entry('geaca','Geacă moto cu protecții','required',{kitSlot:'jacket',category:category('imbracaminte'),recommendations:recommend([gear.jacket])}),
          entry('pantaloni','Pantaloni moto','required',{kitSlot:'trousers',category:category('imbracaminte')}),
          entry('manusi','Mănuși','required',{quantity:2,unit:'perechi',kitSlot:'gloves',category:category('manusi'),notes:'Ține o pereche de schimb uscată.'}),
          entry('ghete','Ghete impermeabile','required',{kitSlot:'footwear',category:category('incaltaminte'),recommendations:recommend([gear.boots]),article:relatedArticles(['ghete-galed-adventure-gtx'])[0]}),
        ]),
        group('bag','Bagaje & organizare',1,'Geantă de voiaj prinsă pe motocicletă',[
          entry('geanta','Geantă roll sau top case','recommended',{kitSlot:'luggage',notes:'Verifică prinderile și sarcina admisă pentru modelul tău.'}),
          entry('laterale','Genți laterale / soft bags','optional'),
          entry('saci','Saci impermeabili (dry bags)'),
          entry('organizare','Rucsac compact','optional',{recommendations:recommend([gear.pack])}),
          entry('acte','Organizator pentru acte','recommended',{recommendations:recommend([gear.pouch])}),
        ],'bagaje'),
        group('tent','Cazare & confort',2,'Cort iluminat în amurg',[
          camping('cort','Cort ușor pentru campare'),camping('sac','Sac de dormit potrivit vremii'),camping('saltea','Izopren / saltea'),camping('perna','Pernă compactă'),
          entry('frontala','Lanternă / frontală','recommended',{category:category('iluminare')}),
        ]),
        group('food','Esențiale zilnice',3,'Vas compact pe arzător',[
          entry('apa','Apă și gustări','required'),entry('documente','Acte și datele cazării','required'),
          entry('haine','Haine uscate de schimb','recommended',{recommendations:recommend([gear.gloves])}),
          entry('ploaie','Strat de ploaie','conditional',{condition:'Dacă echipamentul de drum nu este impermeabil și se anunță ploaie.'}),
          entry('igiena','Produse de igienă'),
        ]),
        group('tools','Întreținere & urgențe',4,'Unealtă multifuncțională',[
          entry('scule','Trusă de scule de bază','recommended',{notes:'Alege dimensiunile din manualul motocicletei.'}),
          entry('pana','Kit de pană compatibil','conditional',{condition:'Verifică dacă anvelopa are cameră și dacă metoda de reparație este permisă de producător.'}),
          entry('contact','Contact de urgență','required'),entry('prim-ajutor','Trusă de prim ajutor','required'),entry('incarcare','Încărcător și cabluri'),
        ],'piese-consumabile'),
      ]});
    add('recomandari','products','Recomandări din magazin',{description:'Selecție de echipamente potrivite pentru o tură de 3 zile.',items:[],fromChecklist:true,carousel:true},'wide');
    const points=rows=>rows.map(title=>({title}));
    add('bagaj','checklist','Cum îți organizezi bagajul',{presentation:'points',image:photo(5,'Compartimente cu haine, truse și accesorii grupate separat'),items:points([
      'Grupează pe categorii (haine, campare, tech)','Folosește saci impermeabili și de compresie','Pune lucrurile grele cât mai jos și central','Ține la îndemână ce folosești des (haine de ploaie, documente, gustări)',
    ])},'wide');
    add('sfaturi','checklist','Sfaturi rapide',{presentation:'tips',items:points([
      'Verifică prognoza meteo înainte de plecare','Testează echipamentul nou înainte de tură','Verifică sarcina admisă în manualul motocicletei','Ia doar ce folosești cu adevărat','Verifică actele, încărcătoarele și trusa de urgență',
    ])},'wide');
    add('lectura','related','Continuă lectura',{items:links('transalpina-legenda','traseu-montan','ghete-galed-adventure-gtx')});
  } else {
    Object.assign(doc,{template:'adventure-story',category:'povesti',tags:['Poveste fictivă'],focal:{x:75,y:45},
      summary:'Poveste fictivă despre o noapte în care echipa a ales să schimbe planul și a descoperit cât de mult contează să ai răbdare cu oamenii de lângă tine.',
      highlights:features([['mountain','Altitudine maximă','2.000 m'],['route','Durată','2 zile / 1 noapte'],['bike','Tip traseu','Mixt (asfalt + forestier)'],['team','Echipă','3 rideri'],['tent','Cazare','Camping']])});
    const panorama=photo(0,'Cele trei motociclete la marginea pădurii, în lumina serii');
    const night=photo(1,'Cort portocaliu sub Calea Lactee');
    const morning=photo(2,'Brațe întinse spre răsărit, lângă motocicletă');
    const chapter=(anchor,heading,text,image,mediaSide)=>add(anchor,'rich-text',heading,{paragraphs:[text],image,mediaSide});
    chapter('plan','Începutul planului','Ioana încercuise cu roșu un loc pe hartă. Acolo urma să bem cafeaua, la răsărit. Aveam două zile, trei motociclete și o noapte la cort. La plecare am verificat din nou chingile. Cafeaua o luaserăm toți trei. Fiecare se temuse că ceilalți doi o vor uita.',panorama,'panorama');
    chapter('schimbare','Când planul se schimbă','După asfalt, pe drumul forestier, vântul a început să împingă norii peste culme. „Mai aveți chef de o oră în șa?” a întrebat Ioana când ne-am oprit. Mă chinuiam de un sfert de oră să găsesc curajul să întreb același lucru.');
    add('citat','quote',undefined,{style:'highlight',quote:'„Eu credeam că voi vreți să mergem mai departe.” Am spus-o aproape în cor. Apoi ne-a bufnit râsul.'});
    chapter('lumina','O noapte la 2.000 m','Am ales împreună locul mai apropiat, la 2.000 m. Ioana întindea cortul, eu țineam bețele. Radu a împărțit supa și singura lingură. Până s-a stins lumina pe celălalt versant, vorbeam deja în șoaptă.',night,'right');
    chapter('dimineata','Dimineața care merită totul','Dimineața, Ioana a mutat cercul roșu pe hartă până sub degetul meu. „Aici am băut cafeaua.” Am strâns cortul pe îndelete. De atunci, la fiecare oprire, ne întrebăm cum ne e înainte să întrebăm câți kilometri mai avem.',morning,'left');
    add('lectii','feature-grid','Lecții din această aventură',{items:features([
      ['team','Echipă','O întrebare sinceră le dă și celorlalți curaj să răspundă.'],
      ['compass','Răbdare','Lasă timp de gândire înainte să hotărâți următoarea etapă.'],
      ['mountain','Adaptare','Păstrează o variantă mai scurtă pentru zilele cu vreme schimbătoare.'],
    ])});
    add('echipament','products','Echipament pentru o aventură similară',{description:'Câteva idei pentru o noapte la cort și două zile pe drum.',carousel:true,items:recommend([gear.pack,gear.gloves,gear.jacket,gear.pouch,gear.boots])});
    add('detalii','facts','Detalii tură',{items:[
      ['pin','Zonă','Creastă montană'],['mountain','Altitudine max.','2.000 m'],['team','Echipă','3 motocicliști'],['clock','Durată','2 zile / 1 noapte'],['bike','Tip traseu','Asfalt și forestier'],
    ].map(([icon,label,value])=>({icon,label,value}))},'sidebar');
    add('galerie','gallery','Galerie foto',{items:[doc.hero,panorama,photo(3,'Flăcări și scântei în amurg'),morning,night]},'sidebar');
    const [reference]=relatedArticles([guide]);
    if (!reference) throw new Error('Publică întâi ghidul de pregătire.');
    add('pregatire','cta',undefined,{title:'Pregătește tura ta',description:'Vezi ghidul de echipament și checklistul interactiv pentru o tură de 3 zile.',image:photo(4,'Bagaje de tură la lizieră'),cta:{reference,label:'Ghidul de pregătire'}},'sidebar');
    add('comunitate','cta',undefined,{title:'Ride Together',description:'Descoperă turele comunității EST BIKE Adventure și găsește oameni cu care să pornești la drum.',image:photo(5,'Doi motocicliști la o pauză de seară'),cta:{context:'ride-together',label:'Descoperă turele'}},'sidebar');
    add('lectura','related','Continuă lectura',{items:links('transalpina-legenda','traseu-montan',guide)});
  }
  return {...doc,seoTitle:title,seoDescription:doc.summary};
}
module.exports={keys:[guide,story,'ghid-mtb'],build};
