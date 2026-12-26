const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { randomBytes, randomUUID } = require('node:crypto');
const { join } = require('node:path');
const { test } = require('node:test');
const { Pool } = require('pg');
const { createApp } = require('../dist/app.module');
const { smtpReceiver } = require('./fixtures/smtp-receiver.cjs');

test('website email sign-in and saved lists are scoped to a verified website account', async t => {
  const connectionString = process.env.TEST_DATABASE_URL;
  assert.ok(connectionString, 'Set TEST_DATABASE_URL for the isolated PostgreSQL test schema');
  const database = new URL(connectionString);
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(database.hostname));
  const schema = 'test_website_account_' + randomUUID().replaceAll('-', '');
  const pool = new Pool({ connectionString });
  database.searchParams.set('options', '-c search_path=' + schema);
  const messages = [];
  const smtp = smtpReceiver(messages);
  let app;
  t.after(async () => {
    try { await app?.close(); }
    finally {
      smtp.close();
      await pool.query('DROP SCHEMA IF EXISTS ' + schema + ' CASCADE');
      await pool.end();
    }
  });
  await pool.query('CREATE SCHEMA ' + schema);
  await new Promise(resolve => smtp.listen(0, '127.0.0.1', resolve));
  const secret = randomBytes(32).toString('hex');
  Object.assign(process.env, {
    DATABASE_URL: database.href, ENVIRONMENT: 'development', NODE_ENV: 'test', LOG_LEVEL: 'silent',
    ESTBIKE_WEB_AUTH_SECRET: secret, ESTBIKE_WEB_SMTP_HOST: '127.0.0.1',
    ESTBIKE_WEB_SMTP_PORT: String(smtp.address().port), ESTBIKE_WEB_SMTP_FROM: 'cont@example.test',
    KM0_EMAIL_LOGIN_ENABLED: 'false', BNR_IMPORT_ENABLED: 'false',
  });
  execFileSync(process.execPath, ['dist/migrate.js'], { cwd: join(__dirname, '..') });
  app = await createApp();
  app.useLogger(false);
  await app.listen(0, '127.0.0.1');
  const base = await app.getUrl();

  const post = (path, payload, key = secret) => fetch(base + '/v1/account/email/' + path, {
    method: 'POST', headers: { 'x-estbike-auth-key': key, 'content-type': 'application/json' }, body: JSON.stringify(payload),
  });
  const verify = (challengeId, code) => post('verify', { challengeId, code });
  const authenticate = (path, token, method = 'GET') => fetch(base + path, {
    method, headers: { authorization: 'Bearer ' + token },
  });
  async function issue(email) {
    const response = await post('start', { email });
    assert.equal(response.status, 202);
    const { challengeId } = await response.json();
    const code = messages.at(-1)?.match(/(?:^|\r\n)([0-9]{6})\r\n/)?.[1];
    assert.ok(code, 'SMTP receives the code');
    return { challengeId, code };
  }

  assert.equal((await post('start', { email: 'rider@example.test' }, 'invalid')).status, 401);
  const { challengeId, code } = await issue(' Rider@Example.test ');
  assert.equal((await post('start', { email: 'rider@example.test' })).status, 429);

  const results = await Promise.all([verify(challengeId, code), verify(challengeId, code)]);
  assert.deepEqual(results.map(result => result.status).sort(), [200, 401]);
  const { token } = await results.find(result => result.ok).json();
  const account = await (await authenticate('/v1/account/me', token)).json();
  assert.equal(account.email, 'rider@example.test');
  assert.equal((await authenticate('/v1/staff/me', token)).status, 401);
  assert.equal((await authenticate('/v1/account/logout', token, 'POST')).status, 204);
  assert.equal((await authenticate('/v1/account/me', token)).status, 401);

  await pool.query(`UPDATE ${schema}.website_email_limits SET expires_at = NOW()`);
  const next = await issue('rider@example.test');
  const nextSession = await (await verify(next.challengeId, next.code)).json();
  const sameAccount = await (await authenticate('/v1/account/me', nextSession.token)).json();
  assert.deepEqual(sameAccount, account);

  const savedPath = '/v1/account/saved';
  const saved = session => authenticate(savedPath, session);
  const update = (session, owner, changes, changeId = randomUUID()) => fetch(base + savedPath, {
    method: 'POST', headers: { authorization: 'Bearer ' + session, 'content-type': 'application/json' },
    body: JSON.stringify({ accountId: owner, changeId, changes }),
  });
  const vehicle = { id: randomUUID(), type: 'motocicletă', manufacturer: 'Honda', model: 'Transalp' };
  const kit = {
    id: randomUUID(), name: 'Kit de drum lung', updatedAt: new Date().toISOString(), total: 200000,
    config: {
      version: 1, universe: 'moto', activity: 'adventure', season: 'vara', experience: 'intermediar',
      budget: 300000, mode: 'target', level: 'balanced', sizes: {}, owned: [], enabled: [], omitted: [],
      excluded: [], choices: {}, vehicleId: vehicle.id,
    },
  };
  await pool.query(`UPDATE ${schema}.website_email_limits SET expires_at = NOW()`);
  const phone = await issue('rider@example.test');
  const { token: phoneToken } = await (await verify(phone.challengeId, phone.code)).json();
  const another = await issue('another@example.test');
  const { token: anotherToken } = await (await verify(another.challengeId, another.code)).json();
  const { id: anotherId } = await (await authenticate('/v1/account/me', anotherToken)).json();

  const changes = [{ kind: 'vehicle', item: vehicle }, { kind: 'kit', item: kit }];
  const changeId = randomUUID();
  const updates = await Promise.all([
    update(nextSession.token, account.id, changes, changeId),
    update(phoneToken, account.id, [{ kind: 'favorite', id: 'vehicle:honda-transalp', saved: true }]),
  ]);
  assert.ok(updates.every(result => result.ok));
  assert.deepEqual(await (await saved(phoneToken)).json(), {
    accountId: account.id, vehicles: [vehicle], kits: [kit], favorites: ['vehicle:honda-transalp'],
  });
  assert.deepEqual(await (await saved(anotherToken)).json(), { accountId: anotherId, vehicles: [], kits: [], favorites: [] });
  assert.equal((await update(anotherToken, account.id, [{ kind: 'removeVehicle', id: vehicle.id }])).status, 401);
  assert.equal((await update(token, account.id, changes)).status, 401);
  assert.equal((await update(phoneToken, account.id, [{ kind: 'vehicle', item: { ...vehicle, VIN: 'not stored' } }])).status, 400);

  const edit = { ...vehicle, model: 'Transalp XL750' };
  assert.equal((await update(phoneToken, account.id, [{ kind: 'vehicle', item: edit }])).status, 200);
  assert.equal((await update(nextSession.token, account.id, [{ kind: 'vehicle', item: vehicle, keepExisting: true }])).status, 200);
  assert.deepEqual((await (await saved(nextSession.token)).json()).vehicles, [edit]);
  assert.equal((await update(phoneToken, account.id, [{ kind: 'removeKit', id: kit.id }, { kind: 'removeVehicle', id: vehicle.id }])).status, 200);
  assert.equal((await update(nextSession.token, account.id, changes, changeId)).status, 200);
  assert.deepEqual(await (await saved(nextSession.token)).json(), {
    accountId: account.id, vehicles: [], kits: [], favorites: ['vehicle:honda-transalp'],
  });

  const expired = await issue('expired@example.test');
  await pool.query(`UPDATE ${schema}.website_email_challenges SET expires_at = NOW() WHERE id = $1`, [expired.challengeId]);
  assert.equal((await verify(expired.challengeId, expired.code)).status, 401);

  const limited = await issue('limited@example.test');
  const wrongCode = limited.code === '000000' ? '111111' : '000000';
  for (let attempt = 0; attempt < 5; attempt++) {
    assert.equal((await verify(limited.challengeId, wrongCode)).status, 401);
  }
  assert.equal((await verify(limited.challengeId, limited.code)).status, 401);
  assert.equal((await pool.query(`SELECT COUNT(*) FROM ${schema}.website_accounts`)).rows[0].count, '2');
});
