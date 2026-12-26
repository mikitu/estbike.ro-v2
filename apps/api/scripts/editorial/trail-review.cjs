const key='velo-trek-fuel-ex';
async function build(db,{block,image,relatedArticles,showroom}){
  const {model,configuration}=showroom('trek','fuel-ex-8','demo-trek-fuel-ex-8-v1');
  if(!model||!configuration)throw Error('Verifică modelul și configurația din Showroom.');
  const {rows}=await db.pool.query("SELECT slug,id FROM product_categories WHERE is_demo AND slug=ANY($1)",[['casti','ochelari','manusi','protectie']]);
  const title='Test: Trek Fuel EX 8 — versatilitate fără compromisuri';
  const summary='O bicicletă de trail pentru zilele în care urci pe cont propriu și cobori pe poteci tehnice. Cum alegi cadrul, reglezi suspensia și compari echipările.';
  const photo=(n,alt)=>image('editorial/cycling-'+n+'.webp',alt);
  const hero=image('editorial/trail-descent.webp','Ciclist în tricou roșu pe o coborâre de munte');
  const blocks=[];
  const add=(anchor,type,heading,content,placement)=>blocks.push({...block(anchor,type,heading,content),placement});
  const features=rows=>rows.map(([icon,title,description])=>({icon,title,description}));
  add('criterii','introduction','Pe scurt: Trek Fuel EX 8',{image:photo(0,'Bicicletă de trail la apus'),paragraphs:['O tură de trail începe adesea cu o oră de urcare pentru câteva minute de coborâre. Fuel EX 8 se adresează celor care vor să se bucure de ambele. La probă, caută o poziție din care poți pedala așezat, dar ai și loc să te miști când poteca se înclină.']});
  add('constructie','feature-grid','Cadru, suspensie și construcție',{image:photo(5,'Detaliu ilustrativ al amortizorului spate'),items:features([
    ['layers','Cadru','În configurația analizată, cadrul este din aluminiu.'],
    ['suspension','Suspensie','Reglează furca și amortizorul cu echipamentul de tură pe tine.'],
    ['size','Geometrie','Compară poziția la ghidon pe două mărimi apropiate.']
  ])});
  add('teren','comparison-cards','În urcare și în coborâre',{presentation:'overlay',items:[
    {icon:'uphill',title:'În urcare',description:'Pe rădăcini, caută o cadență constantă și urmărește cât de bine păstrează roata spate contactul cu solul.',image:photo(1,'Ciclist la urcare prin pădure')},
    {icon:'downhill',title:'În coborâre',description:'Într-un viraj denivelat, observă cât spațiu ai între șa și corp când schimbi direcția.',image:photo(2,'Ciclist într-un viraj pe potecă')}
  ]});
  add('geometrie','feature-grid','Geometrie și componente',{image:image('editorial/frame-geometry.svg','Reach și stack indică distanțele pe orizontală și pe verticală de la pedalier la partea de sus a tubului de direcție.'),items:features([
    ['settings','Componente','Compară raportul cel mai scurt și cursa manetelor de frână.'],
    ['wheel','Roți și anvelope','Verifică profilul și spațiul liber în cadru.'],
    ['ruler','Geometrie','Reach arată lungimea utilă în picioare, stack înălțimea părții frontale.'],
    ['tools','Compatibilitate','Pentru o tijă telescopică, verifică diametrul și adâncimea de inserție.']
  ])});
  add('verificare','pros-cons',undefined,{positiveTitle:'Avantaje',negativeTitle:'De luat în calcul',
    advantages:['Suspensie pe ambele roți','Reglaje pentru greutatea riderului','Poziție de trail pentru ture variate','Posibilitatea de a adapta anvelopele'],
    limitations:['Pentru XC pur, compară și un hardtail','Buget pentru revizia amortizorului','Echiparea diferă între generații','Mărimea se confirmă la probă']});
  add('echipament','products','Echipament recomandat pentru trail',{carousel:true,items:[],discovery:['casti','ochelari','manusi','protectie'].map((slug,i)=>({
    reference:{kind:'category',id:rows.find(c=>c.slug===slug).id},image:image('editorial/trail-gear-'+i+'.webp',['Cască de trail','Ochelari MTB','Mănuși de ciclism','Genunchiere'][i])
  }))});
  add('verdict','conclusion','Verdict',{banner:true,paragraphs:['Fuel EX 8 merită o probă dacă urci la pedale și cauți control pe coborâri cu rădăcini și pietre. Înainte să alegi echiparea, verifică poziția pe cadru și cât de ușor te poți mișca deasupra bicicletei.']});
  add('specificatii','vehicle-specifications','Specificații — Trek Fuel EX 8',{reference:configuration,fields:['cadru','marimeCadru','suspensie','roti','asistenta']},'sidebar');
  add('evaluare','feature-grid','Evaluare editorială',{assessment:'repere la probă',items:features([
    ['mountain','Urcare','Tracțiune'],['target','Control','Viraje strânse'],['suspension','Confort','Rădăcini'],['settings','Componente','Reglaje'],['coins','Buget','Costul reviziilor']
  ])},'sidebar');
  add('model','cta',undefined,{title:'Descoperă Trek Fuel EX 8',description:'Vezi detaliile și configurația din magazin.',image:image('products/trek-fuel-ex-8-hd.webp','Trek Fuel EX 8'),cta:{label:'Vezi modelul',reference:model}},'sidebar');
  add('kit','cta',undefined,{title:'Build Your Kit',description:'Configurează echipamentul pentru trail și ture montane.',image:photo(6,'Rucsac și cască pentru MTB'),cta:{label:'Creează kitul tău',context:'kit',activity:'mtb'}},'sidebar');
  add('comunitate','cta',undefined,{title:'Ride Together',description:'Descoperă ieșirile comunității și alți pasionați de ciclism.',image:photo(7,'Grup de cicliști pe potecă'),cta:{label:'Intră în Ride Together',context:'ride-together'}},'sidebar');
  add('lectura','related','Continuă lectura',{items:relatedArticles(['ghid-mtb','velo-trasee-romania','velo-alegere-bicicleta']).map(reference=>({reference}))});
  return {title,summary,subtitle:summary,author:'Redacția Adventure Hub',template:'vehicle-review',composition:'magazine',category:'review',
    primaryUniverse:'velo',universes:[],seasons:['primavara','vara','toamna'],tags:[],featured:false,hero,ogMedia:hero,focal:{x:76,y:12},
    seoTitle:title,seoDescription:summary,relationships:[model,configuration],sidebar:[],blocks,highlights:features([
      ['mountain','Trail versatil','Urcare și coborâre'],['suspension','Full suspension','Control și tracțiune'],['layers','Cadru','Poziție și geometrie'],
      ['settings','Componente','Reglaje pentru teren'],['bike','Pentru rideri activi','Poteci și ture lungi']
    ])};
}
module.exports={key,build};
