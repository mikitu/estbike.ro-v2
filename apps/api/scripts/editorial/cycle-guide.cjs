const key='velo-alegere-bicicleta';
async function build({block,image,relatedArticles,showroom}){
  const title='Cum îți alegi bicicleta potrivită: MTB, gravel, road sau e-bike?';
  const summary='Pornește de la drumurile pe care le faci cel mai des. Compară poziția, anvelopele și efortul la pedalare, apoi alege echiparea care se potrivește turelor și bugetului tău.';
  const hero=image('editorial/cycling-group.webp','Trei cicliști la un popas deasupra văii');
  const blocks=[];
  const add=(anchor,type,heading,content,placement)=>blocks.push({...block(anchor,type,heading,content),placement});
  const {model}=showroom('trek','fuel-ex-8','demo-trek-fuel-ex-8-v1');
  if(!model)throw Error('Modelul MTB lipsește din registru.');
  const [guide]=relatedArticles(['ghid-mtb']);
  const photo=(n,alt)=>image('editorial/cycling-'+n+'.webp',alt);
  add('criterii','introduction','De unde începi',{mediaSide:'right',image:image('editorial/velo-alegere-bicicleta.webp','Ciclist pe un drum de munte la apus'),
    paragraphs:['Gândește-te la ultimele trei ieșiri. Ai ocolit o potecă din cauza pietrelor sau ți-a fost greu să ții ritmul pe asfalt? Terenul, distanța și poziția în care te simți bine îți restrâng opțiunile. Asistența electrică se poate adăuga mai multor tipuri de biciclete, inclusiv unui MTB.']});
  const columns=[['terrain','Teren principal'],['comfort','Confort'],['speed','Viteză'],['versatility','Versatilitate'],['effort','Efort'],['cost','Buget']].map(([key,title])=>({key,title}));
  const levels={low:'Redus',medium:'Moderat',high:'Ridicat',variable:'Variabil'};
  const items=[
    ['MTB','Mountain Bike','mountain','mtb','Pentru poteci cu rădăcini și pietre, unde ai nevoie de aderență și control.',['Trasee off-road','Coborâri tehnice','Anvelope late'],'dacă alegi poteci și coborâri tehnice.',['Poteci, munte','high','low','medium','Mediu–ridicat','Suspensie']],
    ['Gravel','Bicicletă gravel','route','gravel','Leagă asfaltul de drumuri de pietriș și lasă loc pentru bagaje.',['Asfalt și pietriș','Ture lungi','Bikepacking'],'dacă ieși des de pe asfalt.',['Asfalt și pietriș','medium','medium','high','Moderat','Bagaje']],
    ['Road','Bicicletă de șosea','flag','road','Pentru pedalat eficient pe asfalt, în ritm sportiv sau de anduranță.',['Antrenament','Ture pe șosea','Poziție sportivă'],'dacă vrei să ții ritmul pe șosea.',['Asfalt','medium','high','low','După ritm','Transmisie']],
    ['E-bike','Bicicletă electrică','power','e-bike','Motorul te ajută când pedalezi. Alege tipul de cadru după traseu.',['Asistență la urcare','Navetă sau ture','Inclusiv e-MTB'],'dacă vrei sprijin la urcare sau la navetă.',['După categorie','variable','variable','variable','Asistat','Baterie']]
  ].map(([subtitle,title,icon,activity,description,features,summary,values],i)=>({
    title,subtitle,icon,description,features,summary,image:i===0?photo(1,'Ciclist pe potecă'):image('disciplines/velo-'+activity+'.webp',title),
    exampleImage:i===0?image('products/trek-fuel-ex-8-hd.webp','Trek Fuel EX 8'):photo(i===3?'electric':activity,title),
    model:i===0?model:undefined,cta:{label:'Vezi biciclete '+subtitle,context:'showroom',activity},
    criteria:values.map((value,index)=>({key:columns[index].key,label:levels[value]??value,level:levels[value]?value:undefined}))
  }));
  add('tipuri','comparison-cards','Cele 4 tipuri de biciclete — pe scurt',{presentation:'guide',items});
  add('comparatie','comparison-table','Comparație rapidă',{fromCards:true,rowHeading:'Tip bicicletă',columns,rows:[],
    notes:'Comparație orientativă pentru o tură mixtă, cu viteză apreciată pe asfalt. Barele arată niveluri relative. Bugetul indică piesele de luat în calcul. Poziția, terenul și echiparea schimbă rezultatul.'});
  add('verificare','steps','Ghid rapid: în 5 pași',{presentation:'arrows',items:[
    ['target','Scopul','Sport, explorare, navetă sau relaxare?'],['mountain','Terenul','Asfalt, pietriș, poteci sau trasee mixte?'],['team','Experiența','Ce poziție poți menține o tură întreagă?'],['settings','Echiparea','Compară frânele, transmisia și suspensia.'],['coins','Bugetul','Include echipamentul, reviziile și accesoriile.']
  ].map(([icon,title,description])=>({icon,title,description}))});
  add('modele','products','Exemple de modele recomandate',{fromCards:true,items:[],carousel:true});
  add('concluzie','conclusion','Concluzie',{banner:true,paragraphs:['Probează două biciclete pe un drum cunoscut. Urmărește cum ajungi la frâne, cât de ușor urci și cum te simți după câteva viraje. Alege bicicleta pe care ai lua-o mâine la drum.']});
  add('pe-scurt','feature-grid','Pe scurt: ce ți se potrivește?',{items:[],fromCards:true},'sidebar');
  add('compara','cta',undefined,{title:'Compară modelele',image:photo(4,'Furcă și cadru de bicicletă'),description:'Alege până la trei biciclete cu butonul Compară din Showroom.',cta:{label:'Compară bicicletele',context:'showroom'}},'sidebar');
  add('kit','cta',undefined,{title:'Build Your Kit',image:photo(6,'Rucsac pentru tură'),description:'Configurează echipamentul potrivit stilului tău de mers.',cta:{label:'Creează kitul tău',context:'kit'}},'sidebar');
  add('comunitate','cta',undefined,{title:'Ride Together',image:photo(7,'Grup de cicliști în munți'),description:'Descoperă ture și oameni cu aceeași pasiune pentru ciclism.',cta:{label:'Intră în Ride Together',context:'ride-together'}},'sidebar');
  add('lectura','related','Continuă lectura',{items:relatedArticles(['velo-trek-fuel-ex','velo-trasee-romania','ghid-mtb']).map(reference=>({reference}))});
  return {title,summary,subtitle:summary,author:'Redacția Adventure Hub',template:'buying-guide',composition:'magazine',category:'ghid',primaryUniverse:'velo',
    universes:[],seasons:['primavara','vara','toamna'],tags:[],featured:false,hero,ogMedia:hero,focal:{x:79,y:26},seoTitle:title,seoDescription:summary,relationships:[model,guide],sidebar:[],blocks,
    highlights:[['mountain','4 tipuri principale','MTB, gravel, road, e-bike'],['pin','Alege după teren','Oraș, șosea, gravel, munte'],['engine','Stilul tău de rulare','Sport, explorare, navetă'],['layers','Echipare și buget','Ce merită comparat'],['bike','Recomandări','Modele și utilizări']].map(([icon,title,description])=>({icon,title,description}))};
}
module.exports={key,build};
