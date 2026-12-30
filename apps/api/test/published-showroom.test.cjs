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
