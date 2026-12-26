const { createHash } = require('node:crypto');
const { existsSync } = require('node:fs');
const { resolve } = require('node:path');
const { Database } = require('../dist/core/database');
const { AdventureEditorial } = require('../dist/modules/adventure/editorial.repository');
const { manifest } = require('../dist/modules/adventure/editorial.contract');
const buildAtv = require('./editorial/atv-buying-guide.cjs');
const companions = require('./editorial/atv-companions.cjs');
const buildMaverick = require('./editorial/maverick-trail.cjs');
const equipment = require('./editorial/equipment-reviews.cjs');
const winter=require('./editorial/winter.cjs');
const choices=require('./editorial/equipment-choices.cjs');
const water=require('./editorial/water.cjs');
const snowGuides=require('./editorial/snow-guides.cjs');
const offroad=require('./editorial/offroad.cjs');
const cycleRoutes=require('./editorial/cycle-routes.cjs');
const cycleGuide=require('./editorial/cycle-guide.cjs');
const trailReview=require('./editorial/trail-review.cjs');
const touring=require('./editorial/touring.cjs');
const journal = require('./editorial/journal.cjs');
const mountainGuides = require('./editorial/mountain-guides.cjs');

function stableId(key) {
  const value = createHash('sha256').update('estbike-local-editorial:'+key).digest('hex');
  return value.slice(0,8)+'-'+value.slice(8,12)+'-5'+value.slice(13,16)+'-8'+value.slice(17,20)+'-'+value.slice(20,32);
}

async function seed() {
  const url = new URL(process.env.DATABASE_URL ?? '');
  if (process.env.ENVIRONMENT !== 'development' || process.env.NODE_ENV === 'production'
    || !['127.0.0.1','localhost','[::1]'].includes(url.hostname) || url.port !== '5432'
    || url.pathname !== '/km0_demo_local' || url.search || url.hash) {
    throw new Error('Seed-ul editorial poate rula numai în km0_demo_local.');
  }
  const db = await Database.create();
  const editorial = new AdventureEditorial(db);
  try {
    const {rows:[actor]} = await db.pool.query(`SELECT a.id FROM staff_accounts a JOIN staff_account_roles roles ON roles.staff_id=a.id
      WHERE a.active AND roles.role_code='admin' AND ($1::text IS NULL OR a.email=$1) ORDER BY a.id LIMIT 1`,[process.env.ADVENTURE_SEED_ACTOR??null]);
    if (!actor) throw new Error('Configurează un administrator local activ cu ADVENTURE_SEED_ACTOR.');
    const {rows:[owner]} = await db.pool.query(`SELECT id FROM adventure_content WHERE is_demo AND slug='qa-adventure-destinatie'`);
    if (!owner) throw new Error('Rulează întâi seed-adventure-local.cjs pentru biblioteca media Adventure.');
    const {rows:productRows} = await db.pool.query('SELECT slug,id FROM products WHERE is_demo');
    const products = new Map(productRows.map(row=>[row.slug,row.id]));
    const destinations=require('./editorial/water-destinations.cjs');
    if(!process.argv[2]||process.argv[2]===destinations.key)await destinations.prepare(db,actor.id,stableId);
    const {rows:contentRows} = await db.pool.query('SELECT slug,kind,id FROM adventure_content WHERE is_demo');
    const records = new Map(contentRows.map(row=>[row.kind+':'+row.slug,row.id]));
    const {rows:models} = await db.pool.query(`SELECT m.slug AS brand,v.slug,v.id,w.id AS configuration,w.code FROM vehicles v
      JOIN manufacturers m ON m.id=v.manufacturer_id JOIN vehicle_variants w ON w.vehicle_id=v.id WHERE v.is_demo`);
    const {rows:existingArticles} = await db.pool.query('SELECT id,slug FROM adventure_articles WHERE is_demo AND published_revision IS NOT NULL AND archived_at IS NULL');
    const articles = new Map(existingArticles.map(row=>[row.slug,row.id]));
    const showroom = (brand,slug,code) => {
      const row = models.find(row=>row.brand===brand && row.slug===slug && row.code===code);
      return row ? {model:{kind:'vehicle',id:row.id},configuration:{kind:'configuration',id:row.configuration}} : {};
    };
    const relatedArticles = (slugs) => slugs.flatMap(slug=>articles.has(slug)?[{kind:'article',id:articles.get(slug)}]:[]);
    const media = new Map();
    const image = (file,alt,caption) => {
      if (!existsSync(resolve(__dirname,'../../web/public/assets',file))) throw new Error('Material media local lipsă: '+file);
      const mediaRef = stableId('asset:'+file);
      media.set(file,{mediaRef,alt});
      return {mediaRef,alt,...(caption?{caption}:{})};
    };
    const recommend = (choices) => choices.flatMap(([slug,reason])=>{
      const id = products.get(slug);
      return id ? [{reference:{kind:'product',id},reason,classification:'recommended'}] : [];
    });
    const relationship = (kind,slug) => {
      const id = records.get((kind==='event'?'experience':kind)+':'+slug);
      return id ? [{kind,id}] : [];
    };
    const authoring = (slug,build) => ({
      schemaVersion:1,externalKey:slug,slug,isDemo:true,source:'adventure-local-editorial',
      changeSummary:'Conținut demonstrativ pentru Studio editorial',
      document:build({image,recommend,relationship,showroom,relatedArticles,block:(anchor,type,heading,content)=>({
        id:stableId(slug+':'+anchor),anchor,type,schemaVersion:1,heading,content,
      })}),
    });
    const definitions = [['ghid-atv',buildAtv],...companions,['atv-canam-maverick-review',buildMaverick],...mountainGuides,...equipment.definitions.map(([key])=>[key,null]),...[...journal.keys,...touring.keys,trailReview.key,cycleGuide.key,cycleRoutes.key,offroad.key,...winter.keys,...snowGuides.keys,...water.keys,...choices.keys].map(key=>[key,null])];
    const slug = process.argv[2];
    if (slug && !definitions.some(([key])=>key===slug)) throw new Error('Articol de seed necunoscut: '+slug);
    const pending=definitions.filter(([key])=>!slug||key===slug);
    // On an empty registry, resolve cross-links again once the cycling titles all exist.
    if(!slug && !articles.has(cycleRoutes.key))pending.push([trailReview.key,null],[cycleGuide.key,null]);
    if(!slug && !articles.has(destinations.key))pending.push(['marine-jet-ski-selection-guide',null]);
    for (const [key,build] of pending) {
      media.clear();
      if (key==='traseu-montan') await require('./editorial/circuit-example.cjs').seedCircuit(db.pool);
      const entry = authoring(key,build??(tools=>tools));
      if (choices.keys.includes(key)) entry.document=await choices.build(db,key,entry.document,stableId);
      else if (water.keys.includes(key)) entry.document=await water.build(db,key,entry.document,stableId,actor.id);
      else if (snowGuides.keys.includes(key)) entry.document=await snowGuides.build(db,key,entry.document,stableId);
      else if (winter.keys.includes(key)) entry.document=await winter.build(db,key,entry.document,stableId,actor.id);
      else if (key===offroad.key) entry.document=await offroad.build(db,entry.document,stableId);
      else if (key===cycleRoutes.key) entry.document=await cycleRoutes.build(db,entry.document,stableId);
      else if (key===cycleGuide.key) entry.document=await cycleGuide.build(entry.document);
      else if (key===trailReview.key) entry.document=await trailReview.build(db,entry.document);
      else if (touring.keys.includes(key)) entry.document=await touring.build(db,key,entry.document,stableId,actor.id);
      else if (journal.keys.includes(key)) entry.document=await journal.build(db,key,entry.document,stableId);
      else if (!build) Object.assign(entry,await equipment.buildReview(db,key,entry.document));
      for (const [file,{mediaRef,alt}] of media) await db.pool.query(`INSERT INTO adventure_media
        (id,content_id,role,reference,alt,provenance,rights,illustrative,created_by)
        VALUES ($1,$2,'gallery',$3,$4,'Biblioteca ilustrativă WEB EST BIKE','cleared',true,$5) ON CONFLICT (id) DO NOTHING`,
      [mediaRef,owner.id,'/assets/'+file,alt,actor.id]);
      const validated = manifest.parse(entry);
      if (!build) {
        const checked = await editorial.import(actor.id,validated,true);
        if (checked.errors.length || checked.warnings.length) throw new Error([...checked.errors,...checked.warnings].join(' · '));
        const {rows:[source]}=await db.pool.query(`SELECT d.canonical_id,a.id FROM frontend_demo_records d
          LEFT JOIN adventure_articles a ON a.external_key=d.source_key WHERE d.collection='articles' AND d.source_key=$1`,[validated.externalKey]);
        if (source.canonical_id && source.id!==source.canonical_id) throw new Error('Identitatea articolului necesită reconciliere.');
      }
      if (!build || key==='traseu-montan') {
        require('node:fs').writeFileSync(resolve(__dirname,'../../../docs/adventure-hub/editorial-'+key+'-manifest.json'),JSON.stringify(validated,null,2)+'\n');
      }
      const imported = await editorial.import(actor.id,validated,false);
      if (!build) await db.pool.query("UPDATE frontend_demo_records SET canonical_id=$1 WHERE collection='articles' AND source_key=$2 AND canonical_id IS NULL",[imported.id,validated.externalKey]);
      if (imported.unchanged) continue;
      const item = await editorial.staff(imported.id);
      await editorial.lifecycle(actor.id,item.id,{action:'submit',expectedVersion:item.version});
      await editorial.lifecycle(actor.id,item.id,{action:'publish',expectedVersion:item.version+1});
      articles.set(entry.slug,item.id);
      console.log('Publicat local: /adventure-hub/articole/'+entry.slug);
    }
  } finally { await db.onApplicationShutdown(); }
}
seed().catch(error=>{console.error(error.response?.message??error.message);process.exitCode=1;});
