import { z } from 'zod';
import { slug } from '../../core/commercial';
import { universe } from '../vehicles/showroom-contract';
import { geometry, position, results } from './contracts';

const id = z.uuid();
const text = z.string().trim().min(1).max(4000);
const short = z.string().trim().min(1).max(240);
const list = <T extends z.ZodType>(item: T, max = 24) => z.array(item).max(max);
const obj = z.strictObject;
const title = { title: short, description: text.optional() };
const prose = { paragraphs: list(text) };
export const season = z.enum(['primavara', 'vara', 'toamna', 'iarna']);
export const icon = z.enum(['layers','settings','mountain','shield','engine','traction','suspension','load','helmet','tools','flag','leaf','compass','team','calendar','route','weather','bag','scale','tent','food','bike','clock','pin','target','size','ruler','coins','trees','uphill','downhill','power','fuel','wheel','vehicle','levels','map','snowflake','goggles','backpack','jacket','gloves','footwear','waves','display']);
export const entity = z.enum(['article','product','variant','category','vehicle','configuration','destination','route','experience','event','session','organiser','media']);
export const target = obj({ kind: entity, id });
const targets = <T extends z.ZodEnum>(kind: T) => obj({ kind, id });
const external = z.url({ protocol: /^https$/ }).max(2048).refine(value => {
  const url = new URL(value);
  return !url.username && !url.password;
}, 'Folosește un link HTTPS fără date de autentificare.');
const link = obj({ label: short, url: external });
const image = obj({ mediaRef: id, alt: short.optional(), caption: text.optional(), credit: short.optional() });
const contexts = z.enum(['kit','club','map','ride-together','adventure-365','service','universe','showroom','equipment']);
const cta = obj({ label: short, context: contexts.optional(), reference: target.optional(), blockId:id.optional(), activity:slug.optional(), vehicleType:slug.optional(),catalogueSearch:short.optional() }).refine(
  value => [value.context,value.reference,value.blockId].filter(Boolean).length===1 && value.reference?.kind !== 'media',
  'Alege o singură destinație pentru acțiune.',
);
const item = obj({ itemId:id.optional(), categories:list(targets(z.enum(['category'])),8).optional(), ...title, summary:short.optional(), exampleImage:image.optional(), model:targets(z.enum(['vehicle'])).optional(),
  criteria:list(obj({key:slug,label:short,level:z.enum(['low','medium','high','variable']).optional()}),8).optional(), icon: icon.optional(), image: image.optional(), subtitle: short.optional(), features: list(short).optional(),
  advantages: list(short).optional(), limitations: list(short).optional(), reference: target.optional(), cta: cta.optional() });
const recommendation = <T extends z.ZodEnum>(kind: T) => obj({ reference: targets(kind), reason: text.optional(),
  classification: z.enum(['required','recommended','optional']).optional() });
const dest = recommendation(z.enum(['destination','route']));
const event = recommendation(z.enum(['experience','event','session']));
const product = recommendation(z.enum(['product','variant'])).extend({fitAttributeId:id.optional()});
const vehicle = recommendation(z.enum(['vehicle','configuration']));
const specField = z.enum(['locuri','tractiune','tipMotor','cilindree','putere','cuplu','greutate','rezervor','transmisie','roti','cadru','marimeCadru','suspensie','asistenta','alimentare','platforma','suspensieFata','suspensieSpate','senila','profilSenila','schiuri','putereHp','carena','propulsie','afisaj','depozitare','sarcina']);
const configuration = targets(z.enum(['configuration']));
const routeRef = targets(z.enum(['route']));
const geographyRef = targets(z.enum(['destination','route']));
export const exampleCode=z.enum(['circuit-v1']);
export const exampleData=obj({
  points:z.array(obj({x:z.int().min(0).max(1200),y:z.int().min(0).max(540),elevation:z.int(),distance:z.int().nonnegative()})).min(2).max(1500),
  stops:z.array(obj({label:short,index:z.int().nonnegative()})).min(2).max(12),
});
const routeField = z.enum(['activity','distance','version','verification']);
const sidebar = obj({type:z.enum(['destination','map','events','club','conditions']), title:short.optional(),
  description:short.optional(), reference:geographyRef.optional(), image:image.optional() });
const mediaSide = z.enum(['left','right','panorama']);
const aspectRatio = z.enum(['16 / 9','4 / 3','1 / 1','5 / 2','3 / 1']);
const textMediaLayout = z.enum(['50/50','60/40','65/35']);

const productField = obj({ attributeId:id, label:short.optional(), icon:icon.optional() });
const detailPhoto = obj({ photoId:id, caption:short.optional() });
const pointDetail = obj({ statement:short, explanation:text.optional(), evidence:link.optional(), classification:z.enum(['documented','evaluate','limitation']) });
const richPart = obj({ text, emphasis: z.enum(['bold','italic']).optional(), url: external.optional() });
const richParagraph = obj({ type: z.literal('paragraph'), parts: list(richPart) });
const richHeading = obj({ type: z.literal('heading'), text: short });
const richList = obj({ type: z.enum(['ordered','unordered']), items: list(short) });

const packingItem = obj({
  itemId:id, ...title, requirement:z.enum(['required','recommended','optional','conditional']),
  condition:short.optional(), quantity:z.int().positive().max(999).optional(), unit:short.optional(), notes:text.optional(),
  category:targets(z.enum(['category'])).optional(), article:targets(z.enum(['article'])).optional(),
  recommendations:list(product,6).optional(), kitSlot:z.enum(['helmet','jacket','trousers','gloves','footwear','protection','intercom','luggage','backpack','light','maintenance','goggles','winch','parts','heat','flotation','wetsuit','drybag']).optional(),
}).refine(i=>i.requirement!=='conditional'||i.condition,'Explică în ce condiții se aplică elementul.');
const preparation = obj({
  compact:z.boolean().optional(),
  ...title, groups:list(obj({groupId:id,...title,icon,image:image.optional(),category:targets(z.enum(['category'])).optional(),entries:list(packingItem,32)}),12),
  groupChoice:obj({label:short,groupIds:z.array(id).min(2).max(12)}).optional(),
  activity:slug.optional(), season:season.optional(), days:z.int().positive().max(365).optional(),
  kit:obj({
    ...title,image:image.optional(),actionLabel:short,purpose:z.literal('velo-puncture').optional(),
    tyreSetupGroups:obj({camera:id,tubeless:id}).optional(),
  }).optional(),
}).refine(c=>{
  const ids=c.groups.flatMap(g=>[g.groupId,...g.entries.map(i=>i.itemId)]);
  return new Set(ids).size===ids.length;
},'Fiecare grup și element trebuie să aibă o identitate unică.').refine(c=>{
  const choices=c.groupChoice?.groupIds;
  return !choices || (new Set(choices).size===choices.length && choices.every(id=>c.groups.some(g=>g.groupId===id)));
},{path:['groupChoice','groupIds'],message:'Alege grupuri distincte din această listă.'}).refine(c=>{
  const setups=c.kit?.tyreSetupGroups;
  const choices=c.groupChoice?.groupIds;
  return !setups || (c.kit?.purpose==='velo-puncture' && choices?.length===2 &&
    setups.camera!==setups.tubeless && choices.includes(setups.camera) && choices.includes(setups.tubeless));
},{path:['kit','tyreSetupGroups'],message:'Leagă cele două montaje VELO de grupurile alternative din listă.'});

const metric=z.enum(['surface','gain','maximum','duration','difficulty','destination','region','context','type','activity','distance','version','verification']);
const collection=obj({
  compact:z.boolean().optional(),numbered:z.boolean().optional(),entries:list(obj({itemId:id,reference:geographyRef,routeActivity:z.enum(['ATV','SSV','ATV / SSV','Moto touring','Cicloturism','Snowmobile']).optional(),title:short.optional(),summary:text.optional(),
    image:image.optional(),context:short.optional()}),32),
  fields:list(metric,4),columns:list(metric,7),comparisonTitle:short.optional(),
}).refine(c=>[c.entries.map(e=>e.itemId),c.entries.map(e=>e.reference.id),c.fields,c.columns]
  .every(values=>new Set<string>(values).size===values.length),'Elimină reperele sau câmpurile duplicate.');

export const library = {
  'route-collection':{label:'Colecție de trasee și destinații',group:'Adventure',schema:collection,
    initial:{entries:[],fields:['destination','region'],columns:['region','context'],comparisonTitle:'Comparația traseelor'}},
  'collection-map':{label:'Harta colecției',group:'Adventure',schema:obj({actionLabel:short,relief:z.boolean().optional(),tracks:z.boolean().optional()}),
    initial:{actionLabel:'Vezi traseele pe hartă'}},
  preparation:{label:'Checklist de pregătire',group:'Adventure',schema:preparation,initial:{title:'Checklist',groups:[]}},
  facts:{label:'Detalii editoriale',group:'Structurat',schema:obj({items:list(obj({icon,label:short,value:short}))}),initial:{items:[]}},
  'rich-text': { label:'Text editorial', group:'Editorial', schema:obj({ ...prose, framed:z.boolean().optional(), illustration:z.boolean().optional(), moreTitle:short.optional(), photoId:id.optional(), focusY:z.number().min(0).max(100).optional(), sections: list(z.union([richParagraph,richHeading,richList])).optional(), image:image.optional(), mediaSide:mediaSide.optional(), ratio:aspectRatio.optional(), mediaLayout:textMediaLayout.optional(), mediaFit:z.enum(['contain','cover']).optional() }), initial:{ paragraphs:[] } },
  introduction: { label:'Introducere', group:'Editorial', schema:obj({ ...prose, summary:text.optional(), image:image.optional(), author:short.optional(), mediaSide:mediaSide.optional(), ratio:aspectRatio.optional() }), initial:{ paragraphs:[] } },
  image: { label:'Imagine', group:'Media', schema:obj({ image:image.optional(), alignment:z.enum(['wide','center']).optional(), ratio:z.enum(['16 / 9','4 / 3','1 / 1']).optional() }), initial:{} },
  gallery: { label:'Galerie', group:'Media', schema:obj({ items:list(image), photos:list(detailPhoto).optional(), layout:z.enum(['grid','strip']).optional() }), initial:{ items:[] } },
  video: { label:'Video', group:'Media', schema:obj({ ...title, url:external.optional(), poster:image.optional(), transcript:text.optional() }), initial:{ title:'Video' } },
  'equipment-cards': { label:'Straturi și echipamente', group:'Structurat', schema:obj({
    presentation:z.enum(['layers','essentials']),
    items:list(obj({itemId:id,...title,purpose:text.optional(),image:image.optional(),icon:icon.optional(),
      category:targets(z.enum(['category'])),attributeIds:list(id,8).optional(),article:targets(z.enum(['article'])).optional(),
      cta:cta.optional()}),16)
  }).refine(c=>new Set(c.items.map(i=>i.itemId)).size===c.items.length,'Identitățile cardurilor trebuie să fie unice.'),
    initial:{presentation:'layers',items:[]} },
  'comparison-cards': { label:'Carduri comparative', group:'Structurat', schema:obj({ presentation:z.enum(['overlay','compact','guide','profiles','use-cases']).optional(),items:list(item,12) }), initial:{ items:[] } },
  'feature-grid': { label:'Criterii', group:'Structurat', schema:obj({ fromCards:z.boolean().optional(), image:image.optional(), closeUp:z.boolean().optional(), navigation:z.boolean().optional(),assessment:short.optional(), items:list(obj({ ...title, icon, link:cta.optional() }),12) }), initial:{ items:[] } },
  'comparison-table': { label:'Tabel comparativ', group:'Structurat', schema:obj({ fromCards:z.boolean().optional(),rowHeading:short.optional(),specFields:list(specField,7).optional(),byCriterion:z.boolean().optional(), columns:list(obj({ key:slug.optional(),title:short,observation:short.optional(),icon:icon.optional(), reference:targets(z.enum(['product','variant','vehicle','configuration'])).optional() }),8),
    rows:list(obj({ label:short, cells:list(short,8) })), wrap:z.boolean().optional(), highlighted:z.number().int().min(0).max(7).optional(), notes:text.optional() }).refine(
    value => (!value.specFields?.length || (!value.fromCards&&!value.rows.length && value.columns.every(c=>c.reference?.kind==='configuration') &&
      new Set(value.columns.map(c=>c.reference?.id)).size===value.columns.length && new Set(value.specFields).size===value.specFields.length))
      && (!value.byCriterion || value.fromCards) && value.rows.every(row => row.cells.length === value.columns.length) && (value.highlighted === undefined || value.highlighted < value.columns.length),
    'Completează fiecare rând cu același număr de celule ca numărul de coloane.'), initial:{ columns:[], rows:[] } },
  'vehicle-specifications': { label:'Specificații din Showroom', group:'Comercial', schema:obj({ reference:configuration.optional(),
    fields:list(specField,14), highlights:list(specField,6).optional(), source:link.optional(), notes:text.optional() }).refine(value=>new Set(value.fields).size===value.fields.length && new Set(value.highlights).size===(value.highlights?.length??0),
    'Selectează fiecare caracteristică o singură dată.'), initial:{ fields:[] } },
  'product-specifications': { label:'Specificații din catalog', group:'Comercial', schema:obj({
    reference:targets(z.enum(['product','variant'])).optional(), fields:list(productField,32), source:link.optional(),
  }).refine(v=>new Set(v.fields.map(f=>f.attributeId)).size===v.fields.length && v.fields.filter(f=>f.icon).length<=6,
    'Alege caracteristici unice și cel mult șase pictograme pentru antet.'), initial:{fields:[]} },
  'pros-cons': { label:'Avantaje și limite', group:'Structurat', schema:obj({ advantages:list(short), limitations:list(short), positiveTitle:short.optional(), negativeTitle:short.optional(), positiveDetails:list(pointDetail).optional(), negativeDetails:list(pointDetail).optional() }), initial:{ advantages:[],limitations:[] } },
  checklist: { label:'Listă de verificare', group:'Structurat', schema:obj({ cta:cta.optional(), presentation:z.enum(['points','tips']).optional(), image:image.optional(), items:list(obj({ ...title, important:z.boolean().optional(), category:targets(z.enum(['category'])).optional() })) }), initial:{ items:[] } },
  steps: { label:'Pași', group:'Structurat', schema:obj({ presentation:z.enum(['process','arrows','icons']).optional(),items:list(obj({ ...title, icon:icon.optional(),link:cta.optional(),image:image.optional(), warning:short.optional(), links:list(link,4).optional() })) }), initial:{ items:[] } },
  callout: { label:'Notă editorială', group:'Editorial', schema:obj({ variant:z.enum(['sfat','important','atentie','nota','practic']), text:text.optional() }), initial:{ variant:'sfat' } },
  quote: { label:'Citat', group:'Editorial', schema:obj({ quote:text.optional(), dailyTipId:id.optional(), context:short.optional(), style:z.enum(['highlight','simple']).optional(), attribution:short.optional(), source:link.optional(), image:image.optional() }).refine(value=>!value.dailyTipId||!(value.quote||value.context||value.attribution||value.source),'Pentru un sfat zilnic, păstrează doar referința și prezentarea.'), initial:{} },
  faq: { label:'Întrebări frecvente', group:'Editorial', schema:obj({ items:list(obj({ question:short, answer:text })) }), initial:{ items:[] } },
  products: { label:'Echipament recomandat', group:'Comercial', schema:obj({ fromCards:z.boolean().optional(), items:list(product,16), discovery:list(obj({topic:short.optional(),cta:cta.optional(),allUniverses:z.boolean().optional(),reference:targets(z.enum(['vehicle','configuration','category'])),image:image.optional(),imageStyle:z.literal('cover').optional(),reason:short.optional()}),12).optional(), description:short.optional(), fromChecklist:z.boolean().optional(), carousel:z.boolean().optional(), reviewed:targets(z.enum(['product','variant'])).optional(), category:targets(z.enum(['category'])).optional(), featuredHeading:short.optional(), actionLabel:short.optional(), alternativesHeading:short.optional() }), initial:{ items:[] } },
  vehicles: { label:'Vehicule recomandate', group:'Comercial', schema:obj({ items:list(vehicle,12) }), initial:{ items:[] } },
  destinations: { label:'Destinații și trasee', group:'Adventure', schema:obj({ items:list(dest,12) }), initial:{ items:[] } },
  geography: { label:'Hartă și repere geografice', group:'Adventure', schema:obj({
    reference:geographyRef.optional(), fallbackReference:targets(z.enum(['destination'])).optional(),
    image:image.optional(), note:text.optional(),
  }), initial:{} },
  'route-details': { label:'Date din registrul de trasee', group:'Adventure', schema:obj({
    example:exampleCode.optional(), profileHeading:short.optional(), stagesHeading:short.optional(),
    reference:routeRef.optional(), fields:list(routeField,4), note:text.optional(),
  }).refine(value=>new Set(value.fields).size===value.fields.length,'Selectează fiecare indicator o singură dată.'), initial:{fields:[]} },
  'access-conditions': { label:'Acces și condiții', group:'Adventure', schema:obj({
    reference:routeRef.optional(), note:text.optional(), source:link.optional(),
  }), initial:{} },
  events: { label:'Experiențe și evenimente', group:'Adventure', schema:obj({ items:list(event,12) }), initial:{ items:[] } },
  cta: { label:'Acțiune contextuală', group:'Adventure', schema:obj({ ...title, cta:cta.optional(), image:image.optional(), variant:z.enum(['solid','outline']).optional() }), initial:{ title:'Descoperă mai mult' } },
  related: { label:'Articole asociate', group:'Adventure', schema:obj({ items:list(recommendation(z.enum(['article'])),12) }), initial:{ items:[] } },
  conclusion: { label:'Concluzie', group:'Editorial', schema:obj({ ...prose, title:short.optional(), image:image.optional(), banner:z.boolean().optional(), takeaways:list(short).optional(), cta:cta.optional() }), initial:{ paragraphs:[] } },
} as const;

const common = { id, schemaVersion:z.literal(1), heading:short.optional(), anchor:slug.optional(), hidden:z.boolean().optional(), placement:z.enum(['side','wide','sidebar']).optional() };
const schemaFor = <T extends keyof typeof library, C extends z.ZodType>(type: T, content:C) =>
  obj({ ...common, type:z.literal(type), content });
export const block = z.discriminatedUnion('type', [
  schemaFor('route-collection',library['route-collection'].schema),schemaFor('collection-map',library['collection-map'].schema),
  schemaFor('preparation',library.preparation.schema), schemaFor('facts',library.facts.schema),
  schemaFor('rich-text',library['rich-text'].schema), schemaFor('introduction',library['introduction'].schema), schemaFor('image',library['image'].schema), schemaFor('gallery',library['gallery'].schema), schemaFor('video',library['video'].schema),
  schemaFor('equipment-cards',library['equipment-cards'].schema),
  schemaFor('comparison-cards',library['comparison-cards'].schema), schemaFor('feature-grid',library['feature-grid'].schema), schemaFor('comparison-table',library['comparison-table'].schema), schemaFor('pros-cons',library['pros-cons'].schema),
  schemaFor('product-specifications',library['product-specifications'].schema), schemaFor('vehicle-specifications',library['vehicle-specifications'].schema),
  schemaFor('geography',library.geography.schema), schemaFor('route-details',library['route-details'].schema),
  schemaFor('access-conditions',library['access-conditions'].schema),
  schemaFor('checklist',library['checklist'].schema), schemaFor('steps',library['steps'].schema), schemaFor('callout',library['callout'].schema), schemaFor('quote',library['quote'].schema), schemaFor('faq',library['faq'].schema), schemaFor('products',library['products'].schema),
  schemaFor('vehicles',library['vehicles'].schema), schemaFor('destinations',library['destinations'].schema), schemaFor('events',library['events'].schema), schemaFor('cta',library['cta'].schema), schemaFor('related',library['related'].schema), schemaFor('conclusion',library['conclusion'].schema),
]);
export const template = z.enum(['buying-guide','vehicle-review','equipment-review','technical-guide','adventure-preparation-guide','adventure-story','destination-guide','route-guide','route-collection-guide','event-report','seasonal-guide']);
export const templates = {
  'buying-guide':['Ghid de cumpărare','introduction','comparison-cards','feature-grid','rich-text','products','conclusion','related'],
  'vehicle-review':['Analiză vehicul','introduction','comparison-cards','rich-text','rich-text','vehicle-specifications','pros-cons','gallery','conclusion','products','related'],
  'equipment-review':['Analiză echipament','introduction','feature-grid','rich-text','rich-text','rich-text','rich-text','pros-cons','product-specifications','gallery','products','conclusion','related'],
  'technical-guide':['Ghid tehnic','introduction','steps','callout','checklist','products','conclusion'],
  'adventure-preparation-guide':['Ghid de pregătire','introduction','preparation','products','checklist','checklist','related'],
  'adventure-story':['Poveste Adventure','rich-text','rich-text','quote','rich-text','rich-text','feature-grid','products','facts','gallery','cta','cta','related'],
  'destination-guide':['Ghid de destinație','introduction','feature-grid','comparison-cards','geography','checklist','access-conditions','products','conclusion','related'],
  'route-collection-guide':['Ghid de trasee și destinații','introduction','route-collection','collection-map','checklist','products','cta','cta','conclusion','related'],
  'route-guide':['Ghid de traseu','introduction','route-details','geography','steps','comparison-cards','access-conditions','checklist','products','conclusion','related'],
  'event-report':['Reportaj și evenimente','introduction','events','rich-text','gallery','cta'],
  'seasonal-guide':['Ghid de sezon','introduction','checklist','products','destinations','cta'],
} as const satisfies Record<z.infer<typeof template>, readonly [string,...(keyof typeof library)[]]>;

export const stage = z.enum(['draft','review','published','archived']);
const focal = obj({ desktopWidth:z.number().min(50).max(100).optional(), x:z.number().min(0).max(100), y:z.number().min(0).max(100) });
const highlight = obj({ category:targets(z.enum(['category'])).optional(), title:short, description:short.optional(), icon, blockId:id.optional() });
const category = z.enum(['ghid','review','povesti','destinatii','trasee']);
export const document = obj({
  title:short, titleBreaks:list(z.int().min(1).max(40),3).optional(), subtitle:short.optional(), summary:short.optional(), composition:z.enum(['magazine']).optional(), template, category, primaryUniverse:universe,
  universes:list(universe,4), seasons:list(season,4), tags:list(short,12), featured:z.boolean(),
  author:short.optional(), hero:image.optional(), focal:focal.optional(), ogMedia:image.optional(),
  seoTitle:short.optional(), seoDescription:short.optional(), highlights:list(highlight,6), blocks:list(block,80),
  relationships:list(target,40), sidebar:list(sidebar,6).optional(),
});
export const draft = obj({ document, proposedSlug:slug.optional(), notes:text.optional(), changeSummary:short.optional() });
export const create = obj({ title:short, slug, template, primaryUniverse:universe });
export const edit = draft.extend({ expectedVersion:z.number().int().positive() });
export const redirectResult = obj({slug:slug.nullable()});
export const manifest = draft.omit({proposedSlug:true}).extend({ previousSlug:slug.optional(), schemaVersion:z.literal(1), externalKey:slug, slug, isDemo:z.boolean().optional(), source:short });
export const lifecycle = obj({ action:z.enum(['submit','reopen','publish','archive','restore']), expectedVersion:z.number().int().positive(), revision:z.number().int().positive().optional() });
export const query = obj({
  q:short.optional(), universe:universe.optional(), season:season.optional(), template:template.optional(), publication:stage.optional(),
  category:category.optional(), author:short.optional(), featured:z.enum(['true','false']).optional(), demo:z.enum(['true','false']).optional(),
  relatedTo:id.optional(), sort:z.enum(['recent','featured']).optional(),
  limit:z.coerce.number().int().min(1).max(100).default(25), offset:z.coerce.number().int().min(0).max(2147483647).default(0),
});
export const asset = obj({ ...image.shape, href:z.string(), illustrative:z.boolean(), provenance:short.optional() });
export const card = obj({
  id, slug, isDemo:z.boolean(), title:short, summary:short.optional(), template, category, primaryUniverse:universe,
  universes:list(universe,4), seasons:list(season,4), featured:z.boolean(), author:short.optional(), hero:asset.nullable(),
  publishedAt:z.iso.datetime().nullable(), updatedAt:z.iso.datetime(), minutes:z.number().int(),
});
export const refOption = obj({ categoryAttributes:z.array(obj({id,label:z.string()})).optional(), id, kind:entity, title:z.string(), href:z.string().optional(), detail:z.string().optional(),
  productId:id.optional(), categoryId:id.optional(), catalogueOnly:z.boolean().optional(),
  specifications:z.array(obj({attributeId:id,label:z.string(),value:z.string()})).optional(),
  photos:z.array(obj({photoId:id,href:z.string(),alt:z.string()})).optional(),
  definitionId:slug.optional(), image:z.string().optional(), mapHref:z.string().optional(), position:position.optional(),geographyType:short.optional(),surfaceHectares:z.number().positive().optional(),
  route:obj({ geometry, universes:z.array(universe).optional(), version:z.number().int(), activity:z.string(), approvedAt:z.iso.datetime(),
    expiresAt:z.iso.datetime().nullable(), distanceMeters:z.number().nonnegative(),
    maximumElevationMeters:z.number().int().optional(),elevationGainMeters:z.number().int().nonnegative().optional(),
    difficulty:short.optional(),durationMinutes:z.number().int().positive().optional(), gpxMediaId:id.optional() }).optional(),
  vehicleSpecifications:obj({ modelYear:z.number().int(), configuration:z.string(),
    roti:short.optional(),cadru:short.optional(),marimeCadru:short.optional(),suspensie:short.optional(),asistenta:short.optional(),
    alimentare:short.optional(),platforma:short.optional(),suspensieFata:short.optional(),suspensieSpate:short.optional(),
    carena:short.optional(),propulsie:short.optional(),afisaj:short.optional(),depozitare:z.number().nonnegative().optional(),sarcina:z.number().positive().optional(),
    senila:short.optional(),profilSenila:short.optional(),schiuri:short.optional(),putereHp:z.number().optional(),
    tipMotor:short.optional(), cilindree:z.number().optional(), putere:z.number().optional(), cuplu:z.number().optional(),
    greutate:z.number().optional(), rezervor:z.number().optional(), transmisie:short.optional(),massBasis:short.optional(), seats:z.number().int().positive().optional(), drive:z.string().optional() }).optional(), priceMinor:z.number().int().optional(), currency:z.string().optional(), available:z.boolean().optional() });
export const refQuery = obj({ kind:entity, q:short.optional(), limit:query.shape.limit, offset:query.shape.offset, demo:z.enum(['true','false']).optional() });
export const staffCard = card.extend({ publication:stage, workingState:stage.nullable(), version:z.number().int() });
export const publicPage = results(card);
export const staffPage = results(staffCard);
export const detail = card.extend({ revision:z.int().positive().optional(), example:exampleData.optional(), document, media:list(asset,600), references:list(refOption,600), related:list(card,12) });
export const report = obj({ errors:z.array(z.string()), warnings:z.array(z.string()) });
export const revision = obj({ number:z.number().int(), state:stage, createdAt:z.iso.datetime(), author:z.string(), changeSummary:short.nullable(),
  publishedAt:z.iso.datetime().nullable(), reviewedAt:z.iso.datetime().nullable() });
export const staffDetail = staffCard.extend({ draft, slugHistory:z.array(slug), revisions:z.array(revision), workingRevision:z.number().int().nullable(),
  publishedRevision:z.number().int().nullable(), validation:report });
export const requirements = obj({
  schemaVersion:z.literal(1), manifest:z.record(z.string(),z.unknown()),
  blocks:z.array(obj({ type:z.string(), label:z.string(), group:z.string(), initial:z.record(z.string(),z.unknown()), schema:z.record(z.string(),z.unknown()) })),
  templates:z.array(obj({ id:template, label:z.string(), blocks:z.array(z.string()) })),
});
export const importResult = report.extend({ id:id.optional(), unchanged:z.boolean().optional() });

export function contractRegistry() {
  return {
    schemaVersion:1 as const,
    manifest:z.toJSONSchema(manifest, { io:'input' }),
    templates:Object.entries(templates).map(([id,[label,...blocks]])=>({ id,label,blocks })),
    blocks:Object.entries(library).map(([type,{label,group,schema,initial}])=>({
      type,label,group,initial,schema:z.toJSONSchema(schema,{ io:'input' }),
    })),
  };
}
