const {test}=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {Pool}=require('pg');
const {AdventureContent}=require('../dist/modules/adventure/content.repository');
const {AdventureDiscovery}=require('../dist/modules/adventure/discovery.repository');
const {destinationDiscoveryPage,destinationDiscoveryQuery,discoveryPage,discoveryQuery}=require('../dist/modules/adventure/discovery.contract');

test('Discovery rejects inverted ranges and accepts bounded pagination',()=>{
  assert.throws(()=>discoveryQuery.parse({universe:'velo',minDistance:'25',maxDistance:'24'}));
  assert.throws(()=>discoveryQuery.parse({universe:'velo',limit:'101'}));
  assert.deepEqual(discoveryQuery.parse({universe:'velo',minDuration:'45',limit:'6'}),{
    universe:'velo',minDuration:45,limit:6,offset:0,sort:'recommended',
  });
});

test('Destination discovery keeps type-specific filters and bounded pagination', () => {
  assert.deepEqual(destinationDiscoveryQuery.parse({}),{sort:'recommended',page:1,pageSize:6});
  for (const query of [{ page:'0' },{ pageSize:'101' },{ sort:'distance' },{ difficulty:'Ușor' },{ limit:'6' }]) {
    assert.equal(destinationDiscoveryQuery.safeParse(query).success,false);
  }
});

test('Destination discovery paginates and sorts the filtered canonical set, with universe-aware activity facets', {
  skip:!process.env.ADVENTURE_TEST_DATABASE_URL,
}, async () => {
  const url = new URL(process.env.ADVENTURE_TEST_DATABASE_URL);
  assert.equal(url.hostname,'127.0.0.1');
  assert.equal(url.pathname,'/km0_demo_local');
  assert.equal(url.search,'');
  const pool = new Pool({connectionString:url.href});
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    const discovery = new AdventureDiscovery({pool:db});
    const actor = randomUUID();
    const label = 'țărm-' + actor.slice(0,8);
    await db.query("INSERT INTO staff_accounts(id,email,display_name) VALUES ($1,$2,'Destination discovery test')",
      [actor,actor+'@example.invalid']);
    const {rows:destinations} = await db.query(`INSERT INTO adventure_content
      (id,kind,slug,title,summary,publication,featured,is_demo,created_by,updated_by,created_at,published_at,details)
      SELECT gen_random_uuid(),'destination',$2||'-'||n,'Destinație '||lpad(n::text,2,'0'),$3::text,
        CASE WHEN n=62 THEN 'draft' ELSE 'published' END,n=3,n=63,$1,$1,
        timestamp '2020-01-01' + n*interval '1 day',timestamp '2020-06-01',
        jsonb_build_object('region',$3::text,'county','Brașov','seasons',jsonb_build_array('Vară'),'position',
          jsonb_build_object('latitude',44,'longitude',29),'sortOrder',CASE n WHEN 1 THEN 1 WHEN 2 THEN 2 END)
      FROM generate_series(1,63) n RETURNING id,slug`,
    [actor,'test-dest-'+actor.slice(0,8),label]);
    await db.query("INSERT INTO adventure_universes SELECT unnest($1::uuid[]),'marine'",[destinations.map(item => item.id)]);
    const featured = destinations.find(item => item.slug.endsWith('-3'));
    await db.query("INSERT INTO adventure_universes VALUES ($1,'velo')",[featured.id]);
    await db.query("INSERT INTO adventure_disciplines VALUES ($1,'marine','Caiac'),($1,'velo','Șosea')",[featured.id]);

    const read = async options => destinationDiscoveryPage.parse(await discovery.destinations(
      destinationDiscoveryQuery.parse({region:label.replace('ță','ta'),...options}),
    ));
    const first = await read({universe:'marine'});
    assert.deepEqual(first.items.slice(0,3).map(item => item.title),['Destinație 03','Destinație 01','Destinație 02']);
    assert.deepEqual(first.pagination,{page:1,pageSize:6,totalRecords:61,totalPages:11,hasPreviousPage:false,hasNextPage:true});
    assert.ok(first.facets.activities.includes('Caiac'));
    assert.ok(!first.facets.activities.includes('Șosea'));
    const aToZ = await read({sort:'name-asc',pageSize:'10',page:'2'});
    assert.deepEqual(aToZ.items.map(item => item.title),Array.from({length:10},(_,index) => 'Destinație '+(index+11)));
    assert.deepEqual(aToZ.pagination,{page:2,pageSize:10,totalRecords:61,totalPages:7,hasPreviousPage:true,hasNextPage:true});
    const zToA = await read({sort:'name-desc',pageSize:'10',page:'100'});
    assert.equal(zToA.items[0].title,'Destinație 01');
    assert.deepEqual(zToA.pagination,{page:7,pageSize:10,totalRecords:61,totalPages:7,hasPreviousPage:true,hasNextPage:false});
    const recent = await read({sort:'recent',pageSize:'2'});
    assert.deepEqual(recent.items.map(item => item.title),['Destinație 61','Destinație 60']);
    const activity = await read({universe:'velo',activity:'sosea',season:'vara',q:'Brașov'.normalize('NFD')});
    assert.deepEqual(activity.items.map(item => item.id),[featured.id]);
    assert.equal((await read({universe:'velo',activity:'caiac'})).pagination.totalRecords,0);
  } finally {
    await db.query('ROLLBACK');
    db.release();
    await pool.end();
  }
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
