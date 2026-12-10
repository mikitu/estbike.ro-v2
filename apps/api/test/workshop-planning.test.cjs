const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {execFileSync}=require('node:child_process');
const {join}=require('node:path');
const {test}=require('node:test');
const {Pool}=require('pg');
const {createApp}=require('../dist/app.module');
const {openapi}=require('../dist/core/openapi');
const {S3Client,CreateBucketCommand,ListObjectsV2Command,DeleteObjectsCommand,DeleteBucketCommand}=require('@aws-sdk/client-s3');

test('canonical workshop lifecycle covers team, planning, stock, quotation, labour and history',async t=>{
  const url=new URL(process.env.TEST_DATABASE_URL);
  assert.ok(['127.0.0.1','localhost','[::1]'].includes(url.hostname));
  const pool=new Pool({connectionString:url.href}),schema='planning_'+randomUUID().replaceAll('-','');
  await pool.query('CREATE SCHEMA '+schema);
  url.searchParams.set('options','-c search_path='+schema);
  Object.assign(process.env,{DATABASE_URL:url.href,ENVIRONMENT:'development',NODE_ENV:'development',DEV_STAFF_SESSIONS_ENABLED:'true',
    KM0_EMAIL_LOGIN_ENABLED:'false',BNR_IMPORT_ENABLED:'false',LOG_LEVEL:'error'});
  const endpoint=process.env.WORKSHOP_TEST_S3_ENDPOINT;
  if (endpoint) {
    assert.ok(['127.0.0.1','localhost','[::1]'].includes(new URL(endpoint).hostname));
    const bucket=schema.replaceAll('_','-'),credentials={accessKeyId:'test',secretAccessKey:'test'};
    Object.assign(process.env,{AWS_ENDPOINT_URL:endpoint,AWS_REGION:'us-east-1',AWS_S3_BUCKET:bucket,
      AWS_ACCESS_KEY_ID:credentials.accessKeyId,AWS_SECRET_ACCESS_KEY:credentials.secretAccessKey});
    const s3=new S3Client({endpoint,region:'us-east-1',credentials,forcePathStyle:true});
    await s3.send(new CreateBucketCommand({Bucket:bucket}));
    t.after(async()=>{
      try {
        const {Contents=[]}=await s3.send(new ListObjectsV2Command({Bucket:bucket}));
        if (Contents.length) await s3.send(new DeleteObjectsCommand({Bucket:bucket,Delete:{Objects:Contents.map(({Key})=>({Key}))}}));
        await s3.send(new DeleteBucketCommand({Bucket:bucket}));
      } finally {s3.destroy();}
    });
  }
  let app;
  t.after(async()=>{try{await app?.close();}finally{await pool.query('DROP SCHEMA '+schema+' CASCADE');await pool.end();}});
  const cli=(...args)=>execFileSync(process.execPath,args,{cwd:join(__dirname,'..'),encoding:'utf8'}).trim();
  cli('dist/migrate.js');
  const email='planning-admin@example.test';
  cli('dist/staff-admin.js','enable',email,'Planner');
  const token=cli('dist/dev-session.js',email,'existing'),limited=cli('dist/dev-session.js','planner-viewer@example.test','viewer');
  app=await createApp();await app.listen(0,'127.0.0.1');
  const base=await app.getUrl();
  async function request(path,method='GET',body,auth=token) {
    const response=await fetch(base+'/v1/staff/'+path,{method,headers:{authorization:'Bearer '+auth,'content-type':'application/json'},
      body:body===undefined?undefined:JSON.stringify(body)});
    return {status:response.status,data:await response.json()};
  }
  async function call(path,method='GET',body,status=method==='POST'?201:200,auth=token) {
    const result=await request(path,method,body,auth);
    assert.equal(result.status,status,path+' '+JSON.stringify(result.data));
    return result.data;
  }
  const planning='workshop/planning',intake='workshop/intake';
  for(const path of ['/v1/staff/workshop/technical-team','/v1/staff/workshop/planning/{id}/slot',
    '/v1/staff/workshop/jobs/{id}/quality','/v1/staff/workshop/quotations/{id}/lifecycle',
    '/v1/staff/workshop/parts/{id}/holds','/v1/staff/workshop/service-history/{id}/addenda']) {
    assert.ok(openapi.paths[path],path);
  }
  assert.ok(openapi.paths['/v1/staff/workshop/certification-files/{id}'].get.responses[200].content['application/pdf']);
  for (const register of ['jobs','quotations','parts','service-history','technical-team'])
    assert.equal((await call('workshop/'+register)).total,0,register);
  const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Bucharest'}).format(new Date());
  const date=new Date(Date.parse(today)+86400000*4),day=date.toISOString().slice(0,10),weekday=date.getUTCDay()||7;
  const {id:locationId}=await call('locations','POST',{name:'Atelier planificare',capabilities:['workshop']});
  const {id:customerId}=await call('customers','POST',{name:'Client programare',email:'fixture@example.test'});
  const {id:otherWorkshop}=await call('locations','POST',{name:'Alt atelier fixture',capabilities:['workshop']});
  const scopedEmail='scoped-workshop@example.test',scoped=cli('dist/dev-session.js',scopedEmail,'viewer');
  await pool.query(`INSERT INTO ${schema}.staff_roles(code) VALUES('fixture-agenda')`);
  await pool.query(`INSERT INTO ${schema}.staff_role_permissions(role_code,permission) VALUES('fixture-agenda','workshop.appointments.read')`);
  await pool.query(`INSERT INTO ${schema}.staff_account_roles(staff_id,role_code)
    SELECT id,'fixture-agenda' FROM ${schema}.staff_accounts WHERE email=$1`,[scopedEmail]);
  await pool.query(`INSERT INTO ${schema}.staff_location_assignments(staff_id,location_id)
    SELECT id,$1 FROM ${schema}.staff_accounts WHERE email=$2`,[locationId,scopedEmail]);
  const technician=await call('me');
  const team='workshop/technical-team';
  const profile={staffId:technician.id,locationId,active:true,expectedRevision:null,role:'Tehnician de test',universes:['velo']};
  const originalPermissions=technician.permissions;
  await call(team+'/member','POST',profile);
  await call(team+'/member','POST',profile,409);
  assert.deepEqual((await call('me')).permissions,originalPermissions);
  const {id:competencyId}=await call(team+'/competencies','POST',{name:'Frânare fixture',category:'Mecanică',universe:'velo',manufacturerId:null});
  await call(team+'/requirements','POST',{locationId,category:'frane',competencyId,required:true});
  const assignment=team+'/member/'+technician.id+'/competency';
  await call(assignment,'PATCH',{competencyId,active:true,verified:false,note:'În evaluare'});
  const {id:manufacturerId}=await call('showroom-manager/manufacturers','POST',{name:'Emitent fixture',universes:['velo']});
  const certRoute=team+'/member/'+technician.id+'/certifications';
  const credential={title:'Certificare fixture',issuer:'Emitent fixture',
    manufacturerId,reference:'TEST-01',issuedOn:'2019-01-01',expiresOn:'2020-01-01',indefinite:false,verified:true,notes:'',active:true};
  const cert=await call(certRoute,'POST',credential);
  await call(team+'/certification-requirements','POST',{locationId,category:'frane',manufacturerId,title:credential.title,required:true});

  const record=await call(team+'/member/'+technician.id+'?locationId='+locationId);
  assert.equal(record.certifications.find(item=>item.id===cert.id).status,'expired');
  assert.equal(record.competencies[0].verifiedAt,null);
  assert.equal((await call(team+'?locationId='+locationId+'&certification=expired')).total,1);
  await call(team+'/member','POST',profile,403,limited);
  const evidence='workshop/certification-files/';
  await call(evidence+cert.id,'GET',undefined,403,limited);
  if (endpoint) {
    const pdf=new Blob(['%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n2 0 obj\n<< /Type /Pages /Count 0 /Kids [] >>\nendobj\n%%EOF\n'],{type:'application/pdf'});
    const grant=await call(evidence+cert.id,'POST',{filename:'certificare-test.pdf',bytes:pdf.size});
    const upload=new FormData();
    for (const [key,value] of Object.entries(grant.fields)) upload.set(key,value);
    upload.set('file',pdf,'certificare-test.pdf');
    assert.equal((await fetch(grant.url,{method:'POST',body:upload})).status,204);
    const complete=await call(evidence+cert.id+'/complete','POST',{uploadId:grant.uploadId});
    const file=await fetch(base+'/v1/staff/'+evidence+complete.id,{headers:{authorization:'Bearer '+token}});
    assert.equal(file.status,200);
    assert.equal(await file.text(),await pdf.text());
    assert.match(file.headers.get('content-disposition'),/^attachment;/);
    await call(evidence+complete.id,'GET',undefined,403,limited);
    assert.equal((await fetch(base+'/v1/public/'+evidence+complete.id)).status,404);
  }


  const lift=await call(planning+'/resources','POST',{locationId,name:'Elevator fixture',type:'lift',active:true});
  const data={customerId,locationId,day,vehicle:{type:'bicicletă',manufacturer:'Marca',model:'Model U'},category:'frane',description:'Lucrare fixture',source:'phone'};
  const first=await call(intake,'POST',data);
  const second=await call(intake,'POST',{...data,source:'email'});
  await call('workshop/appointments/'+second.id+'/confirm','POST',{expectedVersion:1,confirmedDate:day,note:'Fixture'},409);
  const triage=await call(intake+'/'+first.id,'PATCH',{expectedVersion:1,assignedTo:technician.id,priority:'normal',assessment:'Verificare inițială',estimateMinutes:45,followUp:day});
  const ready=await call(intake+'/'+first.id+'/lifecycle','PATCH',{expectedVersion:triage.revision,state:'ready',reason:'A fost verificată cererea'});
  const slot={locationId,day,begin:600,end:660,technicianId:technician.id,resourceId:lift.id,confirm:true,note:'Interval fixture'};
  await call(planning+'/'+first.id+'/slot','PATCH',{...slot,expectedVersion:ready.revision},409);
  for(const extra of [{},{technicianId:technician.id},{resourceId:lift.id}]){
    await call(planning+'/hours','POST',{locationId,weekday,open:540,close:900,technicianId:null,resourceId:null,...extra});
  }
  await call(planning+'/blocks','POST',{locationId,day,begin:840,end:900,reason:'Întreținere resursă',technicianId:null,resourceId:lift.id});
  await call(planning+'/'+first.id+'/slot','PATCH',{...slot,begin:840,end:870,expectedVersion:ready.revision},409);
  await call(planning+'/'+first.id+'/slot','PATCH',{...slot,expectedVersion:ready.revision},409);
  await call(assignment,'PATCH',{competencyId,active:true,verified:true,note:'Act verificat'});
  await call(planning+'/'+first.id+'/slot','PATCH',{...slot,expectedVersion:ready.revision},409);
  const verified=await call(certRoute,'POST',{...credential,id:cert.id,expectedRevision:cert.revision,expiresOn:day});
  const results=await Promise.all([request(planning+'/'+first.id+'/slot','PATCH',{...slot,expectedVersion:ready.revision}),
    request(planning+'/'+second.id+'/slot','PATCH',{...slot,expectedVersion:1})]);
  assert.deepEqual(results.map(item=>item.status).sort(),[200,409]);
  const winner=results[0].status===200?first.id:second.id,win=results.find(item=>item.status===200).data;
  const stored=await call(planning+'/'+winner);
  assert.equal(stored.begin,600);assert.equal(stored.status,'confirmed');assert.match(stored.reference,/^AP-/);
  assert.equal((await call(intake+'/'+winner)).state,'scheduled');
  const summary=await call(planning+'?from='+day+'&to='+day+'&only=appointments');
  assert.equal(summary.total,1);
  assert.equal((await call(planning+'?from='+day+'&to='+day+'&only=appointments','GET',undefined,200,scoped)).total,1);
  assert.deepEqual((await call(planning+'/options','GET',undefined,200,scoped)).locations.map(item=>item.id),[locationId]);
  await call(planning+'?from='+day+'&to='+day+'&locationId='+otherWorkshop,'GET',undefined,403,scoped);
  await call(planning+'/capacity?locationId='+otherWorkshop+'&day='+day,'GET',undefined,403,scoped);
  await call(planning+'/'+winner,'GET',undefined,200,scoped);
  const capacity=await call(planning+'/capacity?locationId='+locationId+'&day='+day);
  assert.equal(capacity.rows.find(item=>item.id===lift.id).available,300);
  assert.equal(capacity.rows.find(item=>item.id===lift.id).allocated,60);
  await call(planning+'/'+winner+'/slot','PATCH',{...slot,expectedVersion:win.revision-1},409);
  const arrived=await call(planning+'/'+winner+'/reception','PATCH',{expectedVersion:win.revision,outcome:'arrived',mileage:'22',
    readingUnit:'km',registration:'',serial:'',issue:'Zgomot',condition:'Observație',reason:''});
  const after=await call(planning+'/'+winner);
  assert.equal(after.reception.outcome,'arrived');assert.equal(after.begin,600);assert.equal(after.status,'confirmed');
  await call(planning+'/'+winner+'/reception','PATCH',{expectedVersion:arrived.revision,outcome:'arrived',mileage:null,
    readingUnit:null,registration:'',serial:'',issue:'',condition:'',reason:''},409);
  await call(intake+'/'+winner+'/activity','POST',{kind:'contact',channel:'phone',outcome:'Răspuns confirmat',note:'Apel consemnat'});
  assert.ok((await call(intake+'/'+winner+'/activity')).items.some(item=>item.kind==='contact'));
  await call(planning+'/'+winner,'GET',undefined,403,limited);
  await call(assignment,'PATCH',{competencyId,active:false,verified:false,note:'Retragere'},409);
  await call(certRoute,'POST',{...credential,id:cert.id,expectedRevision:verified.revision,active:false},409);

  await call(team+'/member','POST',{...profile,active:false,expectedRevision:1},409);
  await call(planning+'/blocks','POST',{locationId,day,begin:620,end:640,reason:'Conflict fixture',technicianId:technician.id,resourceId:null},409);
  await call(planning+'/blocks','POST',{locationId,day,begin:700,end:730,reason:'Pauză',technicianId:technician.id,resourceId:null});
  const teamPage=await call(team+'?locationId='+locationId+'&day='+day+'&competencyId='+competencyId);
  assert.equal(teamPage.items[0].available,330);
  assert.equal(teamPage.items[0].allocated,60);
  assert.equal(teamPage.summary.minutes,330);
  assert.match(teamPage.items[0].competencies[0].verifiedAt,/T/);
  assert.equal((await call(team+'/week?locationId='+locationId+'&from='+day)).days.length,7);
  const specific={locationId,weekday,open:570,close:830,technicianId:technician.id,resourceId:null,validFrom:day,validUntil:day};
  await call(planning+'/hours','POST',specific);
  await call(planning+'/hours','POST',specific,409);
  assert.equal((await call(planning+'/capacity?locationId='+locationId+'&day='+day)).rows.find(item=>item.id===technician.id).available,230);
  const parallel=await call(intake,'POST',{...data,category:'diagnoza'});
  const parallelSlot={...slot,technicianId:null,expectedVersion:1};
  await call(planning+'/'+parallel.id+'/slot','PATCH',parallelSlot,409);
  await call(planning+'/resources','POST',{id:lift.id,locationId,name:'Elevator fixture',type:'lift',active:true,capacity:2});
  const parallelBooked=await call(planning+'/'+parallel.id+'/slot','PATCH',parallelSlot);
  await call(planning+'/resources','POST',{id:lift.id,locationId,name:'Elevator fixture',type:'lift',active:true,capacity:1},409);
  await call(planning+'/'+parallel.id+'/cancel','PATCH',{expectedVersion:parallelBooked.revision,reason:'Încheiere fixture'});


  const {id:orderId}=await call('workshop/orders','POST',{appointmentId:winner,locationId,summary:'Ordin derivat'});
  const job='workshop/jobs/'+orderId;
  const quotation='workshop/quotations';
  let current=await call(job,'PATCH',{expectedRevision:1,summary:'Ordin derivat',technicianId:technician.id,diagnosis:'Discuri verificate',expectedOn:day});
  current=await call(job+'/stage','PATCH',{expectedRevision:current.revision,stage:'diagnosis',note:''});
  const operation={label:'Reglaj frână',notes:'Procedură verificată',plannedMinutes:60,technicianId:technician.id,status:'pending'};
  current=await call(job+'/operations','POST',{...operation,expectedRevision:current.revision});
  const op=(await call(job+'/operations')).items[0];
  const issuedQuote=await call(quotation,'POST',{orderId,currency:'RON',scope:'Intervenție de test',validUntil:day});
  let quote=await call(quotation+'/'+issuedQuote.id+'/lines','POST',{expectedRevision:issuedQuote.revision,
    kind:'labour',description:'Reglaj',skuId:null,operationId:op.id,quantity:1000,unitMinor:'10000',discount:1000,vat:1900,
    taxReference:'TVA de test',priceReference:'Tarif fixture'});
  assert.equal((await call(quotation+'/'+issuedQuote.id)).grossMinor,'10710');
  quote=await call(quotation+'/'+issuedQuote.id+'/lifecycle','PATCH',{expectedRevision:quote.revision,action:'issue'});
  current=await call(job+'/stage','PATCH',{expectedRevision:current.revision,stage:'awaiting_approval',note:'Se așteaptă acordul'});
  await call(job+'/stage','PATCH',{expectedRevision:current.revision,stage:'in_progress',note:''},409);
  quote=await call(quotation+'/'+issuedQuote.id+'/lifecycle','PATCH',{expectedRevision:quote.revision,action:'accept',reference:'ACORD-FIXTURE',method:'written'});
  assert.equal((await call(quotation+'/'+issuedQuote.id)).status,'accepted');
  assert.deepEqual((await call(quotation)).summary.acceptedValue,[{currency:'RON',amountMinor:'10710'}]);
  current=await call(job+'/stage','PATCH',{expectedRevision:current.revision,stage:'in_progress',note:''});

  const {id:categoryId}=await call('categories','POST',{name:'Piese de test'});
  const {id:product}=await call('products','POST',{categoryId,name:'Consumabil atelier'});
  const {id:variantId}=await call('products/'+product+'/variants','POST',{sku:'WORKSHOP-TEST',label:'Unic',attributes:{}});
  const {id:warehouseId}=await call('locations','POST',{name:'Depozit fixture',capabilities:['warehouse']});
  const stock='inventory/'+warehouseId;
  await call(stock+'/movements','POST',{variantId,delta:8,reason:'Intrare fixture'});
  const parts='workshop/parts';
  await call(parts+'/warehouse','POST',{workshopId:locationId,warehouseId});
  const requirement=await call(parts,'POST',{workshopId:locationId,orderId,variantId,title:'Consumabil',quantity:3,note:''});
  const part=parts+'/'+requirement.id,reservationId=randomUUID();
  await call(part+'/holds','POST',{reservationId,quantity:3,duration:90,reference:'Ordin fixture'});
  assert.equal((await call(stock+'/stock')).items[0].physicalQuantity,8);
  await call(part+'/holds','PATCH',{reservationId,action:'issue'});
  assert.equal((await call(stock+'/stock')).items[0].physicalQuantity,5);
  await call(part+'/holds','PATCH',{reservationId,action:'issue'},409);
  const issue=(await call(part)).issues[0],dispositionId=randomUUID();
  await call(part+'/issues/'+issue.id,'POST',{id:randomUUID(),quantity:2,kind:'consumed',reference:'Lucrare'});
  assert.equal((await call(stock+'/stock')).items[0].physicalQuantity,5);
  const unused={id:dispositionId,quantity:1,kind:'returned',reference:'Neutilizat'};
  await call(part+'/issues/'+issue.id,'POST',unused);
  await call(part+'/issues/'+issue.id,'POST',unused);
  assert.equal((await call(stock+'/stock')).items[0].physicalQuantity,6);
  current=await call(job+'/time','POST',{operationId:op.id,action:'manual',minutes:43,note:'Pontaj fișă'});
  assert.equal((await call(job+'/operations')).items[0].actualMinutes,43);
  const workload=await call(team+'/workload?locationId='+locationId+'&from='+today);
  assert.equal(workload.items.find(item=>item.staffId===technician.id).actualMinutes,43);
  current=await call(job+'/operations','POST',{...operation,id:op.id,status:'completed',expectedRevision:current.revision});
  current=await call(job+'/stage','PATCH',{expectedRevision:current.revision,stage:'quality',note:''});
  current=await call(job+'/quality','PATCH',{expectedRevision:current.revision,passed:true,note:'Control final bifat'});
  current=await call(job+'/stage','PATCH',{expectedRevision:current.revision,stage:'handover',note:''});
  current=await call(job+'/stage','PATCH',{expectedRevision:current.revision,stage:'delivered',note:'Predat clientului'});
  const history=await call('workshop/service-history?locationId='+locationId);
  assert.equal(history.total,1);
  assert.equal(history.items[0].orderId,orderId);
  assert.equal(history.items[0].used,2);
  const historyId=history.items[0].id;
  await call('workshop/service-history/'+historyId+'/addenda','POST',{kind:'recommendation',note:'Reverificare',reference:'Predare fixture',dueOn:day});
  assert.equal((await call('workshop/service-history/'+historyId+'/addenda')).items.length,1);
  assert.equal((await call('workshop/service-history/'+historyId)).used,2);
  assert.ok((await call(job+'/audit')).items.some(item=>item.action==='workshop.job.delivered'));

});
