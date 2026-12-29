const { test } = require('node:test');
const assert = require('node:assert/strict');
const { AdventureModule } = require('../dist/modules/adventure/adventure.module');
const { dashboardRow } = require('../dist/modules/adventure/contracts');

const Controller = Reflect.getMetadata('controllers', AdventureModule).find(type => type.prototype.dashboard);
const session = (...permissions) => ({ staff: { permissions } });

test('dashboard validates read access and universe before forwarding the enquiry grant', () => {
  const controller = new Controller({ dashboard: (...args) => args });
  assert.throws(() => controller.dashboard(session('adventure.enquiries'), 'snow'), { status: 403 });
  const reader = session('adventure.read');
  assert.throws(() => controller.dashboard(reader, 'invalid'), { status: 400 });
  assert.deepEqual(controller.dashboard(reader, 'snow'), ['snow', false]);
  assert.deepEqual(controller.dashboard(session('adventure.read','adventure.enquiries'), undefined), [undefined, true]);
});

test('restricted dashboard preserves real zeroes and null enquiry data', () => {
  const empty = { destinations:0,routes:0,experiences:0,sessions:0,enquiries:null,routesToVerify:0,
    expiring:0,experiencesIncomplete:0,attentionCount:0,attention:[],upcoming:[],recent:null,preparation:[],expiry:[] };
  assert.deepEqual(dashboardRow.parse(empty),empty);
  assert.equal(dashboardRow.safeParse({...empty,sessions:null}).success,false);
});

test('dashboard queues, grants and register totals agree in every universe', {
  skip: !process.env.ADVENTURE_TEST_DATABASE_URL,
}, async t => {
  const connectionString = process.env.ADVENTURE_TEST_DATABASE_URL;
  const url = new URL(connectionString);
  assert.equal(url.hostname,'127.0.0.1');
  assert.equal(url.pathname,'/km0_demo_local');
  const {Pool} = require('pg');
  const {AdventureContent} = require('../dist/modules/adventure/content.repository');
  const {AdventureOperations} = require('../dist/modules/adventure/operations.repository');
  const pool = new Pool({connectionString});
  const db = await pool.connect();
  t.after(async()=>{await db.query('ROLLBACK');db.release();await pool.end()});
  await db.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  const content = new AdventureContent({pool:db});
  const operations = new AdventureOperations({pool:db});
  for(const universe of [undefined,'moto','velo','atv-ssv','snow','marine']) {
    const filters={universe,limit:5,offset:0};
    const result=dashboardRow.parse(await content.dashboard(universe,true));
    const restricted=dashboardRow.parse(await content.dashboard(universe,false));
    assert.equal(restricted.enquiries,null);
    assert.equal(restricted.recent,null);
    for(const kind of ['destination','route','experience']){
      const records=await content.list(kind,{...filters,publication:'published',sort:'title'});
      assert.equal(result[kind+'s'],records.total);
    }
    for(const [queue,key] of Object.entries({verification:'routesToVerify',expiry:'expiring',incomplete:'experiencesIncomplete',attention:'attentionCount'})){
      assert.equal(result[key],(await content.review({...filters,queue})).total);
    }
    const sessions=await operations.sessions({...filters,upcoming:'true'});
    assert.equal(result.sessions,sessions.total);
    assert.deepEqual(result.upcoming.map(i=>i.id),sessions.items.map(i=>i.id));
    assert.equal(result.enquiries,(await operations.enquiries({...filters,pending:'true'})).total);
    assert.deepEqual(result.recent.map(i=>i.id),(await operations.enquiries(filters)).items.map(i=>i.id));
    assert.ok(result.attention.every(i=>i.issues.length>0));
    assert.ok(result.preparation.every(i=>['review','draft'].includes(i.publication)));
    assert.ok(result.recent.every(i=>!('email' in i)));
  }
});
