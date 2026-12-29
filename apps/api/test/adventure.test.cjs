const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createHash, randomBytes, randomUUID } = require('node:crypto');
const { Pool } = require('pg');
const { S3Client, DeleteObjectCommand } = require('@aws-sdk/client-s3');
const { parseGpx, parseGpxTrack } = require('../dist/modules/adventure/gpx');
const { contentInput } = require('../dist/modules/adventure/contracts');

const gpx='<gpx version="1.1" xmlns="http://www.topografix.com/GPX/1/1"><trk><trkseg><trkpt lat="0" lon="0"/><trkpt lat="0.1" lon="0.1"/></trkseg></trk></gpx>';
const digest = value => createHash('sha256').update(value).digest('hex');

test('GPX preserves segment boundaries and rejects unsafe or invalid coordinates',()=>{
  assert.deepEqual(parseGpx(gpx).coordinates,[[[0,0],[0.1,0.1]]]);
  assert.throws(()=>parseGpx(gpx.replace('lon="0.1"','lon="180.1"')));
  assert.throws(()=>parseGpx(gpx.replace('lat="0.1"','lat=""')));
  assert.throws(()=>parseGpx(gpx.replace('<trkpt lat="0" lon="0"/>','')));
  assert.throws(()=>parseGpx('<!DOCTYPE gpx []>'+gpx));
  assert.throws(()=>parseGpx(' '.repeat(90001)+gpx));
});

test('GPX elevation is version data derived only from recorded samples and distances within segments',()=>{
  const xml='<gpx version="1.1"><trk><trkseg><trkpt lat="0" lon="0"><ele>-3</ele></trkpt>'
    +'<trkpt lat="0" lon="0.01"><ele>20</ele></trkpt></trkseg><trkseg><trkpt lat="10" lon="0"><ele>300</ele></trkpt>'
    +'<trkpt lat="10.01" lon="0"><ele>350</ele></trkpt></trkseg></trk></gpx>';
  const { geometry, elevationProfile }=parseGpxTrack(xml);
  assert.deepEqual(geometry.coordinates,[[[0,0],[0.01,0]],[[0,10],[0,10.01]]]);
  assert.deepEqual(elevationProfile,[[[0,-3],[1111.9,20]],[[1111.9,300],[2223.9,350]]]);
  assert.equal(parseGpxTrack(xml.replace('<ele>20</ele>','')).elevationProfile,null);
  assert.equal(parseGpxTrack(gpx).elevationProfile,null);
});

test('Route hero focal coordinates are optional and limited to percentages', () => {
  const route = { kind: 'route', slug: 'route-test', title: 'Route test', summary: 'Route summary', universes: ['velo'] };
  assert.equal(contentInput.parse({ ...route, details: {} }).details.heroFocalPoint, undefined);

  const heroFocalPoint = { x: 0, y: 100 };
  assert.deepEqual(contentInput.parse({ ...route, details: { heroFocalPoint } }).details.heroFocalPoint, heroFocalPoint);
  for (const focal of [{ x: -1, y: 50 }, { x: 50, y: 101 }, { x: 50 }]) {
    assert.equal(contentInput.safeParse({ ...route, details: { heroFocalPoint: focal } }).success, false);
  }
});

test('Adventure Hub HTTP workflow in the local KM0 database', {skip:!process.env.ADVENTURE_TEST_DATABASE_URL}, async t=>{
  const connectionString=process.env.ADVENTURE_TEST_DATABASE_URL;
  const url=new URL(connectionString);
  assert.equal(url.hostname,'127.0.0.1');
  assert.equal(url.pathname,'/km0_demo_local');
  assert.equal(url.search,'');
  const suffix=randomUUID().slice(0,8);
  const email='adventure-test-'+suffix+'@example.invalid';
  const localS3={
    endpoint:'http://127.0.0.1:4567',forcePathStyle:true,region:'eu-central-1',
    credentials:{accessKeyId:'test',secretAccessKey:'test'},
  };
  Object.assign(process.env,{
    DATABASE_URL:connectionString,ENVIRONMENT:'development',NODE_ENV:'development',LOG_LEVEL:'silent',
    DEV_STAFF_SESSIONS_ENABLED:'true',KM0_EMAIL_LOGIN_ENABLED:'false',API_DOCS_ENABLED:'false',
    AWS_REGION:localS3.region,AWS_ENDPOINT_URL:localS3.endpoint,AWS_S3_BUCKET:'estbike-media-dev',
    AWS_ACCESS_KEY_ID:'test',AWS_SECRET_ACCESS_KEY:'test',RECAPTCHA_SECRET_KEY:'test-placeholder',
    RECAPTCHA_EXPECTED_HOSTNAMES:'127.0.0.1',RECAPTCHA_SCORE_THRESHOLD:'0.5',
  });
  const db=new Pool({connectionString});
  const s3=new S3Client(localS3);
  const contentIds=[],enquiryIds=[],sessionIds=[],organiserIds=[];
  const account=randomUUID(), staff=randomUUID(), viewer=randomUUID();
  const staffToken='ks_'+randomBytes(32).toString('base64url'), viewerToken='ks_'+randomBytes(32).toString('base64url');
  const websiteToken='es_'+randomBytes(32).toString('base64url');
  const fetchOriginal=global.fetch;
  let app;
  const {createApp}=require('../dist/app.module');
  t.after(async()=>{
    global.fetch=fetchOriginal;
    await app?.close();
    try {
      const result=await db.query('SELECT bucket,object_key FROM adventure_media WHERE content_id=ANY($1::uuid[]) AND object_key IS NOT NULL',[contentIds]);
      for(const row of result.rows) await s3.send(new DeleteObjectCommand({Bucket:row.bucket,Key:row.object_key}));
      await db.query('DELETE FROM adventure_participations WHERE enquiry_id=ANY($1::uuid[])',[enquiryIds]);
      await db.query('DELETE FROM adventure_enquiry_notes WHERE enquiry_id=ANY($1::uuid[])',[enquiryIds]);
      await db.query('DELETE FROM adventure_enquiries WHERE id=ANY($1::uuid[]) OR email=$2',[enquiryIds,email]);
      await db.query('DELETE FROM adventure_sessions WHERE id=ANY($1::uuid[])',[sessionIds]);
      for(const table of ['adventure_route_restrictions','adventure_route_verifications','adventure_route_versions','adventure_route_access_authorities']) {
        await db.query('DELETE FROM '+table+' WHERE route_id=ANY($1::uuid[])',[contentIds]);
      }
      for(const table of ['adventure_disciplines','adventure_universes','adventure_recommendations','adventure_media']) {
        await db.query('DELETE FROM '+table+' WHERE content_id=ANY($1::uuid[])',[contentIds]);
      }
      await db.query('DELETE FROM adventure_links WHERE source_id=ANY($1::uuid[])',[contentIds]);
      await db.query('DELETE FROM adventure_content WHERE id=ANY($1::uuid[])',[contentIds]);
      await db.query('DELETE FROM adventure_organisers WHERE id=ANY($1::uuid[])',[organiserIds]);
      await db.query('DELETE FROM audit_events WHERE actor_id=$1',[staff]);
      await db.query('DELETE FROM staff_sessions WHERE staff_id=ANY($1::uuid[])',[[staff,viewer]]);
      await db.query('DELETE FROM staff_account_roles WHERE staff_id=ANY($1::uuid[])',[[staff,viewer]]);
      await db.query('DELETE FROM staff_accounts WHERE id=ANY($1::uuid[])',[[staff,viewer]]);
      await db.query('DELETE FROM website_sessions WHERE account_id=$1',[account]);
      await db.query('DELETE FROM website_accounts WHERE id=$1',[account]);
    } finally { s3.destroy();await db.end(); }
  });
  await db.query('INSERT INTO staff_accounts(id,email,display_name) VALUES ($1,$2,$3),($4,$5,$6)',
    [staff,'staff-'+email,'QA Adventure integration',viewer,'viewer-'+email,'QA Adventure viewer']);
  await db.query("INSERT INTO staff_account_roles VALUES ($1,'admin')",[staff]);
  await db.query("INSERT INTO staff_sessions(token_hash,staff_id,issued_via,expires_at) VALUES ($1,$2,'development',now()+interval '1 hour'),($3,$4,'development',now()+interval '1 hour')",
    [digest(staffToken),staff,digest(viewerToken),viewer]);
  await db.query('INSERT INTO website_accounts(id,email) VALUES($1,$2)',[account,email]);
  await db.query("INSERT INTO website_sessions(token_hash,account_id,expires_at) VALUES($1,$2,now()+interval '1 hour')",[digest(websiteToken),account]);
  global.fetch=(url,init)=>{
    if (String(url)!=='https://www.google.com/recaptcha/api/siteverify') return fetchOriginal(url,init);
    const token=init.body.get('response');
    return Promise.resolve(Response.json({success:true,score:token==='low-score'?0.1:0.95,hostname:'127.0.0.1',
      action:token==='incorrect-action'?'service_request_submit':'adventure_enquiry',challenge_ts:new Date().toISOString()}));
  };
  app=await createApp();
  app.useLogger(false);
  await app.listen(0,'127.0.0.1');
  const base=await app.getUrl();
  const staffPath='/v1/staff/adventure', publicPath='/v1/public/adventure';
  const call=async (method,path,status,body,token=staffToken,extra={})=>{
    const headers={...(token&&{authorization:'Bearer '+token}),...(body&&{'content-type':'application/json'}),...extra};
    const response=await fetch(base+path,{method,headers,body:body?JSON.stringify(body):undefined});
    const raw=await response.text();
    assert.equal(response.status,status,method+' '+path+' '+raw);
    return response.headers.get('content-type')?.includes('application/json')?JSON.parse(raw):raw;
  };
  const get=id=>call('GET',staffPath+'/records/'+id,200);
  const record=async input=>{
    const {id}=await call('POST',staffPath+'/records',201,input);
    contentIds.push(id);
    return id;
  };
  const publish=async (id,publication,status=200)=>call('PATCH',staffPath+'/records/'+id+'/publication',status,{
    expectedRevision:(await get(id)).revision,publication,
  });
  const seed=(kind,extra={})=>({kind,slug:'qa-http-'+kind+'-'+suffix,title:'Adventure QA '+kind+' '+suffix,
    summary:'Test content for local API integration.',universes:['snow','velo'],...extra});
  assert.equal((await call('GET',staffPath+'/enquiries',403,undefined,viewerToken)).statusCode,403);
  const destinationBody=seed('destination',{details:{region:'Regiune de test'}});
  const destination=await record(destinationBody);
  const first=await get(destination);
  assert.deepEqual(first.universes,['snow','velo']);
  await call('PATCH',staffPath+'/records/'+destination,200,{...destinationBody,title:destinationBody.title+' editat',expectedRevision:first.revision});
  await call('PATCH',staffPath+'/records/'+destination,409,{...destinationBody,expectedRevision:first.revision});
  await call('POST',staffPath+'/records/'+destination+'/media',201,{
    role:'hero',reference:'https://example.invalid/cover.webp',rights:'cleared',provenance:'Local HTTP test',
  });
  await publish(destination,'review');
  await publish(destination,'published');
  const ideaBody=seed('route',{slug:'qa-http-idea-'+suffix,title:'Adventure QA idea '+suffix,editorialConcept:true,
    details:{activity:'QA',planningDistanceMeters:{min:10000,max:20000}},links:[{id:destination,role:'destination'}]});
  const idea=await record(ideaBody);
  await publish(idea,'review');
  await publish(idea,'published');
  await call('GET',publicPath+'/content/route/'+ideaBody.slug,404,undefined,null);
  const ideaDetail=await call('GET',publicPath+'/content/route/'+ideaBody.slug+'?includeConcepts=true',200,undefined,null);
  assert.equal(ideaDetail.editorialConcept,true);
  assert.equal(ideaDetail.geometry,null);
  assert.equal(ideaDetail.elevationProfile,null);
  assert.equal(ideaDetail.gpxMediaId,null);
  assert.deepEqual((await call('GET',publicPath+'/browse?kind=route&q='+encodeURIComponent(ideaBody.title),200,undefined,null)).items,[]);
  assert.deepEqual((await call('GET',publicPath+'/discovery?universe=velo&q='+ideaBody.slug,200,undefined,null)).items.map(item=>item.id),[idea]);
  const authority = {institution:'QA authority',phone:'0245 207 624',website:'https://example.invalid/access'};
  const authorityPath=staffPath+'/routes/'+idea+'/access-authority';
  await call('PATCH',authorityPath,403,{authority},viewerToken);
  await call('PATCH',authorityPath,200,{authority});
  const ideaPublicPath=publicPath+'/content/route/'+ideaBody.slug+'?includeConcepts=true';
  const ideaPublic=()=>call('GET',ideaPublicPath,200,undefined,null);
  assert.deepEqual((await ideaPublic()).routeAccess,{status:'unconfirmed',authority});
  const evidencePath=staffPath+'/routes/'+idea+'/verifications';
  const ideaEvidence={
    expectedRevision:(await get(idea)).revision,result:'permitted',type:'Authority response',sourceName:authority.institution,
    reference:'QA evidence',confirmedAt:new Date(Date.now()-86400000).toISOString().slice(0,10),
    validUntil:new Date(Date.now()+3600000).toISOString(),authorityContact:'Private authority contact',
  };
  await call('POST',evidencePath,409,{...ideaEvidence,expectedRevision:ideaEvidence.expectedRevision-1});
  const partial=(await call('POST',evidencePath,201,{...ideaEvidence,segmentReference:'km 0–6'})).id;
  assert.deepEqual((await ideaPublic()).routeAccess,{status:'partial',authority});
  assert.equal((await ideaPublic()).gpxMediaId,null);
  const recorded=(await call('POST',evidencePath,201,{...ideaEvidence,publicConditions:'Daylight only'})).id;
  const confirmedIdea=await ideaPublic();
  assert.deepEqual(confirmedIdea.routeAccess,{status:'confirmed',institution:authority.institution,
    confirmedAt:ideaEvidence.confirmedAt,conditions:'Daylight only'});
  assert.equal(confirmedIdea.gpxMediaId,null);
  assert.ok(!JSON.stringify(confirmedIdea).includes('Private authority contact'));
  assert.equal((await get(idea)).verifications.find(item=>item.id===recorded).authority_contact,ideaEvidence.authorityContact);
  await db.query(`UPDATE adventure_route_verifications SET verified_at=now()-interval '2 days',
    valid_until=now()-interval '1 day' WHERE id=ANY($1::uuid[])`,[[partial,recorded]]);
  assert.deepEqual((await ideaPublic()).routeAccess,{status:'expired',authority});

  const routeBody=seed('route',{details:{activity:'QA'},links:[{id:destination,role:'destination'}]});
  const route=await record(routeBody);
  await publish(route,'review');
  await publish(route,'published',409);
  const recordedGpx=gpx.replace('lat="0" lon="0"/>','lat="0" lon="0"><ele>20</ele></trkpt>')
    .replace('lat="0.1" lon="0.1"/>','lat="0.1" lon="0.1"><ele>92</ele></trkpt>');
  const version1=(await call('POST',staffPath+'/routes/'+route+'/versions',201,{
    gpx:recordedGpx,sourceReference:'Synthetic test',expectedRevision:(await get(route)).revision,
  })).id;
  await call('POST',staffPath+'/routes/'+route+'/versions/'+version1+'/approval',201);
  await call('POST',staffPath+'/routes/'+route+'/verifications',201,{
    versionId:version1,result:'permitted',type:'QA',sourceName:'Synthetic test',reference:'Partial evidence',
    segmentReference:'km 0–6',validUntil:new Date(Date.now()+3600000).toISOString(),
  });
  await publish(route,'published',409);
  const versionOneEvidence=(await call('POST',staffPath+'/routes/'+route+'/verifications',201,{
    versionId:version1,result:'permitted',type:'QA',sourceName:'Synthetic test',reference:'QA-only evidence',
    validUntil:new Date(Date.now()+3600000).toISOString(),notes:'Private verification note',
  })).id;
  await publish(route,'published');
  const routePath=publicPath+'/content/route/'+routeBody.slug;
  const publicRoute=await call('GET',routePath,200,undefined,null);
  assert.deepEqual(publicRoute.geometry.coordinates,[[[0,0],[0.1,0.1]]]);
  assert.deepEqual(publicRoute.elevationProfile[0].map(point=>point[1]),[20,92]);
  assert.ok(publicRoute.elevationProfile[0][1][0]>15000);
  assert.ok(!JSON.stringify(publicRoute).includes('Private verification note'));
  assert.equal(await call('GET',publicPath+'/media/'+publicRoute.gpxMediaId,200,undefined,null),recordedGpx);
  const routeHero=(await call('POST',staffPath+'/records/'+route+'/media',201,{
    role:'gallery',mime:'image/png',data:'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aNioAAAAASUVORK5CYII=',
    rights:'cleared',provenance:'Synthetic fixture',illustrative:true,
  })).id;
  assert.ok((await call('GET',routePath,200,undefined,null)).media.some(item=>item.id===routeHero));
  await call('PATCH',staffPath+'/records/'+route+'/media/'+routeHero,200,{rights:'restricted',caption:'QA asset'});
  await call('GET',publicPath+'/media/'+routeHero,404,undefined,null);
  assert.equal((await get(route)).media[0].caption,'QA asset');
  await call('PATCH',staffPath+'/records/'+route+'/media/'+routeHero,200,{rights:'cleared',caption:'QA asset'});
  const conflicting=(await call('POST',staffPath+'/routes/'+route+'/verifications',201,{
    versionId:version1,result:'prohibited',type:'QA',sourceName:'Synthetic conflicting test',reference:'QA-only evidence',
    validUntil:new Date(Date.now()+3600000).toISOString(),
  })).id;
  await call('GET',routePath,404,undefined,null);
  await call('PATCH',staffPath+'/routes/'+route+'/verifications/'+conflicting+'/withdrawal',200,{reason:'Conflicting source was withdrawn in QA'});
  assert.equal((await get(route)).verification,'verified');
  assert.equal((await get(route)).verifications.find(item=>item.id===versionOneEvidence).withdrawn_at,null);

  const product=(await db.query('SELECT id FROM products WHERE is_demo LIMIT 1')).rows[0];
  if (product) {
    await call('POST',staffPath+'/records/'+route+'/recommendations',201,{role:'recommended',target:'product',id:product.id});
    assert.equal((await get(route)).recommendations[0].targetId,product.id);
    assert.deepEqual((await call('GET',routePath,200,undefined,null)).recommendations,[]);
  }
  const linked=await call('GET',publicPath+'/content/destination/'+destinationBody.slug,200,undefined,null);
  assert.ok(linked.related.some(item=>item.slug===routeBody.slug));
  await call('PATCH',staffPath+'/routes/'+route+'/verifications/'+versionOneEvidence+'/withdrawal',200,{reason:'Expired source'});
  await call('PATCH',staffPath+'/routes/'+route+'/access-authority',200,{authority});
  const routeFallback=await call('GET',routePath+'?includeConcepts=true',200,undefined,null);
  assert.deepEqual(routeFallback.routeAccess,{status:'unconfirmed',authority});
  assert.equal(routeFallback.gpxMediaId,null);
  await call('POST',staffPath+'/routes/'+route+'/versions',201,{gpx:gpx.replace('0.1','0.2'),sourceReference:'Second version',expectedRevision:(await get(route)).revision});
  await call('GET',routePath,404,undefined,null);
  await call('GET',publicPath+'/media/'+publicRoute.gpxMediaId,404,undefined,null);
  await publish(route,'published',409);
  const organiser=(await call('POST',staffPath+'/organisers',201,{name:'QA '+suffix,kind:'provider',verified:true,
    relationship:'active',description:'QA public profile',publicContact:'adventure@example.invalid',internalContact:'Private contact',notes:'Private organiser note'})).id;
  organiserIds.push(organiser);
  const experienceBody=seed('experience',{organiserId:organiser,links:[{id:destination,role:'destination'}],details:{mode:'interest'}});
  const experience=await record(experienceBody);
  assert.equal((await get(experience)).nextSession,null);
  const previewPath=staffPath+'/experiences/'+experience+'/preview';
  await call('GET',previewPath,401,undefined,null);
  assert.equal((await call('GET',previewPath,200)).slug,experienceBody.slug);
  await call('GET',staffPath+'/experiences/'+destination+'/preview',404);
  await call('GET',publicPath+'/content/experience/'+experienceBody.slug,404,undefined,null);
  await publish(experience,'review');
  await publish(experience,'published');
  const submit=async (extra,token,status,key=randomUUID())=>call('POST',publicPath+'/enquiries',status,{
    kind:'interest',name:'Integration QA',email,consentAccepted:true,consentReference:'adventure-intake-v1',captchaToken:'test',...extra,
  },token,{'idempotency-key':key});
  await submit({captchaToken:'low-score'},null,403);
  await submit({captchaToken:'incorrect-action'},null,403);
  const guest=(await submit({contentId:experience},null,201)).id;
  enquiryIds.push(guest);
  assert.equal((await submit({contentId:experience},null,201)).id,guest);
  const customer=(await submit({contentId:experience},websiteToken,201)).id;
  enquiryIds.push(customer);
  assert.equal((await db.query('SELECT website_account_id FROM adventure_enquiries WHERE id=$1',[customer])).rows[0].website_account_id,account);
  const participationExperience={...experienceBody,details:{mode:'participation',operationalStatus:'active',safety:'QA safety',
    eligibility:'QA eligibility',cancellation:'QA cancellation'}};
  await call('PATCH',staffPath+'/records/'+experience,200,{...participationExperience,expectedRevision:(await get(experience)).revision});
  await publish(experience,'published');
  const {id:session}=await call('POST',staffPath+'/sessions',201,{experienceId:experience,status:'open',capacity:2,
    startsAt:new Date(Date.now()+86400000).toISOString(),endsAt:new Date(Date.now()+90000000).toISOString()});
  sessionIds.push(session);
  const ridePath=publicPath+'/events';
  const events=()=>call('GET',ridePath+'?experienceId='+experience,200,undefined,null);
  const beforeRequests=(await events()).items[0];
  assert.equal(beforeRequests.id,session);
  assert.equal(beforeRequests.participation,'open');
  assert.equal(beforeRequests.session.confirmed,0);
  assert.equal(beforeRequests.session.slug,experienceBody.slug);
  assert.equal(beforeRequests.session.isDemo,false);
  assert.equal(beforeRequests.session.position,null);
  assert.deepEqual(beforeRequests.session.hero,beforeRequests.hero);
  assert.equal(beforeRequests.destination.slug,destinationBody.slug);
  assert.equal(beforeRequests.destination.region,'Regiune de test');
  const eventDetail=await call('GET',ridePath+'/'+experienceBody.slug,200,undefined,null);
  assert.equal(eventDetail.id,experience);
  assert.equal(eventDetail.organiser.description,'QA public profile');
  assert.ok(!JSON.stringify(eventDetail).includes('Private'));
  const authRequest=await submit({kind:'participation',contentId:experience,sessionId:session,participantCount:1,message:'account participation'},websiteToken,201);
  enquiryIds.push(authRequest.id);
  assert.equal((await db.query('SELECT website_account_id FROM adventure_enquiries WHERE id=$1',[authRequest.id])).rows[0].website_account_id,account);
  for(const message of ['first','second']) {
    const receipt=await submit({kind:'participation',contentId:experience,sessionId:session,participantCount:2,message},null,201);
    enquiryIds.push(receipt.id);
  }
  const candidates=enquiryIds.slice(-2);
  const queue=await call('GET',staffPath+'/enquiries?sessionId='+session,200);
  assert.equal(queue.total,3);
  assert.equal((await events()).items[0].session.confirmed,0);
  const change=(id,status)=>fetch(base+staffPath+'/enquiries/'+id+'/participation',{
    method:'POST',headers:{authorization:'Bearer '+staffToken,'content-type':'application/json'},body:JSON.stringify({status}),
  });
  const outcomes=await Promise.all(candidates.map(id=>change(id,'confirmed')));
  assert.deepEqual(outcomes.map(res=>res.status).sort(),[201,409]);
  const confirmed=outcomes[0].status===201?0:1;
  assert.equal((await change(candidates[confirmed],'cancelled')).status,201);
  assert.equal((await change(candidates[1-confirmed],'confirmed')).status,201);
  const publicSessions=await call('GET',publicPath+'/sessions?experienceId='+experience,200,undefined,null);
  assert.equal(publicSessions.items[0].available,0);
  assert.equal(publicSessions.items[0].status,'full');
  assert.ok(!('confirmed' in publicSessions.items[0]));
  const fullEvent=(await events()).items[0];
  assert.equal(fullEvent.participation,'full');
  assert.equal(fullEvent.session.confirmed,2);
  await submit({kind:'participation',contentId:experience,sessionId:session,participantCount:1,message:'beyond capacity'},null,409);
  const sessionBody=await call('GET',staffPath+'/sessions/'+session,200);
  await call('PATCH',staffPath+'/sessions/'+session,200,{experienceId:experience,status:'cancelled',capacity:2,
    startsAt:sessionBody.starts_at,endsAt:sessionBody.ends_at,cancellationReason:'QA',expectedRevision:sessionBody.revision});
  assert.equal((await events()).items[0].participation,'cancelled');
  assert.equal((await events()).items[0].session.acceptingRequests,false);
  await submit({kind:'participation',contentId:experience,sessionId:session,participantCount:1,message:'after cancellation'},null,404);
  const outside=await call('GET',ridePath+'?experienceId='+experience+'&until=2020-01-01',200,undefined,null);
  assert.equal(outside.total,0);
  const publicExperience=await call('GET',publicPath+'/content/experience/'+experienceBody.slug,200,undefined,null);
  assert.ok(!JSON.stringify(publicExperience).includes('Private'));
  await publish(experience,'archived');
  await call('GET',ridePath+'/'+experienceBody.slug,404,undefined,null);
  assert.equal((await events()).total,0);
  const registry=await call('GET',staffPath+'/content/destination?limit=1&q='+suffix+'&universe=velo',200);
  assert.equal(registry.items[0].id,destination);
  assert.equal(registry.total,1);
  const audit=await db.query("SELECT actor_id FROM audit_events WHERE resource_id=$1 AND action='adventure.content.edit'",[destination]);
  assert.equal(audit.rows[0].actor_id,staff);
  const fixtures=await call('GET',publicPath+'/browse?q=qa-adventure',200,undefined,null);
  assert.deepEqual(fixtures.items,[]);
  await call('GET',staffPath+'/dashboard',200);
  await call('GET',staffPath+'/review?universe=snow',200);
});
