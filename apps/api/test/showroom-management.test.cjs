const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {execFileSync}=require('node:child_process');
const {join}=require('node:path');
const {test}=require('node:test');
const {Pool}=require('pg');
const {createApp}=require('../dist/app.module');

test('Showroom manages canonical manufacturers, models, configurations, offers, evidence and documents',async t=>{
  const url=new URL(process.env.TEST_DATABASE_URL);
  assert.ok(['127.0.0.1','localhost','[::1]'].includes(url.hostname));
  const pool=new Pool({connectionString:url.href}),schema='showroom_'+randomUUID().replaceAll('-','');
  await pool.query('CREATE SCHEMA '+schema);
  url.searchParams.set('options','-c search_path='+schema);
  Object.assign(process.env,{DATABASE_URL:url.href,ENVIRONMENT:'development',NODE_ENV:'development',DEV_STAFF_SESSIONS_ENABLED:'true',
    KM0_EMAIL_LOGIN_ENABLED:'false',BNR_IMPORT_ENABLED:'false',LOG_LEVEL:'silent'});
  let app;
  t.after(async()=>{try{await app?.close();}finally{await pool.query('DROP SCHEMA '+schema+' CASCADE');await pool.end();}});
  const cli=(...args)=>execFileSync(process.execPath,args,{cwd:join(__dirname,'..'),encoding:'utf8'}).trim();
  cli('dist/migrate.js');
  cli('dist/migrate.js');
  const email='admin-showroom@example.test';
  cli('dist/staff-admin.js','enable',email,'Showroom fixture');
  const admin=cli('dist/dev-session.js',email,'existing');
  const viewer=cli('dist/dev-session.js','viewer-showroom@example.test','viewer');
  app=await createApp();
  await app.listen(0,'127.0.0.1');
  const urlBase=await app.getUrl();
  async function call(path,{method='GET',body,status=method==='POST'?201:200,token=admin}={}) {
    const response=await fetch(urlBase+'/v1/'+path,{method,headers:{...(token&&{authorization:'Bearer '+token}),'content-type':'application/json'},
      body:body===undefined?undefined:JSON.stringify(body)});
    const data=await response.json();
    assert.equal(response.status,status,path+' '+JSON.stringify(data));
    return data;
  }
  const post=(path,body,status=201)=>call('staff/'+path,{method:'POST',body,status});
  const patch=(path,body,status=200)=>call('staff/'+path,{method:'PATCH',body,status});
  const get=path=>call('staff/'+path);
  const manager='showroom-manager/';
  const make=kind=>manager+kind+'/';
  const life=(kind,id,revision,status,expected=200)=>patch(make(kind)+id+'/lifecycle',{expectedRevision:revision,status},expected);

  await call('staff/'+manager+'manufacturers',{token:null,status:401});
  await call('staff/'+manager+'manufacturers',{method:'POST',token:viewer,status:403,body:{name:'Forbidden',universes:['moto']}});
  const manufacturer=await post(manager+'manufacturers',{name:'Fabricant fixture',slug:'fabricant-fixture',universes:['moto','marine']});
  const location=await post('locations',{name:'Showroom fixture',capabilities:['showroom']});
  await post(manager+'manufacturers',{name:'fabricant fixture',universes:['moto']},409);
  const model=await post(manager+'models',{manufacturerId:manufacturer.id,model:'Vehicle fixture',universe:'moto',discipline:'Adventure'});
  assert.equal((await get(manager+'models?manufacturerId='+manufacturer.id)).total,1);
  const result=await get(manager+'manufacturers?q=fixture&universe=marine&models=yes&limit=1');
  assert.equal(result.summary.models,1);
  assert.equal(result.items[0].models,1);
  assert.equal((await get(manager+'manufacturers?offset=10&limit=1')).total,1);
  const updated=await patch(make('manufacturers')+manufacturer.id,{
    expectedRevision:1,name:'Fabricant fixture',slug:'fabricant-fixture',universes:['moto','marine'],displayName:'Fabricant public',
    website:'https://example.test/',country:null,description:'Manufacturer fixture',extendedDescription:'',
  });
  const related=await patch(make('manufacturers')+manufacturer.id+'/relationship',{
    expectedRevision:updated.revision,status:'active',authorised:null,vehicles:true,oem:null,service:null,
    contact:'',notes:'Notă internă',evidence:'Contract fixture',startsOn:null,endsOn:null,
  });
  const placed=await patch(make('manufacturers')+manufacturer.id+'/locations',{expectedRevision:related.revision,locationId:location.id,capabilities:['sales']});
  const published=await life('manufacturers',manufacturer.id,placed.revision,'published');
  assert.equal((await call('public/manufacturers/fabricant-fixture')).id,manufacturer.id);
  await patch(make('manufacturers')+manufacturer.id,{
    expectedRevision:published.revision,name:'Fabricant fixture',slug:'different',universes:['moto'],displayName:null,
    website:null,country:null,description:'',extendedDescription:'',
  },409);
  const specs=await patch(make('models')+model.id+'/specifications',{expectedRevision:1,values:{engine:'500 cm³'}});
  const generation=await post(make('models')+model.id+'/generations',{expectedRevision:specs.revision,name:'Generation fixture',productionStart:2023,productionEnd:null});
  const modelDetail=await get(make('models')+model.id);
  const year=await post(make('models')+model.id+'/years',{expectedRevision:generation.revision,year:2026,generationId:modelDetail.generationRows[0].id});
  await life('models',model.id,year.revision,'published');
  const variant=await post(manager+'configurations',{modelId:model.id,code:'vehicle-fixture',label:'Config fixture',modelYear:2026,specifications:{finish:'mat'}});
  const variantDetail=await get(make('configurations')+variant.id);
  assert.equal(variantDetail.listingId,null);
  assert.equal((await call('public/vehicles/'+model.id)).variants.length,0);
  const editedVariant=await patch(make('configurations')+variant.id,{expectedRevision:1,code:'vehicle-fixture',label:'Config revizuit',modelYear:2026,specifications:{finish:'mat'}});
  await life('configurations',variant.id,editedVariant.revision,'published');
  assert.equal((await call('public/vehicles/'+model.id)).variants[0].id,variant.id);
  const terms={reference:'LIST-77',saleMode:'direct_purchase',amountMinor:null,currency:null,priceVisibility:null,locationId:location.id,
    availability:'on_order',availabilityEvidence:'Confirmare fixture',validUntil:null,conditions:'Reguli fixture',vehicleCondition:'new',publicTitle:'',publicDescription:''};
  const listing=await post(manager+'listings',{variantId:variant.id,...terms});
  await life('listings',listing.id,1,'published',409);
  const listingEdit=await patch(make('listings')+listing.id,{expectedRevision:1,...terms,amountMinor:'199900',currency:'EUR',priceVisibility:'fixed'});
  const listingPublication=await life('listings',listing.id,listingEdit.revision,'published');
  const publicVariant=(await call('public/vehicles/'+model.id)).variants[0];
  assert.equal(publicVariant.listing.amountMinor,'199900');
  assert.equal((await get(manager+'listings?availability=on_order&currency=EUR&modelId='+model.id)).items[0].id,listing.id);
  assert.equal((await get(make('listings')+listing.id+'/audit')).items.find(item=>item.changes?.amountMinor).changes.amountMinor.after,'199900');
  await life('listings',listing.id,listingPublication.revision,'suspended');
  assert.equal((await get(manager+'listings?status=suspended')).total,1);
  assert.equal((await call('public/vehicles/'+model.id)).variants[0].listing,null);

  const category=await post('categories',{name:'Fixture OEM'});
  const product=await post('products',{categoryId:category.id,name:'Fixture part'});
  const sku=await post('products/'+product.id+'/variants',{label:'M',sku:'OEM-FIXTURE',attributes:{}});
  const docInput={title:'Evidence fixture',type:'manual',reference:'D-10',description:'',language:'ro',originalDate:null,versionLabel:'1',
    provenance:'Fixtură',rightsReference:'Drept de distribuție fixture',visibility:'public',externalUrl:'https://example.test/manual.pdf'};
  const doc=await post('showroom-documents',{...docInput,association:{target:'configuration',targetId:variant.id,generationId:null,year:null,note:''}});
  assert.equal((await get('showroom-documents?variantId='+variant.id)).total,1);
  const draft=await patch('showroom-documents/'+doc.id+'/lifecycle',{expectedRevision:1,status:'published'});
  const internal=await post('showroom-documents',{...docInput,title:'Contract privat fixture',type:'agreement',externalUrl:'https://example.test/internal.pdf',visibility:'internal'});
  await patch('showroom-documents/'+internal.id+'/lifecycle',{expectedRevision:1,status:'published'},409);
  const part=await post('showroom-oem',{variantId:variant.id,productVariantId:sku.id,title:'Fixture part',reference:'OEM-F1',evidence:'Manual fixture',
    sourceType:'catalogue',locator:'p. 3',documentId:doc.id,verdict:'compatible',conditions:'Montaj conform manualului',supersedesId:null});
  const review=await patch('showroom-oem/'+part.id+'/lifecycle',{expectedRevision:1,status:'review',reason:'Verifică manualul'});
  await patch('showroom-oem/'+part.id+'/lifecycle',{expectedRevision:review.revision,status:'verified',reason:'Dovadă verificată'});
  assert.equal((await get('showroom-oem?modelId='+model.id)).items[0].status,'verified');
  assert.equal((await get('showroom-oem/'+part.id)).engineVerdict,null);
  await patch('showroom-documents/'+doc.id+'/lifecycle',{expectedRevision:draft.revision,status:'archived'},409);
  const next=await post('showroom-documents',{...docInput,versionLabel:'2',supersedesId:doc.id});
  await patch('showroom-documents/'+next.id+'/lifecycle',{expectedRevision:1,status:'published'});
  assert.equal((await get('showroom-documents/'+next.id+'/versions')).items.length,2);
  const headers='vehicle_variant_id,product_variant_id,title,oem_reference,evidence,source_type,verdict,conditions,evidence_document_id';
  const batch=await post('showroom-imports/oem',{source:'Fixture import',csv:headers+'\n'+[variant.id,'OEM-FIXTURE','Second OEM','OEM-F2','Dovadă','catalogue','unknown','',doc.id].join(',')});
  assert.equal((await get('showroom-imports/oem')).items[0].items[0].valid,true);
  await post('showroom-imports/oem/'+batch.id+'/apply',{reviewed:true});
  await post('showroom-imports/oem/'+batch.id+'/apply',{reviewed:true});
  assert.equal((await get('showroom-oem')).total,2);

  const demoModel=randomUUID(),demoVariant=randomUUID(),demoListing=randomUUID(),demoPart=randomUUID();
  const demoDb=new Pool({connectionString:url.href});
  try {
    await demoDb.query('INSERT INTO vehicles(id,manufacturer_id,slug,model,universe,is_demo) VALUES($1,$2,$3,$4,$5,true)',
      [demoModel,manufacturer.id,'vehicle-demo','Demo vehicle','moto']);
    await demoDb.query("INSERT INTO vehicle_variants(id,vehicle_id,label,code,model_year,specifications,is_demo) VALUES($1,$2,$3,$4,2024,'{}',true)",
      [demoVariant,demoModel,'Standard','demo-variant']);
    await demoDb.query("INSERT INTO vehicle_listings(id,variant_id,sale_mode,is_demo) VALUES($1,$2,'quote_required',true)",[demoListing,demoVariant]);
    await demoDb.query('INSERT INTO products(id,category_id,slug,name,is_demo) VALUES($1,$2,$3,$4,true)',
      [demoPart,category.id,'demo-part','Demo part']);
    const picture='vehicles/fixture.webp';
    const records=[
      ['vehicles','demo-model',demoModel,{brandId:'fabricant-fixture',slug:'vehicle-demo',segment:'adventure',specs:{cilindree:776},
        gallery:[picture],detail:{summary:'Demo summary',introduction:'Demo introduction',overviewTitle:'Demo title',
          actionImage:picture,highlights:['Demo highlight'],features:[{title:'Demo equipment',description:'Demo feature',image:picture}]},
        oemAccessoryIds:['demo-part']}],
      ['vehicle-listings','demo-listing',demoModel,{listing:{price:{amount:1299000,currency:'EUR'}}}],
      ['vehicle-variants','demo-variant',demoVariant,{variant:{version:'Standard',colour:'Galben',image:picture,availability:'on-order'}}],
      ['products','demo-part',demoPart,{slug:'demo-part',name:'Demo part',primaryImage:'products/fixture.webp',price:129900,currency:'RON'}],
    ];
    for (const [collection,key,id,payload] of records) {
      await demoDb.query("INSERT INTO frontend_demo_collections(name,audience,sources) VALUES($1,'public','[]') ON CONFLICT DO NOTHING",[collection]);
      await demoDb.query("INSERT INTO frontend_demo_records(collection,source_key,canonical_id,source_file,ordinal,payload) VALUES($1,$2,$3,'fixture',0,$4)",
        [collection,key,id,payload]);
    }
    await demoDb.query("INSERT INTO frontend_demo_links(from_collection,from_key,relationship,to_collection,to_key) VALUES('vehicles','demo-model','accessory','products','demo-part')");
    const demo=await get(make('models')+demoModel);
    assert.equal(demo.isDemo,true);
    assert.equal(demo.profile.description,'Demo summary');
    assert.equal(demo.specifications.cilindree,776);
    assert.equal(demo.demonstration.publicPath,'/vehicule/fabricant-fixture/vehicle-demo');
    assert.deepEqual(demo.demonstration.gallery,[picture]);
    assert.equal(demo.demonstration.features[0].title,'Demo equipment');
    assert.deepEqual(demo.demonstration.variants[0],{id:demoVariant,listingId:demoListing,year:2024,version:'Standard',
      colour:'Galben',image:picture,availability:'on-order',price:{amount:1299000,currency:'EUR'}});
    assert.deepEqual(demo.demonstration.accessories[0],{id:demoPart,slug:'demo-part',name:'Demo part',image:'products/fixture.webp',
      price:{amount:129900,currency:'RON'}});
    assert.equal((await get('showroom-oem?modelId='+demoModel)).total,0);
    assert.equal((await get(make('models')+model.id)).demonstration,undefined);
    await call('staff/'+make('models')+demoModel,{token:null,status:401});
  } finally {
    await demoDb.end();
  }
});
