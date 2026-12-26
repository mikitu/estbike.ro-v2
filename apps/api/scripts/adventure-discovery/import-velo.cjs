const { createHash } = require('node:crypto');
const { readFile } = require('node:fs/promises');
const { resolve } = require('node:path');
const { Pool } = require('pg');
const sharp = require('sharp');
const manifest = require('./velo-v1.cjs');
const { awsTarget, verifyDatabase, putAsset, ImportTargetError } = require('./import-velo-aws.cjs');

const collection = 'adventure-discovery-velo';
const source = collection + '-v' + manifest.version;
const localImageDirectory = resolve(__dirname, '../../../web/public/assets/adventure/velo');
const awsImageDirectory = resolve(__dirname, '../../velo-assets');
const assetReference = key => '/assets/adventure/velo/' + key + '.webp';
const contentRecords = [...manifest.destinations, ...manifest.routes, ...manifest.experiences];

function stableId(key) {
  const digest = createHash('sha256').update('estbike:adventure-discovery:velo:' + key).digest('hex');
  return digest.slice(0,8) + '-' + digest.slice(8,12) + '-5' + digest.slice(13,16) + '-8' + digest.slice(17,20) + '-' + digest.slice(20,32);
}

const recordKey = (kind, slug) => kind + ':' + slug;
const mediaId = (contentId, image) => stableId('asset:' + contentId + ':' + image);
const normalTitle = value => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/[^a-z0-9]/g,'');
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function localDatabase() {
  const url = new URL(process.env.DATABASE_URL ?? 'file:');
  if (process.env.ENVIRONMENT !== 'development' || process.env.NODE_ENV === 'production'
    || process.env.VERCEL || process.env.VERCEL_ENV || process.env.VERCEL_TARGET_ENV
    || !['postgres:', 'postgresql:'].includes(url.protocol)
    || !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) || url.port !== '5432'
    || url.pathname !== '/km0_demo_local' || url.search || url.hash) {
    throw new Error('Importul VELO necesită o bază PostgreSQL de dezvoltare km0_demo_local la 127.0.0.1:5432.');
  }
  return url.href;
}

function unique(values, label, report) {
  for (const value of new Set(values.filter((value,index) => values.indexOf(value) !== index))) {
    report.errors.push(label + ': ' + value);
  }
}

async function validateManifest(report, directory) {
  const { contentInput } = require('../../dist/modules/adventure/contracts');
  const ranks = [...manifest.routes, ...manifest.experiences].map(record => record.details.discoveryRank);
  unique(ranks,'Ordine editorială duplicată',report);
  unique(contentRecords.map(record => recordKey(record.kind,record.slug)),'Slug duplicat în manifest',report);
  unique(contentRecords.map(record => recordKey(record.kind,normalTitle(record.title))),'Titlu duplicat în manifest',report);
  unique(manifest.page.navigation.map(item=>item.slug),'Filă duplicată',report);

  for (const record of contentRecords) {
    const { details } = record;
    if (record.kind === 'route' && ['elevationGainMeters','elevationLossMeters','distanceMeters','start','end'].some(key=>key in details)) {
      report.errors.push(record.slug + ': o propunere editorială cere intervale orientative și repere de destinație.');
    }
    if (record.kind === 'experience' && (details.operationalStatus !== 'planning' || details.mode !== 'information')) {
      report.errors.push(record.slug + ': experiența editorială trebuie să rămână în stadiul de idee.');
    }
    const parsed = contentInput.safeParse({
      kind:record.kind,slug:record.slug,title:record.title,summary:record.summary,details,blocks:record.blocks ?? [],
      featured:record.featured ?? false, editorialConcept:record.kind !== 'destination',
      universes:[manifest.universe],
      disciplines:(record.disciplines ?? []).map(discipline=>({universe:manifest.universe,discipline})),
    });
    if (!parsed.success) {
      report.errors.push(...parsed.error.issues.map(issue=>record.slug+' · '+issue.path.join('.')+' · '+issue.message));
    }
  }

  const images = [manifest.page,...manifest.page.navigation,...contentRecords.filter(record=>record.media)];
  unique(images.map(image => image.media),'Cadru reutilizat în manifest',report);
  const validated = new Map();
  const mediaIssues = [];
  for (const image of images) {
    if (!slugPattern.test(image.media) || !image.alt?.trim() || image.alt.length > 200) {
      mediaIssues.push('Referință media invalidă: ' + image.media);
      continue;
    }
    try {
      const bytes = await readFile(resolve(directory,image.media+'.webp'));
      const metadata = await sharp(bytes).metadata();
      if (metadata.format !== 'webp' || metadata.width < 350 || metadata.height < 200) {
        mediaIssues.push('Imaginea nu are formatul sau dimensiunea minimă: ' + assetReference(image.media));
      } else {
        validated.set(image.media, bytes);
      }
    } catch {
      mediaIssues.push('Imagine lipsă sau invalidă: ' + assetReference(image.media));
    }
  }
  report.media = { valid:images.length-mediaIssues.length, total:images.length };
  report.errors.push(...mediaIssues);
  return validated;
}

async function resolveContent(db, report) {
  const records = new Map();
  for (const item of contentRecords) {
    const key = recordKey(item.kind,item.slug);
    const id = stableId(key);
    const {rows} = await db.query(`SELECT c.id,c.kind,c.slug,c.title,c.publication,c.is_demo,c.revision,
      EXISTS (SELECT 1 FROM adventure_discovery_content(false) WHERE id=c.id) AS eligible,
      EXISTS (SELECT 1 FROM adventure_universes WHERE content_id=c.id AND universe=$5) AS universe
      FROM adventure_content c
      WHERE c.id=$1 OR (c.kind=$2 AND (c.slug=$3 OR
        regexp_replace(translate(lower(c.title),'ăâîșşțţ','aaisstt'),'[^a-z0-9]','','g')=$4))`,
    [id,item.kind,item.slug,normalTitle(item.title),manifest.universe]);
    const existing = rows.filter(row=>!row.is_demo || row.slug===item.slug || row.id===id);
    if (existing.length > 1 || existing.some(row=>row.is_demo || row.kind!==item.kind)) {
      report.errors.push('Coliziune de identitate pentru ' + key + ': ' + existing.map(row=>row.slug+' ('+row.id+')').join(', '));
      continue;
    }
    if (existing.length) {
      const [prior] = existing;
      if (prior.publication !== 'published' || !prior.universe) {
        report.warnings.push('Înregistrare păstrată cu starea și universurile curente: ' + key);
      }
      report.records[prior.id===id&&prior.revision===1?'unchanged':'preserved']++;
      if (prior.slug !== item.slug) report.warnings.push('Slug canonic reutilizat pentru ' + key + ': ' + prior.slug);
      records.set(key,{id:prior.id,item,existing:true,eligible:prior.eligible});
    } else {
      records.set(key,{id,item,existing:false,eligible:true});
      report.records.create++;
    }
  }
  return records;
}

async function resolveGuides(db, report, canonicalOnly) {
  const guideSlugs = [...new Set([...manifest.page.guides,...contentRecords.flatMap(record=>record.articles ?? [])])];
  const {rows} = await db.query(`SELECT a.id,a.slug,a.is_demo
    FROM adventure_articles a JOIN adventure_article_revisions r ON r.article_id=a.id AND r.number=a.published_revision
    WHERE a.slug=ANY($1) AND a.archived_at IS NULL AND
      (r.document->>'primaryUniverse'=$2 OR coalesce(r.document->'universes','[]') ? $2)`,[guideSlugs,manifest.universe]);
  const guides = new Map();
  for (const slug of guideSlugs) {
    const matches = rows.filter(row=>row.slug===slug);
    const canonical = matches.filter(row=>!row.is_demo);
    const available = canonical.length || canonicalOnly ? canonical : matches;
    if (available.length !== 1) {
      const reason = available.length ? 'identitate ambiguă'
        : canonicalOnly && matches.length ? 'există numai o versiune demonstrativă' : 'niciun articol publicat';
      report.unresolved.push('Articol ' + slug + ' · ' + reason);
      continue;
    }
    guides.set(slug,available[0].id);
    if (available[0].is_demo) report.localGuideSlugs.push(slug);
    else report.canonicalGuideSlugs.push(slug);
  }
  return guides;
}

function planRelations(records, guides, report) {
  const links = [];
  const guideLinks = [];
  function planLink(record, kind, slug, role) {
    const target = records.get(recordKey(kind,slug));
    if (!target?.eligible) {
      report.unresolved.push(record.item.slug + ' → ' + kind + ':' + slug);
      return;
    }
    if (record.id === target.id) {
      report.errors.push('Legătură circulară la propria fișă: ' + record.item.slug);
      return;
    }
    if (!record.existing) links.push({record,target,role});
  }
  for (const record of records.values()) {
    const {item} = record;
    for (const slug of item.destinations ?? []) planLink(record,'destination',slug,'destination');
    for (const slug of item.routes ?? []) planLink(record,'route',slug,'route');
    for (const slug of item.related ?? []) planLink(record,'route',slug,'related');
    for (const [position,slug] of (item.articles ?? []).entries()) {
      if (guides.has(slug) && !record.existing) guideLinks.push({id:record.id,article:guides.get(slug),position});
    }
    if (!record.existing && item.kind !== 'destination' && !links.some(link=>link.record===record && link.role==='destination')) {
      report.errors.push('Fișa trebuie să aibă cel puțin o destinație canonică publicată: ' + item.slug);
    }
  }
  return {links,guideLinks};
}

async function planEquipment(db, records, report) {
  const equipment = {
    'casti-ciclism':'Cască de bicicletă potrivită pentru disciplina și terenul ales.',
    'lumini-bicicleta':'Lumini pentru porțiunile umbrite și întoarcerea în lumină slabă.',
  };
  const {rows} = await db.query(`SELECT c.id,c.slug FROM product_categories c
    WHERE c.slug=ANY($1) AND NOT c.is_demo`,[Object.keys(equipment)]);
  const recommendations = [];
  for (const [slug,notes] of Object.entries(equipment)) {
    const matches = rows.filter(row=>row.slug===slug);
    if (matches.length !== 1) {
      report.unresolved.push('Categorie de echipament ' + slug + (matches.length ? ' · identitate ambiguă' : ' · niciun corespondent canonic non-demo'));
      continue;
    }
    for (const {id,item,existing} of records.values()) if (!existing && item.kind !== 'destination') {
      recommendations.push({contentId:id,categoryId:matches[0].id,notes});
    }
  }
  return recommendations;
}

async function writeMedia(db, contentId, image, role, position, actor, media) {
  const id = mediaId(contentId,image.media);
  const provenance = 'Ilustrație editorială EST BIKE. Imagine generată cu OpenAI ImageGen.';
  const stored = media.storage ? await putAsset(media.storage,manifest.version,id,media.images.get(image.media)) : null;
  await db.query(`INSERT INTO adventure_media(id,content_id,role,reference,bucket,object_key,mime,alt,credit,provenance,rights,illustrative,position,created_by)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'cleared',true,$11,$12)`,
  [id,contentId,role,stored ? null : assetReference(image.media),stored?.bucket ?? null,stored?.key ?? null,stored?.mime ?? null,
    image.alt,'EST BIKE Adventure · imagine ilustrativă',provenance,position,actor]);
  return id;
}

async function writeRecords(db, records, relations, equipment, actor, media) {
  for (const {id,item,existing} of records.values()) {
    if (existing) continue;
    const isConcept = item.kind !== 'destination';
    await db.query(`INSERT INTO adventure_content
      (id,kind,slug,title,summary,blocks,details,publication,featured,created_by,updated_by,published_at,editorial_concept)
      VALUES ($1,$2,$3,$4,$5,$6,$7,'published',$8,$9,$9,statement_timestamp(),$10)`,
    [id,item.kind,item.slug,item.title,item.summary,JSON.stringify(item.blocks??[]),item.details,item.featured??false,actor,isConcept]);
    await db.query('INSERT INTO adventure_universes(content_id,universe) VALUES ($1,$2)',[id,manifest.universe]);
    for (const discipline of item.disciplines ?? []) {
      await db.query('INSERT INTO adventure_disciplines(content_id,universe,discipline) VALUES ($1,$2,$3)',[id,manifest.universe,discipline]);
    }
    if (item.media) await writeMedia(db,id,item,'hero',0,actor,media);
    await db.query(`INSERT INTO audit_events(id,actor_id,action,resource_id,request_id,recorded_at)
      VALUES ($1,$2,'adventure.editorial.import',$3,$4,statement_timestamp())`,[stableId('audit:'+item.kind+':'+id),actor,id,source]);
  }
  for (const {record,target,role} of relations.links) {
    await db.query(`INSERT INTO adventure_links(source_id,source_kind,target_id,target_kind,role) VALUES ($1,$2,$3,$4,$5)`,
      [record.id,record.item.kind,target.id,target.item.kind,role]);
  }
  for (const {id,article,position} of relations.guideLinks) {
    await db.query('INSERT INTO adventure_content_guides(content_id,article_id,position) VALUES ($1,$2,$3)',[id,article,position]);
  }
  for (const {contentId,categoryId,notes} of equipment) {
    await db.query(`INSERT INTO adventure_recommendations(id,content_id,role,category_id,notes)
      VALUES ($1,$2,'recommended',$3,$4)`,[stableId('equipment:'+contentId+':'+categoryId),contentId,categoryId,notes]);
  }
}

async function writePage(db, page, ownerId, guides, actor, assets) {
  const { universe } = manifest;
  const hero = await writeMedia(db,ownerId,page,'gallery',100,actor,assets);
  await db.query(`INSERT INTO adventure_discovery_pages(universe,title,summary,hero_media_id,highlights,featured_experience_id)
    VALUES ($1,$2,$3,$4,$5,$6)`,[universe,page.title,page.summary,hero,page.highlights,ownerId]);
  for (const [position,item] of page.navigation.entries()) {
    const media = await writeMedia(db,ownerId,item,'gallery',101+position,actor,assets);
    await db.query(`INSERT INTO adventure_discovery_navigation(universe,slug,title,description,icon,filter,filter_value,hero_media_id,position)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,[universe,item.slug,item.title,item.description,item.icon,item.filter,item.value??null,media,position]);
  }
  for (const [position,slug] of page.guides.entries()) {
    if (guides.has(slug)) {
      await db.query('INSERT INTO adventure_discovery_guides(universe,article_id,position) VALUES ($1,$2,$3)',[universe,guides.get(slug),position]);
    }
  }
  await db.query(`INSERT INTO audit_events(id,actor_id,action,resource_id,request_id,recorded_at)
    VALUES ($1,$2,'adventure.discovery.import',$3,$4,statement_timestamp())`,[stableId('audit:page'),actor,'discovery:'+universe,source]);
}

async function run() {
  const flags = process.argv.slice(2);
  const awsMode = flags.includes('--aws');
  const apply = flags.includes('--apply');
  const modeCount = Number(apply) + Number(flags.includes('--dry-run'));
  if (new Set(flags).size !== flags.length || flags.some(flag=>!['--aws','--dry-run','--apply'].includes(flag))
    || modeCount > 1 || (awsMode && modeCount !== 1)) {
    throw new ImportTargetError('Folosire: node scripts/adventure-discovery/import-velo.cjs [--dry-run|--apply] sau --aws urmat de --dry-run ori --apply.');
  }
  const aws = awsMode ? await awsTarget(process.env,apply) : undefined;
  const report = {version:manifest.version,mode:apply?'apply':'dry-run',database:aws?.database ?? 'km0_demo_local',
    ...(aws && { target: aws.target, taskFamily: aws.family, s3: 'configured' }),
    records:{create:0,unchanged:0,preserved:0},page:'preserve',canonicalGuideSlugs:[],localGuideSlugs:[],unresolved:[],errors:[],warnings:[]};
  const pool = new Pool(aws ? { ...aws.options, connectionTimeoutMillis: 5000, statement_timeout: 10000, max: 1 }
    : { connectionString:localDatabase() });
  try {
    const images = await validateManifest(report,aws ? awsImageDirectory : localImageDirectory);
    const db = await pool.connect();
    try {
      await db.query(aws && !apply ? 'BEGIN ISOLATION LEVEL SERIALIZABLE READ ONLY' : 'BEGIN ISOLATION LEVEL SERIALIZABLE');
      if (aws) await verifyDatabase(db,aws,apply);
      if (!aws || apply) await db.query('SELECT pg_advisory_xact_lock(hashtext($1))',[collection]);
      const actorCondition = aws ? 'a.id=$1::uuid' : '($1::text IS NULL OR lower(a.email)=lower($1))';
      const {rows:[actor]} = await db.query(`SELECT a.id FROM staff_accounts a JOIN staff_account_roles r ON r.staff_id=a.id
        WHERE a.active AND r.role_code='admin' AND ${actorCondition}
        ORDER BY a.id LIMIT 1`,[aws?.actorId ?? process.env.ADVENTURE_IMPORT_ACTOR ?? null]);
      if (!actor) report.errors.push(aws ? 'ADVENTURE_IMPORT_ACTOR_ID trebuie să aparțină unui administrator activ.'
        : 'Configurează ADVENTURE_IMPORT_ACTOR cu adresa unui administrator local activ.');
      const records = await resolveContent(db,report);
      const guides = await resolveGuides(db,report,awsMode);
      const relations = planRelations(records,guides,report);
      const equipment = await planEquipment(db,records,report);
      const {rows:[existingPage]} = await db.query('SELECT revision FROM adventure_discovery_pages WHERE universe=$1',[manifest.universe]);
      const owner = records.get('experience:'+manifest.page.featuredExperience);
      if (!existingPage && !owner?.eligible) report.errors.push('Experiența recomandată trebuie să fie publicată.');
      report.page = existingPage ? (existingPage.revision === 1 ? 'unchanged' : 'preserve') : 'create';
      report.plannedLinks = {content:relations.links.length,guides:relations.guideLinks.length,equipment:equipment.length};
      if (apply && !report.errors.length) {
        const assets = { storage: aws?.storage, images };
        const disciplines = new Set(contentRecords.flatMap(record=>record.disciplines ?? []));
        for (const discipline of disciplines) {
          await db.query('INSERT INTO adventure_discovery_disciplines(universe,discipline) VALUES($1,$2) ON CONFLICT DO NOTHING',[manifest.universe,discipline]);
        }
        await writeRecords(db,records,relations,equipment,actor.id,assets);
        if (!existingPage) await writePage(db,manifest.page,owner.id,guides,actor.id,assets);
        await db.query('COMMIT');
        report.applied = true;
      } else {
        await db.query('ROLLBACK');
        report.applied = false;
      }
    } catch (error) {
      await db.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      db.release();
    }
  } finally {
    aws?.storage.client.destroy();
    await pool.end();
  }
  console.log(JSON.stringify(report,null,2));
  if (report.errors.length) process.exitCode = 1;
}

run().catch(error => {
  const awsMode = process.argv.includes('--aws');
  const safeCode = error?.severity && /^[A-Z0-9]{5}$/.test(error.code ?? '') ? ` Cod PostgreSQL ${error.code}.` : '';
  console.error('Importul VELO a eșuat. ' + (!awsMode || error instanceof ImportTargetError ? error.message
    : 'Nu am putut finaliza validarea sau tranzacția AWS.' + safeCode));
  process.exitCode = 1;
});
