const {technicalReference}=require('./technical-reference.cjs');
const key='snow-skidoo-summit-review';
const source={label:'Fișa BRP · 2025, p. 8',url:'https://ski-doo.brp.com/content/dam/global/en/ski-doo/my25/documents/brochure-emea/SKI-MY25-Spec-Book-ENEMEA-LR-ENEMEA_01.pdf#page=8'};

// Keep the unspecific local Standard trims intact. This reference carries neither stock nor an offer.
async function summit(db,actor,model,stableId){
  return technicalReference(db,actor,model,stableId,{
    code:'SUMMIT-ADRENALINE-154-850-EMEA-2025',label:'Adrenaline 154 · EMEA',year:2025,slug:'summit',universe:'snow',specs:{
      source:source.url,tipMotor:'Rotax 850 E-TEC, 2T',cilindree:849,putereHp:165,
      alimentare:'Injecție directă E-TEC',platforma:'REV Gen5',suspensieFata:'RAS 3',suspensieSpate:'tMotion X',
      senila:'PowderMax Light · 154″ × 16″',profilSenila:'2,5″ · FlexEdge',schiuri:'Pilot DS 3',
      greutate:201.9,massBasis:'uscată',rezervor:36
    }
  });
}

const reading={
  'snow-stratificare-iarna':['disciplines/snow-equipment','Echipament de iarnă pe munte','Proba în mișcare',
    'Îmbracă toate piesele pe care vrei să le porți. Așază-te cu brațele întinse ca la ghidon, apoi ridică-te și rotește trunchiul. Dacă geaca se ridică peste talie sau manșeta trage de mănușă, schimbă ordinea straturilor și repetă proba.',
    ['Încearcă bluza de bază și cu protecția pentru spate.','Probează stratul intermediar sub geacă. Verifică dacă poți ridica brațele.','Deschide și închide ventilațiile cu mănușile puse.','Pune stratul pentru opriri într-un compartiment uscat și ușor de deschis.']],
  'snow-ochelari-aburire':['categories/snow-ochelari','Ochelari de iarnă cu lentilă portocalie','Unde apare condensul?',
    'Dacă lentila se aburește întâi la bază, vezi pe unde iese aerul expirat. Compară poziția măștii cu și fără protecția de gât. Dacă problema apare după pauze, verifică dacă buretele s-a umezit sau dacă ai acoperit fantele cu marginea căștii.',
    ['Verifică rama la nas și pe obraji, fără să strângi excesiv cureaua.','Privește în lateral cu casca pusă. Verifică marginile câmpului vizual.','Lasă lentila să se usuce după tură, departe de o sursă directă de căldură.','Consultă instrucțiunile producătorului înainte de a folosi o soluție de curățare.']],
  'snow-rucsac-iarna':['editorial/snow-equipment-guide','Rider cu rucsac pe zăpadă','Proba de la prima oprire',
    'Împarte obiectele după momentul în care ai nevoie de ele. Cu mănușile puse, încearcă să scoți stratul de rezervă fără să așezi restul bagajului pe zăpadă. Dacă trebuie să desfaci tot rucsacul, schimbă ordinea compartimentelor.',
    ['Păstrează un buzunar pentru lucrurile pe care le folosești la fiecare oprire.','Separă ochelarii de rezervă de obiectele rigide.','Rezervă un sac pentru hainele umede.','Verifică accesul la buzunare cu geaca și protecțiile îmbrăcate.']]
};
const keys=[...Object.keys(reading),key];
async function build(db,slug,{block,image,relatedArticles,showroom},stableId,actor){
  const blocks=[];
  const add=(anchor,type,heading,content,placement)=>blocks.push({...block(anchor,type,heading,content),placement});
  const features=rows=>rows.map(([icon,title,description])=>({icon,title,description}));
  const photo=(file,alt)=>image(file+'.webp',alt);
  const shared={author:'Redacția Adventure Hub',composition:'magazine',primaryUniverse:'snow',universes:[],seasons:['iarna'],tags:[],featured:false,sidebar:[],blocks};
  if(slug!==key){
    const {rows:[{payload:{title,summary,body}}]}=await db.pool.query("SELECT payload FROM frontend_demo_records WHERE collection='articles' AND source_key=$1",[slug]);
    const [file,alt,heading,paragraph,checks]=reading[slug];
    const hero=photo(file,alt);
    add('pregatire','introduction',body[0].title,{paragraphs:[body[0].text],image:photo('disciplines/snow-snowmobile','Snowmobil în mișcare')});
    add('proba','rich-text',heading,{paragraphs:[paragraph]});
    add('verificare','checklist','Ce verifici înainte de tură',{presentation:'points',items:checks.map(title=>({title}))});
    add('detalii','conclusion',body[1].title,{paragraphs:[body[1].text]});
    add('kit','cta',undefined,{title:'Build Your Kit — Snow',description:'Alege echipamentul pentru o ieșire de iarnă.',image:photo('categories/snow-rucsacuri','Rucsac de iarnă'),cta:{context:'kit',label:'Creează kitul tău'}},'sidebar');
    return {...shared,title,summary,subtitle:summary,template:'technical-guide',category:'ghid',hero,ogMedia:hero,focal:{x:70,y:42},seoTitle:title,seoDescription:summary,relationships:[],highlights:[]};
  }
  const {model}=showroom('ski-doo','summit','demo-ski-doo-summit-v1');
  if(!model)throw Error('Lipsește modelul Summit din Showroom.');
  const configuration=await summit(db,actor,model,stableId);
  const title='Test: Ski-Doo Summit 850 E-TEC — putere în teren extrem?';
  const summary='Motor aspirat, șenilă lungă și suspensie pentru zăpadă adâncă. Analizăm Summit Adrenaline 154 din 2025.';
  const hero=photo('hero/snow-hero','Rider pe un snowmobil de munte în zăpadă adâncă');
  add('criterii','introduction','Pe scurt: Ski-Doo Summit 850 E-TEC',{image:photo('editorial/snow-skidoo-summit-review','Snowmobil de munte în zăpadă, imagine ilustrativă'),paragraphs:['Pe zăpadă afânată, puterea e doar o parte din ecuație. Contează cât de bine rămâne șenila la suprafață și cât loc ai să te miști pe platformă. Pentru Summit Adrenaline, am ales echiparea de 154 de inci din gama europeană.']});
  add('motor','feature-grid','Motor și performanță',{closeUp:true,image:photo('universes/snow','Carena unui snowmobil în mers'),items:features([
    ['power','Rotax 850 E-TEC','Doi cilindri, doi timpi și injecție directă cu injectoare suplimentare.'],
    ['settings','Livrarea puterii','La probă, urmărește cum dozezi accelerația când se schimbă consistența zăpezii.'],
    ['fuel','Consum și întreținere','Ține cont de efortul motorului în zăpadă grea. Verifică uleiul și cureaua conform manualului.']
  ])});
  add('platforma','feature-grid','Platformă, șasiu și suspensie',{image:photo('disciplines/snow-accessories','Detaliu ilustrativ de șenilă pe zăpadă'),items:features([
    ['layers','Platformă REV Gen5','Carena îngustă lasă spațiu pentru transferul greutății.'],
    ['suspension','Suspensie față RAS 3','Schiurile Pilot DS 3 au ecartament reglabil.'],
    ['settings','Suspensie spate tMotion X','Lucrează împreună cu șenila. Marginile flexibile ajută la înclinarea laterală.']
  ])});
  add('teren','comparison-cards','În teren extrem',{presentation:'overlay',items:[
    {icon:'uphill',title:'Urcări abrupte',description:'Experiența pilotului și stabilitatea zăpezii cântăresc mai mult decât puterea de vârf.',image:photo('disciplines/snow-snowmobile','Snowmobil pe pantă')},
    {icon:'mountain',title:'Zăpadă adâncă (powder)',description:'O șenilă lungă favorizează flotabilitatea. În viraje strânse, contează și efortul de a schimba direcția.',image:photo('routes/snow-rodnei','Snowmobil pe zăpadă afânată')}
  ]});
  add('verificare','pros-cons',undefined,{positiveTitle:'Avantaje',negativeTitle:'De luat în calcul',
    advantages:['Motor aspirat cu injecție directă','Carenă îngustă pentru mișcare laterală','Șenilă lungă pentru zăpadă adâncă','Ecartament reglabil','Monitorizarea curelei de transmisie'],
    limitations:['Echipare specializată pentru munte','Manevrele pe pantă cer experiență','Masa la plecare include și lichidele','Autonomia depinde de teren și ritm','Întreținere specifică unui motor în doi timpi']});
  add('specificatii','vehicle-specifications','Specificații — Summit 850 E-TEC',{reference:configuration,
    fields:['tipMotor','putereHp','alimentare','platforma','suspensieFata','suspensieSpate','schiuri','senila','profilSenila','greutate','rezervor'],
    highlights:['tipMotor','greutate','putereHp','platforma','senila'],source},'sidebar');
  add('evaluare','feature-grid','Evaluare editorială',{assessment:'criterii de probă',items:features([
    ['power','Putere','Dozarea accelerației'],['traction','Agilitate','Schimbări de direcție'],['shield','Control','Transfer de greutate'],['settings','Confort','Poziția în picioare'],['mountain','Versatilitate','Zăpadă variabilă']
  ])},'sidebar');
  add('model','cta',undefined,{title:'Descoperă Ski-Doo Summit 850',description:'Vezi familia Summit și cere detalii despre echipare.',image:photo('universes/snow','Ski-Doo Summit, ilustrația din Showroom'),cta:{label:'Vezi modelul',reference:model}},'sidebar');
  add('kit','cta',undefined,{title:'Build Your Kit — Snow',description:'Configurează echipamentul pentru ture de iarnă.',image:photo('categories/snow-rucsacuri','Rucsac pentru zăpadă'),cta:{label:'Creează kitul tău',context:'kit',activity:'freeride'}},'sidebar');
  add('comunitate','cta',undefined,{title:'Ride Together',description:'Descoperă comunitatea și ieșirile de iarnă.',image:photo('community/snow-experience','Oprire pe creastă la apus'),cta:{label:'Intră în Ride Together',context:'ride-together'}},'sidebar');
  const categories=['casti','ochelari','imbracaminte','manusi'];
  const {rows}=await db.pool.query("SELECT slug,id FROM product_categories WHERE is_demo AND slug=ANY($1)",[categories]);
  add('echipament','products','Echipament recomandat pentru snowmobile',{carousel:true,items:[],discovery:categories.map((slug,i)=>({
    reference:{kind:'category',id:rows.find(c=>c.slug===slug).id},image:photo(['products/airoh-aviator-3-snow','editorial/trail-gear-1','products/klim-ripsa-jacket','categories/snow-manusi'][i],
      ['Cască de iarnă','Ochelari de protecție','Geacă de iarnă','Mănuși de iarnă'][i])
  }))});
  add('verdict','conclusion','Verdict',{banner:true,paragraphs:['Summit Adrenaline 154 merită luat în calcul dacă ieșirile tale au loc mai ales în zăpadă adâncă. Compară efortul în viraje și poziția pe platformă înainte să alegi lungimea șenilei.']});
  add('lectura','related','Continuă lectura',{items:relatedArticles(Object.keys(reading)).map(reference=>({reference}))});
  return {...shared,title,titleBreaks:[2,6],summary,subtitle:summary,template:'vehicle-review',category:'review',hero,ogMedia:hero,focal:{x:78,y:9},
    seoTitle:title,seoDescription:summary,relationships:[model,configuration],highlights:[]};
}
module.exports={keys,build};
