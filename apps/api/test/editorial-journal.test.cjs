const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Pool}=require('pg');
const {randomUUID,randomBytes}=require('node:crypto');
const {AdventureEditorial}=require('../dist/modules/adventure/editorial.repository');
const {manifest,detail}=require('../dist/modules/adventure/editorial.contract');
const {WebsitePreparations}=require('../dist/modules/identity/website-preparations');
const {sessionHash}=require('../dist/modules/identity/website-account');
const connectionString=process.env.ADVENTURE_TEST_DATABASE_URL;
const guide='echipament-tura-trei-zile';
const example=slug=>manifest.parse(require('../../../docs/adventure-hub/editorial-'+slug+'-manifest.json'));

test('preparation definitions reject duplicate identities and unexplained conditions',()=>{
  const doc=example(guide);
  const {groups}=doc.document.blocks.find(b=>b.type==='preparation').content;
  const item=groups[0].entries[0];
  groups[1].entries.push(item);
  assert(!manifest.safeParse(doc).success);
  groups[1].entries.pop();
  item.requirement='conditional';
  assert(!manifest.safeParse(doc).success);
});

test('preparation group choices only accept distinct groups from the same block',()=>{
  const doc=example(guide);
  const content=doc.document.blocks.find(b=>b.type==='preparation').content;
  const [first,second]=content.groups.map(group=>group.groupId);
  const label='Alege montajul';
  content.groupChoice={label,groupIds:[first,second]};
  assert.deepEqual(manifest.parse(doc).document.blocks.find(b=>b.type==='preparation').content.groupChoice,content.groupChoice);
  for(const groupIds of [[first],[first,first],[first,content.groups[1].entries[0].itemId],[first,randomUUID()]]){
    content.groupChoice={label,groupIds};
    assert(!manifest.safeParse(doc).success);
  }
  content.groupChoice={label,groupIds:[first,second]};
  content.kit={title:'Trusă de pană',actionLabel:'Deschide kitul',purpose:'velo-puncture',tyreSetupGroups:{camera:first,tubeless:second}};
  assert(manifest.safeParse(doc).success);
  content.kit.tyreSetupGroups.tubeless=first;
  assert(!manifest.safeParse(doc).success);
});

test('journal publication, identity, revision reconciliation and private progress',{skip:!connectionString},async()=>{
  const url=new URL(connectionString);
  assert.equal(url.host,'127.0.0.1:5432');
  assert.equal(url.pathname,'/km0_demo_local');
  assert.equal(url.search,'');
  process.env.DATABASE_URL=connectionString;
  process.env.ENVIRONMENT='development';
  const pool=new Pool({connectionString});
  const db=await pool.connect();
  try {
    await db.query('BEGIN');
    const connection={pool:db,transaction:fn=>fn(db)};
    const editorial=new AdventureEditorial(connection);
    const auth=new WebsitePreparations(connection);
    const {rows:[actor]}=await db.query('SELECT id FROM staff_accounts WHERE active ORDER BY id LIMIT 1');
    async function session(){
      const id=randomUUID(),token='Bearer es_'+randomBytes(32).toString('base64url');
      await db.query('INSERT INTO website_accounts(id,email) VALUES ($1,$2)',[id,id+'@example.invalid']);
      await db.query("INSERT INTO website_sessions(account_id,token_hash,expires_at) VALUES ($1,$2,now()+interval '5 min')",[id,sessionHash(token)]);
      return token;
    }
    const owner=await session(),other=await session();
    for(const slug of ['ghid-mtb','o-noapte-la-2000-m',guide,'moto-bmw-r1300gs','moto-trasee-adventure','velo-trek-fuel-ex','velo-alegere-bicicleta','velo-trasee-romania','atv-romania-offroad-routes','snow-skidoo-summit-review','snow-equipment-guide','snow-romania-routes','marine-seadoo-gtx-review','marine-jet-ski-selection-guide','marine-romania-destinations','moto-viziere-si-ochelari','moto-bagaje-moi-si-rigide']){
      const doc=example(slug);
      const article=detail.parse(JSON.parse(JSON.stringify(await editorial.detail(slug))));
      const {rows:[source]}=await db.query("SELECT canonical_id,payload->>'title' AS title FROM frontend_demo_records WHERE collection='articles' AND source_key=$1",[slug]);
      assert.equal(source.canonical_id,article.id);
      assert.equal(source.title,article.title);
      assert.deepEqual((await editorial.import(actor.id,doc,true)).errors,[]);
      assert.equal((await editorial.import(actor.id,doc,false)).unchanged,true);
      assert(!article.related.some(r=>r.id===article.id));
      if(slug==='ghid-mtb') assert.equal(article.template,(await editorial.detail('ghid-atv')).template);
      if(slug==='o-noapte-la-2000-m') assert(article.references.some(r=>r.href==='/adventure-hub/articole/'+guide));
      const {rows:[card]}=await db.query('SELECT version FROM adventure_articles WHERE id=$1',[article.id]);
      const draft=structuredClone(doc.document);
      draft.subtitle='Revizie QA în tranzacție';
      const collection=draft.blocks.find(b=>b.type==='route-collection');
      if(collection){
        assert.equal(collection.content.entries.length,5);
        for(const entry of collection.content.entries){
          const ref=article.references.find(r=>r.id===entry.reference.id);
          assert(ref.position && ref.href && !ref.route);
        }
        if(draft.primaryUniverse==='atv-ssv'){
          assert(collection.content.columns.includes('activity'));
          assert(collection.content.entries.every(e=>!e.routeActivity));
          assert.equal(article.references.filter(r=>r.kind==='category').length,4);
          const invalid=structuredClone(doc);
          invalid.document.blocks.find(b=>b.type==='route-collection').content.entries[0].routeActivity='ATV';
          assert((await editorial.import(actor.id,invalid,true)).warnings.some(w=>w.includes('activitate verificată')));
        }
        if(draft.primaryUniverse==='marine'){
          assert.deepEqual(collection.content.entries.map(e=>article.references.find(r=>r.id===e.reference.id).surfaceHectares),[3260,870,undefined,undefined,undefined]);
          assert(collection.content.entries.every(e=>!e.routeActivity && article.references.find(r=>r.id===e.reference.id).geographyType));
        }
        collection.content.entries.reverse();
      }
      if(draft.template==='vehicle-review'){
        const ref=article.references.find(r=>r.kind==='configuration');
        assert.equal(ref.vehicleSpecifications.modelYear,draft.primaryUniverse==='snow'?2025:draft.primaryUniverse==='marine'?2026:2024);
        assert.equal(draft.template,(await editorial.detail('atv-canam-maverick-review')).template);
        if(draft.primaryUniverse==='velo')assert.equal(ref.vehicleSpecifications.marimeCadru,'M');
        else if(draft.primaryUniverse==='snow'){
          const spec=ref.vehicleSpecifications;
          assert.equal(spec.massBasis,'uscată');
          assert.equal(spec.greutate,201.9);
          assert.equal(spec.cilindree,849);
          assert.equal(spec.senila,'PowderMax Light · 154″ × 16″');
          assert.equal(spec.suspensieSpate,'tMotion X');
          assert.equal(ref.href,'/vehicule/ski-doo/summit');
          assert.equal(article.references.filter(r=>r.kind==='article').length,3);
        } else if(draft.primaryUniverse==='marine'){
          const s=ref.vehicleSpecifications;
          assert.deepEqual([s.putereHp,s.cilindree,s.greutate,s.rezervor,s.depozitare,s.sarcina,s.seats],[300,1630,376,70,98.9,273,3]);
          assert.equal(s.carena,'ST3, fibră de sticlă');
          assert.equal(s.propulsie,'Jet de apă');
          assert(ref.href.includes('gtx'));
        } else assert.equal(ref.vehicleSpecifications.massBasis,'în mers');
      }
      const comparison=draft.blocks.find(b=>b.type==='comparison-cards' && ['guide','use-cases'].includes(b.content.presentation));
      if(comparison){
        assert.equal(draft.template,(await editorial.detail('ghid-mtb')).template);
        const table=draft.blocks.find(b=>b.type==='comparison-table').content;
        if(slug==='moto-viziere-si-ochelari'){
          const gear=draft.blocks.find(b=>b.type==='products').content.items;
          assert.equal(gear.filter(i=>i.fitAttributeId).length,3);
          for (const item of gear) {
            const ref=article.references.find(r=>r.id===item.reference.id);
            assert(ref?.href);
            assert.deepEqual((ref.specifications??[]).map(s=>s.attributeId),item.fitAttributeId?[item.fitAttributeId]:[]);
            assert(!ref.photos);
          }
          const bad=structuredClone(doc);
          const items=bad.document.blocks.find(b=>b.type==='products').content.items;
          items[2].fitAttributeId=items[0].fitAttributeId;
          assert((await editorial.import(actor.id,bad,true)).errors.some(message=>message.includes('fișa accesoriului')));
        }
        if(table.byCriterion){
          assert.equal(table.columns.length,6);
          assert.equal(comparison.content.items.length,2);
          for(const option of comparison.content.items){
            assert(option.itemId);
            assert.deepEqual(option.criteria.map(c=>c.key),table.columns.map(c=>c.key));
            assert(option.criteria.every(c=>c.label&&c.level));
          }
        }else if(table.specFields){
          assert.deepEqual(table.columns.map(c=>article.references.find(r=>r.id===c.reference.id).vehicleSpecifications.putereHp),[170,230,300]);
          assert.deepEqual(table.rows,[]);
          const bad=structuredClone(doc);
          const c=bad.document.blocks.find(b=>b.type==='comparison-table').content.columns;
          c.push(c[0]);
          assert(!manifest.safeParse(bad).success);
        }else assert.equal(draft.blocks.filter(b=>b.content.fromCards).length,3);
        comparison.content.items.reverse();
      }
      const gear=draft.blocks.filter(b=>b.type==='equipment-cards');
      if(slug==='snow-equipment-guide'){
        assert.equal(article.template,(await editorial.detail('ghid-atv')).template);
        assert.deepEqual(gear.map(g=>g.content.items.length),[3,6]);
        assert(gear.every(g=>g.content.items.every(i=>article.references.some(r=>r.id===i.category.id && r.href))));
        const bad=structuredClone(doc);
        bad.document.blocks.find(b=>b.type==='equipment-cards').content.items[0].attributeIds=[randomUUID()];
        assert((await editorial.import(actor.id,bad,true)).errors.some(e=>e.includes('caracteristici')));
        gear[0].content.items.reverse();
      }
      const checklist=draft.blocks.find(b=>b.type==='preparation');
      let query,ready;
      if(checklist){
        const entries=checklist.content.groups[0].entries;
        ready={itemId:entries[0].itemId,status:'ready',intent:'owned'};
        query={articleId:article.id,revision:article.revision,checklistId:checklist.id};
        const write={...query,save:{states:[ready,{itemId:entries[1].itemId,status:'skip'}],version:null}};
        await assert.rejects(auth.snapshot(undefined,write),e=>e.status===401);
        await assert.rejects(auth.snapshot(owner,{...query,accountId:randomUUID()}),e=>e.status===400);
        const saved=await auth.snapshot(owner,write);
        assert.deepEqual(await auth.snapshot(owner,write),saved);
        assert.equal((await auth.snapshot(other,query)).states.length,0);
        await assert.rejects(auth.snapshot(owner,{...query,save:{states:[],version:null}}),e=>e.status===409);
        await assert.rejects(auth.snapshot(owner,{...query,save:{states:[{...ready,itemId:randomUUID()}],version:saved.version}}),e=>e.status===400);
        assert(!JSON.stringify(await editorial.detail(slug)).includes(saved.version));
        entries.splice(1,1);
        entries.reverse();
        entries.push({itemId:randomUUID(),title:'Nou',requirement:'optional'});
      }
      await editorial.save(actor.id,article.id,{expectedVersion:card.version,document:draft});
      assert.equal((await editorial.detail(slug)).document.subtitle,doc.document.subtitle);
      await assert.rejects(editorial.import(actor.id,doc,false),/manuală/);
      await editorial.lifecycle(actor.id,article.id,{expectedVersion:card.version+1,action:'submit'});
      await editorial.lifecycle(actor.id,article.id,{expectedVersion:card.version+2,action:'publish'});
      const published=await editorial.detail(slug);
      assert.equal(published.document.subtitle,draft.subtitle);
      if(gear.length)assert.deepEqual(published.document.blocks.find(b=>b.type==='equipment-cards').content.items.map(i=>i.itemId),gear[0].content.items.map(i=>i.itemId));
      if(comparison)assert.deepEqual(published.document.blocks.find(b=>b.type==='comparison-cards').content.items.map(i=>i.title),comparison.content.items.map(i=>i.title));
      if(collection)assert.deepEqual(published.document.blocks.find(b=>b.type==='route-collection').content.entries.map(e=>e.itemId),collection.content.entries.map(e=>e.itemId));
      if(query){
        await assert.rejects(auth.snapshot(owner,query),e=>e.status===409);
        query.revision=published.revision;
        const reconciled=await auth.snapshot(owner,query);
        assert.deepEqual(reconciled.states,[ready]);
        assert.deepEqual((await auth.snapshot(owner,{...query,save:{states:[],version:reconciled.version}})).states,[]);
      }
    }
  } finally { await db.query('ROLLBACK');db.release();await pool.end(); }
});

test('collections support arbitrary sizes, mixed canonical types, alternate metrics and stable reorder',()=>{
  const doc=example('moto-trasee-adventure');
  const content=doc.document.blocks.find(b=>b.type==='route-collection').content;
  doc.document.primaryUniverse='velo';
  content.entries=content.entries.slice(0,3);
  content.columns=['distance','activity','version'];
  for(const entry of content.entries)entry.reference.kind='route';
  assert(manifest.safeParse(doc).success);
  content.entries[1].reference.kind='destination';
  content.entries.reverse();
  assert(manifest.safeParse(doc).success);
  content.entries.push({...content.entries[0],itemId:randomUUID()});
  assert(!manifest.safeParse(doc).success);
});

test('winter collections require both approved Snowmobile activity and SNOW membership',()=>{
  const {collectionAccess}=require('../dist/modules/adventure/editorial.references');
  const snow={activity:'Snowmobile',universes:['snow']};
  assert(collectionAccess('snow','Snowmobile',snow));
  assert(!collectionAccess('snow',undefined,snow));
  assert(!collectionAccess('snow','Snowmobile',{...snow,activity:'ATV'}));
  assert(!collectionAccess('snow','Snowmobile',{...snow,universes:['moto']}));
  assert(!collectionAccess('moto','Snowmobile',{...snow,universes:['moto']}));
});

test('mounting evidence is specific to the vehicle generation and preserves adapter requirements',()=>{
  const {evaluateCompatibility}=require('../dist/modules/website/fit');
  const vehicle={type:'motocicleta',manufacturer:'Fixture',model:'Trail',year:'2025',version:'R'};
  const rack={...vehicle,vehicleType:vehicle.type,year:2025,isFictional:false,verifiedAt:'2025-01-01',source:'fixture',outcome:'compatible',requiredProductIds:['adapter']};
  const match=evaluateCompatibility(vehicle,[rack],true);
  assert.equal(match.status,'verified');
  assert.deepEqual(match.verified.requiredProductIds,['adapter']);
  for (const other of [{...vehicle,year:'2024'},{...vehicle,version:'X'},undefined]) {
    const result=evaluateCompatibility(other,[rack],true);
    assert.equal(result.status,'review');
    assert.equal(result.verified,undefined);
  }
  assert.equal(evaluateCompatibility(undefined,[rack],false).status,'unknown');
  assert.equal(evaluateCompatibility(vehicle,[{...rack,isFictional:true}],true).status,'review');
  assert.equal(evaluateCompatibility(vehicle,[{...rack,outcome:'incompatible'}],true).status,'incompatible');
});
