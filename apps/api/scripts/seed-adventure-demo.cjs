const { createHash } = require('node:crypto');
const { readFile } = require('node:fs/promises');
const { join } = require('node:path');
const { Pool } = require('pg');
const { S3Client, PutObjectCommand, HeadObjectCommand } = require('@aws-sdk/client-s3');
const places = require('./adventure-demo/places.cjs');
const programme = require('./adventure-demo/programme.cjs');
const { topicsArticles } = require('../../web/lib/editorial/stories.ts');

const dataset = 'adventure-demo-v1';
const universes = Object.keys(places);
const assetsRoot = join(__dirname, '../../web/public/assets');
const digest = value => createHash('sha256').update(value).digest('hex');
const id = key => {
  const hash = digest(dataset + '/' + key);
  return `${hash.slice(0,8)}-${hash.slice(8,12)}-5${hash.slice(13,16)}-8${hash.slice(17,20)}-${hash.slice(20,32)}`;
};
const slugify = value => value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const block = (type, heading, text) => ({ type, heading, text });
const seasons = [
  ['primavara', 'Primăvară — Moto & Biciclete', ['moto','velo'], 'Primele opriri lungi după iarnă', 'Alegem ieșiri scurte, învățăm din ritmul grupului și ne facem timp pentru un atelier de echipament.'],
  ['vara', 'Vară — Water & Marine', ['marine','velo','moto'], 'Zile cu lumină până târziu', 'Explorăm peisajele cu apă dinspre mal și legăm fotografia de proiecte scurte pe bicicletă și pe șosea.'],
  ['toamna', 'Toamnă — ATV & SSV', ['atv-ssv','moto','velo'], 'Frunziș, relief și timp pentru opriri', 'Punem pe aceeași hartă jurnale foto, întâlniri de comunitate și ateliere de organizare a echipamentului.'],
  ['iarna', 'Iarnă — Snow', ['snow','atv-ssv'], 'Când scurtăm ziua și schimbăm planul', 'Combinăm fotografia din vale cu ateliere la interior. Verificăm ce echipament rămâne ușor de folosit cu mănuși.'],
];
const organiserNames = [
  'Busola de Asfalt', 'Atelierul Curbelor', 'Pedale și Poteci', 'Ritmul din Vale',
  'Coline în Cadru', 'Ora Albastră de Iarnă', 'Jurnal de Ponton', 'Mal și Orizont',
];
const seasonOffset = { moto:80,velo:85,'atv-ssv':267,snow:5,marine:177 };
const organiserIndex = { moto:[0,1], velo:[2,3], 'atv-ssv':[4], snow:[5], marine:[6,7] };
const firstNames = ['Ana','Daria','Matei','Radu','Ioana','Ilinca','Mara','Andrei','Elena','Vlad','Irina','Tudor','Maria'];
const lastNames = ['Dobre','Muntean','Luca','Pavel','Marin'];
const legacySnow = ['snow-muntii-rodnei','snow-masivul-calimani','snow-muntii-harghita','snow-parang'];

function localConfig() {
  const url = URL.parse(process.env.DATABASE_URL ?? '');
  if (process.env.ENVIRONMENT !== 'development' || process.env.NODE_ENV === 'production' ||
      !url || !['postgres:','postgresql:'].includes(url.protocol) ||
      !['127.0.0.1','localhost','[::1]'].includes(url.hostname) || (url.port && url.port !== '5432') ||
      url.pathname !== '/km0_demo_local' || url.search || url.hash || process.env.PGHOSTADDR) {
    throw new Error('Seed-ul necesită PostgreSQL local, km0_demo_local, în development.');
  }
  return url.href;
}

async function uploadMedia(db, storage, bucket, actor, record, role, image, alt) {
  if (!image) return;
  const mediaId = id(`media/${record}/${role}`);
  if ((await db.query('SELECT 1 FROM adventure_media WHERE id=$1 OR (content_id=$2 AND role=$3)', [mediaId,record,role])).rowCount) return;
  const bytes = await readFile(join(assetsRoot,image));
  const checksum = digest(bytes);
  const key = `adventure/demo-v1/${mediaId}/${checksum}.webp`;
  const existing = await storage.send(new HeadObjectCommand({ Bucket:bucket, Key:key })).catch(error => {
    if (error.$metadata?.httpStatusCode !== 404) throw error;
  });
  if (!existing) await storage.send(new PutObjectCommand({ Bucket:bucket, Key:key, Body:bytes, ContentType:'image/webp' }));
  await db.query(`INSERT INTO adventure_media(id,content_id,role,bucket,object_key,mime,alt,caption,provenance,rights,illustrative,created_by)
    VALUES ($1,$2,$3,$4,$5,'image/webp',$6,'Ilustrație din biblioteca EST BIKE.',$7,'cleared',true,$8)`,
  [mediaId,record,role,bucket,key,alt,`Biblioteca WEB EST BIKE: ${image}. Reutilizare în previzualizarea locală.`,actor]);
}

async function seed(db, actor, storage, bucket) {
  const epoch = process.env.ADVENTURE_DEMO_EPOCH ?? '2026-12-24';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(epoch) || !Number.isFinite(Date.parse(epoch))) throw new Error('ADVENTURE_DEMO_EPOCH trebuie să fie YYYY-MM-DD.');
  const timestamp = (days, hour=10) => new Date(Date.parse(epoch) + (days*24+hour)*3600000).toISOString();
  const put = async (kind, entry) => {
    const legacyIndex = kind === 'destination' ? legacySnow.indexOf(entry.slug) : -1;
    const knownId = legacyIndex >= 0 ? `4a912137-01ec-4704-85c3-${String(legacyIndex+1).padStart(12,'0')}` : id(`${kind}/${entry.slug}`);
    const values = [knownId, kind, entry.slug, entry.title, entry.summary, JSON.stringify(entry.blocks), entry.details, entry.organiser ?? null,
      entry.featured ?? false, actor, dataset, entry.publication ?? 'published', timestamp(0)];
    const inserted = await db.query(`INSERT INTO adventure_content(id,kind,slug,title,summary,blocks,details,organiser_id,
      featured,created_by,updated_by,is_demo,dataset,publication,seo_title,seo_description,published_at,archived_at)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$10,true,$11,$12,$4,$5,
        CASE WHEN $12='published' THEN $13::timestamptz END, CASE WHEN $12='archived' THEN $13::timestamptz END)
      ON CONFLICT (id) DO NOTHING RETURNING id`, values);
    if (!inserted.rowCount) {
      const adopted = legacyIndex >= 0 && await db.query(`UPDATE adventure_content SET title=$4,summary=$5,blocks=$6,details=$7,featured=$9,
        updated_by=$10,dataset=$11,publication=$12,seo_title=$4,seo_description=$5,published_at=$13
        WHERE id=$1 AND kind=$2 AND slug=$3 AND $8::uuid IS NULL AND is_demo AND revision=1 AND publication='draft' AND dataset IS NULL RETURNING id`, values);
      if (adopted?.rowCount) {
        await db.query(`DELETE FROM adventure_media WHERE content_id=$1 AND id=$2 AND role='hero' AND rights='pending' AND illustrative`,
          [knownId,`4a912137-01ec-4704-85c3-${String(legacyIndex+101).padStart(12,'0')}`]);
      } else if (!(await db.query('SELECT 1 FROM adventure_content WHERE id=$1 AND dataset=$2 AND is_demo', [knownId,dataset])).rowCount) {
        throw new Error(`Identificator indisponibil pentru ${entry.slug}.`);
      } else return { id:knownId, kind, slug:entry.slug };
    }
    for (const universe of entry.universes) {
      await db.query('INSERT INTO adventure_universes VALUES ($1,$2) ON CONFLICT DO NOTHING', [knownId,universe]);
      if (universe === 'moto') await db.query(`INSERT INTO adventure_disciplines SELECT $1,$2,'Adventure' WHERE EXISTS
        (SELECT 1 FROM vehicles WHERE universe=$2 AND discipline='Adventure') ON CONFLICT DO NOTHING`, [knownId,universe]);
    }
    await uploadMedia(db,storage,bucket,actor,knownId,'hero',entry.image,entry.alt ?? `Ilustrație editorială pentru ${entry.title}`);
    await uploadMedia(db,storage,bucket,actor,knownId,'gallery',entry.gallery,entry.galleryAlt ?? `Cadru ilustrativ pentru ${entry.title}`);
    return { id:knownId, kind, slug:entry.slug };
  };
  const link = (source,target,role='related') => db.query(`INSERT INTO adventure_links
    VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING`, [source.id,source.kind,target.id,target.kind,role]);
  const recommend = async (record, [slug,notes]) => {
    const key = id(`recommendation/${record.id}/${slug}`);
    const result = await db.query(`INSERT INTO adventure_recommendations(id,content_id,role,product_id,notes)
      SELECT $1,$2,'recommended',id,$3 FROM products WHERE slug=$4
      ON CONFLICT DO NOTHING RETURNING id`, [key,record.id,notes,slug]);
    if (!result.rowCount && !(await db.query('SELECT 1 FROM products WHERE slug=$1', [slug])).rowCount) {
      throw new Error(`Produsul ${slug} lipsește din catalogul local.`);
    }
  };
  for (const [index,name] of organiserNames.entries()) {
    await db.query(`INSERT INTO adventure_organisers(id,name,kind,profile,relationship,created_by,updated_by,is_demo)
      VALUES($1,$2,$3,$4,'active',$5,$5,true) ON CONFLICT (id) DO NOTHING`, [id(`organiser/${name}`), `${name} · Demo`,
      index % 2 ? 'club' : 'provider', { description:`Identitate fictivă folosită pentru a simula activitatea echipei „${name}”.` }, actor]);
  }
  const groups = {};
  for (const universe of universes) {
    const config = programme[universe];
    const group = { destinations:[], routes:[], experiences:[], articles:[] };
    groups[universe] = group;
    for (const [index,[slug,title,region,latitude,longitude,image,summary,highlight,practical]] of places[universe].entries()) {
      group.destinations.push(await put('destination', { slug,title,summary,image,featured:index===0, universes:[universe],
        details:{ subtitle:region,countryCode:'RO',region,position:{ latitude,longitude },sortOrder:index },
        blocks:[block('highlights','Ce merită urmărit',highlight),block('practical','Pregătirea vizitei',practical)] }));
    }
    for (const [index,[title,summary]] of config.routes.entries()) {
      const place = places[universe][index];
      const route = await put('route', { slug:slugify(title),title,summary,image:place[5] ?? config.image,
        featured:index===0,universes:[universe], details:{ subtitle:'Schiță editorială demonstrativă',activity:config.activity,type:'out_and_back' },
        blocks:[block('expectations','Firul editorial',place[7]),block('practical','Pentru documentare',place[8]),
          block('safety','Statutul traseului','Schiță fictivă fără indicații de navigare, GPX public sau acces verificat.')] });
      group.routes.push(route);
      await link(route,group.destinations[index],'destination');
      const variant = universes.indexOf(universe)+index/10;
      const geometry = { type:'MultiLineString',coordinates:[[[variant,0],[variant+0.015,0.006],[variant+0.02,0.025]]] };
      const version = id(`geometry/${route.id}`);
      await db.query(`INSERT INTO adventure_route_versions(id,route_id,version_number,geometry,checksum,source_reference,created_by,activity)
        VALUES($1,$2,1,$3,$4,'Schiță sintetică în afara României, exclusiv pentru interfața KM0.',$5,$6) ON CONFLICT DO NOTHING`,
      [version,route.id,geometry,digest(JSON.stringify(geometry)),actor,config.activity]);
      const evidence = index===1 ? [['permitted',false],['prohibited',false]] : index===2 ? [['unknown',true]] : [];
      for (const [result,withdrawn] of evidence) {
        await db.query(`INSERT INTO adventure_route_verifications(id,route_id,route_version_id,result,verification_type,source_name,reference,
          notes,verified_by,verified_at,valid_until,withdrawn_at,withdrawn_by,withdrawal_reason)
          VALUES($1,$2,$3,$4,'Simulare KM0','Sursă fictivă','Fișă sintetică demonstrativă','Scenariu operațional fără valoare probatorie.',
            $5,$6,$7,CASE WHEN $8 THEN $6::timestamptz END,CASE WHEN $8 THEN $5::uuid END,CASE WHEN $8 THEN 'Exercițiu de retragere.' END)
          ON CONFLICT DO NOTHING`, [id(`evidence/${route.id}/${result}`),route.id,version,result,actor,timestamp(-14),timestamp(730),withdrawn]);
      }
    }
    for (const [index,[type,title,summary,practical]] of config.experiences.entries()) {
      const hosts = organiserIndex[universe];
      const organiser = id(`organiser/${organiserNames[hosts[index%hosts.length]]}`);
      const experience = await put('experience', { slug:slugify(title),title,summary,image:config.image,gallery:places[universe][index][5],
        universes:[universe],organiser,featured:index===0,details:{ subtitle:`${type} · Ride Together`, type,
          mode:'participation',operationalStatus:'active',pricing:'unannounced',
          eligibility:'Scenariu pentru un grup mic de adulți.',safety:'Format simulat. Nu include deplasări sau instrucțiuni de acces.',
          cancellation:'Datele și starea din calendar ilustrează etapele unei sesiuni demonstrative.' },
        blocks:[block('expectations','Ce face grupul',practical),block('practical','Unde se leagă de destinație',places[universe][index][7])] });
      group.experiences.push(experience);
      await link(experience,group.destinations[index],'destination');
      await link(experience,group.routes[index],'route');
      for (const product of config.kit) await recommend(experience,product);
      for (const [order,status,days] of [[0,index===2?'completed':index===3?'cancelled':'open',index===2?seasonOffset[universe]-365+24:seasonOffset[universe]+14+index*5],
          [1,index%2?'scheduled':'open',seasonOffset[universe]+32+index*6]]) {
        const session = id(`session/${experience.id}/${order}`);
        const capacity = index===1 && order===0 ? 2 : 8;
        await db.query(`INSERT INTO adventure_sessions(id,experience_id,organiser_id,meeting_point,starts_at,ends_at,capacity,minimum_participants,
          status,cancellation_reason,created_by,updated_by,demo_event,price_minor,currency)
          VALUES($1,$2,$3,'Loc de întâlnire fictiv, stabilit numai pentru demonstrație.',$4,$5,$6,2,$7,$8,$9,$9,$10,$11,'RON')
          ON CONFLICT DO NOTHING`, [session,experience.id,organiser,timestamp(days),timestamp(days,12),capacity,status,
          status==='cancelled'?'Anulare simulată pentru revizuirea programului.':null,actor,order===0,index%2?6500:0]);
        const serial = universes.indexOf(universe)*8+index*2+order;
        const cancelled = status==='cancelled' || order===1 && index===3;
        const person = `${firstNames[serial%firstNames.length]} ${lastNames[Math.floor(serial/firstNames.length)]} · Demo`;
        const enquiry = id(`participation-enquiry/${session}`);
        await db.query(`INSERT INTO adventure_enquiries(id,client_key,fingerprint,content_id,session_id,kind,name,email,participant_count,
          message,consent_reference,status,resolved_at)
          VALUES($1,$2,$3,$4,$5,'participation',$6,$7,2,$8,'adventure-intake-v1','closed',$9) ON CONFLICT DO NOTHING`,
        [enquiry,id(`client/${enquiry}`),digest(enquiry),experience.id,session,person,`participant-${serial}@example.invalid`,
          'Solicitare demonstrativă pentru două persoane din aceeași echipă.',timestamp(-18)]);
        await db.query(`INSERT INTO adventure_participations(id,enquiry_id,session_id,participant_count,status,confirmed_by,
          confirmed_at,cancelled_at,attendance) VALUES($1,$2,$3,2,$4,$5,$6,$7,$8) ON CONFLICT DO NOTHING`,
        [id(`participation/${session}`),enquiry,session,cancelled?'cancelled':'confirmed',actor,timestamp(-18),cancelled?timestamp(-16):null,
          status==='completed'?'attended':null]);
      }
    }
    const messages = [
      'Ce fel de imagini ar fi util să aduc pentru discuția de grup?',
      'Aș vrea să primesc detaliile despre materialele folosite la atelier.',
      'Putem vedea care sunt exemplele pregătite pentru acest format?',
      'Aș prefera o întâlnire mai scurtă. Cum va arăta programul?',
      'Mă interesează o discuție despre pregătirea bagajului pentru sezonul următor.',
    ];
    for (const [index,message] of messages.entries()) {
      const record = index===4 ? group.destinations[index] : group.experiences[index];
      const key = id(`interest/${record.id}`);
      await db.query(`INSERT INTO adventure_enquiries(id,client_key,fingerprint,content_id,kind,name,email,message,consent_reference,status)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,'adventure-intake-v1',$9) ON CONFLICT DO NOTHING`,
      [key,id(`client/${key}`),digest(key),record.id,index===4?'interest':'information',
        `${firstNames[index+5]} ${lastNames[universes.indexOf(universe)]} · Demo`,`interes-${universe}-${index}@example.invalid`,message,
        ['new','review','waiting','new','new'][index]]);
    }
    for (const [index,article] of topicsArticles.filter(article=>article.universes.includes(universe)).slice(0,6).entries()) {
      const record = await put('article', { ...article, featured:index===0, alt:article.imageAlt,
        details:{ subtitle:article.category,category:article.category,tags:article.tags,minutes:article.minutes },
        blocks:article.body.map(section=>block('practical',section.title,section.text)) });
      group.articles.push(record);
      await link(record,group.destinations[index]);
      await link(record,group.experiences[index%4]);
      if (index<5) await link(record,group.routes[index]);
    }
  }
  for (const [slug,title,members,subtitle,summary] of seasons) {
    const season = await put('season', { slug,title,summary,image:`seasons/${slug}.webp`,universes:members,
      details:{ subtitle },blocks:[block('introduction',subtitle,summary)] });
    for (const universe of members) {
      const group = groups[universe];
      for (const record of [group.destinations[0], group.experiences[0], ...group.articles.slice(0,3)]) await link(season,record);
      await recommend(season,programme[universe].kit[0]);
    }
  }
  const retired = await put('route', { slug:'tura-la-lasarea-serii',title:'Tură la lăsarea serii, studiu de caz retras',
    summary:'Un plan de grup retras după ce documentarea a arătat cât de puțin timp rămânea pentru opriri.',
    universes:['moto'],details:{ subtitle:'Dosar editorial arhivat',activity:'Moto touring' },publication:'archived',
    blocks:[block('practical','Ce păstrăm din dosar','Planul rămâne în arhivă pentru discuția despre pauzele care scurtează timpul de deplasare.')] });
  await link(retired,groups.moto.destinations[0],'destination');
  const draft = await put('destination', { slug:'lunca-timiseana-comana-studiu',title:'Lunca Neajlovului după primele ploi',
    summary:'O propunere de reportaj despre cum se schimbă peisajul din luncă la începutul primăverii.',
    universes:['velo'],details:{ subtitle:'Temă pentru documentare',region:'Giurgiu',countryCode:'RO' },publication:'draft',
    blocks:[block('practical','Ce mai documentăm','Redacția va verifica punctele publice de observare și va alege un cadru de pe mal.')] });
  await link(draft,groups.velo.destinations[5]);
  const review = await put('route', {slug:'studiu-lumina-pe-lacul-snagov',title:'Lumina care traversează Lacul Snagov',
    summary:'Un studiu despre poziționarea unui grup foto atunci când pe mal cresc umbra și vântul.',
    universes:['marine'],details:{subtitle:'Studiu editorial în evaluare',activity:'Fotografie de mal'},publication:'review',
    blocks:[block('expectations','Subiectul propus','Grupul compară o vedere de pe mal cu o imagine de detaliu care urmărește reflexiile.')]});
  await link(review,groups.marine.destinations[5],'destination');
}

async function run() {
  const connectionString = localConfig();
  const archive = process.argv.slice(2).join(' ') === '--archive';
  if (!archive && process.argv.length > 2) throw new Error('Opțiune necunoscută.');
  const bucket = process.env.AWS_S3_BUCKET;
  const endpoint = process.env.AWS_ENDPOINT_URL;
  if (!archive && (endpoint !== 'http://127.0.0.1:4567' || bucket !== 'estbike-media-dev')) {
    throw new Error('Folosiți simulatorul local EST BIKE pentru ilustrații.');
  }
  const pool = new Pool({ connectionString });
  const storage = archive ? null : new S3Client({ endpoint, region:'eu-central-1', forcePathStyle:true,
    credentials:{ accessKeyId:'test',secretAccessKey:'test' }, requestChecksumCalculation:'WHEN_REQUIRED' });
  try {
    const db = await pool.connect();
    try {
      const { rows:[target] } = await db.query('SELECT current_database() AS name, inet_server_addr()::text AS host');
      if (target.name !== 'km0_demo_local' || !['127.0.0.1/32','127.0.0.1','::1/128','::1'].includes(target.host)) {
        throw new Error('Baza de date a refuzat verificarea locală.');
      }
      await db.query('BEGIN');
      await db.query('SELECT pg_advisory_xact_lock(hashtext($1))',[dataset]);
      const { rows:[actor] } = await db.query(`SELECT a.id FROM staff_accounts a JOIN staff_account_roles r ON r.staff_id=a.id
        WHERE a.active AND r.role_code='admin' AND ($1::text IS NULL OR a.email=$1) ORDER BY a.id LIMIT 1`,
      [process.env.ADVENTURE_SEED_ACTOR ?? null]);
      if (!actor) throw new Error('Configurați un administrator local existent.');
      if (archive) {
        const result = await db.query(`UPDATE adventure_content SET publication='archived',archived_at=now(),updated_at=now(),updated_by=$2,revision=revision+1
          WHERE dataset=$1 AND is_demo AND revision=1 AND publication='published'`, [dataset,actor.id]);
        console.log(`${result.rowCount} de fișe demonstrative nemodificate au fost arhivate.`);
      } else {
        const claimed = await db.query('INSERT INTO adventure_demo_seed_runs(dataset) VALUES($1) ON CONFLICT DO NOTHING RETURNING dataset',[dataset]);
        if (claimed.rowCount) await seed(db,actor.id,storage,bucket);
        console.log(claimed.rowCount?'Adventure Hub este disponibil în km0_demo_local.':'Datasetul Adventure Hub este deja instalat.');

      }
      await db.query('COMMIT');
    } catch(error) {
      await db.query('ROLLBACK');
      throw error;
    } finally {
      db.release();
    }
  } finally {
    storage?.destroy();
    await pool.end();
  }
}

run().catch(error=>{ console.error(error.message); process.exitCode=1; });
