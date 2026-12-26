const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID, randomBytes, createHash } = require('node:crypto');
const contract = require('../dist/modules/adventure/daily-tips.contract');
const { Database } = require('../dist/core/database');

const connectionString = process.env.DAILY_TIPS_TEST_DATABASE_URL;
const draft = { headline:'QA-1', content:'Text de verificare tranzacțională.', universe:'moto', category:'equipment' };
const publicPath = '/v1/public/adventure/daily-tips';
const staffPath = '/v1/staff/adventure/daily-tips';

test('Daily Tips contracts reject unknown taxonomy, empty content and public filters', () => {
  assert(!contract.fields.safeParse({ ...draft, universe:'other' }).success);
  assert(!contract.fields.safeParse({ ...draft, category:'other' }).success);
  assert(!contract.fields.safeParse({ ...draft, content:'   ' }).success);
  assert(!contract.fields.safeParse({ ...draft, headline:'First\nSecond' }).success);
  assert(!contract.publicQuery.safeParse({ publication:'draft' }).success);
  assert(!contract.publicQuery.safeParse({ limit:'101' }).success);
});

test('Daily Tips HTTP publication, access and history in a rolled-back transaction', { skip:!connectionString }, async () => {
  const target = new URL(connectionString);
  assert.equal(target.host, '127.0.0.1:5432');
  assert.match(target.pathname, /^\/daily_tips_qa_\d+_local$/);
  assert.equal(target.search + target.hash, '');
  Object.assign(process.env, {
    DATABASE_URL:connectionString, ENVIRONMENT:'development', NODE_ENV:'test',
    DEV_STAFF_SESSIONS_ENABLED:'true', API_DOCS_ENABLED:'true', LOG_LEVEL:'silent',
  });
  const { createApp } = require('../dist/app.module');
  const app = await createApp();
  app.useLogger(false);
  const database = app.get(Database);
  const pool = database.pool;
  const connection = await pool.connect();
  try {
    await connection.query('BEGIN');
    // All HTTP reads and writes see the same uncommitted rows. Savepoints exercise API rollback on conflict.
    database.pool = { query:connection.query.bind(connection) };
    let queued = Promise.resolve();
    database.transaction = operation => {
      const result = queued.then(async () => {
        await connection.query('SAVEPOINT daily_tip_request');
        try {
          const value = await operation(connection);
          await connection.query('RELEASE SAVEPOINT daily_tip_request');
          return value;
        } catch (error) {
          await connection.query('ROLLBACK TO SAVEPOINT daily_tip_request');
          await connection.query('RELEASE SAVEPOINT daily_tip_request');
          throw error;
        }
      });
      queued = result.catch(() => {});
      return result;
    };

    await connection.query("INSERT INTO staff_roles(code) VALUES ('tip_editor_qa'),('tip_reader_qa'),('tip_publisher_qa')");
    await connection.query(`INSERT INTO staff_role_permissions(role_code,permission) VALUES
      ('tip_editor_qa','adventure.read'),('tip_editor_qa','adventure.manage'),('tip_reader_qa','adventure.read'),
      ('tip_publisher_qa','adventure.read'),('tip_publisher_qa','adventure.publish')`);
    async function staff(role) {
      const id = randomUUID();
      const token = 'ks_' + randomBytes(32).toString('base64url');
      await connection.query('INSERT INTO staff_accounts(id,email,display_name) VALUES ($1,$2,$3)', [id,id+'@example.invalid','QA']);
      await connection.query('INSERT INTO staff_account_roles VALUES ($1,$2)', [id,role]);
      await connection.query(`INSERT INTO staff_sessions(token_hash,staff_id,issued_via,expires_at)
        VALUES ($1,$2,'development',now()+interval '1 hour')`, [createHash('sha256').update(token).digest('hex'),id]);
      return token;
    }
    const editor = await staff('tip_editor_qa');
    const reader = await staff('tip_reader_qa');
    const publisher = await staff('tip_publisher_qa');
    await app.listen(0, '127.0.0.1');
    const origin = await app.getUrl();
    async function call(method, path, status, token, body) {
      const headers = {
        ...(token && { authorization:'Bearer ' + token }),
        ...(body && { 'content-type':'application/json' }),
      };
      const response = await fetch(origin + path, { method, headers, body:body && JSON.stringify(body) });
      const value = await response.json();
      assert.equal(response.status, status, method + ' ' + path + ' ' + JSON.stringify(value));
      return value;
    }
    const published = (query = '') => call('GET', publicPath + query, 200);
    const docs = await call('GET', '/openapi.json', 200);
    assert.equal(docs.paths[publicPath].get.operationId, 'listPublishedDailyTips');
    assert.deepEqual((await published()).items, []);
    await call('GET', staffPath, 401);
    await call('POST', staffPath, 403, reader, draft);
    await call('POST', staffPath, 403, publisher, draft);
    const create = (content) => call('POST', staffPath, 201, editor, content);
    const { id } = await create(draft);
    const detail = () => call('GET', staffPath + '/' + id, 200, reader);
    const transition = (action, expectedVersion, status = 200, token = editor, tipId = id) =>
      call('PATCH', staffPath + '/' + tipId + '/lifecycle', status, token, { action, expectedVersion });
    const save = (input, expectedVersion, status = 200) =>
      call('PATCH', staffPath + '/' + id, status, editor, { ...input, expectedVersion });

    assert.equal((await detail()).workingState, 'draft');
    await call('GET', publicPath + '/' + id, 404);
    await transition('publish', 1, 409, publisher);
    await save({ ...draft, category:'other' }, 1, 400);
    await transition('submit', 1);
    assert.equal((await detail()).publication, 'review');
    assert.deepEqual((await published()).items, []);
    await transition('publish', 2, 403);
    await save(draft, 2, 409);
    await transition('return', 2);
    await transition('submit', 3);
    await transition('publish', 3, 409, publisher);
    await transition('publish', 4, 200, publisher);
    const [first] = (await published()).items;
    assert.deepEqual(contract.publicTip.parse(first), { ...draft, id, publishedAt:first.publishedAt });
    assert.equal((await detail()).publishedVersion, 5);

    await transition('revise', 5);
    const corrected = { ...draft, headline:'QA-1 revizuit' };
    await save(corrected, 6);
    await save(draft, 6, 409);
    await transition('submit', 7);
    assert.deepEqual((await published()).items, [first]);

    const { id: secondId } = await create({ ...draft, headline:'QA-2', universe:'velo', category:'maintenance' });
    await transition('submit', 1, 200, editor, secondId);
    await transition('publish', 2, 200, publisher, secondId);
    const latest = await published('?limit=1');
    assert.equal(latest.items[0].id, secondId);
    assert.equal(latest.hasMore, true);
    const older = await published('?limit=1&offset=1');
    assert.deepEqual(older.items, [first]);
    assert.equal(older.hasMore, false);

    await transition('publish', 8, 200, publisher);
    assert.deepEqual((await published()).items.map(tip => tip.id), [secondId,id]);
    assert.deepEqual((await published('?limit=1&offset=1')).items,
      [{ ...corrected, id, publishedAt:first.publishedAt }]);
    await transition('withdraw', 9, 403, editor);
    await transition('withdraw', 9, 200, publisher);
    assert.equal((await detail()).publication, 'archived');
    assert.deepEqual((await published()).items.map(tip => tip.id), [secondId]);
    const registry = await call('GET', staffPath + '?publication=archived&q=revizuit', 200, reader);
    assert.equal(registry.total, 1);
    assert.equal(registry.items[0].id, id);

    const snapshots = await connection.query('SELECT headline FROM adventure_daily_tip_publications WHERE tip_id=$1 ORDER BY version', [id]);
    assert.deepEqual(snapshots.rows.map(row => row.headline), [draft.headline,corrected.headline]);
    const audits = await connection.query('SELECT action FROM audit_events WHERE resource_id=$1', [id]);
    assert.equal(audits.rowCount, 10);
    assert.equal(audits.rows.filter(row => row.action === 'adventure.daily-tip.publish').length, 2);

    const { rows:[dates] } = await connection.query(`SELECT
      (now() AT TIME ZONE 'Europe/Bucharest')::date::text AS today,
      ((now() AT TIME ZONE 'Europe/Bucharest')::date + 1)::text AS tomorrow,
      ((now() AT TIME ZONE 'Europe/Bucharest')::date - 1)::text AS yesterday`);
    const schedule = (tipId, date, expectedVersion, status = 200, token = publisher) =>
      call('PATCH', staffPath + '/' + tipId + '/schedule', status, token, { date, expectedVersion });
    await schedule(secondId, dates.tomorrow, 3, 403, editor);
    await schedule(secondId, dates.yesterday, 3, 400);
    await schedule(secondId, dates.tomorrow, 3);
    assert.equal((await call('GET', staffPath + '/' + secondId, 200, reader)).publication, 'scheduled');
    assert.deepEqual((await published()).items, []);
    assert.deepEqual((await published('?scope=today')).items, []);
    await schedule(secondId, dates.today, 3, 409);

    const { id: todayId } = await create({ ...draft, headline:'QA azi' });
    await transition('submit', 1, 200, editor, todayId);
    await schedule(todayId, dates.tomorrow, 2, 409);
    const reviewed = await call('GET', staffPath + '/' + todayId, 200, reader);
    assert.equal(reviewed.workingState, 'review');
    assert.equal(reviewed.publishedVersion, null);
    await schedule(todayId, dates.today, 2);
    const [tipOfDay] = (await published('?limit=1&scope=today')).items;
    assert.equal(tipOfDay.id, todayId);
    assert.deepEqual((await published()).items.map(item => item.id), [todayId]);

    await schedule(secondId, dates.today, 4, 409);
    const { rows:[midnight] } = await connection.query(`
      SELECT $1::date::timestamp AT TIME ZONE 'Europe/Bucharest' AS instant`, [dates.today]);
    assert.equal(tipOfDay.publishedAt, midnight.instant.toISOString());
    // Put the approved slot on the previous day to exercise the archive and today's boundary.
    await connection.query('UPDATE adventure_daily_tips SET scheduled_for=$2 WHERE id=$1', [todayId,dates.yesterday]);
    assert.deepEqual((await published('?scope=today')).items, []);
    assert.deepEqual((await published()).items.map(item => item.id), [todayId]);
  } finally {
    try {
      await connection.query('ROLLBACK');
    } finally {
      database.pool = pool;
      connection.release();
      await app.close();
    }
  }
});
