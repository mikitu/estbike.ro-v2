const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { join } = require('node:path');
const { test } = require('node:test');
const { Pool } = require('pg');
const { createApp } = require('../dist/app.module');

test('KM0 application of offers, configured margins and stock reservation lifecycle', async t => {
  const url = new URL(process.env.TEST_DATABASE_URL);
  assert.ok(['127.0.0.1','localhost','[::1]'].includes(url.hostname));
  const pool = new Pool({ connectionString: url.href });
  const schema = 'km0_ops_'+randomUUID().replaceAll('-','');
  await pool.query('CREATE SCHEMA '+schema);
  url.searchParams.set('options','-c search_path='+schema);
  Object.assign(process.env,{ DATABASE_URL: url.href, ENVIRONMENT:'development', NODE_ENV:'test',
    DEV_STAFF_SESSIONS_ENABLED:'true', KM0_EMAIL_LOGIN_ENABLED:'false', BNR_IMPORT_ENABLED:'false', LOG_LEVEL:'silent' });
  let app;
  t.after(async () => {
    try { await app?.close(); } finally { await pool.query('DROP SCHEMA '+schema+' CASCADE'); await pool.end(); }
  });
  const cli = (...args) => execFileSync(process.execPath,args,{ cwd:join(__dirname,'..'), encoding:'utf8' }).trim();
  cli('dist/migrate.js');
  cli('dist/migrate.js');
  const operator = cli('dist/dev-session.js','operations@example.test','operator');
  const viewer = cli('dist/dev-session.js','viewer@example.test','viewer');
  app = await createApp();
  await app.listen(0,'127.0.0.1');
  const base = await app.getUrl();
  async function request(path,method = 'GET',payload,token = operator) {
    const response = await fetch(base+'/v1/staff/'+path, { method, headers:{ authorization:'Bearer '+token,'content-type':'application/json' },
      body:payload === undefined ? undefined : JSON.stringify(payload) });
    return { status: response.status, data: await response.json() };
  }
  async function call(path,method,status,payload,token) {
    const result = await request(path,method,payload,token);
    assert.equal(result.status,status,path+' '+JSON.stringify(result.data));
    return result.data;
  }
  const get = path => call(path,'GET',200);
  const post = (path,body,status=201) => call(path,'POST',status,body);
  const { id: categoryId } = await post('categories',{ name:'Categorie KM0' });
  const { id: product } = await post('products',{ categoryId,name:'Produs KM0' });
  const { id: variant } = await post('products/'+product+'/variants',{ sku:'KM0-OPERATIONS',label:'Unic',attributes:{} });
  const { id: warehouse } = await post('locations',{ name:'Depozit operațional',capabilities:['warehouse'] });
  await t.test('canonical import requires resolution and review, and applies offers alone', async () => {
    const supplier = await post('suppliers',{ code:'km0-import',name:'Test supplier' });
    const { id } = await post('supplier-sources/'+supplier.sourceId+'/imports',{
      csv:'sku,name,currency,amount_minor,supplier_quantity\nFURN-1,Produs,EUR,3145,9\nINVALID,Produs,USD,0,1\n',
    });
    const list = 'imports?supplierId='+supplier.id+'&sourceId='+supplier.sourceId;
    const listedBatch = async () => {
      const { items } = await get(list);
      assert.equal(items.length, 1);
      assert.equal(items[0].id, id);
      return items[0];
    };
    const staged = await listedBatch();
    assert.deepEqual([staged.status, staged.appliedAt], ['staged', null]);
    await call(list,'GET',403,undefined,viewer);
    const application = 'imports/'+id+'/application';
    const initial = await get(application);
    assert.deepEqual(initial.rows.map(row => row.status),['conflict','conflict']);
    await post(application,{ expectedRevision:initial.revision },409);
    await call(application,'PATCH',200,{ row:1,variantId:variant,reason:'Potrivire verificată',expectedRevision:initial.revision });
    await call(application,'PATCH',409,{ row:2,variantId:null,reason:'Sursă invalidă',expectedRevision:initial.revision });
    const revision = (await get(application)).revision;
    await call(application,'PATCH',200,{ row:2,variantId:null,reason:'Monedă invalidă',expectedRevision:revision });
    await post('imports/'+id+'/review',undefined);
    const reviewRow = await listedBatch();
    assert.deepEqual([reviewRow.status, reviewRow.appliedAt], ['reviewed', null]);
    const reviewed = await get(application);
    assert.deepEqual(reviewed.rows.map(row=>row.status),['ready','skip']);
    await post(application,{ expectedRevision:reviewed.revision });
    const { appliedAt } = await get(application);
    assert.ok(appliedAt);
    assert.equal((await listedBatch()).appliedAt, appliedAt);
    await post(application,{ expectedRevision:reviewed.revision },409);
    await call(application,'GET',403,undefined,viewer);
    const { rows:[offer] } = await pool.query('SELECT amount_minor,supplier_quantity FROM '+schema+'.supplier_offers WHERE variant_id=$1',[variant]);
    assert.deepEqual(offer,{ amount_minor:'3145',supplier_quantity:9 });
    assert.deepEqual((await get('suppliers/'+supplier.id+'/offers')).items.map(item=>[item.variantId,item.quantity]),[[variant,9]]);
    const {id:next}=await post('supplier-sources/'+supplier.sourceId+'/imports',{
      csv:'sku,name,currency,amount_minor,supplier_quantity\nFURN-1,Produs,EUR,3250,4\n',
    });
    const nextPlan='imports/'+next+'/application';
    const expected={previousBatchId:id,before:{amountMinor:'3145',currency:'EUR',supplierQuantity:9},
      after:{amountMinor:'3250',currency:'EUR',supplierQuantity:4}};
    assert.deepEqual((await get(nextPlan)).rows[0].comparison,expected);
    await post('imports/'+next+'/review',undefined);
    await post(nextPlan,{expectedRevision:(await get(nextPlan)).revision});
    assert.deepEqual((await get(nextPlan)).rows[0].comparison,expected);
    assert.equal((await get(application)).rows[0].comparison.before,null);
    assert.deepEqual((await get('pricing/variants/'+variant+'/history')).items,[]);
    assert.deepEqual((await get('inventory/'+warehouse+'/stock')).items,[]);
  });

  await t.test('cost and VAT configuration are versioned, and incomplete bases stay unknown', async () => {
    const base = 'pricing/variants/'+variant;
    await post(base+'/history',{ currency:'RON',amountMinor:'11900' });
    await post(base+'/costs',{ currency:'RON',expectedId:null,reference:'Factura locală',amountMinor:'6000' });
    assert.equal((await get(base+'/commercial-basis?currency=RON')).marginMinor,null);
    await post(base+'/tax',{ currency:'RON',expectedId:null,reference:'Fișă fiscală locală',vatBasisPoints:1900,priceBasis:'gross' });
    const data = await get(base+'/commercial-basis?currency=RON');
    assert.equal(data.netSaleMinor,'10000');
    assert.equal(data.marginMinor,'4000');
    assert.equal(data.marginBasisPoints,'4000');
    assert.equal(data.cost.reference,'Factura locală');
    await post(base+'/costs',{ currency:'RON',expectedId:null,reference:'Revizie expirată',amountMinor:'5000' },409);
    assert.equal((await get(base+'/commercial-basis?currency=EUR')).cost,null);
    await call(base+'/commercial-basis?currency=RON','GET',403,undefined,viewer);
  });

  await t.test('task assignment, private inbox, personal activity and admin audit stay scoped',async () => {
    const person=await call('me','GET',200,undefined,viewer);
    const create={ title:'Sarcină atribuită',detail:'Descriere internă',dueOn:null,assigneeId:person.id };
    await call('tasks','POST',403,{ ...create,assigneeId:(await get('me')).id },viewer);
    const {id}=await post('tasks',create);
    const assigned=await call('tasks?taskId='+id,'GET',200,undefined,viewer);
    assert.deepEqual(assigned.items.map(item=>[item.id,item.canEdit]),[[id,false]]);
    await call('tasks/'+id,'PATCH',404,{ type:'state',expectedRevision:1,status:'cancelled' },viewer);
    await call('tasks/'+id,'PATCH',200,{ type:'state',expectedRevision:1,status:'done' },viewer);
    const inbox=await call('notifications?unread=1','GET',200,undefined,viewer);
    assert.equal(inbox.items[0].taskId,id);
    await call('notifications/'+inbox.items[0].id,'PATCH',404,{},operator);
    await call('notifications/'+inbox.items[0].id,'PATCH',200,{},viewer);
    assert.equal((await call('notifications?unread=1','GET',200,undefined,viewer)).items.length,0);
    assert.equal((await get('audit?q=staff.task.state')).items[0].resource,id);
    await call('audit','GET',403,undefined,viewer);
    assert.equal((await call('activity?q=staff.task.create','GET',200,undefined,viewer)).items.length,0);
    const profile=(await get('directory?q='+person.id)).items[0];
    await call('directory/'+person.id,'PATCH',200,{ name:'Atelier fixture',expectedRevision:profile.revision });
    await call('directory/'+person.id,'PATCH',409,{ name:'Revizie veche',expectedRevision:profile.revision });
  });

  await t.test('offer to order to return uses real transitions and currency reporting',async () => {
    const {id:manufacturerId}=await post('manufacturers',{ name:'Producător fixture' });
    const {id:vehicle}=await post('vehicles',{ manufacturerId,model:'Model fixture',universe:'moto' });
    const {listingId}=await post('vehicles/'+vehicle+'/variants',{ code:'fixture-1',label:'Varianta A',modelYear:2026,saleMode:'quote_required',specifications:{} });
    await call('showroom/listings/'+listingId,'PATCH',200,{ saleMode:'availability_confirmation',expectedRevision:1 });
    await call('showroom/listings/'+listingId,'PATCH',409,{ saleMode:'quote_required',expectedRevision:1 });
    const response=await fetch(base+'/v1/public/sales/enquiries',{ method:'POST',headers:{ 'content-type':'application/json' },
      body:JSON.stringify({ enquiryType:'quote',contact:{ name:'Client fixture',phone:'',email:'client@example.test' },context:{ model:'Model fixture' } }) });
    assert.equal(response.status,201);
    const enquiry=await response.json();
    const future=new Date(Date.now()+86400000*7).toISOString().slice(0,10);
    const {id:offerId}=await post('sales/offers',{ enquiryId:enquiry.id,listingId,terms:'Preț total',currency:'EUR',amountMinor:'34000',validUntil:future });
    await post('sales/orders',{ offerId,reference:'PREMATUR' },409);
    await call('sales/offers/'+offerId,'PATCH',200,{ type:'issue',expectedRevision:1 });
    await call('sales/offers/'+offerId,'PATCH',200,{ type:'accept',expectedRevision:2,reference:'CLIENT-FIXTURE' });
    const {id:orderId}=await post('sales/orders',{ offerId,reference:'COMANDA-FIXTURE' });
    await post('sales/orders',{ offerId,reference:'DUBLU' },409);
    await post('sales/returns',{ orderId,reason:'Motiv fixture' },409);
    await call('sales/orders/'+orderId,'PATCH',200,{ status:'fulfilled',expectedRevision:1 });
    const {id:returnId}=await post('sales/returns',{ orderId,reason:'Motiv fixture' });
    await call('sales/returns/'+returnId,'PATCH',200,{ status:'received',expectedRevision:1 });
    await call('sales/returns/'+returnId,'PATCH',200,{ status:'closed',expectedRevision:2,resolution:'Dosar închis' });
    assert.equal((await get('sales/returns?orderId='+orderId)).items[0].status,'closed');
    const now=new Date(Date.now()-86400000).toISOString().slice(0,10);
    assert.equal((await get('sales/performance?from='+now+'&to='+future)).items.find(item=>item.status==='fulfilled').amountMinor,'34000');
  });

  await t.test('confirmed workshop calendar, work order, approved estimate and scoped technician',async () => {
    const {id:workshop}=await post('locations',{ name:'Atelier fixture',capabilities:['workshop'] });
    const date=new Date(Date.now()+86400000*3).toISOString().slice(0,10);
    const response=await fetch(base+'/v1/public/workshop/appointment-requests',{ method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({ vehicle:{type:'motocicletă',manufacturer:'Test',model:'Fixture'},categoryId:'intretinere',description:'Revizie fixture',
        contact:{name:'Client fixture',phone:'0712345678',email:'fixture@example.test'},preferredDate:date,workshopLocationId:workshop }) });
    assert.equal(response.status,201,await response.clone().text());
    const {id:appointment}=await response.json();
    await post('workshop/appointments/'+appointment+'/confirm',{ expectedVersion:1,confirmedDate:date });
    assert.equal((await get('workshop/calendar?from='+date+'&to='+date)).items[0].id,appointment);
    assert.equal((await get('workshop/calendar/summary?from='+date+'&to='+date)).items[0].confirmed,1);
    const tech=await call('me','GET',200,undefined,viewer);
    const {id:orderId}=await post('workshop/orders',{ appointmentId:appointment,locationId:workshop,summary:'Lucrări fixture' });
    await call('workshop/orders/'+orderId,'PATCH',409,{ expectedRevision:1,status:'in_progress',summary:'Revizie',technicianId:tech.id });
    await post('workshop/team',{ locationId:workshop,staffId:tech.id,active:true,expectedRevision:null });
    await call('workshop/orders/'+orderId,'PATCH',200,{ expectedRevision:1,status:'in_progress',summary:'Revizie',technicianId:tech.id });
    const {id:estimate}=await post('workshop/estimates',{ orderId,currency:'RON',netMinor:'10000',vatBasisPoints:1900,
      taxReference:'Temei fixture',scope:'Lucrări și piese' });
    await call('workshop/estimates/'+estimate,'PATCH',200,{ type:'issue',expectedRevision:1 });
    await call('workshop/estimates/'+estimate,'PATCH',200,{ type:'accept',expectedRevision:2,reference:'Confirmare fixture' });
    assert.equal((await get('workshop/estimates?orderId='+orderId)).items[0].grossMinor,'11900');
    const {id:parts}=await post('locations',{ name:'Piese atelier fixture',capabilities:['warehouse'] });
    await post('inventory/'+parts+'/movements',{ variantId:variant,delta:2,reason:'Aprovizionare atelier' });
    const reservation={ id:randomUUID(),variantId:variant,quantity:1,durationMinutes:30,reference:'Consum deviz',workshopOrderId:orderId };
    await post('inventory/'+parts+'/reservations',reservation);
    await call('workshop/orders/'+orderId,'PATCH',409,{ expectedRevision:2,status:'completed',summary:'Revizie',technicianId:tech.id });
    await call('inventory/'+parts+'/reservations/'+reservation.id,'PATCH',200,{ action:'consume' });
    assert.equal((await get('inventory/'+parts+'/reservations?workshopOrderId='+orderId)).items[0].status,'consumed');
    await call('workshop/orders/'+orderId,'PATCH',200,{ expectedRevision:2,status:'completed',summary:'Revizie',technicianId:tech.id });
    assert.equal((await get('workshop/orders?status=completed&orderId='+orderId)).items[0].status,'completed');
  });

  await t.test('delegated access, system defaults and read-only reconciliation',async () => {
    cli('dist/staff-admin.js','enable','admin-operations@example.test','Admin fixture');
    const admin=cli('dist/dev-session.js','admin-operations@example.test','operator');
    const peer=await call('me','GET',200,undefined,viewer);
    await call('roles','POST',403,{ code:'custom-fixture',permissions:['products.read'] },operator);
    await call('roles','POST',403,{ code:'custom-security',permissions:['staff.audit.read'] },admin);
    await call('roles','POST',201,{ code:'custom-fixture',permissions:['products.read'] },admin);
    await call('roles/admin','PATCH',400,{ expectedRevision:1,permissions:[] },admin);
    const record=(await get('directory?q='+peer.id)).items[0];
    await call('directory/'+peer.id+'/role','PATCH',200,{ code:'custom-fixture',enabled:true,expectedRevision:record.revision },admin);
    assert.ok((await call('me','GET',200,undefined,viewer)).permissions.includes('products.read'));
    const settings=await get('inventory-settings');
    await call('inventory-settings','PATCH',200,{ durationMinutes:90,expectedRevision:settings.revision });
    assert.equal((await get('inventory-settings')).durationMinutes,90);
    const today=new Date(Date.now()-86400000).toISOString().slice(0,10);
    await post('pricing/commercial-exchange',{ side:'buy_eur',effectiveOn:today,rate:'5.12345678',evidence:'Document fixture' });
    assert.equal((await get('pricing/commercial-exchange?side=buy_eur')).items[0].rate,'5.12345678');
    assert.equal((await get('pricing/exchange-rates')).items.length,0);
    const depot=await post('locations',{ name:'Gestiune separat test',capabilities:['warehouse'] });
    const current=await get('products/'+product);
    await call('catalogue/variants/'+variant+'/identity','PATCH',200,{ gtin:'4006381333931',mpn:null,expectedVersion:current.version });
    await post('inventory/'+depot.id+'/movements',{ variantId:variant,delta:3,reason:'Dată de test' });
    const route='inventory/'+depot.id+'/reconciliation';
    const {id}=await post(route,{ externalWarehouse:'Extras fixture',reference:'Referință fixture',
      capturedAt:new Date().toISOString(),items:[{ gtin:'04006381333931',quantity:4 }] });
    const difference=(await get(route+'?runId='+id)).items[0].rows[0];
    assert.deepEqual([difference.status,difference.difference,difference.physical],['difference',1,3]);
    assert.equal((await get('inventory/'+depot.id+'/stock')).items[0].physicalQuantity,3);
  });

  await t.test('concurrent holds protect availability, release and consumption settle once', async () => {
    const base = 'inventory/'+warehouse;
    await post(base+'/movements',{ variantId:variant,delta:5,reason:'Recepție' });
    const hold = () => ({ id:randomUUID(),variantId:variant,quantity:4,durationMinutes:20,reference:'Alocare internă' });
    const candidates = [hold(),hold()];
    const attempts = await Promise.all(candidates.map(body => request(base+'/reservations','POST',body)));
    assert.deepEqual(attempts.map(entry=>entry.status).sort(),[201,409]);
    const winner = candidates[attempts.findIndex(entry=>entry.status===201)];
    await post(base+'/reservations',winner);
    assert.equal((await get(base+'/reservations?status=held')).items.length,1);
    let stock = (await get(base+'/stock')).items[0];
    assert.equal(stock.reservedQuantity,4);
    assert.equal(stock.availableQuantity,1);
    await post(base+'/movements',{ variantId:variant,delta:-2,reason:'Ajustare incompatibilă' },409);
    await call(base+'/reservations/'+winner.id,'PATCH',200,{ action:'release' });
    const next = hold();
    await post(base+'/reservations',next);
    await call(base+'/reservations/'+next.id,'PATCH',200,{ action:'consume' });
    await call(base+'/reservations/'+next.id,'PATCH',409,{ action:'consume' });
    stock = (await get(base+'/stock')).items[0];
    assert.deepEqual([stock.physicalQuantity,stock.reservedQuantity,stock.availableQuantity],[1,0,1]);
    assert.equal((await get(base+'/reservations?status=consumed')).items[0].quantity,4);
    assert.equal((await get(base+'/movements')).items[0].delta,-4);
    const expired = {...hold(),quantity:1};
    await post(base+'/reservations',expired);
    await pool.query("UPDATE "+schema+".stock_reservations SET expires_at=clock_timestamp()-interval '1 second' WHERE id=$1",[expired.id]);
    assert.equal((await get(base+'/reservations?status=expired')).items[0].id,expired.id);
    assert.equal((await get(base+'/stock')).items[0].availableQuantity,1);
    await call(base+'/reservations','GET',403,undefined,viewer);
  });
});
