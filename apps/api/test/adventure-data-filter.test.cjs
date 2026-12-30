const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { join } = require('node:path');
const { test } = require('node:test');
const { Pool } = require('pg');

test('Adventure staff registries filter demo records before pagination', {skip: !process.env.TEST_DATABASE_URL}, async t => {
  const url = new URL(process.env.TEST_DATABASE_URL);
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
  const schema = 'test_adventure_filter_' + randomUUID().replaceAll('-', '');
  const admin = new Pool({connectionString:url.href});
  await admin.query('CREATE SCHEMA ' + schema);
  url.searchParams.set('options', '-c search_path=' + schema);
  const pool = new Pool({connectionString:url.href});
  t.after(async () => {
    await pool.end();
    await admin.query('DROP SCHEMA IF EXISTS ' + schema + ' CASCADE');
    await admin.end();
  });
  const env = {...process.env,DATABASE_URL:url.href,ENVIRONMENT:'development',NODE_ENV:'test',DEV_STAFF_SESSIONS_ENABLED:'true'};
  const cli = (...args) => execFileSync(process.execPath,args,{cwd:join(__dirname,'..'),env});
  cli('dist/migrate.js');
  cli('dist/dev-session.js','adventure-filter@example.test','operator');
  const { AdventureOperations } = require('../dist/modules/adventure/operations.repository');
  const { AdventureContent } = require('../dist/modules/adventure/content.repository');
  const contracts = require('../dist/modules/adventure/contracts');
  assert.equal(contracts.publicSessionQuery.safeParse({demo:'true'}).success,false);
  assert.equal(contracts.publicQuery.safeParse({demo:'true'}).success,false);
  for (const demo of [true,false]) {
    const id = randomUUID();
    await pool.query(`INSERT INTO adventure_organisers(id,name,kind,is_demo,created_by,updated_by)
      SELECT $1,'Partner','guide',$2,id,id FROM staff_accounts LIMIT 1`,[id,demo]);
    await pool.query(`INSERT INTO adventure_content(id,kind,title,slug,summary,is_demo,created_by,updated_by)
      SELECT $1,'experience','Trip',$2,'Trip',$3,id,id FROM staff_accounts LIMIT 1`,[id,id,demo]);
    await pool.query(`INSERT INTO adventure_sessions(id,experience_id,starts_at,ends_at,capacity,created_by,updated_by)
      SELECT $1,$1,now(),now()+interval '1 hour',2,id,id FROM staff_accounts LIMIT 1`,[id]);
    await pool.query(`INSERT INTO adventure_enquiries(id,client_key,fingerprint,content_id,kind,name,email,consent_reference)
      VALUES($1,$1,'fixture',$1,'interest','Visitor','visitor@example.test','test')`,[id]);
  }
  const ops = new AdventureOperations({pool}), content = new AdventureContent({pool});
  const filters = {limit:1,offset:0,sort:'title'};
  for (const load of [q=>ops.sessions(q),q=>ops.enquiries(q),q=>ops.organisers(q),q=>content.list('experience',q),q=>content.review(q)]) {
    const all = await load(filters);
    assert.equal(all.total,2);
    assert.equal(all.hasMore,true);
    const demo = await load({...filters,demo:'true'});
    const real = await load({...filters,demo:'false'});
    assert.equal(demo.total,1);
    assert.equal(real.total,1);
    assert.notEqual(demo.items[0].id,real.items[0].id);
  }
});
