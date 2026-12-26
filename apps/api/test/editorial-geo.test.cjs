const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { test } = require('node:test');
const { Pool } = require('pg');
const { resolveReferences, collectionAccess } = require('../dist/modules/adventure/editorial.references');

const connectionString = process.env.ADVENTURE_TEST_DATABASE_URL;
test('editorial geography exposes only the current eligible approved version', { skip:!connectionString }, async () => {
  const url = new URL(connectionString);
  assert.equal(url.hostname,'127.0.0.1');
  assert.equal(url.pathname,'/km0_demo_local');
  assert.equal(url.search,'');
  const pool = new Pool({connectionString});
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    const {rows:[actor]} = await db.query('SELECT id FROM staff_accounts WHERE active ORDER BY id LIMIT 1');
    assert.ok(actor,'An existing local staff identity is needed.');
    const route = randomUUID();
    const version = randomUUID();
    const evidence = randomUUID();
    const track = {type:'MultiLineString',coordinates:[[[0,0],[0.01,0]]]};
    const resolve = async () => (await resolveReferences(db,[{kind:'route',id:route}],false))[0];
    await db.query(`INSERT INTO adventure_content(id,kind,slug,title,summary,details,publication,created_by,updated_by)
      VALUES($1,'route',$2,'Editorial geography QA','Synthetic coordinates for a rolled-back database test.',
      '{"activity":"QA","distanceMeters":99000,"assessmentSource":"Synthetic QA source","elevationGainMeters":320,"maximumElevationMeters":721,"durationMinutes":42,"difficulty":"Moderat"}','published',$3,$3)`,[route,'qa-editorial-geo-'+route,actor.id]);
    await db.query(`INSERT INTO adventure_route_versions(id,route_id,version_number,geometry,checksum,source_reference,created_by,
      approved_by,approved_at,activity)
      VALUES($1,$2,1,$3,repeat('0',64),'Synthetic QA source',$4,$4,now(),'QA')`,[version,route,track,actor.id]);
    assert.equal((await resolve()).route,undefined);
    await db.query(`INSERT INTO adventure_route_verifications(id,route_id,route_version_id,result,verification_type,source_name,reference,verified_by,valid_until)
      VALUES($1,$2,$3,'permitted','QA','Synthetic QA source','Internal rollback test',$4,statement_timestamp()+interval '1 hour')`,
    [evidence,route,version,actor.id]);
    const approved = await resolve();
    assert.equal(approved.route.version,1);
    assert.deepEqual(approved.route.geometry,track);
    assert.equal(approved.route.distanceMeters,1112);
    assert.equal(approved.route.gpxMediaId,undefined);
    assert.equal(approved.route.maximumElevationMeters,721);
    assert.equal(approved.route.elevationGainMeters,320);
    assert.equal(approved.route.durationMinutes,42);
    await db.query("UPDATE adventure_content SET details=details-'assessmentSource' WHERE id=$1",[route]);
    assert.equal((await resolve()).route.maximumElevationMeters,undefined);
    assert.match(approved.mapHref,/^\/adventure-map\?traseu=/);
    await db.query(`UPDATE adventure_route_verifications SET verified_at=now()-interval '2 hours',
      valid_until=now()-interval '1 hour' WHERE id=$1`,[evidence]);
    assert.equal((await resolve()).route,undefined);
    await db.query(`UPDATE adventure_route_verifications SET valid_until=now()+interval '1 hour',
      withdrawn_at=now(),withdrawn_by=$2,withdrawal_reason='QA' WHERE id=$1`,[evidence,actor.id]);
    const withdrawn = await resolve();
    assert.equal(withdrawn.route,undefined);
    assert.equal(withdrawn.href,undefined);
    assert.equal(withdrawn.mapHref,undefined);
  } finally {
    try { await db.query('ROLLBACK'); } finally { db.release();await pool.end(); }
  }
});

test('a collection can restrict, never extend the verified vehicle activity',()=>{
  const allowed=(selected,activity,universe='atv-ssv')=>collectionAccess(universe,selected,{activity,universes:['atv-ssv']});
  for(const vehicle of ['ATV','SSV']){
    assert(allowed(vehicle,vehicle));
    assert(allowed(vehicle,'ATV / SSV'));
    assert(!allowed('ATV / SSV',vehicle));
    assert(!allowed(vehicle,'Cicloturism'));
    assert(!allowed(vehicle,vehicle,'moto'));
    assert(!allowed(vehicle,'Moto touring'));
    assert(!collectionAccess('atv-ssv',vehicle,undefined));
  }
  assert(!allowed('ATV','SSV'));
  assert(!allowed('SSV','ATV'));
  assert(!allowed(undefined,'ATV'));
  assert(allowed('ATV / SSV','ATV / SSV'));
});
