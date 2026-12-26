const key='velo-trasee-romania';
async function build(db,{block,image,relationship,relatedArticles},stableId){
  const title='Top 5 trasee de bicicletă din România';
  const summary='Cinci idei de tură, de la șoselele de creastă la malul Dunării. Alege o zonă pentru MTB, gravel sau cicloturism și pregătește etapa după teren și experiență.';
  const hero=image('editorial/cycling-ridge.webp','Doi cicliști pe o culme de munte, în lumina serii');
  const blocks=[];
  const add=(anchor,type,heading,content,placement)=>blocks.push({...block(anchor,type,heading,content),placement});
  const features=rows=>rows.map(([icon,title,description])=>({icon,title,description}));
  const entries=[
    ['pasul-urdele','Transalpina','Urcarea lungă spre golul alpin cere ritm și rezerve de apă. Verifică accesul și vântul pe creastă înainte să pleci.','Urcări pe asfalt','routes/transalpina','Șosea alpină'],
    ['lacul-balea','Transfăgărășan','Spre Bâlea, serpentinele se văd de departe. Alege punctul de întoarcere după energie, vreme și restricțiile sezoniere.','Serpentine','routes/transfagarasan','Viraje într-o vale glaciară'],
    ['padis','Munții Apuseni','În jurul Padișului poți căuta asfalt sau pietriș. Verifică separat accesul pe poteci și gradul tehnic al porțiunilor MTB.','Explorare gravel','editorial/velo-trasee-romania','Drum de munte între poieni'],
    ['cazanele-dunarii','Clisura Dunării','Drumul urmărește golfurile Dunării. Verifică traficul înainte să alegi etapa, fiindcă șoseaua se îngustează pe alocuri.','Cicloturism','editorial/touring-1','Fluviu între pereți de calcar'],
    ['cheile-bicazului','Cheile Bicazului — Lacul Roșu','Pereții apropiați și curbele reduc vizibilitatea. Alege un interval liniștit și planifică pauza în afara carosabilului.','Tură de șosea','routes/cheile-bicazului','Șosea prin defileu']
  ].map(([slug,title,summary,context,file,alt])=>({itemId:stableId(key+':'+slug),reference:relationship('destination',slug)[0],title,summary,context,image:image(file+'.webp',alt)}));
  add('criterii','introduction','De ce să descoperi România pe bicicletă',{mediaSide:'right',image:image('editorial/velo-alegere-bicicleta.webp','Ciclist pe o potecă de munte'),
    paragraphs:['La viteza bicicletei observi trecerea de la pădure la pajiște și de la umbra cheilor la lumina lacului. Pentru șosea caută o urcare cu trafic redus. Dacă preferi gravel sau MTB, verifică suprafața și accesul pe fiecare segment.']});
  add('trasee','route-collection','Cele 5 trasee recomandate',{compact:true,numbered:true,entries,fields:['destination','region','context'],
    comparisonTitle:'Comparația traseelor',columns:['destination','region','context','distance','gain','difficulty','duration']});
  add('sfaturi','steps','Sfaturi pentru o tură reușită',{presentation:'icons',items:features([
    ['helmet','Echipare corectă','Cască, mănuși și haine pentru coborâre.'],['tools','Verifică bicicleta','Frâne, transmisie, roți și presiune.'],
    ['weather','Urmărește vremea','Verifică prognoza și la altitudine.'],['route','Planifică traseul','Apă, hrană și variante de întoarcere.'],
    ['shield','Ciclism responsabil','Respectă natura și accesul local.']
  ])});
  const slugs=['casti','ochelari','manusi','rucsacuri'];
  const {rows}=await db.pool.query("SELECT id,slug FROM product_categories WHERE is_demo AND slug=ANY($1)",[slugs]);
  add('echipament','products','Echipament recomandat',{carousel:true,items:[],discovery:slugs.map((slug,i)=>({
    reference:{kind:'category',id:rows.find(c=>c.slug===slug).id},image:image(i===3?'products/evoc-trail-pro-16.webp':'editorial/trail-gear-'+i+'.webp',['Cască pentru bicicletă','Ochelari pentru poteci','Mănuși de ciclism','Rucsac pentru ture'][i])
  }))});
  add('concluzie','conclusion','Concluzie',{banner:true,paragraphs:['Între o urcare în Făgăraș și o zi pe malul Dunării, alege drumul care se potrivește bicicletei și experienței tale. Verifică accesul, lasă timp pentru opriri și păstrează energie pentru întoarcere.']});
  add('harta','collection-map','Harta traseelor',{relief:true,tracks:false,actionLabel:'Vezi traseele pe hartă'},'sidebar');
  add('verificare','checklist','Cum te pregătești pentru traseu',{presentation:'points',items:[
    'Verifică frânele, transmisia și roțile.','Consultă prognoza și starea drumului.','Alege protecțiile potrivite terenului.','Planifică opririle pentru apă și hrană.','Ia un kit de pană potrivit anvelopelor.','Salvează ruta de întoarcere offline.'
  ].map(title=>({title})),cta:{label:'Ghid pentru alegerea bicicletei',reference:relatedArticles(['velo-alegere-bicicleta'])[0]}},'sidebar');
  add('kit','cta',undefined,{title:'Build Your Kit — Cycling',image:image('editorial/cycling-6.webp','Rucsac și cască pentru tură'),description:'Alege echipamentul de ciclism, de la protecții la bagaje și accesorii.',cta:{context:'kit',label:'Creează kitul tău'}},'sidebar');
  add('comunitate','cta',undefined,{title:'Ride Together',image:image('editorial/cycling-7.webp','Cicliști pe potecă'),description:'Descoperă ieșiri cu bicicleta și întâlnește oameni care pedalează în ritmul tău.',cta:{context:'ride-together',label:'Intră în Ride Together'}},'sidebar');
  add('lectura','related','Continuă lectura',{items:relatedArticles(['velo-trek-fuel-ex','velo-alegere-bicicleta','ghid-mtb']).map(reference=>({reference}))});
  return {title,summary,subtitle:summary,hero,ogMedia:hero,seoTitle:title,seoDescription:summary,focal:{x:80,y:52},author:'Redacția Adventure Hub',
    composition:'magazine',template:'route-collection-guide',primaryUniverse:'velo',universes:[],seasons:['primavara','vara','toamna'],tags:[],category:'trasee',
    featured:false,blocks,sidebar:[],relationships:[],highlights:features([['mountain','5 trasee memorabile','Munți, defilee, lacuri'],['pin','Terenuri variate','Asfalt, pietriș, poteci'],['layers','Niveluri diferite','Alege după experiență'],['route','Date utile','Repere și regiuni'],['helmet','Sfaturi pentru ture','Pregătire și echipament']])};
}
module.exports={key,build};
