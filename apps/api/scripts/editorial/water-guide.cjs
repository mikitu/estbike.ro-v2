const key='marine-jet-ski-selection-guide';

function build(shared,{add,photo,stableId,model,columns,relatedArticles,gear}){
  if(shared.title!=='Cum îți alegi jet ski-ul potrivit? Ghid complet pentru începători')throw Error('Verifică titlul ghidului de jet ski.');
  const scene=(file,alt)=>photo('editorial/pwc-'+file,alt);
  const hero=scene('hero','Pilot pe un jet ski turcoaz în apropierea unui mal împădurit');
  const summary='Tot ce trebuie să știi înainte de prima achiziție. Descoperă tipurile de jet ski, criteriile de selecție și echipamentul potrivit pentru aventuri pe apă.';
  const features=rows=>rows.map(([icon,title,description])=>({icon,title,description}));
  const browse=(label,activity)=>({label,context:'showroom',vehicleType:'jet-ski',activity});

  add('intro','introduction','De ce merită un jet ski?',{
    image:scene('intro','Plimbare pe lac la apus'),
    paragraphs:['O oră de plimbare aproape de ponton sau o zi întreagă pe apă, cu pasager și bagaje? Imaginează-ți o ieșire obișnuită. Distanța, oamenii care te însoțesc și locul unde vei lansa jet ski-ul îți spun ce merită să cauți la prima probă.']
  });
  const profiles=[
    ['recreation','Recreațional','Ușor de controlat, pentru plimbări și ieșiri scurte de weekend.',browse('Vezi jet ski-uri de agrement','recreational')],
    ['touring','Touring','Șa confortabilă și loc pentru bagaje în turele lungi.',{label:'Descoperă gama de touring GTX',reference:model}],
    ['sport','Sport / Performanță','Răspuns rapid la accelerație, pentru piloți cu experiență.',browse('Vezi jet ski-uri sport','sport')],
    ['utility','Familie','Platformă stabilă și loc pentru pasager, în limita sarcinii admise.',browse('Vezi gama de jet ski-uri')]
  ];
  add('tipuri','comparison-cards','Tipuri de jet ski — care ți se potrivește?',{
    presentation:'use-cases',items:profiles.map(([file,title,description,cta])=>({
      itemId:stableId(key+':'+title),title,description,cta,image:scene(file,'Jet ski pentru '+title.toLowerCase())
    }))
  });
  add('criterii','feature-grid','Criterii esențiale în alegere',{items:features([
    ['engine','Puterea motorului','Alege un răspuns la accelerație pe care îl poți controla.'],
    ['team','Capacitatea','Verifică locurile și, separat, sarcina cu bagaje.'],
    ['waves','Stabilitate și carenă','Testează echilibrul la oprire și la îmbarcare.'],
    ['bag','Spațiu de stocare','Verifică volumul util și accesul la bagaje din șa.'],
    ['settings','Tehnologie și dotări','Întreabă de frânare, marșarier și moduri de pilotaj.'],
    ['coins','Buget total','Adună prețul, remorca, echipamentul și costurile anuale.']
  ])});
  add('sfaturi','steps','Ghid rapid: în 5 pași',{presentation:'arrows',items:features([
    ['target','Definește scopul','Plimbări, ture lungi sau ieșiri în familie?'],
    ['compass','Alege tipul','Compară poziția, carena și locurile.'],
    ['engine','Setează bugetul','Include revizii, carburant și iernare.'],
    ['levels','Compară modelele','Citește fișele aceleiași generații.'],
    ['waves','Testează și decide','Cere o probă cu un instructor.']
  ])});
  add('comparatie','comparison-table','Comparație rapidă — modele populare',{columns,rows:[],specFields:['putereHp','locuri','sarcina','depozitare','greutate'],
    notes:'Sea-Doo GTX Standard, America de Nord. Puterea indicată de BRP nu este un prag recomandat pentru începători.'});
  add('echipament','products','Echipament esențial pentru jet ski',gear);
  add('concluzie','conclusion','Concluzie',{banner:true,paragraphs:['Alege după ieșirile pe care le vei face cel mai des. Înainte să cumperi, probează poziția la ghidon, verifică sarcina admisă și cere un deviz pentru primul sezon.']});

  const id=name=>stableId(key+':'+name);
  const checks=[
    ['utilizare','Stabilește stilul de utilizare și zona de navigație.'],
    ['proba','Alege puterea potrivită experienței tale.'],
    ['capacitate','Verifică locurile și spațiul de stocare.'],
    ['comenzi','Compară comenzile și dotările.'],
    ['buget','Calculează costul primului sezon.']
  ];
  add('verificari','preparation',undefined,{title:'Ghid rapid de selecție',activity:'jet-ski',compact:true,
    groups:[{groupId:id('achizitie'),icon:'shield',title:'Înainte să cumperi',entries:checks.map(([code,title])=>({itemId:id('check-'+code),title,requirement:'recommended'}))}]},'sidebar');
  add('showroom','cta',undefined,{title:'Compară jet ski-uri',image:scene('showroom','Două jet ski-uri pe lac'),description:'Selectează modelele din showroom și vezi diferențele.',cta:browse('Compară modelele')},'sidebar');
  add('kit','cta',undefined,{title:'Build Your Kit — Water & Marine',image:photo('editorial/gear-example-8','Bagaj impermeabil la ponton'),description:'Configurează echipamentul pentru apă, de la vestă la bagajul impermeabil.',cta:{label:'Creează kitul tău',context:'kit',activity:'jet-ski'}},'sidebar');
  add('comunitate','cta',undefined,{title:'Ride Together',image:scene('group','Grup de piloți pe apă'),description:'Descoperă ieșiri pe apă, evenimente și parteneri de aventură.',cta:{label:'Intră în Ride Together',context:'ride-together'}},'sidebar');
  add('inceput','checklist','Sfaturi utile pentru începători',{presentation:'tips',items:[
    'Poartă o vestă potrivită și neopren.','Verifică regulile și zonele de navigație.','Începe cu manevre la viteză mică.','Urmează un curs introductiv.','Verifică vremea înainte de fiecare ieșire.'
  ].map(title=>({title}))},'sidebar');
  add('lectura','related','Continuă lectura',{items:relatedArticles(['marine-seadoo-gtx-review','marine-romania-destinations','marine-vesta-de-probat']).map(reference=>({reference}))});
  return {...shared,template:'buying-guide',category:'ghid',tags:['Ghid pentru începători'],hero,ogMedia:hero,
    focal:{x:90,y:10,desktopWidth:97},titleBreaks:[5,8],summary,subtitle:summary,seoDescription:summary,relationships:[model],
    highlights:features([['waves','Alegerea corectă','În funcție de nevoi și stil'],['settings','Tipuri și diferențe','Recreere, touring, sport'],['shield','Siguranță pe apă','Echipament și bune practici'],['tools','Costuri reale','Achiziție și întreținere'],['compass','Experiență completă','De la primele ture la explorare']])};
}
module.exports={key,build};
