const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {execFileSync}=require('node:child_process');
const {join}=require('node:path');
const {test}=require('node:test');
const {Pool}=require('pg');
const {createApp}=require('../dist/app.module');
const {S3Client,CreateBucketCommand,ListObjectsV2Command,DeleteObjectsCommand,DeleteBucketCommand,PutObjectCommand}=require('@aws-sdk/client-s3');
const sharp=require('sharp');

test('Showroom manages canonical manufacturers, models, configurations, offers, evidence and documents',async t=>{
  const url=new URL(process.env.TEST_DATABASE_URL);
  assert.ok(['127.0.0.1','localhost','[::1]'].includes(url.hostname));
  const pool=new Pool({connectionString:url.href}),schema='showroom_'+randomUUID().replaceAll('-','');
  await pool.query('CREATE SCHEMA '+schema);
  url.searchParams.set('options','-c search_path='+schema);
  Object.assign(process.env,{DATABASE_URL:url.href,ENVIRONMENT:'development',NODE_ENV:'development',DEV_STAFF_SESSIONS_ENABLED:'true',
    KM0_EMAIL_LOGIN_ENABLED:'false',BNR_IMPORT_ENABLED:'false',LOG_LEVEL:'silent'});
  const endpoint=process.env.SHOWROOM_TEST_S3_ENDPOINT;
  const imagePath='vehicles/fixture.png';
  const demoBytes=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jX1sAAAAASUVORK5CYII=','base64');
  if(endpoint) {
    assert.ok(['127.0.0.1','localhost','[::1]'].includes(new URL(endpoint).hostname));
    const bucket=schema.replaceAll('_','-'),credentials={accessKeyId:'test',secretAccessKey:'test'};
    Object.assign(process.env,{AWS_ENDPOINT_URL:endpoint,AWS_REGION:'us-east-1',AWS_S3_BUCKET:bucket,
      AWS_ACCESS_KEY_ID:credentials.accessKeyId,AWS_SECRET_ACCESS_KEY:credentials.secretAccessKey});
    const s3=new S3Client({endpoint,region:'us-east-1',credentials,forcePathStyle:true});
    await s3.send(new CreateBucketCommand({Bucket:bucket}));
    await s3.send(new PutObjectCommand({Bucket:bucket,Key:'assets/'+imagePath,ContentType:'image/png',Body:demoBytes}));
    t.after(async()=>{
      try {
        const {Contents=[]}=await s3.send(new ListObjectsV2Command({Bucket:bucket}));
        if(Contents.length)await s3.send(new DeleteObjectsCommand({Bucket:bucket,Delete:{Objects:Contents.map(({Key})=>({Key}))}}));
        await s3.send(new DeleteBucketCommand({Bucket:bucket}));
      } finally {s3.destroy();}
    });
  }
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
  async function call(path,{method='GET',body,status=method==='POST'?201:200,token=admin,headers={}}={}) {
    const response=await fetch(urlBase+'/v1/'+path,{method,headers:{...(token&&{authorization:'Bearer '+token}),'content-type':'application/json',...headers},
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

  const demoAsset='staff/showroom-assets/demo-image?path=';
  await call(demoAsset+encodeURIComponent(imagePath),{token:null,status:401});
  await call(demoAsset+encodeURIComponent('../vehicles/fixture.png'),{status:400});
  if(endpoint) {
    const file=await fetch(urlBase+'/v1/'+demoAsset+encodeURIComponent(imagePath),{headers:{authorization:'Bearer '+admin}});
    assert.equal(file.status,200);
    assert.equal(file.headers.get('content-type'),'image/png');
    assert.equal(file.headers.get('cache-control'),'private, no-store');
    assert.deepEqual(Buffer.from(await file.arrayBuffer()),demoBytes);
    await call(demoAsset+encodeURIComponent('vehicles/absent.png'),{status:404});
  }

  await call('staff/'+manager+'manufacturers',{token:null,status:401});
  await call('staff/'+manager+'manufacturers',{method:'POST',token:viewer,status:403,body:{name:'Forbidden',universes:['moto']}});
  const manufacturer=await post(manager+'manufacturers',{name:'Fabricant fixture',slug:'fabricant-fixture',universes:['moto','marine'],
    country:'România',description:'Descriere declarată',extendedDescription:'Descriere extinsă declarată'});
  assert.equal((await get(make('manufacturers')+manufacturer.id)).country,'România');
  assert.equal((await get(make('manufacturers')+manufacturer.id)).profile.description,'Descriere declarată');
  const regional=await get(manager+'manufacturers?country='+encodeURIComponent('românia'));
  assert.equal(regional.summary.attention,1);
  assert.equal(regional.summary.inactive,0);
  assert.deepEqual(regional.items.map(row=>row.id),[manufacturer.id]);
  assert.equal((await get(manager+'manufacturers?country=Italy')).summary.total,0);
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
  const specs=await patch(make('models')+model.id+'/specifications',{expectedRevision:1,values:{engine:'500 cm³'},typedValues:{cilindree:500}});
  await patch(make('models')+model.id+'/specifications',{expectedRevision:specs.revision,values:{},typedValues:{cilindree:'invalid'}},400);
  const editorial=await patch(make('models')+model.id+'/editorial',{expectedRevision:specs.revision,
    equipment:[{name:'Equipment fixture',description:'Confirmed feature',source:'Manufacturer reference'}],
    support:{service:'Service fixture',warranty:'Warranty reference',source:'https://example.test/support'}});
  const generation=await post(make('models')+model.id+'/generations',{expectedRevision:editorial.revision,name:'Generation fixture',productionStart:2023,productionEnd:null});
  const modelDetail=await get(make('models')+model.id);
  assert.equal(modelDetail.equipment[0].source,'Manufacturer reference');
  assert.equal(modelDetail.support.warranty,'Warranty reference');
  assert.equal(modelDetail.specificationDefinitions.find(item=>item.key==='cilindree').unit,'cm³');
  await post(make('models')+model.id+'/years',{expectedRevision:generation.revision,year:2020,generationId:modelDetail.generationRows[0].id},400);
  const year=await post(make('models')+model.id+'/years',{expectedRevision:generation.revision,year:2026,generationId:modelDetail.generationRows[0].id});
  await life('models',model.id,year.revision,'published');
  const variant=await post(manager+'configurations',{modelId:model.id,code:'vehicle-fixture',label:'Config fixture',modelYear:2026,specifications:{finish:'mat'}});
  await post(manager+'configurations',{modelId:model.id,code:'wrong-year-fixture',label:'Invalid model year',modelYear:2027,specifications:{}},400);
  await post(manager+'configurations',{modelId:model.id,code:'vehicle-fixture',label:'Duplicate configuration',modelYear:2026,specifications:{}},409);
  const variantDetail=await get(make('configurations')+variant.id);
  assert.equal(variantDetail.listingId,null);
  assert.equal(variantDetail.inheritedSpecifications.cilindree,500);
  assert.equal((await call('public/vehicles/'+model.id)).variants.length,0);
  const editedVariant=await patch(make('configurations')+variant.id,{expectedRevision:1,code:'vehicle-fixture',label:'Config revizuit',modelYear:2026,
    colour:'Roșu / Albastru',specifications:{finish:'mat'},typedValues:{cilindree:510}});
  assert.equal((await get(make('configurations')+variant.id)).specifications.cilindree,510);
  assert.equal((await get(manager+'configurations?q=Ro%C8%99u')).items[0].colour,'Roșu / Albastru');
  assert.equal((await get(make('configurations')+variant.id)).colour,'Roșu / Albastru');
  await life('configurations',variant.id,editedVariant.revision,'published');
  assert.equal((await call('public/vehicles/'+model.id)).variants[0].id,variant.id);
  const terms={reference:'LIST-77',saleMode:'quote_required',amountMinor:null,currency:null,priceVisibility:null,locationId:location.id,
    availability:'on_order',availabilityEvidence:'Confirmare fixture',validUntil:null,conditions:'Reguli fixture',vehicleCondition:'new',publicTitle:'',publicDescription:''};
  await post(manager+'listings',{variantId:variant.id,...terms,saleMode:'direct_purchase'},400);
  await post('vehicles/'+model.id+'/variants',{code:'direct-fixture',label:'Direct fixture',modelYear:2026,
    specifications:{},saleMode:'direct_purchase'},400);
  const listing=await post(manager+'listings',{variantId:variant.id,...terms});
  assert.equal((await get(make('configurations')+variant.id)).listingId,listing.id);
  await post(manager+'listings',{variantId:variant.id,...terms},409);
  await patch(make('listings')+listing.id,{expectedRevision:1,...terms,saleMode:'direct_purchase'},400);
  await patch('showroom/listings/'+listing.id,{expectedRevision:1,saleMode:'direct_purchase'},400);
  const historicalDb=new Pool({connectionString:url.href});
  try {
    await historicalDb.query("UPDATE vehicle_listings SET sale_mode='direct_purchase',publication_state='published',amount_minor=189900,currency='EUR',price_visibility='fixed' WHERE id=$1",[listing.id]);
    const historic=await get(make('listings')+listing.id);
    assert.equal(historic.saleMode,'direct_purchase');
    assert.equal(historic.amountMinor,'189900');
    assert.deepEqual(historic.blocking,['legacy_sale_mode']);
    assert.equal((await get(manager+'listings?attention=yes')).total,1);
    await life('listings',listing.id,1,'published',409);
    const publicHistoric=(await call('public/vehicles/'+model.id)).variants[0].listing;
    assert.equal(publicHistoric.saleMode,'quote_required');
    assert.equal(publicHistoric.amountMinor,'189900');
    assert.equal((await get(make('listings')+listing.id)).saleMode,'direct_purchase');
  } finally {
    await historicalDb.end();
  }
  const listingEdit=await patch(make('listings')+listing.id,{expectedRevision:1,...terms,amountMinor:'199900',currency:'EUR',priceVisibility:'fixed'});
  const listingPublication=await life('listings',listing.id,listingEdit.revision,'published');
  const publicVariant=(await call('public/vehicles/'+model.id)).variants[0];
  assert.equal(publicVariant.listing.amountMinor,'199900');
  assert.equal((await get(manager+'listings?attention=no')).total,1);
  const enquiry=await call('public/sales/enquiries',{method:'POST',token:null,headers:{'idempotency-key':randomUUID()},body:{
    enquiryType:'quote',contact:{name:'Showroom fixture',email:'showroom-enquiry@example.test',phone:''},context:{listingId:listing.id},
  }});
  assert.equal((await get(make('listings')+listing.id+'/enquiries')).items[0].id,enquiry.id);
  const availabilityEnquiry=await call('public/sales/enquiries',{method:'POST',token:null,headers:{'idempotency-key':randomUUID()},body:{
    enquiryType:'availability',contact:{name:'Showroom fixture',email:'showroom-enquiry@example.test'},context:{listingId:listing.id},
  }});
  assert.equal((await get('sales/enquiries/'+availabilityEnquiry.id)).context.enquiryType,'availability');
  await call('public/sales/enquiries',{method:'POST',token:null,status:400,body:{
    enquiryType:'deposit',contact:{name:'Showroom fixture',email:'showroom-enquiry@example.test'},context:{listingId:listing.id},
  }});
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
  const associated=await get('showroom-documents?q=Vehicle%20fixture');
  assert.equal(associated.items[0].id,doc.id);
  assert.match(associated.items[0].applicabilityLabel,/Vehicle fixture/);
  assert.equal((await get(make('manufacturers')+manufacturer.id)).documentCount,1);
  assert.equal((await get(make('models')+model.id)).documentCount,1);
  assert.equal((await get('showroom-documents?view=associations')).total,1);
  assert.equal((await get('showroom-documents?view=evidence')).total,0);
  const draft=await patch('showroom-documents/'+doc.id+'/lifecycle',{expectedRevision:1,status:'published'});
  const internal=await post('showroom-documents',{...docInput,title:'Contract privat fixture',type:'agreement',externalUrl:'https://example.test/internal.pdf',visibility:'internal'});
  await patch('showroom-documents/'+internal.id+'/lifecycle',{expectedRevision:1,status:'published'},409);
  const part=await post('showroom-oem',{variantId:variant.id,productVariantId:sku.id,title:'Fixture part',reference:'OEM-F1',evidence:'Manual fixture',
    sourceType:'catalogue',locator:'p. 3',documentId:doc.id,verdict:'compatible',conditions:'Montaj conform manualului',supersedesId:null});
  const review=await patch('showroom-oem/'+part.id+'/lifecycle',{expectedRevision:1,status:'review',reason:'Verifică manualul'});
  assert.equal((await get('showroom-oem?view=review&manufacturerId='+manufacturer.id)).total,1);
  await patch('showroom-oem/'+part.id+'/lifecycle',{expectedRevision:review.revision,status:'verified',reason:'Dovadă verificată'});
  assert.equal((await get('showroom-oem?view=review')).total,0);
  assert.equal((await get('showroom-oem?view=references&verdict=compatible')).total,1);
  assert.equal((await get('showroom-documents?view=evidence')).total,1);
  assert.equal((await get('showroom-oem?modelId='+model.id)).items[0].status,'verified');
  assert.equal((await get('showroom-oem/'+part.id)).engineVerdict,null);

  const facet='showroom-manager/models/'+model.id+'/fitment';
  const publicAccessories='public/vehicles/'+model.id+'/accessories?configurationId='+variant.id;
  const productFitment='products/'+product.id+'/compatibility';
  const partVersion=(await get('products/'+product.id)).version;
  await patch(productFitment,{expectedVersion:partVersion,mode:'vehicle_specific'});
  const kit=await post('products',{categoryId:category.id,name:'Fixture mounting kit'});
  const kitSku=await post('products/'+kit.id+'/variants',{sku:'MOUNT-FIXTURE',label:'Montaj',attributes:{}});
  const spareConfiguration=await post(manager+'configurations',{
    modelId:model.id,code:'fitment-spare',label:'Exclus fixture',modelYear:2026,specifications:{},
  });
  const proposal={
    productId:product.id,productVariantId:sku.id,applicability:'years',configurationIds:[],
    excludedConfigurationIds:[spareConfiguration.id],fromYear:2026,toYear:2026,verdict:'conditional',
    origin:'oem',usage:'accessory',conditions:'Montaj conform manualului',exclusions:'Echiparea urbană',
    requiredComponentIds:[kitSku.id],evidenceType:'manufacturer_catalogue',evidence:'Manual fixture',
    documentId:doc.id,documentPage:3,notes:'Dovadă fixture pentru test',
  };
  await call('staff/'+facet,{method:'POST',body:proposal,status:403,token:viewer});
  await post(facet,{...proposal,fromYear:2025},400);
  await post(facet,{...proposal,excludedConfigurationIds:[randomUUID()]},400);
  await post(facet,{...proposal,conditions:null},400);
  await post(facet,{...proposal,excludedConfigurationIds:[]},400);
  assert.equal((await get(facet+'/options?q=OEM-FIXTURE')).items[0].productId,product.id);
  assert.equal((await get(facet+'/options?variants=true&productId='+product.id)).items[0].productVariantId,sku.id);
  const association=await post(facet,proposal);
  await post(facet,proposal,409);
  await post(facet,{...proposal,productVariantId:null,origin:'aftermarket'},409);
  const pending=await get(facet+'?q=OEM-F1&view=review&configurationId='+variant.id+'&limit=1');
  assert.equal(pending.total,1);
  assert.equal(pending.summary.review,1);
  assert.equal(pending.items[0].verification,'pending');
  assert.equal(pending.items[0].verdict,'conditional');
  assert.equal(pending.items[0].requiredComponents[0].id,kitSku.id);
  assert.deepEqual(pending.items[0].configurations.map(row=>row.id),[variant.id]);
  assert.equal(pending.items[0].documentPage,3);
  assert.equal(pending.items[0].id,association.id);
  assert.equal((await get(facet+'?configurationId='+spareConfiguration.id)).total,0);
  assert.equal((await get(productFitment+'?needsReview=true')).items[0].verification,'pending');
  assert.equal((await get('showroom-oem/'+part.id)).engineVerdict,null);
  assert.deepEqual((await call(publicAccessories,{token:null})).items,[]);
  const fixtureDb=new Pool({connectionString:url.href});
  try {
    await fixtureDb.query('UPDATE products SET published_at=now() WHERE id = ANY($1::uuid[])',[[product.id,kit.id]]);
  } finally { await fixtureDb.end(); }
  const refreshed=await patch(facet+'/'+association.id,{expectedRevision:association.revision,fitment:{...proposal,notes:'Notă editată'}});
  assert.equal((await get(facet+'/'+association.id)).notes,'Notă editată');
  await patch(facet+'/'+association.id,{expectedRevision:association.revision,fitment:proposal},409);
  const approved=await patch(facet+'/'+association.id+'/review',{
    expectedRevision:refreshed.revision,status:'verified',reason:'Manualul include montajul și componentele necesare',
  });
  assert.notEqual(approved.revision,refreshed.revision);
  assert.equal((await get(facet+'?view=oem')).summary.oem,1);
  assert.equal((await get(productFitment+'?needsReview=true')).total,0);
  assert.deepEqual((await call(publicAccessories+'&origin=aftermarket',{token:null})).items,[]);
  assert.equal((await get('showroom-oem/'+part.id)).engineVerdict,'compatible');
  const accessoryPage=await call(publicAccessories,{token:null});
  assert.deepEqual(accessoryPage.items.map(item=>[item.productId,item.verdict,item.origin,item.requiredComponentIds]),[
    [product.id,'conditional','oem',[kitSku.id]],
  ]);
  assert.equal(accessoryPage.items[0].notes,undefined);
  assert.equal((await call('public/compatibility?vehicleVariantId='+variant.id+'&productVariantId='+sku.id,{token:null})).verdict,'unknown');
  assert.ok((await get(manager+'models/'+model.id+'/audit')).items.some(event=>event.action==='compatibility.fitment.verified'));
  const undoPublication=new Pool({connectionString:url.href});
  try {
    await undoPublication.query('UPDATE products SET published_at=NULL WHERE id = ANY($1::uuid[])',[[product.id,kit.id]]);
  } finally { await undoPublication.end(); }

  await patch('showroom-documents/'+doc.id+'/lifecycle',{expectedRevision:draft.revision,status:'archived'},409);
  const next=await post('showroom-documents',{...docInput,versionLabel:'2',supersedesId:doc.id});
  await patch('showroom-documents/'+next.id+'/lifecycle',{expectedRevision:1,status:'published'});
  assert.equal((await get('showroom-documents/'+next.id+'/versions')).items.length,2);
  assert.equal((await get('showroom-documents/'+next.id+'/associations')).items[0].targetId,variant.id);
  assert.equal((await get(make('models')+model.id)).documentCount,1);
  assert.equal((await get('showroom-documents?view=versions')).total,2);
  const sealed=await get('showroom-documents/'+doc.id);
  assert.equal(sealed.sealed,true);
  await patch('showroom-documents/'+doc.id,{...docInput,expectedRevision:sealed.revision,title:'Changed sealed document'},409);
  const headers='vehicle_variant_id,product_variant_id,title,oem_reference,evidence,source_type,verdict,conditions,evidence_document_id';
  const batch=await post('showroom-imports/oem',{source:'Fixture import',csv:headers+'\n'+[variant.id,'OEM-FIXTURE','Second OEM','OEM-F2','Dovadă','catalogue','unknown','',doc.id].join(',')});
  assert.equal((await get('showroom-imports/oem')).items[0].items[0].valid,true);
  await post('showroom-imports/oem/'+batch.id+'/apply',{reviewed:true});
  await post('showroom-imports/oem/'+batch.id+'/apply',{reviewed:true});
  assert.equal((await get('showroom-oem')).total,2);
  assert.equal((await get('showroom-imports/oem/'+batch.id)).applied,1);
  const duplicate=[variantDetail.code,'OEM-FIXTURE','Third OEM','OEM-F3','Dovadă','catalogue','unknown','',doc.id].join(',');
  const invalidBatch=await post('showroom-imports/oem',{source:'Error fixture',csv:[headers,duplicate,duplicate].join('\n')});
  const invalidRows=(await get('showroom-imports/oem/'+invalidBatch.id)).items;
  assert.equal(invalidRows[0].valid,true);
  assert.equal(invalidRows[1].valid,false);
  await post('showroom-imports/oem/'+invalidBatch.id+'/apply',{reviewed:true},409);
  await call('staff/showroom-imports/oem/'+batch.id,{token:viewer,status:403});

  const demoManufacturer=randomUUID(),demoModel=randomUUID(),demoVariant=randomUUID(),demoListing=randomUUID(),demoPart=randomUUID();
  const demoDb=new Pool({connectionString:url.href});
  try {
    await demoDb.query("INSERT INTO manufacturers(id,slug,name,universes,is_demo) VALUES($1,'fabricant-demo','Fabricant demo',ARRAY['moto'],true)",[demoManufacturer]);
    await demoDb.query('INSERT INTO vehicles(id,manufacturer_id,slug,model,universe,is_demo) VALUES($1,$2,$3,$4,$5,true)',
      [demoModel,demoManufacturer,'vehicle-demo','Demo vehicle','moto']);
    await demoDb.query("INSERT INTO vehicle_variants(id,vehicle_id,label,code,model_year,specifications,is_demo) VALUES($1,$2,$3,$4,2024,'{}',true)",
      [demoVariant,demoModel,'Standard','demo-variant']);
    await demoDb.query("INSERT INTO vehicle_listings(id,variant_id,sale_mode,is_demo) VALUES($1,$2,'quote_required',true)",[demoListing,demoVariant]);
    for (const [kind, operationalId, demoId] of [
      ['manufacturers',manufacturer.id,demoManufacturer],['models',model.id,demoModel],
      ['configurations',variant.id,demoVariant],['listings',listing.id,demoListing],
    ]) {
      for (const [scope,id] of [['operational',operationalId],['demo',demoId]]) {
        const result=await get(manager+kind+'?scope='+scope);
        const expectedIds=kind==='configurations'&&scope==='operational'?[operationalId,spareConfiguration.id]:[id];
        assert.equal(result.total,expectedIds.length);
        assert.equal(result.summary.total,expectedIds.length);
        assert.deepEqual(new Set(result.items.map(item=>item.id)),new Set(expectedIds));
      }
      const empty=await get(manager+kind+'?scope=demo&q=no-showroom-match');
      assert.equal(empty.summary.total,0);
    }
    const sorted=await get(manager+'manufacturers?sort=models&limit=1');
    const nextSorted=await get(manager+'manufacturers?sort=models&limit=1&offset=1');
    assert.equal(sorted.hasMore,true);
    assert.equal(nextSorted.hasMore,false);
    assert.notEqual(sorted.items[0].id,nextSorted.items[0].id);
    const manufacturerSelector=await get(manager+'options/manufacturers?usage=associate&scope=operational&q=no-match&selectedId='+demoManufacturer);
    assert.deepEqual(manufacturerSelector.items,[]);
    assert.equal(manufacturerSelector.selected.id,demoManufacturer);
    assert.equal(manufacturerSelector.selected.reason,'demo');
    assert.equal((await get(manager+'options/configurations?usage=browse&scope=demo')).items[0].reason,null);
    assert.equal((await get(manager+'options/configurations?usage=listing&scope=operational')).items.find(item=>item.id===variant.id).reason,'listing_exists');
    assert.equal((await get(manager+'options/models?usage=configuration&scope=demo&selectedId='+demoModel)).selected.reason,null);
    assert.equal((await get(manager+'options/models?usage=associate&scope=demo&selectedId='+demoModel)).selected.reason,'demo');
    await call('staff/'+manager+'options/manufacturers',{token:null,status:401});
    await post(manager+'models',{manufacturerId:demoManufacturer,model:'Cross-scope fixture',universe:'moto'},404);
    const demoConfigInput={modelId:demoModel,code:'demo-test-config',label:'Configurație demo de test',modelYear:2024,
      specifications:{},typedValues:{putere:48}};
    await call('staff/'+manager+'configurations',{method:'POST',token:viewer,status:403,body:demoConfigInput});
    await post(manager+'configurations',{...demoConfigInput,modelYear:2025},400);
    const demoCreated=await post(manager+'configurations',demoConfigInput);
    const newConfigPath=make('configurations')+demoCreated.id;
    const newConfig=await get(newConfigPath);
    assert.equal(newConfig.isDemo,true);
    assert.equal(newConfig.status,'draft');
    assert.equal(newConfig.listingId,null);
    assert.equal(newConfig.specifications.putere,48);
    assert.deepEqual((await get(manager+'configurations?modelId='+demoModel+'&scope=demo&q=demo-test-config')).items.map(row=>row.id),[demoCreated.id]);
    assert.equal((await get(manager+'configurations?scope=operational&q=demo-test-config')).total,0);
    assert.ok((await get(newConfigPath+'/audit')).items.some(item=>item.action==='showroom.configurations.create'));
    await life('configurations',demoCreated.id,demoCreated.revision,'published',404);
    await post(manager+'listings',{variantId:demoCreated.id,...terms},404);
    await post(manager+'listings',{variantId:demoVariant,...terms},404);
    const demoMakerPath=make('manufacturers')+demoManufacturer;
    const makerIdentity={expectedRevision:1,name:'Fabricant demo editat',displayName:'Fabricant demo afișat',slug:'fabricant-demo',universes:['moto'],
      website:'https://example.test/demo',country:'România',description:'Descriere demo editată',extendedDescription:'Profil demonstrativ'};
    await call('staff/'+demoMakerPath,{method:'PATCH',token:viewer,status:403,body:makerIdentity});
    await patch(demoMakerPath,{...makerIdentity,slug:'alt-fabricant-demo'},409);
    await patch(demoMakerPath,{...makerIdentity,universes:['velo']},409);
    const makerChange=await patch(demoMakerPath,makerIdentity);
    const maker=await get(demoMakerPath);
    assert.equal(maker.officialName,makerIdentity.name);
    assert.equal(maker.name,makerIdentity.displayName);
    assert.equal(maker.profile.description,makerIdentity.description);
    assert.equal(maker.country,makerIdentity.country);
    assert.deepEqual(maker.configuredUniverses,['moto']);
    assert.equal(maker.slugLocked,true);
    assert.equal(maker.isDemo,true);
    assert.equal(maker.status,'draft');
    await patch(demoMakerPath,makerIdentity,409);
    await life('manufacturers',demoManufacturer,makerChange.revision,'published',404);
    assert.ok((await get(demoMakerPath+'/audit')).items.some(item=>item.action==='showroom.manufacturers.identity'));
    await demoDb.query('INSERT INTO products(id,category_id,slug,name,is_demo) VALUES($1,$2,$3,$4,true)',
      [demoPart,category.id,'demo-part','Demo part']);
    const picture='vehicles/fixture.webp';
    const records=[
      ['manufacturers','fabricant-demo',demoManufacturer,{logo:'vehicles/fixture-logo.png'}],
      ['vehicles','demo-model',demoModel,{brandId:'fabricant-demo',slug:'vehicle-demo',segment:'adventure',specs:{cilindree:776},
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
    const demoFitmentPath=make('models')+demoModel+'/fitment';
    const demoFitment={...proposal,productId:demoPart,productVariantId:null,applicability:'configurations',
      configurationIds:[demoVariant],excludedConfigurationIds:[],fromYear:null,toYear:null,origin:'oem',
      verdict:'compatible',conditions:null,exclusions:null,requiredComponentIds:[],documentId:null,documentPage:null};
    await post(demoFitmentPath,{...demoFitment,demoScenario:{reference:'DEMO-TEST'}},400);
    const fixture=await post(demoFitmentPath,demoFitment);
    await demoDb.query(`UPDATE compatibility_assertions SET fitment_details=fitment_details||$2::jsonb
      WHERE association_id=$1`,[fixture.id,JSON.stringify({demoScenario:{reference:'DEMO-TEST',conflictEvidence:'Conflicting demo evidence'}})]);
    const demoScope=(await get(demoFitmentPath+'?view=oem&q=DEMO-TEST')).items;
    assert.equal(demoScope.length,1);
    assert.equal((await get(demoFitmentPath+'?demo=true&view=oem&q=DEMO-TEST')).total,1);
    assert.equal((await get(demoFitmentPath+'?demo=false')).total,0);
    assert.equal(demoScope[0].demo,true);
    assert.equal(demoScope[0].demoReview,false);
    assert.equal(demoScope[0].conflictEvidence,'Conflicting demo evidence');
    await patch(demoFitmentPath+'/'+fixture.id+'/review',{expectedRevision:fixture.revision,status:'verified',reason:'Check outside local fixture DB'},409);
    await demoDb.query("UPDATE compatibility_assertions SET verification_status='verified' WHERE association_id=$1",[fixture.id]);
    assert.equal((await demoDb.query('SELECT 1 FROM current_compatibility_rules WHERE association_id=$1',[fixture.id])).rowCount,0);
    const demoProductRules=await get('products/'+demoPart+'/compatibility');
    assert.equal(demoProductRules.summary.compatible,0);
    assert.equal(demoProductRules.items[0].demo,true);
    assert.deepEqual((await call('public/vehicles/'+demoModel+'/accessories?configurationId='+demoVariant,{token:null})).items,[]);
    const demo=await get(make('models')+demoModel);
    assert.equal(demo.isDemo,true);
    assert.equal(demo.profile.description,'Demo summary');
    assert.equal(demo.specifications.cilindree,776);
    assert.equal(demo.demonstration.publicPath,'/vehicule/fabricant-demo/vehicle-demo');
    assert.deepEqual(demo.demonstration.gallery,[picture]);
    const demoColour=await get(make('configurations')+'?modelId='+demoModel+'&q=Galben&limit=10');
    assert.equal(demoColour.total,1);
    assert.equal(demoColour.items[0].id,demoVariant);
    assert.equal((await get(make('configurations')+'?scope=operational&q=Galben')).total,0);
    const logoOptions=await get(manager+'options/manufacturers?scope=demo&q=Fabricant&limit=1');
    assert.equal(logoOptions.items[0].demoLogo,'vehicles/fixture-logo.png');
    assert.ok((await get(manager+'options/manufacturers?scope=operational&q=Fabricant')).items.every(item=>item.id!==demoManufacturer&&!item.demoLogo));
    const demos=await get(make('models')+'?scope=demo&q=vehicle-demo');
    assert.equal(demos.items.find(item=>item.id===demoModel)?.demoImage,picture);
    assert.equal((await get(make('models')+'?scope=demo&discipline=adventure')).items[0].discipline,'Adventure');
    const operationalModels=await get(make('models')+'?scope=operational&limit=1&discipline=Adventure');
    assert.ok(operationalModels.summary.disciplines.includes('Adventure'));
    assert.equal(operationalModels.items[0].demoImage,undefined);
    assert.equal(demo.demonstration.features[0].title,'Demo equipment');
    assert.deepEqual(demo.demonstration.variants[0],{id:demoVariant,listingId:demoListing,year:2024,version:'Standard',
      colour:'Galben',image:picture,availability:'on-order',price:{amount:1299000,currency:'EUR'}});
    const demoVariantPath=make('configurations')+demoVariant;
    const importedConfiguration=await get(demoVariantPath);
    const demoConfigUpdate={expectedRevision:importedConfiguration.revision,code:importedConfiguration.code,
      label:'Standard editat',modelYear:2024,specifications:{},typedValues:{putere:49}};
    await call('staff/'+demoVariantPath,{method:'PATCH',token:viewer,status:403,body:demoConfigUpdate});
    const savedConfig=await patch(demoVariantPath,demoConfigUpdate);
    await patch(demoVariantPath,demoConfigUpdate,409);
    const savedImported=await get(demoVariantPath);
    assert.equal(savedImported.label,demoConfigUpdate.label);
    assert.equal(savedImported.specifications.putere,49);
    assert.equal(savedImported.listingId,demoListing);
    assert.equal(savedImported.isDemo,true);
    assert.equal(savedImported.status,importedConfiguration.status);
    assert.equal((await get(make('models')+demoModel)).demonstration.variants[0].version,demoConfigUpdate.label);
    assert.ok((await get(demoVariantPath+'/audit')).items.some(item=>item.action==='showroom.configurations.identity'));
    assert.deepEqual(demo.demonstration.accessories[0],{id:demoPart,slug:'demo-part',name:'Demo part',image:'products/fixture.webp',
      price:{amount:129900,currency:'RON'}});
    assert.equal((await get('showroom-oem?modelId='+demoModel)).total,0);
    assert.equal((await get(make('models')+model.id)).demonstration,undefined);
    await call('staff/'+make('models')+demoModel,{token:null,status:401});

    const demoPath=make('models')+demoModel;
    const identity={expectedRevision:demo.revision,manufacturerId:demoManufacturer,slug:demo.slug,universe:demo.universe,
      model:'Demo model editat',discipline:null,description:'Rezumat editat',extendedDescription:'',publicVideo:null};
    await call('staff/'+demoPath,{method:'PATCH',token:viewer,status:403,body:identity});
    await patch(demoPath,{...identity,slug:'vehicul-mutated'},409);
    await patch(demoPath,{...identity,manufacturerId:manufacturer.id},409);
    const demoIdentity=await patch(demoPath,identity);
    await patch(demoPath,identity,409);
    const technicalEdit={expectedRevision:demoIdentity.revision,values:{putere:'84 CP',trepte:6,roataFata:21},
      typedValues:{tipMotor:'Doi cilindri',transmisie:'Personalizată',cuplu:33,rezervor:null},
      customSpecifications:[{label:'Gardă la sol',value:'220 mm'}]};
    await patch(demoPath+'/specifications',{...technicalEdit,customSpecifications:[
      {label:'Gardă la sol',value:'220 mm'},{label:'Garda la sol',value:'225 mm'}]},400);
    await patch(demoPath+'/specifications',{...technicalEdit,customSpecifications:[{label:'Putere',value:'100 CP'}]},400);
    await call('staff/'+demoPath+'/specifications',{method:'PATCH',token:viewer,status:403,body:technicalEdit});
    const demoSpecs=await patch(demoPath+'/specifications',technicalEdit);
    await patch(demoPath+'/specifications',technicalEdit,409);
    const demoGeneration=await post(demoPath+'/generations',{expectedRevision:demoSpecs.revision,name:'Generație demo',productionStart:2024,productionEnd:null});
    const edited=await get(demoPath);
    assert.equal(edited.name,identity.model);
    assert.equal(edited.discipline,null);
    assert.equal(edited.profile.description,identity.description);
    assert.equal(edited.demonstration.introduction,'');
    assert.deepEqual(edited.specifications,{putere:'84 CP',trepte:6,roataFata:21,tipMotor:'Doi cilindri',transmisie:'Personalizată',cuplu:33});
    assert.deepEqual(edited.customSpecifications,technicalEdit.customSpecifications);
    const byGeneration=await get(make('models')+'?scope=demo&generation=Genera%C8%9Bie%20demo');
    assert.ok(byGeneration.summary.generations.includes('Generație demo'));
    assert.deepEqual(byGeneration.items.map(item=>item.id),[demoModel]);
    const demoYear=await post(demoPath+'/years',{expectedRevision:demoGeneration.revision,year:2024,generationId:edited.generationRows[0].id});
    assert.equal((await get(demoPath)).yearRows[0].inferred,false);
    const {customSpecifications,...legacyEdit}=technicalEdit;
    const legacySaved=await patch(demoPath+'/specifications',{...legacyEdit,expectedRevision:demoYear.revision});
    assert.deepEqual((await get(demoPath)).customSpecifications,customSpecifications);
    const cleared=await patch(demoPath+'/specifications',{...legacyEdit,expectedRevision:legacySaved.revision,customSpecifications:[]});
    assert.deepEqual((await get(demoPath)).customSpecifications,[]);


    const imageId=randomUUID();
    const {rows:[actor]}=await demoDb.query('SELECT id FROM staff_accounts WHERE email=$1',[email]);
    await demoDb.query(`INSERT INTO showroom_assets(id,vehicle_id,kind,title,filename,mime,bytes,bucket,object_key,visibility,created_by,completed_at)
      VALUES($1,$2,'image','Imagine demo','fixture.webp','image/webp',1,'fixture','fixture','public',$3,now())`,
      [imageId,demoModel,actor.id]);
    const imagePath=demoPath+'/assets/'+imageId;
    const demoPrimary=await patch(imagePath,{expectedRevision:cleared.revision,action:'primary'});
    assert.equal((await get(demoPath)).assetId,imageId);
    await call('public/showroom-assets/'+imageId,{token:null,status:404});
    assert.equal((await get(demoPath+'/assets?kind=image')).items[0].id,imageId);
    assert.ok((await get(demoPath+'/audit')).items.some(item=>item.action==='showroom.models.identity'));
    await life('models',demoModel,demoPrimary.revision,'published',404);

    process.env.ENVIRONMENT='test';
    try {
      const options=await get(manager+'options/manufacturers?scope=demo&selectedId='+demoManufacturer);
      assert.deepEqual(options.items,[]);
      assert.equal(options.selected,null);
      await post(manager+'configurations',demoConfigInput,404);
      await patch(demoVariantPath,{...demoConfigUpdate,expectedRevision:savedConfig.revision},404);
      await patch(demoMakerPath,{...makerIdentity,expectedRevision:makerChange.revision},404);
      await call('staff/'+demoPath,{status:404});
      await patch(demoPath+'/specifications',{expectedRevision:demoPrimary.revision,values:{}},404);
      await patch(imagePath,{expectedRevision:demoPrimary.revision,action:'archive'},404);
      await call('staff/showroom-assets/'+imageId,{status:404});
      await call(demoAsset+encodeURIComponent('vehicles/fixture.png'),{status:404});
      assert.deepEqual((await get(demoPath+'/assets?kind=image')).items,[]);
    } finally {
      process.env.ENVIRONMENT='development';
    }
    const demoArchive=await patch(imagePath,{expectedRevision:demoPrimary.revision,action:'archive'});
    assert.equal((await get(demoPath)).assetId,null);
    await patch(demoPath+'/specifications',{expectedRevision:demoArchive.revision,values:{}});
    assert.deepEqual((await get(demoPath)).specifications,{});
    await demoDb.query("UPDATE frontend_demo_records SET payload=payload-'detail' WHERE collection='vehicles' AND canonical_id=$1",[demoModel]);
    const photoOnly=await get(demoPath);
    assert.equal(photoOnly.demoImage,picture);
    assert.equal(photoOnly.demonstration,undefined);
  } finally {
    await demoDb.end();
  }

  for(const [universe,key,value] of [['velo','roti',29],['atv-ssv','sarcinaUtila',100],['snow','senila',3200],['marine','lungime',5.5]]) {
    const marker='universe-'+universe;
    const m=await post(manager+'manufacturers',{name:marker,universes:[universe]});
    const v=await post(manager+'models',{manufacturerId:m.id,model:marker,universe});
    const a=await patch(make('models')+v.id+'/specifications',{expectedRevision:1,values:{},typedValues:{[key]:value}});
    await post(make('models')+v.id+'/years',{expectedRevision:a.revision,year:2026,generationId:null});
    const c=await post(manager+'configurations',{modelId:v.id,code:marker,label:'Configuration',modelYear:2026,specifications:{}});
    const l=await post(manager+'listings',{variantId:c.id,...terms,reference:marker});
    const d=await post('showroom-documents',{...docInput,title:marker,externalUrl:'https://example.test/'+marker,
      association:{target:'configuration',targetId:c.id,generationId:null,year:null,note:''}});
    const o=await post('showroom-oem',{variantId:c.id,productVariantId:sku.id,title:marker,reference:marker,evidence:'Dovadă fixture',
      sourceType:'catalogue',locator:'p. 3',documentId:d.id,verdict:'unknown',conditions:'',supersedesId:null});
    for(const [path,id] of [['manufacturers',m.id],['models',v.id],['configurations',c.id],['listings',l.id]]) {
      const page=await get(manager+path+'?scope=operational&universe='+universe+'&q='+marker);
      assert.deepEqual(page.items.map(row=>row.id),[id]);
      assert.equal(page.summary.total,1);
    }
    assert.equal((await get(make('configurations')+c.id)).inheritedSpecifications[key],value);
    assert.equal((await get('showroom-documents?view=associations&variantId='+c.id+'&universe='+universe)).items[0].id,d.id);
    assert.equal((await get('showroom-oem?view=references&variantId='+c.id+'&universe='+universe)).items[0].id,o.id);
  }

  await t.test('private document and manufacturer logo storage', {skip:!endpoint}, async()=>{
    const image=await sharp({create:{width:20,height:16,channels:3,background:'#ea5b30'}}).png().toBuffer();
    async function upload(path,file) {
      const body=new FormData();
      for(const [key,value] of Object.entries(path.fields))body.append(key,value);
      body.append('file',new Blob([file],{type:'image/png'}),'fixture.png');
      const response=await fetch(path.url,{method:'POST',body});
      assert.ok(response.ok,await response.text());
    }
    const fresh=await post(manager+'manufacturers',{name:'Media fixture',universes:['moto']});
    const assetPath=make('manufacturers')+fresh.id+'/assets';
    const file={expectedRevision:1,filename:'fixture.png',mime:'image/png',bytes:image.length};
    const logo=await post(assetPath,{...file,kind:'logo',title:'Logo fixture',visibility:'public'});
    await upload(logo,image);
    const firstLogo=await post(assetPath+'/complete',{expectedRevision:1,uploadId:logo.uploadId});
    const [stored]= (await get(assetPath)).items;
    assert.equal(stored.mime,'image/png');
    const authenticated=await fetch(urlBase+'/v1/staff/showroom-assets/'+stored.id,{headers:{authorization:'Bearer '+admin}});
    assert.equal(authenticated.status,200);
    assert.equal((await fetch(urlBase+'/v1/public/showroom-assets/'+stored.id)).status,404);
    assert.equal((await get(make('manufacturers')+fresh.id)).assetId,logo.uploadId);
    const withUploadedLogo=await get(manager+'options/manufacturers?selectedId='+fresh.id);
    assert.equal(withUploadedLogo.selected.logoId,logo.uploadId);
    const replacement=await post(assetPath,{...file,expectedRevision:firstLogo.revision,kind:'logo',title:'Replacement fixture',visibility:'public'});
    await upload(replacement,image);
    const replaced=await post(assetPath+'/complete',{expectedRevision:firstLogo.revision,uploadId:replacement.uploadId});
    assert.equal((await get(make('manufacturers')+fresh.id)).assetId,replacement.uploadId);
    await patch(assetPath+'/'+replacement.uploadId,{expectedRevision:firstLogo.revision,action:'archive'},409);
    await patch(assetPath+'/'+replacement.uploadId,{expectedRevision:replaced.revision,action:'archive'});
    assert.equal((await get(make('manufacturers')+fresh.id)).assetId,null);
    const demoPath=make('manufacturers')+demoManufacturer;
    const demoAssetPath=demoPath+'/assets';
    const {revision:demoRevision}=await get(demoPath);
    const demoLogoInput={...file,expectedRevision:demoRevision,kind:'logo',title:'Demo logo fixture',visibility:'public'};
    await post(demoAssetPath,{...demoLogoInput,kind:'image'},409);
    await call('staff/'+demoAssetPath,{method:'POST',token:viewer,status:403,body:demoLogoInput});
    const demoLogo=await post(demoAssetPath,demoLogoInput);
    await upload(demoLogo,image);
    const demoAsset=await post(demoAssetPath+'/complete',{expectedRevision:demoRevision,uploadId:demoLogo.uploadId});
    assert.equal((await get(demoPath)).assetId,demoLogo.uploadId);
    assert.equal((await fetch(urlBase+'/v1/staff/showroom-assets/'+demoLogo.uploadId,{headers:{authorization:'Bearer '+admin}})).status,200);
    await call('public/showroom-assets/'+demoLogo.uploadId,{token:null,status:404});
    process.env.ENVIRONMENT='test';
    try {
      await post(demoAssetPath,{...demoLogoInput,expectedRevision:demoAsset.revision},404);
      await patch(demoAssetPath+'/'+demoLogo.uploadId,{expectedRevision:demoAsset.revision,action:'archive'},404);
    } finally {
      process.env.ENVIRONMENT='development';
    }
    await patch(demoAssetPath+'/'+demoLogo.uploadId,{expectedRevision:demoAsset.revision,action:'archive'});
    assert.equal((await get(demoPath)).assetId,null);
    const privateDoc=await post('showroom-documents',{...docInput,title:'Private file fixture',visibility:'internal',externalUrl:null});
    const pending=await post('showroom-documents/'+privateDoc.id+'/upload',file);
    await upload(pending,image);
    await post('showroom-documents/'+privateDoc.id+'/upload/complete',{expectedRevision:1,uploadId:pending.uploadId});
    const document=(await get('showroom-documents/'+privateDoc.id));
    assert.equal(document.sourceAvailable,true);
    assert.equal(document.hasStoredFile,true);
    await call('staff/showroom-documents/'+privateDoc.id,{token:viewer,status:403});
    const readOnlyDb=new Pool({connectionString:url.href});
    try { await readOnlyDb.query("INSERT INTO staff_role_permissions(role_code,permission) VALUES('viewer','vehicles.read')"); }
    finally { await readOnlyDb.end(); }
    await call('staff/showroom-documents/'+privateDoc.id,{token:viewer,status:404});
    assert.equal((await fetch(urlBase+'/v1/public/showroom-assets/'+privateDoc.id)).status,404);
  });
  await t.test('convert demo records individually, in parent order, with concurrency checks',async()=>{
    const maker=make('manufacturers')+demoManufacturer, vehicle=make('models')+demoModel;
    const config=make('configurations')+demoVariant, offer=make('listings')+demoListing;
    const convert='/convert-demo';
    const body=async path=>({expectedRevision:(await get(path)).revision,confirm:true});
    const pdf={filename:'manual.pdf',mime:'application/pdf',title:'Manual',kind:'document',documentType:'manual',visibility:'internal',bytes:100};
    const relation={status:'prospect',authorised:null,vehicles:null,oem:null,service:null,contact:'',notes:'',evidence:'',startsOn:null,endsOn:null};
    const seo={publicTitle:'Test',seoTitle:'Test',metaDescription:'',publicDescription:'',socialImageId:null};
    const original=await get(maker);
    const expectedRevision=original.revision;
    if(endpoint) await post(maker+'/assets',{expectedRevision,...pdf},409);
    await patch(maker+'/relationship',{expectedRevision,...relation},404);
    await patch(maker+'/seo',{expectedRevision,...seo},404);
    const input=await body(maker);
    await call('staff/'+maker+convert,{method:'PATCH',token:viewer,status:403,body:input});
    await patch(maker+convert,{...input,confirm:false},400);
    await patch(maker+convert,{...input,expectedRevision:input.expectedRevision+1},409);
    await patch(vehicle+convert,await body(vehicle),409);
    await patch(config+convert,await body(config),409);
    assert.equal((await get(config)).demoParent,'manufacturers');
    process.env.ENVIRONMENT='test';
    try {await patch(maker+convert,input,404);} finally {process.env.ENVIRONMENT='development';}
    assert.deepEqual(await patch(maker+convert,input),{id:demoManufacturer,revision:input.expectedRevision+1});
    await patch(maker+convert,input,409);
    await patch(maker+convert,await body(maker),409);
    assert.equal((await get(maker)).slug,original.slug);
    const relationship=await patch(maker+'/relationship',{expectedRevision:expectedRevision+1,...relation});
    const metadata=await patch(maker+'/seo',{expectedRevision:relationship.revision,...seo});
    if(endpoint) assert.ok((await post(maker+'/assets',{expectedRevision:metadata.revision,...pdf})).uploadId);
    assert.equal((await get(maker)).relationshipStatus,'prospect');
    assert.equal((await get(vehicle)).isDemo,true);
    assert.equal((await get(config)).demoParent,'models');
    await patch(config+convert,await body(config),409);
    await patch(vehicle+convert,await body(vehicle));
    assert.equal((await get(config)).demoParent,null);
    assert.equal((await get(config)).isDemo,true);
    await patch(config+convert,await body(config));
    assert.equal((await get(offer)).isDemo,true);
    await patch(offer+convert,await body(offer),400);
    for(const path of [maker,vehicle,config]) {
      const row=await get(path);
      assert.equal(row.isDemo,false);
      assert.equal(row.status,'draft');
      assert.equal((await get(path+'/audit')).items.filter(x=>x.action.endsWith('.convert_demo')).length,1);
    }
  });

  await t.test('separate off-road vehicle types before pagination',async()=>{
    const maker=await post(manager+'manufacturers',{name:'Offroad fixture',universes:['atv-ssv']});
    const url=manager+'models?universe=atv-ssv&manufacturerId='+maker.id;
    for(const discipline of ['ATV','SSV','UTV']) {
      await post(manager+'models',{manufacturerId:maker.id,model:'Test '+discipline,universe:'atv-ssv',discipline});
    }
    for(const type of ['atv','ssv','utv']) {
      const result=await get(url+'&vehicleType='+type+'&limit=1');
      assert.equal(result.total,1);
      assert.equal(result.items[0].discipline,type.toUpperCase());
    }
    assert.equal((await get(url)).total,3);
  });

  await t.test('model disciplines ignore case and respect the universe before pagination',async()=>{
    const maker=await post(manager+'manufacturers',{name:'Segment fixture',universes:['moto','velo']});
    const url=manager+'models?manufacturerId='+maker.id;
    for(const [model,universe,discipline] of [['Bike A','moto','Sport'],['Bike B','moto','sport'],['Bike C','moto','Dual Sport'],['Bike D','velo','Gravel']]) {
      await post(manager+'models',{manufacturerId:maker.id,model,universe,discipline});
    }
    assert.deepEqual((await get(url+'&universe=moto')).items.map(item=>item.discipline),['Sport','Sport','Dual Sport']);
    const result=await get(url+'&universe=moto&discipline=SPORT&limit=1');
    assert.equal(result.total,2);
    assert.deepEqual(result.summary.disciplines,['Dual Sport','Sport']);
    assert.deepEqual((await get(url+'&universe=velo')).summary.disciplines,['Gravel']);
  });

  await t.test('filter motorcycles before pagination and keep models without a discipline',async()=>{
    const maker=await post(manager+'manufacturers',{name:'Test two wheels',universes:['moto']});
    const url=manager+'models?universe=moto&manufacturerId='+maker.id;
    for(const [model,discipline] of [['A scooter','Scuter'],['B bike','Sport'],['C bike',undefined]]) {
      await post(manager+'models',{manufacturerId:maker.id,model,universe:'moto',discipline});
    }
    const bikes=await get(url+'&excludeDiscipline=scuter&limit=1');
    assert.equal(bikes.total,2);
    assert.equal(bikes.summary.total,2);
    assert.equal(bikes.items[0].name,'B bike');
    assert.equal((await get(url+'&excludeDiscipline=Scuter&limit=1&offset=1')).items[0].name,'C bike');
    assert.equal((await get(url+'&discipline=Scuter')).total,1);
    assert.equal((await get(url)).total,3);
  });
});
