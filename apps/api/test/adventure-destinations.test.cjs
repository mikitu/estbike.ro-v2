const assert = require('node:assert/strict');
const { createHash, randomBytes, randomUUID } = require('node:crypto');
const { test } = require('node:test');
const { Pool } = require('pg');
const { destinationConsent, destinationDetails, destinationSubscriptionInput } = require('../dist/modules/adventure/contracts');

test('Destination fields validate altitude, geographic bounds, landmark identity and scoped consent', () => {
  assert.equal(destinationDetails.safeParse({ altitude:{settlementMeters:700,minimumMeters:800,maximumMeters:2200} }).success,true);
  assert.equal(destinationDetails.safeParse({ altitude:{minimumMeters:2200,maximumMeters:800} }).success,false);
  assert.equal(destinationDetails.safeParse({ bounds:{west:26,east:25,south:45,north:46} }).success,false);
  assert.equal(destinationDetails.safeParse({ verification:{status:'verified'} }).success,false);
  assert.equal(destinationDetails.safeParse({ points:[{slug:'chei',name:'Chei'},{slug:'chei',name:'Cheile'}] }).success,false);
  const input = {name:'Test',email:'test@estbike.invalid',captchaToken:'test',consentReference:destinationConsent};
  assert.equal(destinationSubscriptionInput.safeParse({...input,consentAccepted:false}).success,false);
  assert.equal(destinationSubscriptionInput.safeParse({...input,consentAccepted:true,consentReference:'adventure-intake-v1'}).success,false);
});

test('Destination HTTP preserves canonical relations, publication visibility, media credit and scoped consent', {
  skip:!process.env.ADVENTURE_DESTINATION_TEST_DATABASE_URL,
}, async t => {
  const database = new URL(process.env.ADVENTURE_DESTINATION_TEST_DATABASE_URL);
  assert.equal(database.hostname,'127.0.0.1');
  assert.equal(database.pathname,'/estbike_destination_test_local');
  const staff = randomUUID(), reader = randomUUID(), ids = [];
  const suffix = staff.slice(0,8);
  const db = new Pool({connectionString:database.href});
  const staffToken = 'ks_' + randomBytes(32).toString('base64url');
  const readerToken = 'ks_' + randomBytes(32).toString('base64url');
  const digest = token => createHash('sha256').update(token).digest('hex');
  const originalFetch = global.fetch;
  let app;

  Object.assign(process.env,{
    DATABASE_URL:database.href,ENVIRONMENT:'development',NODE_ENV:'development',LOG_LEVEL:'silent',
    API_DOCS_ENABLED:'false',DEV_STAFF_SESSIONS_ENABLED:'true',RECAPTCHA_SECRET_KEY:'isolated',RECAPTCHA_EXPECTED_HOSTNAMES:'127.0.0.1',
  });
  t.after(async () => {
    global.fetch = originalFetch;
    await app?.close();
    try {
      await db.query('DELETE FROM adventure_destination_verifications WHERE destination_id=ANY($1::uuid[])',[ids]);
      await db.query('DELETE FROM adventure_enquiries WHERE content_id=ANY($1::uuid[])',[ids]);
      await db.query('DELETE FROM adventure_links WHERE source_id=ANY($1::uuid[]) OR target_id=ANY($1::uuid[])',[ids]);
      for (const table of ['adventure_disciplines','adventure_media','adventure_universes']) {
        await db.query('DELETE FROM ' + table + ' WHERE content_id=ANY($1::uuid[])',[ids]);
      }
      await db.query('DELETE FROM adventure_content WHERE id=ANY($1::uuid[])',[ids]);
      await db.query('DELETE FROM audit_events WHERE actor_id=$1',[staff]);
      await db.query('DELETE FROM staff_sessions WHERE staff_id=ANY($1::uuid[])',[[staff,reader]]);
      await db.query('DELETE FROM staff_account_roles WHERE staff_id=$1',[staff]);
      await db.query('DELETE FROM staff_accounts WHERE id=ANY($1::uuid[])',[[staff,reader]]);
    } finally {
      await db.end();
    }
  });
  await db.query(`INSERT INTO staff_accounts(id,email,display_name) VALUES
    ($1,$2,'Adventure destination tests'),($3,$4,'Adventure reader')`, [staff,suffix+'@estbike.invalid',reader,suffix+'-reader@estbike.invalid']);
  await db.query("INSERT INTO staff_account_roles VALUES ($1,'admin')",[staff]);
  await db.query(`INSERT INTO staff_sessions(token_hash,staff_id,issued_via,expires_at) VALUES
    ($1,$2,'development',now()+interval '1 hour'),($3,$4,'development',now()+interval '1 hour')`,
  [digest(staffToken),staff,digest(readerToken),reader]);
  global.fetch = (url,init) => String(url).startsWith('https://www.google.com/recaptcha/')
    ? Promise.resolve(Response.json({success:true,score:0.95,hostname:'127.0.0.1',action:
      init.body.get('response') === 'bad-captcha' ? 'another_action' : 'adventure_enquiry',challenge_ts:new Date().toISOString()}))
    : originalFetch(url,init);
  const { createApp } = require('../dist/app.module');
  app = await createApp();
  app.useLogger(false);
  await app.listen(0,'127.0.0.1');
  const base = await app.getUrl();
  const staffPath = '/v1/staff/adventure';
  const publicPath = '/v1/public/adventure';
  async function call(method,path,status,body,token=staffToken) {
    const response = await fetch(base+path,{method,
      headers:{...(token && {authorization:'Bearer '+token}),...(body && {'content-type':'application/json'})},
      body:body ? JSON.stringify(body) : undefined,
    });
    const data = await response.json();
    assert.equal(response.status,status,method+' '+path+' '+JSON.stringify(data));
    return data;
  }
  async function record(body) {
    const {id} = await call('POST',staffPath+'/records',201,body);
    ids.push(id);
    return id;
  }
  const get = id => call('GET',staffPath+'/records/'+id,200);
  const lifecycle = async (id,publication) => call('PATCH',staffPath+'/records/'+id+'/publication',200,{
    expectedRevision:(await get(id)).revision,publication,
  });
  const publish = async id => {
    await lifecycle(id,'review');
    await lifecycle(id,'published');
  };
  const seed = (kind,key,details={}) => ({
    kind,slug:'dest-test-'+key+'-'+suffix,title:'Destination test '+key+' '+suffix,
    summary:'Test content for local Adventure Hub API.',details,universes:['velo'],
  });
  const destination = seed('destination','destination');
  const id = await record(destination);
  const route = seed('route','route',{activity:'Ciclism'});
  const routeId = await record({...route,editorialConcept:true});
  const unavailableRoute = await record(seed('route','private',{activity:'Ciclism'}));
  const experience = seed('experience','experience',{mode:'information',operationalStatus:'planning'});
  const experienceId = await record({...experience,editorialConcept:true});

  const collection = seed('season','season');
  const collectionId = randomUUID();
  await db.query(`INSERT INTO adventure_content(id,kind,slug,title,summary,publication,created_by,updated_by)
    VALUES ($1,'season',$2,$3,$4,'published',$5,$5)`,[collectionId,collection.slug,collection.title,collection.summary,staff]);
  ids.push(collectionId);
  const media = {role:'gallery',reference:'https://example.invalid/gallery.webp',alt:'Test landscape',
    rights:'cleared',provenance:'https://example.invalid/source',licenseUrl:'https://creativecommons.org/licenses/by/4.0/'};
  const {id:photoId} = await call('POST',staffPath+'/records/'+id+'/media',201,media);
  const {id:hiddenId} = await call('POST',staffPath+'/records/'+id+'/media',201,{...media,reference:'https://example.invalid/extra.webp'});
  const details = {county:'Brașov',regionalStory:'O regiune de test.',featuredMediaId:photoId,notificationEnabled:true,
    region:'Munții Test',activities:['Ciclism'],seasons:['Toamnă'],
    verification:{status:'verified',verifiedOn:'2020-01-01',notes:'Private verification record'},
    points:[{slug:'belvedere',name:'Belvedere',position:{latitude:45.5,longitude:25.3},mediaId:photoId}],
  };
  const current = await get(id);
  await call('PATCH',staffPath+'/records/'+id,200,{
    ...destination,details,expectedRevision:current.revision,routeIds:[routeId,unavailableRoute],experienceIds:[experienceId],collectionIds:[collectionId],
  });
  await publish(routeId);
  await publish(experienceId);
  assert.deepEqual((await get(id)).destinationVerifications.map(item => item.status),['verified']);
  await call('PATCH',staffPath+'/records/'+id+'/media/'+photoId,409,{...mediaUpdate(),detached:true});
  await call('PATCH',staffPath+'/records/'+id+'/media/'+hiddenId,200,{...mediaUpdate(),detached:true});
  function mediaUpdate() { return {rights:media.rights,alt:media.alt}; }
  await call('GET',staffPath+'/destinations/'+id+'/preview',401,undefined,null);
  await call('GET',staffPath+'/destinations/'+id+'/preview',403,undefined,readerToken);
  const draft = await call('GET',staffPath+'/destinations/'+id+'/preview',200);
  assert.equal(draft.details.regionalStory,details.regionalStory);
  const publicDetail = publicPath+'/content/destination/'+destination.slug;
  await call('GET',publicDetail,404,undefined,null);
  await lifecycle(id,'review');
  const missingCover = await call('PATCH',staffPath+'/records/'+id+'/publication',409,{
    expectedRevision:(await get(id)).revision,publication:'published',
  });
  assert.ok(missingCover.message.some(issue => issue.includes('copertă')));
  await call('POST',staffPath+'/records/'+id+'/media',201,{...media,role:'hero',reference:'https://example.invalid/cover.webp'});
  await lifecycle(id,'published');
  const published = await call('GET',publicDetail,200,undefined,null);
  assert.equal(Object.hasOwn(published.details,'verification'),false);
  assert.deepEqual(published.destinationLinks.routes.map(item => item.id),[routeId]);
  assert.equal(published.destinationLinks.routes[0].geometry,null);
  assert.deepEqual(published.destinationLinks.experiences.map(item => item.id),[experienceId]);
  assert.deepEqual(published.destinationLinks.collections.map(item => item.id),[collectionId]);
  assert.deepEqual(published.media.filter(item => item.role==='gallery').map(item => [item.id,item.sourceUrl,item.licenseUrl]),
    [[photoId,media.provenance,media.licenseUrl]]);
  const filtered = await call('GET',publicPath+'/discovery?universe=velo&kind=route&destination='+destination.slug,200,undefined,null);
  const routeFromBrowse = await call('GET',publicPath+'/browse?kind=route&includeConcepts=true&destination='+destination.slug,200,undefined,null);
  assert.deepEqual(filtered.items.map(item => item.id),[routeId]);
  assert.deepEqual(routeFromBrowse.items.map(item => item.id),[routeId]);
  const indexPath = publicPath+'/destinations';
  const index = await call('GET',indexPath+'?page=2&pageSize=6&universe=velo&region=Mun%C8%9Bii%20Test&season=toamna&q='+suffix,200,undefined,null);
  assert.deepEqual(index.items.map(item => [item.id,item.routeCount,item.experienceCount,item.photoCount]),[[id,1,1,1]]);
  assert.deepEqual(index.pagination,{page:1,pageSize:6,totalRecords:1,totalPages:1,hasPreviousPage:false,hasNextPage:false});
  assert.ok(index.facets.activities.includes('Ciclism'));
  assert.ok(index.facets.seasons.includes('Toamnă'));
  const empty = await call('GET',indexPath+'?q='+suffix+'-no-match',200,undefined,null);
  assert.deepEqual(empty.pagination,{page:1,pageSize:6,totalRecords:0,totalPages:0,hasPreviousPage:false,hasNextPage:false});
  await call('GET',indexPath+'?page=0',400,undefined,null);
  await call('GET',indexPath+'?difficulty=easy',400,undefined,null);
  const old = seed('destination','legacy');
  const oldId = await record(old);
  await db.query("UPDATE adventure_content SET publication='published',published_at=created_at WHERE id=$1",[oldId]);
  assert.ok((await get(oldId)).issues.some(issue => issue.includes('copertă')));
  assert.equal((await call('GET',publicPath+'/content/destination/'+old.slug,200,undefined,null)).id,oldId);
  await lifecycle(oldId,'review');
  await lifecycle(oldId,'published');

  const endpoint = publicPath+'/destinations/'+destination.slug+'/subscriptions';
  const subscription = {name:'Ada',email:suffix+'@estbike.invalid',consentAccepted:true,consentReference:destinationConsent,captchaToken:'good-captcha'};
  await call('POST',endpoint,400,{...subscription,consentAccepted:false},null);
  await call('POST',endpoint,403,{...subscription,captchaToken:'bad-captcha'},null);
  const receipts = await Promise.all([
    call('POST',endpoint,201,subscription,null),
    call('POST',endpoint,201,{...subscription,name:'Cora',email:subscription.email.toUpperCase()},null),
  ]);
  assert.deepEqual(receipts,[{status:'received'},{status:'received'}]);
  await call('GET',staffPath+'/enquiries?destinationId='+id,403,undefined,readerToken);
  const subscribers = await call('GET',staffPath+'/enquiries?destinationId='+id,200);
  assert.deepEqual(subscribers.items.map(item => [item.contentId,item.consentReference,item.email]),[[id,destinationConsent,subscription.email]]);
  await lifecycle(id,'review');
  await call('POST',endpoint,404,subscription,null);
});
