const {technicalReference}=require('./technical-reference.cjs');
const key='marine-seadoo-gtx-review';
const source={label:'Fișă BRP · GTX 2026, America de Nord',url:'https://sea-doo.brp.com/content/dam/global/en/sea-doo/my26/documents/specs-sheets/na/en/SEA-2026-Touring-GTX-Standard-Spec-EN-Page-LR.pdf'};
const reading={
  'marine-vesta-de-probat':['life-vest','Vestă de flotabilitate','Proba la ponton',[
    'Citește eticheta și verifică dacă vesta este destinată utilizării pe un scuter de apă. Compară masa și circumferința toracelui cu intervalul de mărimi al producătorului.',
    'Îmbrac-o peste neopren și închide toate chingile. Cere ajutor pentru a ridica ușor vesta de la umeri. Dacă urcă spre bărbie, reia reglajele sau încearcă altă croială.',
    'Verifică separat echipamentul pasagerului. Înainte de plecare, inspectează cusăturile și cataramele.']],
  'marine-neopren-straturi':['wetsuit','Costum de neopren','Compară croiala în mișcare',[
    'Alege grosimea după temperatura apei și durata probabilă a expunerii. Consultă recomandările producătorului pentru fiecare model, inclusiv pentru panourile mai subțiri din jurul articulațiilor.',
    'Apleacă-te ca la ghidon și întoarce trunchiul. Verifică dacă materialul trage în spatele genunchilor sau formează pliuri la mijloc.',
    'La scuterul de apă verifică protecția părții inferioare a corpului pentru pilot și pasager. Urmează instrucțiunile specifice ambarcațiunii.']],
  'marine-sac-pe-apa':['dry-bag','Sac pentru bagaje','O probă înainte de plecare',[
    'Separă obiectele după frecvența de folosire. Pune documentele și bateria într-o husă interioară. Lasă loc pentru numărul de rulări indicat pe sac.',
    'Înainte să introduci electronicele, încearcă închiderea cu un prosop uscat. Verifică limitele declarate pentru stropire și scufundare.',
    'Ține mijlocul de comunicare accesibil. Asigură bagajul conform manualului, departe de comenzi și de punctul de reîmbarcare.']]
};
const destinations=require('./water-destinations.cjs');
const guide=require('./water-guide.cjs');
async function marineGear(db,photo,relatedArticles,activity='jet-ski'){
  const categories=['veste-salvare','ochelari','manusi','accesorii'];
  const {rows}=await db.pool.query("SELECT slug,id FROM product_categories WHERE is_demo AND slug=ANY($1)",[categories]);
  return {items:[],carousel:true,discovery:categories.map((slug,i)=>({
    reference:{kind:'category',id:rows.find(c=>c.slug===slug).id},
    cta:i===1||i===2?{context:'kit',activity:activity||undefined,label:'Configurează kitul'}:{reference:relatedArticles([Object.keys(reading)[i===3?2:i]])[0],label:'Vezi ghidul'},
    image:photo('editorial/gear-example-'+(i+3),['Vestă de flotabilitate','Ochelari','Mănuși','Sac impermeabil'][i])
  }))};
}
function gtx(db,actor,model,stableId,power,mass){
  return technicalReference(db,actor,model,stableId,{
    code:'GTX-'+power+'-NA-2026',year:2026,slug:'gtx',universe:'marine',label:'GTX '+power+' · Standard · America de Nord',
    specs:{source:source.url,tipMotor:'Rotax 1630 ACE',cilindree:1630,putereHp:power,carena:'ST3, fibră de sticlă',locuri:3,sarcina:273,
      rezervor:70,greutate:mass,massBasis:'uscată',depozitare:98.9,propulsie:'Jet de apă',asistenta:'iTC, iBR, iDF',afisaj:'Digital, 7,6″'}});
}
async function build(db,slug,{block,image,relatedArticles,showroom,relationship},stableId,actor){
  const {rows:[{payload:{title,summary:lead,body}}]}=await db.pool.query("SELECT payload FROM frontend_demo_records WHERE collection='articles' AND source_key=$1",[slug]);
  const photo=(file,alt)=>image(file+'.webp',alt);
  const blocks=[];
  const add=(anchor,type,heading,content,placement)=>blocks.push({...block(anchor,type,heading,content),placement});
  const shared={title,author:'Redacția Adventure Hub',composition:'magazine',primaryUniverse:'marine',universes:[],seasons:['vara'],tags:[],featured:false,sidebar:[],blocks,seoTitle:title,highlights:[]};
  if(slug===destinations.key)return destinations.build(shared,{add,photo,stableId,relationship,relatedArticles,gear:await marineGear(db,photo,relatedArticles,null)});
  if(slug===guide.key){
    const {model}=showroom('sea-doo','gtx','demo-sea-doo-gtx-v1');
    const columns=[];
    for(const [hp,mass] of [[170,352],[230,367],[300,376]]){
      columns.push({title:'Configurație',reference:await gtx(db,actor,model,stableId,hp,mass)});
    }
    return guide.build(shared,{add,photo,stableId,model,columns,relatedArticles,gear:await marineGear(db,photo,relatedArticles)});
  }
  if(slug!==key){
    const [file,alt,heading,paragraphs]=reading[slug];
    const hero=photo('categories/marine-'+file,alt);
    add('alegere','introduction',body[0].title,{paragraphs:[body[0].text],image:photo('disciplines/marine-jet-ski','Tură pe apă')});
    add('proba','rich-text',heading,{paragraphs});
    add('final','conclusion',body[1].title,{paragraphs:[body[1].text]});
    add('kit','cta',undefined,{title:'Build Your Kit — Water & Marine',description:'Pregătește echipamentul de apă.',cta:{context:'kit',activity:'jet-ski',label:'Creează kitul tău'}},'sidebar');
    return {...shared,hero,ogMedia:hero,focal:{x:72,y:42},summary:lead,subtitle:lead,seoDescription:lead,template:'technical-guide',category:'ghid',relationships:[]};
  }
  if(title!=='Test: Sea-Doo GTX 300 — confort, putere și tehnologie')throw Error('Verifică identitatea articolului GTX.');
  const {model}=showroom('sea-doo','gtx','demo-sea-doo-gtx-v1');
  if(!model)throw Error('Lipsește familia GTX.');
  const configuration=await gtx(db,actor,model,stableId,300,376);
  const hero=photo('editorial/gtx-hero','Ilustrație cu pilot și scuter de apă pe fundalul unei coaste împădurite');
  const summary='Un scuter de apă pentru ture lungi, cu motor supraalimentat, șa în două piese și spațiu pentru bagaje. Ce aduce versiunea de 300 hp?';
  const features=rows=>rows.map(([icon,title,description])=>({icon,title,description}));
  const profile=photo('editorial/gtx-profile','Profilul unui scuter de apă de touring, ilustrație');
  add('pe-scurt','introduction','Pe scurt: Sea-Doo GTX 300',{image:profile,paragraphs:['În gama GTX, varianta de 300 hp păstrează platforma de touring și adaugă putere pentru ieșirile sportive. Analizăm echiparea standard din 2026 pentru America de Nord. Pentru două persoane cu bagaje, accesul la depozitare și sarcina admisă contează la fel de mult ca motorul.']});
  add('motor','feature-grid','Motor și performanță',{image:photo('editorial/gtx-engine','Capac de motor Rotax, ilustrație'),items:features([
    ['engine','Rotax 1630 ACE – 300 hp','Motor cu compresor mecanic, intercooler extern și răcire în circuit închis.'],
    ['power','Performanță pe apă','Accelerația electronică iTC oferă moduri Eco și Sport. Adaptează ritmul la valuri și trafic.'],
    ['tools','Întreținere','Verifică admisia înainte de plecare. După apă sărată, urmează procedura de clătire din manual.']
  ])});
  add('confort','feature-grid','Confort, platformă și tehnologie',{image:photo('editorial/gtx-console','Ilustrație a postului de pilotaj cu afișaj digital'),items:features([
    ['waves','Carenă ST3','Platforma lată din spate facilitează accesul la bagajele fixate prin sistemul LinQ.'],
    ['team','Confort în tură','Șaua Ergolock are două piese. Verifică spațiul pasagerului și masa totală cu bagaje.'],
    ['display','Tehnologie la bord','Ecranul standard este digital. Afișajul color de 7,8″ și funcțiile conectate țin de pachetul Tech.']
  ])});
  add('actiune','comparison-cards','În acțiune',{presentation:'overlay',items:[
    {title:'Accelerație și control',icon:'uphill',image:photo('editorial/marine-seadoo-gtx-review','Scuter de apă în viraj'),description:'Păstrează distanța față de alte ambarcațiuni și evită zonele de înot. Verifică restricțiile locale.'},
    {title:'Ture lungi și relaxare',icon:'waves',image:photo('editorial/gtx-sunset','Pilot și pasager la apus, ilustrație'),description:'Planifică alimentarea și întoarcerea. Valurile, încărcarea și ritmul influențează consumul.'}
  ]});
  add('bilant','pros-cons',undefined,{positiveTitle:'Avantaje',negativeTitle:'De luat în calcul',
    advantages:['Motor supraalimentat','Șa în trepte și ghidon reglabil','Depozitare frontală accesibilă','Comenzi iBR pentru frânare și marșarier','Puncte LinQ pentru bagaje'],
    limitations:['Puterea cere experiență și atenție','Verifică remorca pentru masa în mers','Sarcina include pasagerii și bagajele','Afișajul color este opțional','Verifică permisiunile înainte de lansare']});
  add('specificatii','vehicle-specifications','Specificații – Sea-Doo GTX 300',{reference:configuration,source,
    fields:['tipMotor','putereHp','carena','locuri','sarcina','rezervor','greutate','depozitare','propulsie','asistenta','afisaj'],
    highlights:['putereHp','carena','afisaj','locuri','depozitare']},'sidebar');
  add('evaluare','feature-grid','Evaluare editorială',{assessment:'criterii pentru probă',items:features([
    ['power','Putere','Dozarea accelerației'],['team','Confort','Spațiul pentru pasager'],['waves','Stabilitate','Echilibrul la îmbarcare'],['display','Tehnologie','Lizibilitatea în soare'],['bag','Versatilitate','Accesul la bagaje']
  ])},'sidebar');
  add('model','cta',undefined,{title:'Descoperă Sea-Doo GTX 300',description:'Vezi familia GTX și solicită detalii despre versiuni.',image:profile,cta:{reference:model,label:'Vezi modelul'}},'sidebar');
  add('kit','cta',undefined,{title:'Build Your Kit — Water & Marine',image:photo('editorial/gear-example-8','Sac pentru bagaje'),description:'Pregătește vesta, neoprenul și accesoriile pentru apă.',cta:{context:'kit',activity:'jet-ski',label:'Creează kitul tău'}},'sidebar');
  add('comunitate','cta',undefined,{title:'Ride Together',description:'Descoperă comunitatea Water & Marine și ieșirile pe apă.',image:photo('editorial/marine-jet-ski-selection-guide','Rider pe apă la apus'),cta:{context:'ride-together',label:'Intră în Ride Together'}},'sidebar');
  add('echipament','products','Echipament recomandat pentru Water & Marine',await marineGear(db,photo,relatedArticles));
  add('verdict','conclusion','Verdict',{banner:true,paragraphs:['GTX 300 combină un motor puternic cu o platformă de touring. Pentru ture în doi, probează șaua cu pasagerul și compară echipările în funcție de bagaje, experiență și apele pe care ai voie să navighezi.']});
  add('lectura','related','Continuă lectura',{items:relatedArticles(Object.keys(reading)).map(reference=>({reference}))});
  return {...shared,titleBreaks:[5,8],hero,ogMedia:hero,tags:['Test și prezentare'],summary,subtitle:summary,focal:{x:77,y:4,desktopWidth:72},seoDescription:summary,template:'vehicle-review',category:'review',relationships:[model,configuration]};
}
module.exports={keys:[...Object.keys(reading),key,guide.key,destinations.key],build};
