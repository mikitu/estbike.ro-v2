const key='atv-romania-offroad-routes';
async function build(db,{block,image,relationship,relatedArticles},stableId){
  const title='Top 5 trasee off-road pentru ATV & SSV în România';
  const summary='De la Parâng la Dunăre, descoperă cinci zone și află cum alegi o tură organizată pentru ATV sau SSV.';
  const hero=image('hero/atv-ssv-hero.webp','Un SSV și un ATV pe teren pietros, între munți');
  const blocks=[];
  const add=(anchor,type,heading,content,placement)=>blocks.push({...block(anchor,type,heading,content),placement});
  const features=rows=>rows.map(([icon,title,description])=>({icon,title,description}));
  const entries=[
    ['pasul-urdele','Transalpina – Pasul Urdele','Creste deschise și serpentine. Pentru o ieșire dincolo de șosea, cere un itinerar autorizat separat.','Panorame alpine','routes/transalpina','Șosea pe creasta muntelui'],
    ['padis','Munții Apuseni – Padiș','Între păduri și poieni, întreabă organizatorul ce segmente sunt permise și unde poate întoarce un SSV.','Peisaj carstic','routes/velo-apuseni','Drum sinuos între dealuri împădurite'],
    ['busteni','Bușteni – Munții Bucegi','Abruptul Bucegilor domină valea. Pentru o primă tură, caută un circuit privat cu instructor și zonă de probă.','Vederi spre abrupt','routes/atv-bucegi','ATV într-o pădure luminată de soare'],
    ['cazanele-dunarii','Clisura Dunării – Cazanele Dunării','Șoseaua urmărește fluviul printre stânci. Verifică unde se termină drumul public și unde începe terenul privat.','Defileul Dunării','editorial/touring-1','Fluviul între pereți de stâncă'],
    ['vatra-dornei','Bucovina – Vatra Dornei','Pajiști și culmi împădurite în jurul depresiunii. Cere ghidului o variantă de întoarcere dacă plouă.','Văi','routes/atv-calimani','Drum de munte la marginea pădurii']
  ].map(([slug,title,summary,context,file,alt])=>({itemId:stableId(key+':'+slug),reference:relationship('destination',slug)[0],title,summary,context,image:image(file+'.webp',alt)}));
  add('criterii','introduction','De ce merită să explorezi România off-road cu ATV & SSV',{
    mediaSide:'right',image:image('community/atv-ssv-experience.webp','Un ATV și un SSV la apus, cu munții în depărtare'),
    paragraphs:['O vale îngustă și un platou alpin cer planuri diferite. Cere organizatorului traseul permis pentru vehiculul tău. Un SSV poate cere mai mult spațiu decât un ATV. Verifică lățimea pasajelor și locurile de oprire.']});
  add('trasee','route-collection','Cele 5 trasee recomandate',{compact:true,numbered:true,entries,
    fields:['destination','region','context','activity'],comparisonTitle:'Comparația traseelor',
    columns:['destination','region','context','activity','distance','maximum','difficulty']});
  add('sfaturi','steps','Sfaturi pentru o tură reușită',{presentation:'icons',items:features([
    ['tools','Pregătește vehiculul','Verifică frânele, direcția și pneurile conform manualului.'],
    ['weather','Urmărește vremea','Verifică prognoza pentru fiecare etapă.'],
    ['map','Planifică traseul','Confirmă accesul, autonomia și opririle.'],
    ['team','Mergi în grup','Stabiliți semnalele și locurile de regrupare.'],
    ['leaf','Respectă natura','Rămâi pe traseul permis și ia deșeurile cu tine.']
  ])});
  const slugs=['casti','ochelari','imbracaminte','trolii'];
  const {rows}=await db.pool.query("SELECT id,slug FROM product_categories WHERE is_demo AND slug=ANY($1)",[slugs]);
  const photos=['products/shop-airoh-aviator-orange','editorial/trail-gear-1','products/klim-dakar-pro','products/warn-vrx-45'];
  add('echipament','products','Echipament recomandat',{carousel:true,items:[],discovery:slugs.map((slug,i)=>({
    reference:{kind:'category',id:rows.find(c=>c.slug===slug).id},image:image(photos[i]+'.webp',['Cască off-road','Ochelari de protecție','Geacă off-road','Troliu pentru vehicul'][i])
  }))});
  add('concluzie','conclusion','Concluzie',{banner:true,paragraphs:['Alege peisajul care te atrage, apoi cere traseul exact, cu puncte de oprire și întoarcere. Confirmă separat accesul pentru ATV sau SSV și adaptează ritmul la experiența grupului.']});
  add('harta','collection-map','Harta traseelor',{relief:true,tracks:false,actionLabel:'Vezi traseele pe hartă'},'sidebar');
  add('verificare','checklist','Cum te pregătești pentru traseu',{presentation:'points',items:[
    'Verifică starea tehnică a vehiculului.','Consultă prognoza și condițiile de teren.','Probează casca, ochelarii și mănușile.',
    'Planifică opririle și alimentarea.','Verifică dacă echipamentul de recuperare se potrivește vehiculului.','Confirmă accesul și acordul proprietarilor.'
  ].map(title=>({title})),cta:{label:'Ghid de echipament pentru off-road',reference:relatedArticles(['echipament-esential-off-road'])[0]}},'sidebar');
  add('kit','cta',undefined,{title:'Build Your Kit — ATV & SSV',image:image('categories/atv-bagaje.webp','Cutie de bagaje pentru ATV'),description:'Pregătește echipamentul pentru o tură off-road, de la protecții la bagaje.',cta:{context:'kit',activity:'off-road',label:'Creează kitul tău'}},'sidebar');
  add('comunitate','cta',undefined,{title:'Ride Together',image:image('routes/atv-tara-lapusului.webp','Grup pe ATV-uri prin pădure'),description:'Descoperă comunitatea ATV & SSV, ieșiri în grup și evenimente.',cta:{context:'ride-together',label:'Intră în Ride Together'}},'sidebar');
  add('lectura','related','Continuă lectura',{items:relatedArticles(['atv-canam-maverick-review','atv-vs-ssv-guide','echipament-esential-off-road']).map(reference=>({reference}))});
  return {title,titleBreaks:[4,8],summary,subtitle:summary,hero,ogMedia:hero,seoTitle:title,seoDescription:summary,focal:{x:76,y:12},author:'Redacția Adventure Hub',
    composition:'magazine',template:'route-collection-guide',primaryUniverse:'atv-ssv',universes:[],seasons:['primavara','vara','toamna'],tags:['Trasee'],category:'trasee',
    featured:false,blocks,sidebar:[],relationships:[],highlights:features([['mountain','5 zone off-road','Munți, păduri și văi'],['vehicle','ATV & SSV','Alegerea vehiculului'],['levels','Niveluri diferite','Ritm și experiență'],['map','Detalii utile','Repere și regiuni'],['helmet','Sfaturi din teren','Echipare și pregătire']])};
}
module.exports={key,build};
