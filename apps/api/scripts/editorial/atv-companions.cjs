const atvSsv = ({block,image,recommend}) => {
  const summary = 'Cum compari un ATV și un SSV pentru ieșiri în teren, din perspectiva poziției de pilotaj, pasagerilor, bagajului și transportului.';
  const equipment = recommend([['shoei-hornet-adv-06','Probează poziția căștii împreună cu ochelarii sau viziera înainte de tură.']]);
  return {
    title:'ATV sau SSV? Cum alegi modelul potrivit pentru tine',
    summary,template:'buying-guide',category:'ghid',primaryUniverse:'atv-ssv',universes:[],seasons:['primavara','toamna'],
    tags:['Alegere & Configurare'],featured:false,author:'Redacția EST BIKE Adventure',
    hero:image('editorial/atv-vs-ssv-guide.webp','Vehicul de teren într-un peisaj montan'),focal:{x:75,y:46},
    seoTitle:'ATV sau SSV? Ghid de alegere | EST BIKE Adventure',seoDescription:summary,
    highlights:[],relationships:[],
    blocks:[
      block('prezentare','introduction','Începe cu o ieșire tipică',{paragraphs:[
        'Fă o listă cu trei ieșiri pe care plănuiești să le repeți. Notează câte persoane participă, cât bagaj iei și dacă ai nevoie de remorcă pentru transport. Aceste date clarifică mai repede alegerea decât o comparație între cilindree.',
        'ATV-ul se pilotează de la ghidon, iar în mod obișnuit șaua îți permite să schimbi poziția corpului. SSV-ul are scaune și volan. Proba statică trebuie să includă urcarea în vehicul, poziția brațelor și vizibilitatea din locul șoferului.',
      ]}),
      block('comparatie','comparison-table','Ce compari în showroom',{columns:[{title:'ATV'},{title:'SSV'}],rows:[
        {label:'Pasageri',cells:['Confirmă locurile autorizate pentru modelul exact.','Verifică fiecare loc și folosirea sistemelor de reținere.']},
        {label:'Depozitare',cells:['Măsoară spațiul pentru un bagaj compact și punctele de prindere.','Verifică dacă obiectele care se mișcă în mers pot fi fixate.']},
        {label:'Transport',cells:['Măsoară lățimea și greutatea în configurația echipată.','Include înălțimea cabinei și spațiul necesar pentru acces în remorcă.']},
        {label:'Costuri',cells:['Cere intervalele de service și costul consumabilelor uzuale.','Include transportul, depozitarea și accesoriile specifice configurației.']},
      ],notes:'Verifică valorile și limitările din documentația vehiculului pe care îl iei în calcul.'}),
      block('proba','steps','Cum pregătești proba',{items:[
        {title:'Confirmă configurația',description:'Cere denumirea completă a variantei și documentația pentru acel an de model.'},
        {title:'Ia echipamentul cu tine',description:'Probează mănușile și casca pe care le folosești, apoi verifică accesul la comenzi.'},
        {title:'Compară manevrele obișnuite',description:'Dacă există o probă autorizată, încearcă pornirea, întoarcerea și manevrele la ritm redus în condițiile stabilite de organizator.'},
      ]}),
      ...(equipment.length?[block('echipament','products','Echipament de probat',{items:equipment})]:[]),
      block('verdict','conclusion','Alegerea în practică',{paragraphs:[
        'Scrie două criterii pe care nu le negociezi și unul pe care ești dispus să-l ajustezi. Verifică separat accesul pe teren, configurația pentru pasageri și posibilitatea transportului. Păstrează alegerea care funcționează cel mai bine pentru ieșirile pe care le ai deja în plan.',
      ],cta:{context:'universe',label:'Vezi universul ATV & SSV'}}),
    ],
  };
};

const offroad = ({block,image,recommend}) => {
  const summary = 'Echipament pentru o zi off-road, organizat după ce porți, ce fixezi pe vehicul și ce verifici cu grupul înainte de plecare.';
  const equipment = recommend([
    ['shoei-hornet-adv-06','Verifică poziția, vizibilitatea și suprapunerea cu ochelarii.'],
    ['revit-fgs159','Probează priza la comenzi cu mănușile pe care le vei lua în tură.'],
  ]);
  return {
    title:'Echipamentul esențial pentru aventuri off-road',summary,template:'technical-guide',category:'ghid',
    primaryUniverse:'atv-ssv',universes:[],seasons:['vara','toamna'],tags:['Echipament'],featured:false,
    author:'Redacția EST BIKE Adventure',
    hero:image('community/atv-ssv-experience.webp','Vehicule off-road într-un peisaj cu drum neasfaltat'),
    seoTitle:'Echipament pentru aventuri off-road | EST BIKE Adventure',seoDescription:summary,
    highlights:[],relationships:[],
    blocks:[
      block('plan','introduction','Organizează bagajul pe trei zone',{paragraphs:[
        'Ce porți trebuie să rămână confortabil pe durata plecării. Ce folosești la o oprire scurtă ar trebui să fie la îndemână. Ce folosești rar poate sta mai adânc în bagaj, atât timp cât obiectele sunt fixate și nu blochează accesul la componentele vehiculului.',
        'Fă o probă acasă cu echipamentul complet. Așază-te la comenzi și verifică dacă straturile se suprapun fără să limiteze mișcarea. Pune bagajul la locul lui și compară greutatea cu limitele din manual.',
      ]}),
      block('pregatire','checklist','Verifică înainte să încarci',{items:[
        {title:'Protecția personală',description:'Verifică starea și potrivirea căștii, a protecției pentru ochi și a echipamentului recomandat pentru activitatea ta.',important:true},
        {title:'Accesul la lucrurile de bază',description:'Ține apa, o pereche de mănuși de schimb și stratul pentru vreme rece într-un loc accesibil la oprire.'},
        {title:'Orientare și legătură cu grupul',description:'Salvează punctul de întâlnire, alternativa de întoarcere și datele de contact ale organizatorului.'},
        {title:'Transportul bagajului',description:'Verifică punctele de fixare și limitele pentru suporturi, ținând cont de accesoriile deja instalate.'},
      ]}),
      block('scenariu','rich-text','Dacă vremea schimbă planul',{paragraphs:[
        'Un strat de rezervă util este cel pe care îl poți scoate fără să lași toate obiectele pe jos. Grupează-l cu mănușile uscate într-un sac separat. La prima oprire, verifică dacă apa și telefonul pot fi accesate cu echipamentul complet.',
        'Stabilește dinainte când grupul va scurta ieșirea. Păstrează o variantă de întoarcere și verifică dreptul de acces motorizat pentru zonele parcurse. Echiparea nu schimbă statutul unui drum.',
      ]}),
      ...(equipment.length?[block('catalog','products','Echipament de explorat',{items:equipment})]:[]),
      block('rezumat','conclusion','Ce rămâne în bagaj',{paragraphs:[
        'După ieșire, notează ce ai folosit, ce a fost greu de găsit și ce a ocupat spațiu fără rost. Ajustează lista pentru terenul, ritmul și durata următoarei ture.',
      ],cta:{context:'kit',label:'Explorează Build Your Kit'}}),
    ],
  };
};
module.exports = [['atv-vs-ssv-guide',atvSsv],['echipament-esential-off-road',offroad]];
