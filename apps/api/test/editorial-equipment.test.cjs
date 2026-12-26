const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Pool}=require('pg');
const {randomUUID}=require('node:crypto');
const {AdventureEditorial}=require('../dist/modules/adventure/editorial.repository');
const {manifest,detail}=require('../dist/modules/adventure/editorial.contract');
const {resolveReferences}=require('../dist/modules/adventure/editorial.references');
const connectionString=process.env.ADVENTURE_TEST_DATABASE_URL;
test('local review identities, publication, aliases, equipment and illustrative route isolation',{skip:!connectionString},async()=>{
  const url=new URL(connectionString);
  assert.equal(url.hostname,'127.0.0.1');
  assert.equal(url.port,'5432');
  assert.equal(url.pathname,'/km0_demo_local');
  assert.equal(url.search,'');
  process.env.DATABASE_URL=connectionString;
  process.env.ENVIRONMENT='development';
  const pool=new Pool({connectionString});
  const db=await pool.connect();
  try {
    await db.query('BEGIN');
    const editorial=new AdventureEditorial({pool:db,transaction:fn=>fn(db)});
    const {rows:[actor]}=await db.query('SELECT id FROM staff_accounts WHERE active ORDER BY id LIMIT 1');
    const helmet='shoei-hornet-adv-review';
    for(const slug of [helmet,'ghete-galed-adventure-gtx']){
      const doc=manifest.parse(require('../../../docs/adventure-hub/editorial-'+slug+'-manifest.json'));
      const article=detail.parse(JSON.parse(JSON.stringify(await editorial.detail(slug))));
      const {rows:[source]}=await db.query("SELECT canonical_id FROM frontend_demo_records WHERE collection='articles' AND source_key=$1",[doc.externalKey]);
      assert.equal(source.canonical_id,article.id);
      assert.equal((await editorial.import(actor.id,doc,true)).errors.length,0);
      assert.equal((await editorial.import(actor.id,doc,false)).unchanged,true);
      assert.equal(article.title,doc.document.title);
      assert.ok(article.references.every(ref=>ref.priceMinor===undefined && ref.available===undefined));
      const {rows:[card]}=await db.query('SELECT version,published_revision FROM adventure_articles WHERE id=$1',[article.id]);
      const draft=structuredClone(doc.document);
      draft.subtitle='Ciornă în tranzacție';
      const rename='local-'+randomUUID();
      await editorial.save(actor.id,article.id,{expectedVersion:card.version,document:draft,proposedSlug:rename});
      assert.equal((await editorial.detail(slug)).document.subtitle,doc.document.subtitle);
      await assert.rejects(editorial.import(actor.id,doc,false),/manuală/);
      await editorial.lifecycle(actor.id,article.id,{expectedVersion:card.version+1,action:'submit'});
      await editorial.lifecycle(actor.id,article.id,{expectedVersion:card.version+2,action:'publish'});
      assert.equal((await editorial.detail(rename)).id,article.id);
      assert.equal((await editorial.redirect(slug)).slug,rename);
      if(slug===helmet) {
        assert.equal((await editorial.redirect('review-casca')).slug,rename);
        const specs=article.document.blocks.find(b=>b.type==='product-specifications');
        const {rows:[variant]}=await db.query("SELECT id FROM product_variants WHERE product_id=$1 AND attributes->>'size'='XS' LIMIT 1",[specs.content.reference.id]);
        const [resolved]=await resolveReferences(db,[{kind:'variant',id:variant.id}],true);
        assert.equal(resolved.productId,specs.content.reference.id);
        assert(resolved.href.endsWith('?varianta='+variant.id));
        assert(!resolved.specifications.some(s=>s.label.includes('mărimea M')));
      } else {
        assert(!article.document.blocks.some(b=>b.type==='product-specifications'));
        assert(!article.document.blocks.find(b=>b.type==='products').content.reviewed);
      }
      const invalid=structuredClone(draft);
      invalid.blocks.find(b=>b.type==='feature-grid').content.assessment='9.2 / 10';
      await editorial.save(actor.id,article.id,{expectedVersion:card.version+3,document:invalid});
      await assert.rejects(editorial.lifecycle(actor.id,article.id,{expectedVersion:card.version+4,action:'submit'}),e=>e.getStatus()===400);
    }
    const route=detail.parse(JSON.parse(JSON.stringify(await editorial.detail('traseu-montan'))));
    assert.equal(route.isDemo,true);
    assert.equal(route.example.points.length,241);
    assert(!route.references.some(r=>r.route));
    assert.equal(route.example.points[0].elevation,route.example.points.at(-1).elevation);
  } finally {
    try {await db.query('ROLLBACK');} finally {db.release();await pool.end();}
  }
});
