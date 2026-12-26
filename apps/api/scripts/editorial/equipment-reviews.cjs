// Local authoring inputs. Attribute and photo identities are resolved before schema validation.
const helmet = 'shoei-hornet-adv-review';
const footwear = 'ghete-galed-adventure-gtx';
const definitions = [[helmet,'review-casca'],[footwear,footwear]];
const manufacturer = {label:'Catalogul SHOEI Europe · p. 54',url:'https://www.shoei-europe.com/shop/media/pdf/df/a5/24/Shoei_Katalog_2026.pdf#page=54'};

async function buildReview(db,key,tools) {
  const {image,block,recommend,relatedArticles} = tools;
  const source = definitions.find(([slug])=>key===slug)[1];
  const {rows:[legacy]} = await db.pool.query(`SELECT d.canonical_id,d.payload,c.id AS category_id FROM frontend_demo_records d
    JOIN product_categories c ON c.slug=d.payload->>'equipmentCategory'
    WHERE d.collection='articles' AND d.source_key=$1`,[source]);
  if (!legacy) throw new Error('Lipsește sursa editorială locală '+source);
  const {title,seasons,universes} = legacy.payload;
  const category = {kind:'category',id:legacy.category_id};
  const doc = {title,seoTitle:title,template:'equipment-review',category:'review',author:'Redacția EST BIKE Adventure',
    primaryUniverse:universes[0],universes:[],seasons,featured:true,relationships:[category],sidebar:[],highlights:[],blocks:[]};
  const add = (anchor,type,heading,content,placement) => {
    const entry = block(anchor,type,heading,content);
    if (placement) entry.placement=placement;
    doc.blocks.push(entry);
    return entry;
  };
  function overview(heading,paragraph,criteria) {
    add('evaluare','introduction',heading,{paragraphs:[paragraph]});
    add('criterii','feature-grid',undefined,{assessment:'criterii de probă',items:criteria.map(([title,description,icon])=>({title,description,icon}))},'side');
  }
  const split = (anchor,heading,paragraph,media)=>add(anchor,'rich-text',heading,{paragraphs:[paragraph],mediaSide:'left',ratio:'5 / 2',...media});
  const productRow = (opts,alternatives)=>add('comparatie','products','Alternative pentru touring',{
    category,items:recommend(alternatives),featuredHeading:'Produsul analizat',...opts,
  },'wide');
  const finish = (text,slugs)=> {
    add('verdict','conclusion','Verdict',{paragraphs:[text],image:image('hero/moto-apus.webp','Lumina apusului peste munți')},'wide');
    add('lectura','related','Continuă lectura',{items:relatedArticles(slugs).map(reference=>({reference}))});
    doc.seoDescription=doc.summary;
  };
  if (key===helmet) {
    const {rows:[model]}=await db.pool.query(`SELECT p.id,p.presentation->'media' AS photos,
      (SELECT jsonb_object_agg(a.name,s.attribute_id) FROM product_specifications s JOIN product_attribute_definitions a ON a.id=s.attribute_id
       WHERE s.product_id=p.id AND s.visible_on_website) AS fields
      FROM products p WHERE p.slug='shoei-hornet-adv-06' AND p.category_id=$1 AND p.is_demo`,[category.id]);
    const reviewed={kind:'product',id:model.id};
    const photo = (colour,focusY)=>({photoId:model.photos.find(item=>item.colours.includes(colour)).src.split('/')[1],focusY});
    doc.tags=['Căști','Analiză documentară'];
    doc.hero=image('editorial/helmet-sunset.webp','Cască adventure cu munții reflectați în vizieră');
    doc.focal={x:85,y:32};
    doc.summary='Cum alegi o cască pentru asfalt și drumuri de pietriș? Analizăm versiunea europeană Hornet ADV 06 pe baza documentației SHOEI. Testul fizic rămâne neconfirmat.';
    doc.subtitle='Ce oferă Hornet ADV 06 pentru ture pe asfalt și pietriș? O analiză a fișei europene SHOEI, înainte de proba în mers.';
    overview('Ce merită evaluat','Pe asfalt, cozorocul intră în curentul de aer de deasupra parbrizului. Pe pietriș, te interesează cât vezi în fața roții când te ridici pe scărițe. Ia la probă mănușile și ochelarii pe care îi porți în tură.',[
      ['Potrivire','Frunte și obraji','helmet'],['Ventilație','Acces la comenzi','settings'],['Vizibilitate','Privire laterală','compass'],['Cozoroc','Poziție la ghidon','shield'],['Confort','Puncte de presiune','layers']]);
    split('constructie','Construcție și materiale','SHOEI combină o calotă din straturi de fibre cu o căptușeală EPS de densități diferite. La probă, fixează cureaua prin ambele inele, conform manualului. Vezi dacă poți repeta gestul fără să prinzi marginea cagulei.',photo('Invigorate TC-1',18));
    split('ventilatie','Ventilație','Prizele sunt amplasate la bărbie, pe frunte și în partea de sus a căștii. Aerul iese prin spate. Încearcă reglajele cu mănuși groase. Cât aer ajunge la tine în spatele parbrizului, la viteza unei urcări lente, rămâne de verificat în mers.',photo('Negru mat',8));
    split('viziera','Vizieră și câmp vizual','Ridică viziera cu o singură mână și urmărește unde se oprește marginea ei. Cu viziera închisă, întoarce capul ca atunci când verifici unghiul mort. Pentru o lentilă antiaburire, verifică în catalog codul exact al vizierei înainte de comandă.',photo('Alb',48));
    split('confort','Confort în utilizare','Păstrează casca pe cap câteva minute. Observă dacă presiunea se concentrează la tâmple sau dacă brațele ochelarilor apasă în spatele urechilor. Pernele de obraz și zona centrală se pot scoate pentru spălare. Zgomotul și oboseala după o zi de drum rămân întrebări deschise.',photo('Invigorate TC-10',78));
    add('bilant','pros-cons','Avantaje și limite',{positiveTitle:'Dotări documentate',negativeTitle:'De verificat la probă',
      advantages:['Interior demontabil pentru întreținere','Vizieră cu sistem Pinlock','Prize de aer în trei zone'],limitations:['Accesul la comenzi cu mănuși','Efectul cozorocului la vânt lateral','Presiunea pe frunte după o purtare mai lungă']});
    add('specificatii','product-specifications','Specificații tehnice',{reference:reviewed,source:manufacturer,fields:[
      ['Tip','helmet'],['Greutate (mărimea M)','load','Greutate · M'],['Închidere','settings'],['Ventilație','compass'],['Omologare','shield'],
      ['Calotă'],['Căptușeală EPS'],['Vizieră'],['Interior'],['Dimensiuni calotă'],
    ].map(([name,icon,label])=>({attributeId:model.fields[name],icon,label}))},'sidebar');
    add('galerie','gallery','Galerie foto',{items:[],photos:['Alb','Invigorate TC-1','Negru mat','Invigorate TC-4'].map(colour=>({photoId:photo(colour).photoId}))},'sidebar');
    productRow({reviewed,actionLabel:'Vezi produsul în catalog'},[
      ['shoei-gt-air-3','Integrală sport-touring pentru comparația pe asfalt.'],
      ['shoei-neotec-3','Modulară pentru cei care preferă bărbia rabatabilă.']]);
    finish('Hornet ADV 06 merită probată dacă alternezi asfaltul cu pietrișul și vrei o cască cu vizieră și cozoroc. Înainte să alegi, verifică poziția cozorocului în câmpul vizual și potrivirea cu ochelarii. Documentația nu poate prezice cât de silențioasă va fi pe motocicleta ta.',
      ['transalpina-legenda','echipament-esential-off-road','traseu-montan']);
  } else {
    doc.tags=['Încălțăminte','Model ilustrativ'];
    doc.hero=image('editorial/adventure-boots-sunset.webp','Ilustrație cu ghete adventure pe stâncă, la apus');
    doc.focal={x:80,y:52};
    doc.summary='Cum alegi ghetele pentru o zi în șa și opriri pe jos? Folosim un model ilustrativ pentru a arăta ce merită verificat înainte de o tură lungă.';
    doc.subtitle=doc.summary;
    const details=['Cusături și prinderea șiretului','Picături de apă pe vârful ghetei','Marginea interioară a ghetei','Profilul tălpii'].map((alt,i)=>image('editorial/adventure-boots-detail-'+i+'.webp',alt));
    overview('Ce observi la probă','Probează ambele ghete cu șosetele de tură. Ridică-te pe vârfuri, apoi așază călcâiele pe podea. Simți că piciorul alunecă în față? Repetă mișcarea după ce reglezi închiderea și compară cele două picioare.',[
      ['Confort','Spațiu la degete','layers'],['Susținere','Călcâi și gleznă','shield'],['Ploaie','Documentație','leaf'],['Aderență','Profilul tălpii','mountain'],['Touring','Acces la comenzi','settings']]);
    const parts=[
      ['constructie','Construcție și materiale','Îndoaie ușor glezna și urmărește unde se formează pliul deasupra degetelor. O cusătură sau o margine rigidă în acel punct se poate simți la fiecare pas. Compară eticheta cu fișa producătorului pentru a identifica materialele și modul de întreținere.',details[0],'Construcție','Cusături și pliuri','layers'],
      ['ploaie','Impermeabilitate și respirabilitate','Literele GTX din numele ilustrativ nu confirmă existența unei membrane. Caută în fișa modelului real până unde urcă bariera împotriva apei. Probează și pantalonii de ploaie peste ghete. Când îndoi genunchiul, tivul mai acoperă marginea de sus?',details[1],'Ploaie','Membrană și tiv','leaf'],
      ['protectie','Protecție și siguranță','Localizează pe picior zonele care acoperă glezna, călcâiul și vârful. Verifică dacă rămân la locul lor după câțiva pași. Cere declarația de conformitate pentru codul exact al modelului. O fotografie nu poate confirma certificarea sau nivelul de protecție.',image('editorial/journal-adventure-boots.webp','Exemplu de ghete cu vârf acoperit'),'Protecție','Marcaje și fixare','shield'],
      ['confort','Confort în ture lungi','Închide ghetele peste șosetele obișnuite și fă câțiva pași pe o treaptă. Verifică dacă marginea apasă pe gambă. Pe motocicleta staționată, cu motorul oprit și motocicleta stabilă, urmărește dacă poți trece vârful pe sub schimbător fără să ridici tot piciorul.',details[2],'Confort','Poziție pe scărițe','settings'],
      ['talpa','Aderență și talpă','Privește unde se așază scărița între crampoane. Profilul care te ajută să te sprijini când stai în picioare poate schimba și felul în care muți talpa spre pedală. Din adâncimea desenului nu poți deduce aderența pe asfalt ud.',details[3],'Talpă','Profil și mobilitate','mountain'],
    ];
    for (const [anchor,heading,paragraph,asset,title,description,icon] of parts) {
      const entry=split(anchor,heading,paragraph,{image:asset});
      doc.highlights.push({blockId:entry.id,title,description,icon});
    }
    add('bilant','pros-cons','Repere pentru alegere',{positiveTitle:'Ce poți verifica la probă',negativeTitle:'Ce rămâne de confirmat',
      advantages:['Călcâiul rămâne fix când faci un pas','Vârful încape sub schimbător','Închiderea se reglează și cu mănuși'],limitations:['Comportamentul la ploaie prelungită','Confortul după mai multe ore','Aderența pe suprafețe ude']});
    add('documente','checklist','Ce cauți în fișa tehnică',{items:['Codul modelului și mărimea','Materiale și întreținere','Membrana declarată','Marcajele de protecție','Tipul tălpii și al închiderii'].map(title=>({title}))},'sidebar');
    add('galerie','gallery','Galerie ilustrativă',{items:details},'sidebar');
    productRow({featuredHeading:'Încălțăminte moto',actionLabel:'Descoperă ghetele adventure'},[
      ['knmoto-seca-buty-x-adv-brown-0a83b68323e8','Compară zona gleznei și profilul tălpii.'],
      ['knmoto-seca-buty-tour-tech-evo-black-2223dc416996','Verifică forma vârfului și mărimile pentru touring.']]);
    finish('Pentru o tură care combină ore în șa cu opriri pe jos, probează aceeași pereche în ambele poziții. Dacă alegi între două mărimi, compară fixarea călcâiului și spațiul de la degete. Recomandarea privește metoda de probă. Modelul Galed nu a fost identificat în catalog.',
      ['transalpina-legenda','traseu-montan',helmet]);
  }
  return {document:doc,externalKey:source,...(source!==key?{previousSlug:source}:{})};
}
module.exports={definitions,buildReview};
