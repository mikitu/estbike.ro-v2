const test = require('node:test');
const assert = require('node:assert/strict');
const { publishedShowroom } = require('../dist/modules/website/published-showroom');

const model = {
  id:'model',slug:'example',model:'Example',brand:'example-brand',manufacturer:'Example Brand',
  universe:'moto',universes:['moto'],discipline:'Scuter',image:'cover',years:[],
  technical_specs:{cilindree:125,internalReference:'private'},
};
const fixture = rows => ({pool:{query:async()=>({rows})}});

test('a model can appear without an offer, price, stock promise or invented year',async()=>{
  const [entry]=await publishedShowroom(fixture([model]));
  assert.equal(entry.definition.year,'An neconfirmat');
  assert.deepEqual(entry.definition.specs,{cilindree:125});
  assert.equal(entry.definition.typeId,'scuter');
  assert.equal(entry.listing.price,undefined);
  assert.equal(entry.listing.mode,'enquiry_only');
  assert.equal(entry.listing.variants[0].availability,'confirm');
});

test('separate model years keep their own media and specifications',async()=>{
  const [entry]=await publishedShowroom(fixture([
    {...model,variant:'new',variant_image:'photo',model_year:2026,specifications:{putere:12,privateNote:'private'}},
    {...model,variant:'old',model_year:2025,specifications:{putere:11}},
  ]));
  assert.equal(entry.listing.primaryVariantId,'new');
  assert.deepEqual(entry.listing.variants.map(v=>[v.year,v.specs,v.image]),[
    ['2026',{putere:12},'showroom/photo'],['2025',{putere:11},'showroom/cover'],
  ]);
});

test('a manufacturer logo is identified as such on models without photos',async()=>{
  const [entry]=await publishedShowroom(fixture([{...model,universe:'velo',logo_only:true,image:'logo'}]));
  assert.equal(entry.definition.image,'showroom/logo');
  assert.match(entry.definition.description,/sigla producătorului/);
});

test('published bicycle options use public model assets and keep undated sizes enquiry only',async()=>{
  const [entry]=await publishedShowroom(fixture([{...model,universe:'velo',public_description:'Bicicletă pliabilă.',
    photos:['cover','second'],options:[
      {id:'one',year:null,image:'second',colour:'Verde',label:'M'},
      {id:'two',year:null,image:'unavailable',colour:'Roșu',label:'L'},
    ]}]));
  assert.equal(entry.definition.description,'Bicicletă pliabilă.');
  assert.deepEqual(entry.definition.gallery,['showroom/cover','showroom/second']);
  assert.deepEqual(entry.listing.variants.map(v=>[v.version,v.year,v.image,v.mode]),[
    ['M','An neconfirmat','showroom/second','enquiry_only'],
  ]);
});

/** Run the actual public listing service against isolated, ordered query responses. */
function publicWebsite(t, query) {
  const { WebsiteModule } = require('../dist/modules/website/website.module');
  const [Website] = Reflect.getMetadata('providers', WebsiteModule);
  const environment = process.env.ENVIRONMENT;
  process.env.ENVIRONMENT = 'production';
  t.after(() => {
    if (environment === undefined) delete process.env.ENVIRONMENT;
    else process.env.ENVIRONMENT = environment;
  });
  return new Website({pool:{query}});
}

test('missing manufacturers stop after scoped model and profile checks', async t => {
  let calls = 0;
  const website = publicWebsite(t, async (sql, params) => {
    calls++;
    assert.deepEqual(params,['giant']);
    assert.match(sql,/m\.slug=\$1/);
    assert.doesNotMatch(sql,/vehicle_listings/);
    return {rows:[]};
  });
  await assert.rejects(website.content({path:'/vehicule/marca/giant'}), {status:404,message:'Manufacturer not found'});
  assert.equal(calls,2);
});

test('a published profile remains available before the first model', async t => {
  const website = publicWebsite(t, async sql => {
    if (sql.includes('FROM manufacturers m')) {
      assert.match(sql,/NOT m.is_demo AND m.published_at IS NOT NULL AND m.archived_at IS NULL/);
      return {rows:[{...model,manufacturer_description:'Manufacturer story'}]};
    }
    return {rows:[]};
  });
  const page = await website.content({path:'/vehicule/marca/example-brand'});
  assert.equal(page.sections[0].payload.description,'Manufacturer story');
  assert.equal(page.listing.total,0);
});

test('manufacturer pagination hydrates only the selected models and preserves global counts and order', async t => {
  const candidates = Array.from({length:8},(_,i)=>({...model,id:'id-'+i,model:'Model '+i,model_year:2026,variant:'primary-'+i}));
  let calls = 0;
  const website = publicWebsite(t, async (sql, params) => {
    calls++;
    if (calls === 1) return {rows:candidates};
    if (calls === 2) return {rows:[{universe:'moto',discipline:'Scuter',count:12},{universe:'velo',discipline:null,count:5}]};
    assert.deepEqual(params[2],['id-6','id-7']);
    return {rows:[candidates[7],candidates[6],{...candidates[6],variant:'secondary',model_year:2026}]};
  });
  const {listing} = await website.content({path:'/vehicule/marca/example-brand',pagina:'2',an:'2026'});
  assert.equal(calls,3);
  assert.equal(listing.total,8);
  assert.equal(listing.universeCounts.moto,12);
  assert.equal(listing.universeCounts.velo,5);
  assert.deepEqual(listing.items.map(item=>item.definition.id),['id-6','id-7']);
  assert.deepEqual(listing.items[0].listing.variants.map(item=>item.id),['primary-6','secondary']);
});

test('manufacturer profiles expose only public fields and never invent a relationship',async()=>{
  const [entry]=await publishedShowroom(fixture([{...model,manufacturer_description:' Short ',
    extended:' Long ',country:' Spain ',website:'https://example.com',manufacturer_logo:'logo',
    relationship:{status:'active'},internalReference:'private'}]));
  assert.deepEqual(entry.brand,{id:model.brand,slug:model.brand,name:model.manufacturer,universeIds:['moto'],
    description:'Short',extendedDescription:'Long',country:'Spain',officialWebsite:'https://example.com/',logo:'showroom/logo'});
  const [incomplete]=await publishedShowroom(fixture([{...model,website:'javascript:alert(1)',extended:' '}]));
  assert.equal(incomplete.brand.officialWebsite,undefined);
  assert.equal(incomplete.brand.extendedDescription,undefined);
  assert.equal(incomplete.brand.description,'');
  assert.ok(!('relationship' in incomplete.brand));
});
