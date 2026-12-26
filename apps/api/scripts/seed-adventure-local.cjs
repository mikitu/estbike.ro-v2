const { randomUUID, createHash } = require('node:crypto');
const { Pool } = require('pg');

const editorialDestinations = [
  ['snow-muntii-rodnei','Munții Rodnei','Munții Rodnei','snow-rodnei.webp','Peisaje alpine și idei de explorare pe timp de iarnă.'],
  ['snow-masivul-calimani','Masivul Călimani','Munții Călimani','snow-calimani.webp','Un concept editorial despre peisajele înzăpezite din Călimani.'],
  ['snow-muntii-harghita','Munții Harghita','Munții Harghita','snow-harghita.webp','Un concept editorial despre pădurile și peisajele de iarnă din Harghita.'],
  ['snow-parang','Munții Parâng','Munții Parâng','snow-parang.webp','Un concept editorial despre crestele și peisajele de iarnă din Parâng.'],
];
const universes = ['moto','velo','atv-ssv','snow','marine'];
const fixture = n => '4a912137-01ec-4704-85c3-' + String(n).padStart(12,'0');
const digest = value => createHash('sha256').update(value).digest('hex');

async function run() {
  const url = new URL(process.env.DATABASE_URL ?? '');
  if (process.env.ENVIRONMENT !== 'development' || process.env.NODE_ENV === 'production'
    || !['127.0.0.1','localhost','[::1]'].includes(url.hostname)
    || url.pathname !== '/km0_demo_local' || url.search || url.hash) throw new Error('Adventure fixtures require local km0_demo_local.');
  const pool = new Pool({connectionString:url.href});
  const db=await pool.connect();
  try {
    await db.query('BEGIN');
    await db.query("SELECT pg_advisory_xact_lock(hashtext('adventure local fixture'))");
    const {rows:[actor]}=await db.query(`SELECT a.id FROM staff_accounts a JOIN staff_account_roles ar ON ar.staff_id=a.id
      WHERE a.active AND ar.role_code='admin' AND ($1::text IS NULL OR a.email=$1) ORDER BY a.id LIMIT 1`,[process.env.ADVENTURE_SEED_ACTOR??null]);
    if(!actor) throw new Error('Select an existing active local administrator using ADVENTURE_SEED_ACTOR.');
    const content=async ({n,slug,kind,title,summary,details,universe,organiser=null,publication='draft',featured=true})=>{
      const id=fixture(n);
      const inserted=await db.query(`INSERT INTO adventure_content(id,slug,kind,title,summary,details,created_by,updated_by,is_demo,organiser_id,publication,featured)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$7,true,$8,$9,$10) ON CONFLICT (id) DO NOTHING RETURNING id`,
      [id,slug,kind,title,summary,details,actor.id,organiser,publication,featured]);
      if(inserted.rowCount) await db.query('INSERT INTO adventure_universes VALUES ($1,$2)',[id,universe]);
      return id;
    };
    const associate=async (source,sourceKind,target,targetKind,role)=>db.query(
      'INSERT INTO adventure_links VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING',[source,sourceKind,target,targetKind,role]);
    for(const [index,[slug,title,region,image,summary]] of editorialDestinations.entries()) {
      const id=await content({n:index+1,slug,kind:'destination',title,summary,details:{region,countryCode:'RO'},universe:'snow'});
      await db.query(`INSERT INTO adventure_media(id,content_id,role,reference,alt,provenance,rights,illustrative,created_by)
        VALUES ($1,$2,'hero',$3,$4,'Existing EST BIKE WEB concept illustrations','pending',true,$5) ON CONFLICT DO NOTHING`,
      [fixture(index+101),id,'/assets/routes/'+image,'Peisaj de iarnă ilustrativ pentru '+title,actor.id]);
    }
    const lab=await content({n:20,slug:'qa-adventure-destinatie',kind:'destination',title:'QA · Destinație imaginară',
      summary:'Fișă fictivă pentru verificări KM0.',details:{region:'Regiune QA'},universe:'snow',publication:'published'});
    for(const universe of universes) await db.query('INSERT INTO adventure_universes VALUES ($1,$2) ON CONFLICT DO NOTHING',[lab,universe]);
    for(let i=0;i<26;i++) {
      await content({n:200+i,slug:'qa-adventure-registry-'+(i+1),kind:'destination',title:'QA · Destinație registru '+(i+1),
        summary:'Înregistrare fictivă pentru verificarea căutării și paginării.',details:{region:'Regiune QA'},universe:universes[i%universes.length]});
    }
    const pending=await content({n:21,slug:'qa-adventure-traseu-in-evaluare',kind:'route',title:'QA · Traseu în evaluare',
      summary:'Traseu fictiv fără acces stabilit.',details:{activity:'Activitate QA'},universe:'snow',publication:'review'});
    const checked=await content({n:22,slug:'qa-adventure-traseu-sintetic',kind:'route',title:'QA · Traseu sintetic',
      summary:'Geometrie de test în afara unei destinații reale.',details:{activity:'Activitate QA',type:'out_and_back'},universe:'snow',publication:'published'});
    await associate(pending,'route',lab,'destination','destination');
    await associate(checked,'route',lab,'destination','destination');
    const geometry={type:'MultiLineString',coordinates:[[[0,0],[0.012,0.008],[0.015,0.023]]]};
    await db.query(`INSERT INTO adventure_route_versions(id,route_id,version_number,geometry,checksum,source_reference,created_by,approved_by,approved_at,activity)
      VALUES ($1,$2,1,$3,$4,'Dovadă sintetică QA',$5,$5,now(),'Activitate QA') ON CONFLICT DO NOTHING`,[fixture(501),checked,geometry,digest(JSON.stringify(geometry)),actor.id]);
    await db.query(`INSERT INTO adventure_route_verifications(id,route_id,route_version_id,result,verification_type,source_name,reference,verified_by,valid_until)
      VALUES ($1,$2,$3,'permitted','QA','Sursă fictivă QA','QA numai',$4,now()+interval '14 days') ON CONFLICT DO NOTHING`,[fixture(502),checked,fixture(501),actor.id]);
    const organiser=fixture(30);
    await db.query(`INSERT INTO adventure_organisers(id,name,kind,profile,verified,relationship,created_by,updated_by,is_demo)
      VALUES ($1,'QA · Organizator fictiv','provider','{"description":"Identitate fictivă pentru testarea KM0."}',true,'active',$2,$2,true) ON CONFLICT DO NOTHING`,[organiser,actor.id]);
    const interest=await content({n:31,slug:'qa-adventure-interes',kind:'experience',title:'QA · Experiență fără date',
      summary:'Scenariu fictiv pentru lista de interes.',details:{mode:'interest',operationalStatus:'planning',pricing:'unannounced'},universe:'snow',organiser,publication:'published'});
    const experience=await content({n:32,slug:'qa-adventure-sesiuni',kind:'experience',title:'QA · Experiență cu sesiuni de test',
      summary:'Scenariu fictiv pentru operațiunile calendarului.',details:{mode:'participation',operationalStatus:'active',pricing:'unannounced',
        eligibility:'Text QA pentru eligibilitate.',safety:'Text QA pentru condițiile de siguranță.',cancellation:'Text QA pentru condițiile de anulare.'},
      universe:'snow',organiser,publication:'published'});
    await associate(interest,'experience',lab,'destination','destination');
    await associate(experience,'experience',lab,'destination','destination');
    await associate(experience,'experience',checked,'route','route');
    await associate(experience,'experience',interest,'experience','related');
    for(let i=0;i<3;i++) await db.query(`INSERT INTO adventure_sessions(id,experience_id,starts_at,ends_at,capacity,status,created_by,updated_by)
      VALUES ($1,$2,date_trunc('day',now())+make_interval(days=>$3,hours=>8),date_trunc('day',now())+make_interval(days=>$3,hours=>12),
        6,$4,$5,$5) ON CONFLICT DO NOTHING`,[fixture(40+i),experience,3+i*6,i<2?'open':'scheduled',actor.id]);
    for(let i=0;i<5;i++) {
      const id=fixture(50+i);
      await db.query(`INSERT INTO adventure_enquiries(id,client_key,fingerprint,content_id,session_id,kind,name,email,participant_count,
        message,consent_reference,status) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,2,'Solicitare fictivă QA','adventure-intake-v1',$9) ON CONFLICT DO NOTHING`,
      [id,fixture(700+i),digest(id),i===4?interest:experience,i===4?null:fixture(40),i===4?'interest':'participation','QA · Participant '+(i+1),
        'adventure-qa-'+(i+1)+'@example.invalid',i===1?'review':'new']);
      if(i===2||i===3) await db.query(`INSERT INTO adventure_participations(id,enquiry_id,session_id,participant_count,status,confirmed_by,cancelled_at)
        VALUES ($1,$2,$3,2,$4,$5,CASE WHEN $4='cancelled' THEN now() END) ON CONFLICT DO NOTHING`,
      [fixture(60+i),id,fixture(40),i===2?'confirmed':'cancelled',actor.id]);
    }
    const {rows:[product]}=await db.query('SELECT id FROM products WHERE is_demo ORDER BY id LIMIT 1');
    if(product) await db.query(`INSERT INTO adventure_recommendations(id,content_id,role,product_id,notes)
      VALUES ($1,$2,'recommended',$3,'Referință QA din catalogul demo') ON CONFLICT DO NOTHING`,[fixture(75),experience,product.id]);
    const rideDemos = [
      ['moto','Creste și serpentine','Tură în grup','Munții Parâng','editorial/hub-featured-transalpina.webp',2,2,'open'],
      ['velo','Ritm de grup pe poteci','Tură în grup','Țara Bârsei','editorial/velo-trasee-romania.webp',2,0,'open'],
      ['atv-ssv','Pregătirea unei ieșiri off-road','Atelier','Munții Apuseni','community/atv-ssv-experience.webp',5,0,'open'],
      ['marine','Echipare pentru o zi pe apă','Demonstrație','Litoralul Mării Negre','community/marine-experience-banner.webp',18,0,'scheduled'],
      ['snow','Întâlnirea de iarnă','Întâlnire','Harghita','community/snow-experience.webp',34,0,'cancelled'],
      ['snow','Cum pregătim bagajul de iarnă','Atelier','Harghita','community/snow-experience.webp',-4,0,'completed'],
      ['marine','Povești din larg','Întâlnire','Litoralul Mării Negre','hero/marine-hero.webp',null,0,null],
    ];
    const rideIds = [];
    for (const [index,[universe,title,type,region,image,day,extraDays,status]] of rideDemos.entries()) {
      const n=310+index;
      const slug='ride-demo-'+universe+'-'+(index+1);
      const mode=day===null?'interest':'participation';
      const summary=[
        'O ieșire moto în grup, cu opriri pentru fotografie și timp pentru discuții despre pregătirea unei ture de munte.',
        'O întâlnire de ciclism pentru a exersa semnalele de grup, pauzele și alegerea unui ritm comun.',
        'Un atelier despre organizarea echipamentului și verificările de dinaintea unei ieșiri ATV sau SSV.',
        'O demonstrație de echipare pentru activități pe apă și de organizare a bagajelor.',
        'O întâlnire dedicată echipamentului, straturilor și pauzelor în condiții de iarnă.',
        'Un atelier despre păstrarea la îndemână a echipamentului pentru zile reci.',
        'O întâlnire de comunitate pentru schimb de idei despre pregătirea unei zile pe apă.',
      ][index];
      const id=await content({n,slug,kind:'experience',title,summary,universe,organiser,publication:'published',featured:index===0,details:{
        type,mode,pricing:'unannounced',operationalStatus:mode==='interest'?'planning':'active',
        ...(mode==='participation'?{
          eligibility:'Scenariu demonstrativ pentru participanți adulți.',
          safety:'Exercițiu de prezentare. Nu reprezintă instrucțiuni pentru o activitate reală.',
          cancellation:'Sesiunile din acest calendar sunt folosite pentru verificarea fluxurilor.',
        }:{}),
        ...(index===0?{participationLevel:'Intermediar',schedule:'09:00 · Întâlnirea grupului și prezentarea planului\n11:00 · Oprire pentru fotografii\n16:00 · Discuții și concluzii'}:{}),
      }});
      rideIds.push(id);
      const {rows:[existingDestination]}=await db.query(`SELECT c.id FROM adventure_content c
        JOIN adventure_universes u ON u.content_id=c.id WHERE c.kind='destination' AND c.is_demo AND c.publication='published'
        AND c.details->>'region'=$1 AND u.universe=$2 ORDER BY c.id LIMIT 1`,[region,universe]);
      const destination=existingDestination?.id??await content({n:n+20,slug:slug+'-destinatie',kind:'destination',
        title:region,summary:'Fișă ilustrativă pentru calendarul Ride Together.',universe,
        details:{region,countryCode:'RO'},publication:'published',featured:false});
      await associate(id,'experience',destination,'destination','destination');
      await db.query(`INSERT INTO adventure_media(id,content_id,role,reference,alt,provenance,rights,illustrative,created_by)
        VALUES ($1,$2,'hero',$3,$4,'Existing EST BIKE WEB concept illustrations','cleared',true,$5) ON CONFLICT DO NOTHING`,
      [fixture(n+40),id,'/assets/'+image,title+' · imagine ilustrativă',actor.id]);
      if (day===null) continue;
      await db.query(`INSERT INTO adventure_sessions(id,experience_id,starts_at,ends_at,capacity,status,created_by,updated_by)
        VALUES ($1,$2,((now() AT TIME ZONE 'Europe/Bucharest')::date+make_interval(days=>$3,hours=>9)) AT TIME ZONE 'Europe/Bucharest',
          ((now() AT TIME ZONE 'Europe/Bucharest')::date+make_interval(days=>$3+$4,hours=>16)) AT TIME ZONE 'Europe/Bucharest',
          20,$5,$6,$6) ON CONFLICT DO NOTHING`,[fixture(n+60),id,day,extraDays,status,actor.id]);
    }
    for (const id of rideIds.slice(1)) await associate(rideIds[0],'experience',id,'experience','related');
    const {rows:equipment}=await db.query(`SELECT DISTINCT p.id FROM products p
      JOIN adventure_recommendations r ON r.product_id=p.id WHERE p.published_at IS NOT NULL ORDER BY p.id LIMIT 4`);
    for (const [index,item] of equipment.entries()) await db.query(`INSERT INTO adventure_recommendations(id,content_id,role,product_id)
      VALUES ($1,$2,'recommended',$3) ON CONFLICT DO NOTHING`,[fixture(395+index),rideIds[0],item.id]);
    for (const [index,headcount] of [14,20].entries()) {
      const id=fixture(410+index);
      await db.query(`INSERT INTO adventure_enquiries(id,client_key,fingerprint,content_id,session_id,kind,name,email,participant_count,consent_reference,status)
        VALUES ($1,$2,$3,$4,$5,'participation','Grup demonstrativ',$6,$7,'adventure-intake-v1','review') ON CONFLICT DO NOTHING`,
      [id,fixture(420+index),digest(id),rideIds[index],fixture(370+index),'ride-demo-'+index+'@example.invalid',headcount]);
      await db.query(`INSERT INTO adventure_participations(id,enquiry_id,session_id,participant_count,status,confirmed_by)
        VALUES ($1,$2,$3,$4,'confirmed',$5) ON CONFLICT DO NOTHING`,[fixture(430+index),id,fixture(370+index),headcount,actor.id]);
    }
    await db.query('COMMIT');
    console.log('Adventure Hub fixtures available in km0_demo_local.');
  } catch(error) {
    await db.query('ROLLBACK');
    throw error;
  } finally { db.release(); await pool.end(); }
}

run().catch(error=>{console.error(error.message);process.exitCode=1;});
