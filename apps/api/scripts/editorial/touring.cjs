const {commercialWrite}=require('../../dist/modules/audit/commercial-write');
const keys=['moto-bmw-r1300gs','moto-trasee-adventure'];
const source={label:'Fișa BMW Motorrad România',url:'https://www.bmw-motorrad.ro/ro/models/adventure/r1300gs/technicaldata.html'};

// Technical identity for the local registry only. Never create a listing, dealer or SKU.
async function model(db,actor,stableId){
  const brandId=stableId('manufacturer:bmw'),modelId=stableId('vehicle:bmw:r-1300-gs'),versionId=stableId('configuration:bmw:r-1300-gs:2024:manual');
  const lookup=async conn=>(await conn.query(`SELECT m.id AS brand,v.id,w.id AS variant FROM manufacturers m
    LEFT JOIN vehicles v ON v.manufacturer_id=m.id AND v.slug='r-1300-gs'
    LEFT JOIN vehicle_variants w ON w.vehicle_id=v.id AND w.code='R1300GS-2024-MT'
    WHERE m.slug='bmw' OR lower(m.name) IN ('bmw','bmw motorrad')`)).rows;
  const current=await lookup(db.pool);
  if(!current.length) await commercialWrite(db,actor,'showroom.local.technical-reference',modelId,async conn=>{
    await conn.query("INSERT INTO manufacturers(id,slug,name,universes,is_demo,published_at) VALUES($1,'bmw','BMW',ARRAY['moto'],true,now())",[brandId]);
    await conn.query(`INSERT INTO vehicles(id,manufacturer_id,slug,model,universe,is_demo,discipline,profile,published_at)
      VALUES($1,$2,'r-1300-gs','R 1300 GS','moto',true,'adventure',$3,now())`,[modelId,brandId,{
      editorialOnly:true,description:'Model de referință pentru touring. Configurație standard UE, cutie manuală.',
      equipment:[{name:'Boxer BMW ShiftCam',description:'Configurația europeană standard la lansare.',source:source.url}]
    }]);
    await conn.query('INSERT INTO vehicle_model_years(vehicle_id,model_year) VALUES($1,2024)',[modelId]);
    await conn.query(`INSERT INTO vehicle_variants(id,vehicle_id,code,label,model_year,specifications,is_demo,publication_state)
      VALUES($1,$2,'R1300GS-2024-MT','Standard UE',2024,$3,true,'published')`,[versionId,modelId,{
      tipMotor:'Boxer',cilindree:1300,putere:145,cuplu:149,greutate:237,massBasis:'în mers',rezervor:19,transmisie:'6 trepte · cardan'
    }]);
  });
  const [row,...others]=await lookup(db.pool);
  if(others.length||row?.brand!==brandId||row.id!==modelId||row.variant!==versionId)throw Error('Verifică identitatea BMW în Showroom.');
  if(current.length)await db.pool.query(`UPDATE vehicle_variants SET specifications=specifications || '{"massBasis":"în mers"}'::jsonb
     WHERE id=$1 AND is_demo AND revision=1 AND specifications->>'greutate'='237' AND NOT specifications?'massBasis'`,[versionId]);
  return [{kind:'vehicle',id:row.id},{kind:'configuration',id:row.variant}];
}

async function build(db,key,{block,image,relatedArticles,relationship,recommend},stableId,actor){
  const review=key===keys[0];
  const title=review?'Test: BMW R 1300 GS — regele adventure?':'5 trasee moto de adventure de neratat în România';
  const summary=review?'Ce aduce nou boxerul BMW și ce merită verificat la ghidon, de la serpentinele pe asfalt până la primii kilometri pe pietriș.':
    'De la șoselele de altitudine până la coturile Dunării, descoperă cinci idei de tură. Compară peisajele, alege opririle și lasă loc în program pentru drumurile care merită parcurse pe îndelete.';
  const photo=(file,alt)=>image('editorial/'+file+'.webp',alt);
  const hero=review?photo('boxer-alpine','Motociclist pe o șosea de munte în lumina serii'):photo('touring-ridge','Motociclist cu bagaje pe un drum de creastă');
  const blocks=[];
  const add=(anchor,type,heading,content,placement)=>blocks.push({...block(anchor,type,heading,content),placement});
  const doc={title,summary,subtitle:summary,composition:'magazine',template:review?'vehicle-review':'route-collection-guide',
    category:review?'review':'ghid',primaryUniverse:'moto',universes:[],seasons:['primavara','vara','toamna'],
    author:'Redacția Adventure Hub',tags:[review?'Adventure touring':'Trasee Adventure'],featured:false,
    hero,ogMedia:hero,focal:{x:78,y:review?0:6},seoTitle:title,seoDescription:summary,sidebar:[],relationships:[],blocks,highlights:[]};
  if(review){
    doc.relationships=await model(db,actor,stableId);
    add('criterii','introduction','Ce merită evaluat',{mediaSide:'right',image:photo('boxer-0','Motocicletă adventure cu motor boxer, din trei sferturi'),
      paragraphs:['Cât de ușor întorci motocicleta într-o parcare în pantă? Dar după ce ai prins bagajele și a urcat pasagerul? Pentru o zi întreagă de serpentine, aceste două întrebări spun la fel de mult ca puterea motorului.']});
    add('verificare','rich-text','Stadiul testului',{paragraphs:['Pornim de la fișa BMW pentru versiunea standard cu schimbător manual. La proba pe drum vom urmări răspunsul la turații joase, protecția la vânt și poziția în picioare pe scărițe.']});
    add('pe-scurt','rich-text','BMW R 1300 GS — pe scurt',{framed:true,mediaSide:'left',image:photo('boxer-1','Detaliu al carenajului GS'),
      paragraphs:['Cutia de viteze se mută sub boxerul cu doi cilindri. În față, BMW folosește EVO Telelever, iar în spate, EVO Paralever. Suspensia cu reglaj dinamic DSA rămâne opțională.']});
    add('utilizare','feature-grid','Pe teren — ce urmărești la probă',{image:photo('boxer-2','Motociclist pe un drum de pietriș în pădure'),items:[
      {icon:'route',title:'Pe asfalt',description:'În modul Road, urmărește cât de lin reiei accelerația la ieșirea din viraj.'},
      {icon:'mountain',title:'Pe drumuri de pietriș',description:'Pe un sector permis, compară dozarea gazului în modul Enduro cu cea din Road.'},
      {icon:'suspension',title:'Confort la drum lung',description:'Încearcă parbrizul în poziții diferite și observă unde se simte curentul de aer.'}
    ]});
    add('avantaje','pros-cons','Avantaje și limitări',{positiveTitle:'Puncte forte',negativeTitle:'De luat în calcul',
      advantages:['Distribuție variabilă BMW ShiftCam','Transmisie finală prin cardan','Moduri Eco, Rain, Road și Enduro','ABS Pro integral și control al tracțiunii','Parbriz reglabil'],
      limitations:['Masa la manevrele pe loc','Lățimea boxerului în spații înguste','Costul echipării cu DSA','Asistența cu radar este opțională']});
    add('specificatii','vehicle-specifications','Specificații principale',{reference:doc.relationships[1],source,
      fields:['tipMotor','putere','cuplu','transmisie','greutate','rezervor'],highlights:['tipMotor','putere','cuplu','greutate','rezervor','transmisie']},'sidebar');
    add('evaluare','feature-grid','Evaluare preliminară',{assessment:'criterii de probă',items:[
      ['engine','Motor','Reprize'],['compass','Manevrabilitate','Viraje strânse'],['suspension','Confort','Cu pasager'],['settings','Comenzi','Cu mănuși'],['bag','Bagaje','Acces la opriri']
    ].map(([icon,title,description])=>({icon,title,description}))},'sidebar');
    add('verdict','conclusion','Verdict',{paragraphs:['Merită o probă dacă alternezi ture lungi cu drumuri de pietriș. Pentru naveta zilnică, începe cu o întoarcere în spațiu îngust.']},'sidebar');
    add('modele','cta',undefined,{title:'Modele adventure',image:photo('boxer-0','Motocicletă de touring'),cta:{context:'showroom',activity:'adventure',label:'Vezi gama adventure'}},'sidebar');
  }else{
    const entries=[
      ['pasul-urdele','Transalpina — Drumul Regelui','Deasupra pădurii, șoseaua urcă spre Pasul Urdele. Alege o zi senină și verifică restricțiile înainte de plecare.','Panorame alpine','routes/transalpina','Șosea de creastă'],
      ['lacul-balea','Transfăgărășan — serpentine spre Bâlea','Pe versantul nordic, virajele se succed până la lac. Accesul pe sectorul înalt depinde de sezon și de vreme.','Serpentine','routes/transfagarasan','Serpentine într-o vale glaciară'],
      ['padis','Munții Apuseni — spre Padiș','Din satele de pe vale urci printre păduri și poieni. Rămâi pe drumurile deschise circulației și explorează platoul pe jos.','Plimbări pe platou','routes/velo-apuseni','Drum între brazi și poieni'],
      ['cazanele-dunarii','Clisura Dunării — Cazanele și golfurile','Între Orșova și Dubova, drumul urmărește golfurile. Păstrează timp pentru o oprire la mal și o privire spre pereții de calcar.','Opriri la mal','editorial/touring-1','Fluviu între versanți calcaroși'],
      ['cheile-bicazului','Cheile Bicazului — Lacul Roșu','Valea se îngustează între pereți de stâncă. Lasă motocicleta într-o parcare și continuă plimbarea pe malul Lacului Roșu.','Chei și lac','routes/cheile-bicazului','Drum într-un defileu']
    ].map(([slug,title,summary,context,file,alt])=>({itemId:stableId(key+':'+slug),reference:relationship('destination',slug)[0],title,summary,context,image:image(file+'.webp',alt)}));
    add('criterii','introduction','De ce să explorezi România pe două roți',{mediaSide:'right',image:photo('touring-0','Popas la apus, deasupra văii'),paragraphs:['În Făgăraș, drumul se strânge în ace de păr. În Clisură, urmează malul Dunării de la un golf la altul. Alege șoselele publice după experiența ta, vreme și echipament. Pe hartă, două etape la fel de lungi pot arăta identic. La ghidon, pot însemna zile foarte diferite.']});
    add('trasee','route-collection','Top 5 trasee adventure în România',{entries,fields:['destination','region'],comparisonTitle:'Comparația traseelor',columns:['destination','region','context']});
    add('harta','collection-map','Harta traseelor',{actionLabel:'Vezi traseele pe hartă',tracks:false},'sidebar');
    add('verificare','checklist','Cum te pregătești pentru traseu',{presentation:'points',items:[
      'Verifică anvelopele, frânele și transmisia.','Consultă prognoza și starea drumului.','Alege protecții potrivite pentru vreme.','Planifică pauzele și alimentarea.','Salvează hărțile offline și ia trusa medicală.'
    ].map(title=>({title})),cta:{label:'Deschide lista de pregătire',reference:relatedArticles(['echipament-tura-trei-zile'])[0]}},'sidebar');
    doc.highlights=[['mountain','Trasee diverse','Creste, chei, maluri','trasee'],['pin','Peisaje unice','Munți, lacuri, păduri','harta'],['layers','Nivel de dificultate','Ce verifici înainte','verificare'],['route','Itinerare și repere','Compară opririle','trasee'],['helmet','Sfaturi de pregătire','Echipament și vreme','echipament']]
      .map(([icon,title,description,anchor])=>({icon,title,description,blockId:stableId(key+':'+anchor)}));
  }
  add('kit','cta',undefined,{title:review?'Build Your Kit':'Build Your Kit — Touring',description:'Configurează echipamentul pentru turele tale de adventure touring.',image:photo('journal-three-day-equipment','Bagaj pregătit pentru o tură moto'),cta:{context:'kit',activity:'adventure',label:'Creează kitul tău'}},'sidebar');
  add('comunitate','cta',undefined,{title:'Ride Together',description:'Descoperă turele comunității și întâlnește alți pasionați de moto.',image:photo('boxer-3','Motocicliști pe un drum de munte'),cta:{context:'ride-together',label:'Intră în Ride Together'}},'sidebar');
  add('echipament','products',review?'Echipament recomandat pentru BMW R 1300 GS':'Echipament recomandat',{carousel:true,items:recommend([
    ['shoei-hornet-adv-06','Cască de touring'],['revit-fjt435','Geacă de tură'],['revit-fgs159','Mănuși moto'],['knmoto-seca-buty-x-adv-brown-0a83b68323e8','Ghete moto'],['knmoto-richa-plecak-paddock-black-os-48b0cdd24bb0','Rucsac pentru opriri']
  ])});
  add('concluzie','conclusion','Concluzie',{paragraphs:[review?'Înainte să alegi pachetele opționale, încearcă versiunea standard pe un drum cunoscut. O întoarcere strânsă, câteva denivelări și o porțiune în bătaia vântului te ajută să decizi ce ai schimba pentru turele tale.':'O zi pe creastă cere alt ritm decât o după-amiază pe malul Dunării. Alege o etapă pe care o poți parcurge în tihnă, verifică accesul și lasă timp pentru o oprire neplanificată.']});
  add('lectura','related','Continuă lectura',{items:relatedArticles(review?['transalpina-legenda','echipament-tura-trei-zile','shoei-hornet-adv-review']:[keys[0],'echipament-tura-trei-zile','transalpina-legenda']).map(reference=>({reference}))});
  return doc;
}
module.exports={keys,build};
