const {test}=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {Pool}=require('pg');
const {AdventureContent}=require('../dist/modules/adventure/content.repository');
const {AdventureDiscovery}=require('../dist/modules/adventure/discovery.repository');
const {discoveryPage,discoveryQuery}=require('../dist/modules/adventure/discovery.contract');

test('Discovery rejects inverted ranges and accepts bounded pagination',()=>{
  assert.throws(()=>discoveryQuery.parse({universe:'velo',minDistance:'25',maxDistance:'24'}));
  assert.throws(()=>discoveryQuery.parse({universe:'velo',limit:'101'}));
  assert.deepEqual(discoveryQuery.parse({universe:'velo',minDuration:'45',limit:'6'}),{
    universe:'velo',minDuration:45,limit:6,offset:0,sort:'recommended',
  });
});

test('Discovery projects a featured concept and preserves operational gates', {skip:!process.env.ADVENTURE_TEST_DATABASE_URL}, async ()=>{
  const connectionString=process.env.ADVENTURE_TEST_DATABASE_URL;
  const url=new URL(connectionString);
  assert.equal(url.hostname,'127.0.0.1');
  assert.equal(url.pathname,'/km0_demo_local');
  assert.equal(url.search,'');
  const pool=new Pool({connectionString});
  const client=await pool.connect();
  try {
    await client.query('BEGIN');
    const database={pool:client,transaction:work=>work(client)};
    const discovery=new AdventureDiscovery(database);
    const content=new AdventureContent(database);
    const actor=randomUUID(), route=randomUUID(), experience=randomUUID(), destination=randomUUID();
    const tag='craișor-'+route.slice(0,8);
    const routeSlug='route-'+route;
    const experienceSlug='experience-'+experience;
    await client.query("INSERT INTO staff_accounts(id,email,display_name) VALUES ($1,$2,'Discovery spec')",
      [actor,actor+'@example.invalid']);
    for (const [id,kind,slug,details] of [
      [route,'route',routeSlug,{planningDistanceMeters:{min:12000,max:18000},electricSuitability:true,difficulty:'Ușor'}],
      [experience,'experience',experienceSlug,{mode:'information',operationalStatus:'planning'}],
      [destination,'destination','destination-'+destination,{region:tag,position:{latitude:45,longitude:25}}],
    ]) {
      await client.query(`INSERT INTO adventure_content(id,kind,slug,title,summary,details,publication,
        editorial_concept,published_at,created_by,updated_by)
        VALUES ($1,$2,$3,$4,'Discovery spec',$5,'published',$2<>'destination',now(),$6,$6)`,
      [id,kind,slug,kind==='destination'?tag:slug,details,actor]);
    }
    await client.query("INSERT INTO adventure_universes SELECT unnest($1::uuid[]),'marine'",[[route,experience,destination]]);
    await client.query("INSERT INTO adventure_disciplines VALUES ($1,'marine','Discovery spec')",[route]);
    await client.query(`INSERT INTO adventure_links VALUES
      ($1,'route',$3,'destination','destination'),($2,'experience',$3,'destination','destination'),
      ($1,'route',$2,'experience','related'),($2,'experience',$1,'route','route')`,[route,experience,destination]);
    await client.query(`INSERT INTO adventure_discovery_pages(universe,title,summary,featured_experience_id)
      VALUES ('marine','Discovery spec','Discovery spec',$1) ON CONFLICT(universe)
      DO UPDATE SET featured_experience_id=excluded.featured_experience_id,featured_from=NULL,featured_until=NULL`,[experience]);

    const query=discoveryQuery.parse({universe:'marine',q:tag.replace('ș','s'),kind:'route',
      discipline:'Discovery spec',electric:'true',minDistance:'16000',maxDistance:'22000'});
    const page=discoveryPage.parse(await discovery.read(query));
    assert.equal(page.total,1);
    assert.equal(page.items[0].id,route);
    assert.equal(page.items[0].editorialConcept,true);
    assert.deepEqual(page.items[0].position,{latitude:45,longitude:25});
    assert.equal(page.featuredExperience.id,experience);
    assert.equal(page.items[0].geometry,null);
    assert.equal(page.items[0].gpxMediaId,null);
    assert.equal((await discovery.read({...query,minDistance:19000})).total,0);

    await assert.rejects(()=>content.publicDetail('route',routeSlug),{status:404});
    const detail=await content.publicDetail('route',routeSlug,false,true);
    assert.equal(detail.related.filter(item=>item.slug===experienceSlug).length,1);
    assert.equal(detail.gpxMediaId,null);
    assert.equal(detail.linkedDestinations[0].id,destination);
    assert.equal((await content.publicDetail('experience',experienceSlug,false,true)).organiser,null);
    await assert.rejects(()=>content.publicDetail('experience',experienceSlug,true),{status:404});
    const operational=await client.query('SELECT id FROM adventure_public_content WHERE id=ANY($1::uuid[])',[[route,experience]]);
    assert.equal(operational.rowCount,0);

    const configuration=await discovery.configuration('marine');
    await discovery.update(actor,'marine',{
      expectedRevision:configuration.revision,featuredExperienceId:experience,guideIds:[],
      featuredFrom:'2100-01-01T00:00:00Z',featuredUntil:null,
    });
    assert.equal((await discovery.read(query)).featuredExperience,null);
    await assert.rejects(()=>discovery.update(actor,'marine',{
      expectedRevision:configuration.revision,featuredExperienceId:experience,guideIds:[],featuredFrom:null,featuredUntil:null,
    }),{status:409});
  } finally {
    await client.query('ROLLBACK');
    client.release();
    await pool.end();
  }
});
