const {commercialWrite}=require('../../dist/modules/audit/commercial-write');
const {contentInput}=require('../../dist/modules/adventure/contracts');
const key='marine-romania-destinations';

// Local destination metadata, independent of collection order. No navigation or launch permissions.
const locations=[
  ['lacul-izvorul-muntelui','Lac de acumulare','https://www.ceahlaupark.ro/rezervatia-acvatica-lacul-izvorul-muntelui/',3260],
  ['lacul-vidraru','Lac de acumulare','https://mmediu.gov.ro/app/webroot/uploads/files/RAPORT%20DE%20MEDIU%20POR%20SM%202021-2027.pdf#page=167',870],
  ['sulina','Deltă','https://permise.ddbra.ro/'],
  ['lacul-snagov','Lac natural','https://arges-vedea.rowater.ro/wp-content/uploads/2021/03/7-PMRI-Arges-Vedea.pdf#page=12'],
  ['lacul-colibita','Lac de acumulare','https://somes-tisa.rowater.ro/wp-content/uploads/2024/07/Sinteza-calitatii-CA-ABAST_2023.pdf#page=119']
];
async function prepare(db,actor,stableId){
  for(const [slug,geographyType,geographySource,surfaceHectares] of locations){
    const {rows:[existing]}=await db.pool.query("SELECT id,is_demo,details FROM adventure_content WHERE kind='destination' AND slug=$1",[slug]);
    if(existing?.details.geographyType)continue;
    if(existing?!existing.is_demo:slug!=='lacul-vidraru')throw Error('Verifică destinația '+slug);
    const id=existing?.id??stableId('destination:'+slug);
    await commercialWrite(db,actor,'adventure.local.destination.metadata',id,async conn=>{
      const metrics={geographyType,geographySource,surfaceHectares};
      if(existing){
        await conn.query(`UPDATE adventure_content SET details=details||$2::jsonb,revision=revision+1,updated_at=now(),updated_by=$3
          WHERE id=$1 AND is_demo AND NOT details?'geographyType'`,[id,metrics,actor]);
        return;
      }
      const doc=contentInput.parse({slug,kind:'destination',title:'Lacul Vidraru',universes:['marine'],
        summary:'În valea Argeșului, versanții împăduriți încadrează lacul de acumulare și barajul arcuit.',
        blocks:[{type:'practical',heading:'Pregătirea vizitei',text:'Verifică starea drumului și anunțurile administratorului înainte de plecare. Pentru o activitate pe apă, confirmă separat accesul cu organizatorul.'}],
        details:{countryCode:'RO',region:'Argeș',position:{latitude:45.383,longitude:24.633},...metrics}});
      await conn.query(`INSERT INTO adventure_content(id,kind,slug,title,summary,blocks,details,publication,is_demo,dataset,created_by,updated_by,published_at)
        VALUES ($1,'destination',$2,$3,$4,$5,$6,'published',true,'adventure-demo-v1',$7,$7,now())`,
        [id,slug,doc.title,doc.summary,JSON.stringify(doc.blocks),doc.details,actor]);
      await conn.query("INSERT INTO adventure_universes(content_id,universe) VALUES($1,'marine')",[id]);
      await conn.query(`INSERT INTO adventure_media(id,content_id,role,reference,alt,provenance,rights,illustrative,created_by)
        VALUES($1,$2,'hero','/assets/editorial/waters-vidraru.webp','Ilustrație cu un baraj între versanți împăduriți','Ilustrație EST BIKE','cleared',true,$3)`,[stableId('hero:'+slug),id,actor]);
    });
  }
}

function build(shared,{add,photo,stableId,relationship,relatedArticles,gear}){
  if(shared.title!=='Top 5 destinații pentru aventuri pe apă în România')throw Error('Verifică titlul colecției.');
  const scene=(file,alt)=>photo('editorial/waters-'+file,alt);
  const hero=scene('hero','Pilot cu vestă pe un jet ski în lumina apusului');
  const summary='Lacuri de munte și canale din Delta Dunării. Descoperă cinci destinații pentru plimbări, fotografie și explorare, de la mal sau cu un ghid local.';
  const features=rows=>rows.map(([icon,title,description])=>({icon,title,description}));
  add('intro','introduction','De ce să explorezi România pe apă?',{mediaSide:'right',image:scene('intro','Caiac între maluri cu stuf, la apus'),
    paragraphs:['De pe apă, pădurile de la munte se văd până la linia crestelor. În Deltă, o cotitură ascunde un întreg canal. Alege locul după peisaj și ritmul dorit, apoi confirmă dacă poți folosi acolo un caiac, o barcă sau un jet ski.']});
  const entries=[
    ['lacul-izvorul-muntelui','Lacul Bicaz (Izvorul Muntelui)','Munții se oglindesc în golfurile lacului. Alege un punct de observație cu vedere spre Ceahlău.','Panorame','bicaz'],
    ['lacul-vidraru','Lacul Vidraru','Urmărește curba barajului și versanții abrupți. Verifică accesul în zonă înainte de plecare.','Peisaje montane','vidraru'],
    ['sulina','Delta Dunării – Sulina','Stuf, păsări și canale la capătul brațului Sulina. Întreabă un ghid local despre itinerarele permise.','Observarea păsărilor','delta'],
    ['lacul-snagov','Lacul Snagov','O insulă cu mănăstire și maluri împădurite aproape de București. Verifică zonele protejate.','Escapade scurte','snagov'],
    ['lacul-colibita','Lacul Colibița','Dimineața, caută reflexiile pădurii pe apă. Verifică vântul și locurile de acces public pe mal.','Fotografie','colibita']
  ].map(([slug,title,summary,context,file])=>({itemId:stableId(key+':'+slug),reference:relationship('destination',slug)[0],title,summary,context,image:scene(file,'Ilustrație de peisaj · '+title)}));
  add('destinatii','route-collection','Cele 5 destinații recomandate',{compact:true,numbered:true,entries,
    fields:['region','surface','context'],columns:['type','region','surface','context'],comparisonTitle:'Comparația destinațiilor'});
  add('sfaturi','steps','Sfaturi pentru o aventură reușită',{presentation:'icons',items:features([
    ['shield','Siguranța pe apă','Alege vesta pentru activitatea ta.'],
    ['weather','Verifică vremea','Consultă vântul și prognoza locală.'],
    ['map','Planifică ruta','Confirmă accesul și opririle.'],
    ['team','Mergi în grup','Stabiliți cum veți comunica.'],
    ['leaf','Respectă natura','Păstrează distanța față de păsări.']
  ])});
  add('echipament','products','Echipament recomandat pentru sporturi nautice',gear);
  add('concluzie','conclusion','Concluzie',{banner:true,paragraphs:['O dimineață pe un lac de munte și o zi între canalele Deltei cer pregătiri diferite. Alege o activitate permisă în zona vizitată și adaptează echipamentul la vreme și la experiența grupului.']});
  add('harta','collection-map','Harta destinațiilor',{tracks:false,relief:true,actionLabel:'Vezi destinațiile pe hartă'},'sidebar');
  const checks=[['stare','Verifică starea ambarcațiunii.'],['vesta','Probează vesta de flotabilitate.'],['meteo','Consultă prognoza meteo.'],['kit','Pregătește accesoriile pentru activitatea aleasă.'],['acces','Confirmă regulile și zonele permise.'],['plan','Planifică opririle și comunicarea.']];
  add('pregatire','preparation',undefined,{title:'Checklist înainte de plecare',compact:true,groups:[{groupId:stableId(key+':grup'),icon:'waves',title:'Înainte de plecare',entries:checks.map(([code,title])=>({itemId:stableId(key+':'+code),title,requirement:'recommended'}))}]},'sidebar');
  add('showroom','cta',undefined,{title:'Explorează gama de jet ski-uri',description:'Descoperă modelele și cere detalii despre configurații.',image:photo('editorial/pwc-showroom','Două scutere de apă'),cta:{label:'Vezi gama',context:'showroom',activity:'jet-ski'}},'sidebar');
  add('kit','cta',undefined,{title:'Build Your Kit — Water & Marine',description:'Alege activitatea și pregătește vesta, protecția și bagajul.',image:photo('editorial/gear-example-8','Rucsac impermeabil'),cta:{context:'kit',label:'Creează kitul tău'}},'sidebar');
  add('comunitate','cta',undefined,{title:'Ride Together',description:'Descoperă comunitatea, ieșiri pe apă și parteneri de aventură.',image:photo('editorial/pwc-group','Grup de piloți pe apă'),cta:{context:'ride-together',label:'Intră în Ride Together'}},'sidebar');
  add('lectura','related','Continuă lectura',{items:relatedArticles(['marine-seadoo-gtx-review','marine-jet-ski-selection-guide','marine-vesta-de-probat']).map(reference=>({reference}))});
  return {...shared,template:'route-collection-guide',category:'trasee',tags:['Destinații pe apă'],seasons:['primavara','vara','toamna'],hero,ogMedia:hero,titleBreaks:[4],focal:{x:81,y:5,desktopWidth:99},summary,subtitle:summary,seoDescription:summary,relationships:[],
    highlights:features([['waves','5 destinații de top','Pe apă, în România'],['compass','Pe apă și pe mal','Idei pentru explorare'],['mountain','Peisaje spectaculoase','Lacuri, râu și deltă'],['map','Informații utile','Acces și pregătire'],['team','Idei de aventură','Relaxare și fotografie']])};
}
module.exports={key,build,prepare};
