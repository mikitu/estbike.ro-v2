const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { createHmac, randomBytes, randomUUID } = require('node:crypto');
const { createServer } = require('node:net');
const { join } = require('node:path');
const { setTimeout: wait } = require('node:timers/promises');
const { test } = require('node:test');
const { Pool } = require('pg');
const { createApp } = require('../dist/app.module');

function smtpReceiver(messages) {
  return createServer(socket => {
    let buffer = '';
    let message;
    socket.write('220 localhost test SMTP\r\n');
    socket.on('data', chunk => {
      buffer += chunk.toString();
      let newline;
      while ((newline = buffer.indexOf('\r\n')) >= 0) {
        const line = buffer.slice(0, newline);
        buffer = buffer.slice(newline + 2);
        if (message) {
          if (line !== '.') message.push(line);
          else {
            messages.push(message.join('\r\n').replace(/=\r\n/g, ''));
            message = undefined;
            socket.write('250 Queued\r\n');
          }
        } else if (line === 'DATA') {
          message = [];
          socket.write('354 End with dot\r\n');
        } else if (line === 'QUIT') socket.end('221 Bye\r\n');
        else socket.write('250 OK\r\n');
      }
    });
  });
}

test('KM0 email code verifies an explicitly provisioned administrator and issues a revocable session', async t => {
  const connectionString = process.env.TEST_DATABASE_URL;
  assert.ok(connectionString, 'Set TEST_DATABASE_URL for the isolated PostgreSQL test schema');
  const database = new URL(connectionString);
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(database.hostname));
  const schema = 'test_staff_email_' + randomUUID().replaceAll('-', '');
  const pool = new Pool({ connectionString });
  database.searchParams.set('options', '-c search_path=' + schema);
  const loginMessages = [];
  const smtp = smtpReceiver(loginMessages);
  await new Promise(resolve => smtp.listen(0, '127.0.0.1', resolve));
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
  const bridge = randomBytes(32).toString('hex');
  Object.assign(process.env, {
    DATABASE_URL: database.href, ENVIRONMENT: 'development', NODE_ENV: 'test', LOG_LEVEL: 'silent',
    DEV_STAFF_SESSIONS_ENABLED: 'true', KM0_EMAIL_LOGIN_ENABLED: 'true', KM0_ORIGIN: 'http://127.0.0.1:3013',
    KM0_AUTH_BRIDGE_SECRET: bridge, KM0_SMTP_HOST: '127.0.0.1', KM0_SMTP_PORT: smtp.address().port.toString(),
    KM0_SMTP_FROM: 'km0@example.test', BNR_IMPORT_ENABLED: 'false',
  });
  const cli = (script, ...args) => execFileSync(process.execPath, [script, ...args], { cwd: join(__dirname, '..'), encoding: 'utf8' }).trim();
  cli('dist/migrate.js');
  cli('dist/migrate.js');
  cli('dist/staff-admin.js', 'enable', 'admin@example.test', 'Test administrator');
  cli('dist/dev-session.js', 'viewer@example.test', 'viewer');
  app = await createApp();
  app.useLogger(false);
  await app.listen(0, '127.0.0.1');
  const base = await app.getUrl();
  const post = (route, payload, credential = bridge) => fetch(base + '/v1/staff/session/email/' + route, {
    method: 'POST', body: JSON.stringify(payload), headers: { 'Content-Type': 'application/json', 'X-KM0-Auth-Key': credential },
  });
  const staff = (route, token, method = 'GET') => fetch(base + '/v1/staff/' + route, { method, headers: { Authorization: 'Bearer ' + token } });
  const admin = 'admin@example.test';
  const key = (purpose, code = '') => createHmac('sha256', bridge).update(JSON.stringify([purpose, admin, code])).digest('hex');
  const request = email => post('start', { email });
  const verify = (code, email = admin) => post('verify', { email, code });
  const expireRate = bucket => pool.query(`UPDATE ${schema}.staff_email_login_limits SET expires_at=now() WHERE key=$1`, [key(bucket)]);
  async function issuedCode(total) {
    for (let remaining = 160; loginMessages.length < total && remaining > 0; remaining--) await wait(25);
    const message = loginMessages.at(-1);
    const code = message?.match(/(?:^|\r\n)(\d{6})\r\n/);
    assert.ok(code && loginMessages.length === total);
    assert.doesNotMatch(message, /https?:\/\//);
    return code[1];
  }

  assert.equal((await post('start', { email: 'admin@example.test' }, 'bad')).status, 401);
  for (const email of [' Admin@Example.Test ', 'admin@example.test', 'viewer@example.test', 'missing@example.test']) {
    const result = await request(email);
    assert.equal(result.status, 202);
    assert.deepEqual(await result.json(), { accepted: true });
  }
  const challenge = await issuedCode(1);
  assert.match(loginMessages[0], /To: admin@example.test/);
  const { rows: [stored] } = await pool.query(`SELECT token_hash, expires_at FROM ${schema}.staff_email_challenges`);
  assert.equal(stored.token_hash, key('code', challenge));
  assert.ok(Math.abs(stored.expires_at.getTime() - Date.now() - 15 * 60000) < 10000);
  assert.equal((await post('verify', { token: 'kl_' + 'x'.repeat(43) })).status, 400);
  assert.equal((await verify(challenge, 'viewer@example.test')).status, 401);
  const attempts = await Promise.all(Array.from({ length: 4 }, () => verify(challenge)));
  assert.deepEqual(attempts.map(result => result.status).sort(), [200, 401, 401, 401]);
  const { token, expiresAt } = await attempts.find(result => result.ok).json();
  assert.ok(Math.abs(Date.parse(expiresAt) - Date.now() - 86400000) < 10000);
  const account = await (await staff('me', token)).json();
  assert.deepEqual(account.roles, ['admin']);
  assert.ok(account.permissions.includes('catalogue.bulk'));
  assert.equal((await staff('session/local-login', token, 'POST')).status, 401);
  assert.equal((await staff('session/logout', token, 'POST')).status, 204);
  assert.equal((await staff('me', token)).status, 401);

  await pool.query(`DELETE FROM ${schema}.staff_email_login_limits`);
  assert.equal((await request('admin@example.test')).status, 202);
  const expired = await issuedCode(2);
  await pool.query(`UPDATE ${schema}.staff_email_challenges SET expires_at=now()-interval '1 minute' WHERE token_hash=$1`, [key('code', expired)]);
  assert.equal((await verify(expired)).status, 401);
  await pool.query(`DELETE FROM ${schema}.staff_email_login_limits`);
  assert.equal((await request('admin@example.test')).status, 202);
  const replaced = await issuedCode(3);
  const wrong = code => code === '000000' ? '111111' : '000000';
  for (let index = 0; index < 4; index++) assert.equal((await verify(wrong(replaced))).status, 401);
  await expireRate('request');
  assert.equal((await request(admin)).status, 202);
  const replacement = await issuedCode(4);
  assert.notEqual(replaced, replacement);
  assert.equal((await verify(replaced)).status, 401);
  assert.equal((await verify(replacement)).status, 401);
  await expireRate('verification');
  assert.equal((await verify(replaced)).status, 401);
  const last = await verify(replacement);
  assert.equal(last.status, 200);
  const session = await last.json();
  cli('dist/staff-admin.js', 'disable', 'admin@example.test');
  assert.equal((await staff('me', session.token)).status, 401);
  const audit = await pool.query(`SELECT action FROM ${schema}.audit_events ORDER BY recorded_at`);
  assert.ok(audit.rows.some(row => row.action === 'identity.email_login'));
  assert.ok(audit.rows.some(row => row.action === 'identity.admin_disabled_via_cli'));
});
