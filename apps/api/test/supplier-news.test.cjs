const {test}=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {readFileSync}=require('node:fs');
const {Pool}=require('pg');
const {compare,scan,snapshot}=require('../dist/modules/suppliers/news-scan');
const {SupplierNewsController}=require('../dist/modules/suppliers/news');
const item={sku:'A',type:'bike',name:'Model',model:'A'};
const feed=entries=>snapshot.parse({scope:'Bikes',observed:new Date().toISOString(),complete:true,entries});
test('New models, variants, changed stock, duplicate codes and partial exports',()=>{
  const next=feed([{...item,sku:'B'},{...item,sku:'C',model:'C'},{...item,stock:'2'}]);
  assert.deepEqual(compare(next,[item],[],[]).changes.map(x=>x.kind),['variant','model','changed']);
  assert.equal(compare({...next,complete:false},[{...item,sku:'D'}],[],[]).entries.length,4);
  assert.equal(compare(feed([item,item]),[],[],[]).changes[0].kind,'duplicate');
  assert.equal(compare(feed([{...item,gtin:'4006381333931'}]),[],[],['04006381333931']).changes[0].kind,'duplicate');
  assert.throws(()=>feed([]));
});
test('Isolated database: idempotency, owner decision, audit, concurrent changes', {skip:!process.env.SUPPLIER_NEWS_TEST}, async()=>{
  const schema='news_'+randomUUID().replaceAll('-','');
  const url=new URL(process.env.DATABASE_URL);
  assert.equal(url.hostname,'127.0.0.1');
  const pool=new Pool({connectionString:url.href,options:'-c search_path='+schema});
  const db={pool,async transaction(fn){
    const c=await pool.connect();
    try{await c.query('begin');const v=await fn(c);await c.query('commit');return v;}
    catch(e){await c.query('rollback');throw e;}finally{c.release()}
  }};
  const staff={id:randomUUID(),permissions:['suppliers.manage','imports.read','pricing.cost.read','imports.review']};
  const supplier=randomUUID();
  const before=process.env.SUPPLIER_NEWS_OWNER_ID;
  try{
    process.env.SUPPLIER_NEWS_OWNER_ID=staff.id;
    await pool.query('CREATE SCHEMA '+schema);
    await pool.query(`CREATE TABLE suppliers(id uuid primary key,name text,code text);
      CREATE TABLE staff_accounts(id uuid primary key);
      CREATE TABLE audit_events(id uuid,actor_id uuid,action text,resource_id uuid,request_id text,recorded_at timestamptz,source text,change_summary jsonb);
      CREATE TABLE showroom_supplier_skus(supplier_id uuid,model_source_id uuid,supplier_sku text,gtin text);
      CREATE TABLE showroom_supplier_models(source_id uuid,vehicle_id uuid);
      CREATE TABLE vehicles(id uuid,model text,is_demo boolean);
      CREATE TABLE catalogue_supplier_mappings(supplier_id uuid,supplier_sku text,variant_id uuid);
      CREATE TABLE product_variants(id uuid,product_id uuid,gtin text,is_demo boolean);
      CREATE TABLE products(id uuid,name text,is_demo boolean);`);
    await pool.query(readFileSync(__dirname+'/../db/063_supplier_news.sql','utf8'));
    await pool.query("insert into suppliers values ($1,'Test','test')",[supplier]);
    await pool.query('insert into staff_accounts values ($1)',[staff.id]);
    const input=feed([item]);
    assert.deepEqual((await Promise.all([scan(db,supplier,input),scan(db,supplier,input)])).sort(),[0,1]);
    const api=new SupplierNewsController(db);
    const page=await api.list({staff},{});
    assert.equal(page.total,1);
    const id=page.items[0].id;
    const decide=(actor)=>api.decide({staff:actor},id,{decision:'approved'});
    await assert.rejects(decide({...staff,id:randomUUID()}),e=>e.status===403);
    await assert.rejects(decide({...staff,permissions:[]}),e=>e.status===403);
    await assert.rejects(api.decide({staff},id,{decision:'published'}),e=>e.status===400);
    const results=await Promise.allSettled([decide(staff),decide(staff)]);
    assert.equal(results.filter(x=>x.status==='fulfilled').length,1);
    assert.equal((await pool.query('select * from audit_events')).rowCount,1);
    assert.equal((await pool.query('select * from products')).rowCount,0);
    await scan(db,supplier,feed([{...item,price:'15'}]));
    assert.equal((await api.list({staff},{state:'approved'})).total,0);
    assert.equal((await api.list({staff},{state:'history'})).total,1);
    const current=(await api.list({staff},{})).items[0];
    await api.decide({staff},current.id,{decision:'rejected'});
    assert.equal((await api.list({staff},{state:'rejected'})).total,1);
  }finally{
    if(before)process.env.SUPPLIER_NEWS_OWNER_ID=before;else delete process.env.SUPPLIER_NEWS_OWNER_ID;
    await pool.query('DROP SCHEMA IF EXISTS '+schema+' CASCADE');await pool.end()
  }
});

test('Cross Bike routes uncategorized bicycles to Showroom and keeps parts separate', () => {
  const {execFileSync}=require('node:child_process');
  const {mkdtempSync,writeFileSync,rmSync,mkdirSync}=require('node:fs');
  const root=mkdtempSync(require('node:os').tmpdir()+'/supplier-news-');
  try {
    mkdirSync(root+'/supplier-news');
    writeFileSync(root+'/supplier-news/cross.xml',
      '<items><item><sku>01</sku><name>Bicicleta Electrica</name><category/></item>'+
      '<item><sku>02</sku><name>Lanț bicicletă</name><category>Piese</category></item></items>');
    const result=execFileSync('python3',[__dirname+'/../scripts/supplier-news/collect.py','cross-bike','--offline'],
      {encoding:'utf8',env:{...process.env,ESTBIKE_SUPPLIER_ROOT:root}});
    assert.deepEqual(snapshot.parse(JSON.parse(result)).entries.map(x=>x.type),['bike','product']);
  } finally {rmSync(root,{recursive:true,force:true})}
});
