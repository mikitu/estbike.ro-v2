const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { randomBytes, randomUUID } = require('node:crypto');
const { join } = require('node:path');
const { test } = require('node:test');
const { Pool } = require('pg');
const { S3Client, CreateBucketCommand, DeleteBucketCommand, DeleteObjectsCommand, ListObjectsV2Command } = require('@aws-sdk/client-s3');
const sharp = require('sharp');
const { createApp } = require('../dist/app.module');
const { localServiceBookingEnabled } = require('../dist/modules/workshop/local-service-booking');
const { smtpReceiver } = require('./fixtures/smtp-receiver.cjs');

const servicePath = '/v1/public/workshop/service-requests';
const intakePath = '/v1/staff/workshop/intake';
const serviceUniverses = [
  ['moto', 'motocicletă'], ['velo', 'bicicletă'], ['atv-ssv', 'ATV'], ['snow', 'snowmobil'], ['marine', 'jet ski'],
];

test('CAPTCHA can be disabled only for an opted-in loopback development API and database', () => {
  const local = { ESTBIKE_LOCAL_SERVICE_BOOKING: 'true', ENVIRONMENT: 'development', NODE_ENV: 'development',
    HOST: '127.0.0.1', DATABASE_URL: 'postgresql://127.0.0.1:5432/km0_demo_local' };
  const original = Object.fromEntries(Object.keys(local).map(key => [key, process.env[key]]));
  try {
    Object.assign(process.env, local);
    assert.equal(localServiceBookingEnabled(), true);
    for (const overrides of [
      { ESTBIKE_LOCAL_SERVICE_BOOKING: 'false' }, { ENVIRONMENT: 'production' }, { NODE_ENV: 'production' },
      { HOST: '0.0.0.0' }, { DATABASE_URL: 'postgresql://db.example.test/km0_demo_local' },
      { DATABASE_URL: 'postgresql://127.0.0.1:5432/shared' },
    ]) {
      Object.assign(process.env, local, overrides);
      assert.equal(localServiceBookingEnabled(), false);
    }
  } finally {
    for (const [key, value] of Object.entries(original)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test('public service requests reach KM0 with canonical details, private files and a stable receipt', async t => {
  const connectionString = process.env.TEST_DATABASE_URL;
  const endpoint = process.env.TEST_SERVICE_S3_ENDPOINT;
  if (!endpoint) return t.skip('Set TEST_SERVICE_S3_ENDPOINT to the local EST BIKE S3 simulator');
  assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(new URL(endpoint).hostname));
  const url = new URL(connectionString);
  assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname));
  const schema = 'service_test_' + randomUUID().replaceAll('-', '');
  const bucket = 'estbike-' + schema.replaceAll('_', '-');
  const admin = new Pool({ connectionString });
  url.searchParams.set('options', '-c search_path=' + schema);
  const pool = new Pool({ connectionString: url.href });
  const messages = [];
  const smtp = smtpReceiver(messages);
  const s3 = new S3Client({ endpoint, forcePathStyle: true, region: 'eu-central-1', credentials: { accessKeyId: 'test', secretAccessKey: 'test' } });
  let app;
  let createdBucket = false;
  const fetchHttp = global.fetch;
  const testCaptcha = new Map();
  t.after(async () => {
    global.fetch = fetchHttp;
    try {
      await app?.close();
      if (createdBucket) {
        const { Contents } = await s3.send(new ListObjectsV2Command({ Bucket: bucket }));
        if (Contents?.length) await s3.send(new DeleteObjectsCommand({ Bucket: bucket, Delete: { Objects: Contents.map(({ Key }) => ({ Key })) } }));
        await s3.send(new DeleteBucketCommand({ Bucket: bucket }));
      }
    } finally {
      smtp.close();
      s3.destroy();
      await pool.end();
      await admin.query('DROP SCHEMA IF EXISTS ' + schema + ' CASCADE');
      await admin.end();
    }
  });

  await admin.query('CREATE SCHEMA ' + schema);
  await s3.send(new CreateBucketCommand({ Bucket: bucket, CreateBucketConfiguration: { LocationConstraint: 'eu-central-1' } }));
  createdBucket = true;
  await new Promise(resolve => smtp.listen(0, '127.0.0.1', resolve));
  const secret = randomBytes(32).toString('hex');
  Object.assign(process.env, {
    DATABASE_URL: url.href, ENVIRONMENT: 'development', NODE_ENV: 'test', LOG_LEVEL: 'silent',
    BNR_IMPORT_ENABLED: 'false', DEV_STAFF_SESSIONS_ENABLED: 'true', KM0_EMAIL_LOGIN_ENABLED: 'false',
    AWS_ENDPOINT_URL: endpoint, AWS_S3_BUCKET: bucket, AWS_REGION: 'eu-central-1', AWS_ACCESS_KEY_ID: 'test', AWS_SECRET_ACCESS_KEY: 'test',
    ESTBIKE_WEB_AUTH_SECRET: secret, ESTBIKE_WEB_SMTP_HOST: '127.0.0.1', ESTBIKE_WEB_SMTP_PORT: String(smtp.address().port),
    ESTBIKE_WEB_SMTP_FROM: 'service@example.test', RECAPTCHA_SECRET_KEY: 'local-test-secret',
    RECAPTCHA_EXPECTED_HOSTNAMES: '127.0.0.1', RECAPTCHA_SCORE_THRESHOLD: '0.5',
  });
  const cli = (...args) => execFileSync(process.execPath, args, { cwd: join(__dirname, '..'), encoding: 'utf8' }).trim();
  cli('dist/migrate.js');
  cli('dist/migrate.js');
  const operator = cli('dist/dev-session.js', 'service@example.test', 'operator');
  const viewer = cli('dist/dev-session.js', 'viewer@example.test', 'viewer');

  global.fetch = async (input, init) => {
    if (input !== 'https://www.google.com/recaptcha/api/siteverify') return fetchHttp(input, init);
    assert.equal(init.method, 'POST');
    assert.equal(init.body.get('secret'), 'local-test-secret');
    const token = init.body.get('response');
    const result = testCaptcha.get(token);
    testCaptcha.delete(token);
    return Response.json(result ?? { success: false });
  };
  function token(overrides = {}) {
    const value = randomUUID();
    testCaptcha.set(value, { success: true, score: 0.9, action: 'service_request_submit', hostname: '127.0.0.1',
      challenge_ts: new Date().toISOString(), ...overrides });
    return value;
  }

  const location = randomUUID();
  const inactive = randomUUID();
  const manufacturer = randomUUID();
  await pool.query(`INSERT INTO business_locations (id,slug,name,capabilities,active) VALUES
    ($1,'test-workshop','Atelier de test','["workshop"]',true),($2,'test-closed','Atelier închis','["workshop"]',false)`, [location, inactive]);
  await pool.query(`INSERT INTO manufacturers (id,slug,name,published_at) VALUES ($1,'test-maker','Producător test',now())`, [manufacturer]);
  const entries = new Map();
  for (const [universe] of serviceUniverses) {
    const id = randomUUID(), variant = randomUUID();
    entries.set(universe, { id, variant });
    await pool.query(`INSERT INTO vehicles (id,manufacturer_id,slug,model,universe,published_at)
      VALUES($1,$2,$3,$4,$5,now())`, [id, manufacturer, universe, 'Model ' + universe, universe]);
    await pool.query(`INSERT INTO vehicle_variants(id,vehicle_id,code,label,model_year,specifications,publication_state)
      VALUES($1,$2,'config','Configurație test',2024,'{}','published'),($3,$2,'private','Configurație privată',2025,'{}','draft')`,
    [variant, id, randomUUID()]);
  }

  app = await createApp();
  app.useLogger(false);
  await app.listen(0, '127.0.0.1');
  const base = await app.getUrl();
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const alternative = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
  const read = (path, credential) => fetch(base + path, { headers: credential ? { authorization: 'Bearer ' + credential } : {} });
  const signIn = async (path, body) => {
    const reply = await fetch(base + '/v1/account/email/' + path, { method: 'POST',
      headers: { 'content-type': 'application/json', 'x-estbike-auth-key': secret }, body: JSON.stringify(body) });
    assert.ok(reply.ok);
    return reply.json();
  };
  const { challengeId } = await signIn('start', { email: 'rider@example.test' });
  const code = messages.at(-1).match(/(?:^|\r\n)([0-9]{6})\r\n/)?.[1];
  const { token: customer } = await signIn('verify', { challengeId, code });
  const profile = await (await read('/v1/account/me', customer)).json();

  const request = (universe, vehicle, overrides = {}) => ({
    universe, vehicle, categoryId: 'intretinere', description: 'Verificare de test', notes: 'Notă de test',
    workshopLocationId: location, preferredDate: tomorrow, alternativeDate: alternative, flexibleDate: true,
    contact: { name: 'Client test', phone: '07000000' + String(serviceUniverses.findIndex(([id]) => id === universe)).padStart(2, '0') },
    ...overrides,
  });
  async function submit(payload, options = {}) {
    const form = new FormData();
    form.set('payload', JSON.stringify({ ...payload, captchaToken: options.captcha ?? token() }));
    for (const file of options.files ?? []) form.append('attachments', file);
    const response = await fetch(base + servicePath, { method: 'POST', body: form,
      headers: { 'idempotency-key': options.key ?? randomUUID(), ...(options.credential && { authorization: 'Bearer ' + options.credential }) } });
    const data = await response.json();
    assert.equal(response.status, options.status ?? 201, JSON.stringify(data));
    return data;
  }

  assert.deepEqual(await (await read(servicePath + '/locations')).json(), [{ id: location, name: 'Atelier de test', address: null }]);
  const png = await sharp({ create: { width: 3, height: 3, channels: 3, background: 'red' } }).png().toBuffer();
  const file = new File([png], 'fotografie-șasiu.png', { type: 'image/png' });
  const allReferences = new Set();
  for (const [universe, type] of serviceUniverses) {
    const visible = await (await read(servicePath + '/catalogue?universe=' + universe)).json();
    assert.equal(visible.length, 1);
    const [entry] = visible;
    const canonical = entries.get(universe);
    assert.equal(entry.id, canonical.variant);
    const input = request(universe, { method: 'catalogue', type, variantId: entry.id });
    const key = randomUUID();
    const upload = universe === 'snow' ? { files: [file], credential: customer } : {};
    const [first, replay] = await Promise.all([submit(input, { ...upload, key }), submit(input, { ...upload, key })]);
    assert.deepEqual(replay, first);
    assert.match(first.reference, /^SR-\d{6,}$/);
    assert.equal(first.status, 'awaiting_confirmation');
    allReferences.add(first.reference);

    const found = await (await read(intakePath + '?source=website&q=' + first.reference, operator)).json();
    assert.equal(found.items.length, 1);
    assert.equal(found.items[0].state, 'new');
    assert.equal(found.items[0].appointmentReference, null);
    assert.equal(found.items[0].scheduledAt, null);
    const detail = await (await read(intakePath + '/' + first.id, operator)).json();
    assert.deepEqual([detail.configuration, detail.preferredDate, detail.alternativeDate, detail.flexibleDate],
      ['Configurație test', tomorrow, alternative, true]);
    const { rows: [stored] } = await pool.query(`SELECT s.catalogue_vehicle_id,s.catalogue_variant_id,s.website_account_id,
      r.status,s.confirmed_date,h.to_status,p.appointment_id FROM service_requests s JOIN requests r ON r.id=s.request_id
      JOIN request_status_history h ON h.request_id=r.id AND h.version=1
      LEFT JOIN workshop_appointment_plans p ON p.appointment_id=r.id WHERE r.id=$1`, [first.id]);
    assert.deepEqual(stored, { catalogue_vehicle_id: canonical.id, catalogue_variant_id: canonical.variant,
      website_account_id: upload.credential ? profile.id : null, status: 'awaiting_confirmation',
      confirmed_date: null, to_status: 'awaiting_confirmation', appointment_id: null });
    if (upload.files) {
      assert.equal(detail.attachments[0].filename, file.name);
      const path = intakePath + '/' + first.id + '/attachments/' + detail.attachments[0].id;
      assert.equal((await read(path)).status, 401);
      assert.equal((await read(path, customer)).status, 401);
      assert.equal((await read(path, viewer)).status, 403);
      const download = await read(path, operator);
      assert.equal(download.status, 200);
      assert.match(download.headers.get('content-disposition'), /^attachment/);
      assert.deepEqual(Buffer.from(await download.arrayBuffer()), png);
      const { rows: [object] } = await pool.query('SELECT bucket,object_key FROM service_request_attachments WHERE id=$1', [detail.attachments[0].id]);
      assert.equal(object.bucket, bucket);
      const listing = await s3.send(new ListObjectsV2Command({ Bucket: bucket, Prefix: object.object_key }));
      assert.equal(listing.Contents[0].Size, png.length);
    }
    const manual = await submit(request(universe, { method: 'manual', type, manufacturer: 'Marcă din afara catalogului',
      model: 'Model test', year: '2022', version: 'Versiune manuală' }, { contact: { name: 'Client manual', phone: '0712345678' } }));
    allReferences.add(manual.reference);
  }
  assert.equal(allReferences.size, 10);
  await t.test('production rejects legacy public service submission without CAPTCHA', async () => {
    const legacy = { vehicle: { type: 'motocicletă', manufacturer: 'Manual', model: 'Test' }, categoryId: 'intretinere',
      description: 'Cerere veche', preferredDate: tomorrow, contact: { name: 'Client test', phone: '0700000000' } };
    process.env.ENVIRONMENT = 'production';
    try {
      for (const [path, payload] of [
        ['/v1/requests', { kind: 'appointment', ...legacy }],
        ['/v1/public/workshop/appointment-requests', legacy],
      ]) {
        const response = await fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json' },
          body: JSON.stringify(payload) });
        assert.equal(response.status, 410);
      }
    } finally { process.env.ENVIRONMENT = 'development'; }
  });

  await t.test('an opted-in request receives one email copy and relay failure preserves the receipt', async () => {
    const vehicle = { method: 'manual', type: 'motocicletă', manufacturer: 'Marcă test', model: 'Model test' };
    const contact = { name: 'Client copie', phone: '0734567890', email: 'copy@example.test' };
    const optedIn = request('moto', vehicle, { contact, sendCopy: true });
    const key = randomUUID();
    const before = messages.length;
    await submit({ ...optedIn, contact: { ...contact, email: undefined } }, { status: 400 });
    const noCopy = await submit({ ...optedIn, sendCopy: false });
    assert.equal(noCopy.copyStatus, undefined);
    assert.equal(messages.length, before);
    const concurrent = await Promise.all([submit(optedIn, { key }), submit(optedIn, { key })]);
    assert.equal(concurrent[0].reference, concurrent[1].reference);
    const delivered = await submit(optedIn, { key });
    assert.equal(delivered.copyStatus, 'sent');
    assert.equal(messages.length, before + 1);
    const message = messages.at(-1);
    assert.match(message, /To: copy@example.test/);
    assert.match(message, /^Subject: /m);
    assert.ok(message.includes(delivered.reference));
    assert.ok(message.includes('Atelier de test'));
    assert.match(message, /Data preferat/);
    await submit({ ...optedIn, sendCopy: false }, { key, status: 409 });

    const host = process.env.ESTBIKE_WEB_SMTP_HOST;
    delete process.env.ESTBIKE_WEB_SMTP_HOST;
    try {
      const failed = await submit({ ...optedIn, contact: { ...contact, email: 'relay-failure@example.test' } });
      assert.equal(failed.copyStatus, 'failed');
      const { rows: [persisted] } = await pool.query(
        'SELECT r.status,s.request_copy_status FROM requests r JOIN service_requests s ON s.request_id=r.id WHERE r.id=$1',
        [failed.id],
      );
      assert.deepEqual(persisted, { status: 'awaiting_confirmation', request_copy_status: 'failed' });
      assert.equal(messages.length, before + 1);
    } finally {
      process.env.ESTBIKE_WEB_SMTP_HOST = host;
    }
  });

  await t.test('a KM0 editor can manage the public location without changing its identifier', async () => {
    async function patch(payload, credential, status) {
      const response = await fetch(base + '/v1/staff/locations/' + location, {
        method: 'PATCH', headers: { authorization: 'Bearer ' + credential, 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      });
      assert.equal(response.status, status);
      return response.json();
    }
    const path = '/v1/staff/locations/' + location;
    const original = await (await read(path, operator)).json();
    const changes = { name: 'Atelier Brebu test', address: 'Strada de test nr. 10', capabilities: ['workshop', 'warehouse'],
      active: true, serviceBookingEnabled: false, revision: original.revision };
    await patch(changes, viewer, 403);
    const hidden = await patch(changes, operator, 200);
    assert.equal(hidden.slug, original.slug);
    assert.equal(hidden.id, original.id);
    assert.equal(hidden.address, changes.address);
    assert.deepEqual(await (await read(servicePath + '/locations')).json(), []);
    await patch(changes, operator, 409);
    const inactive = await patch({ ...changes, active: false, serviceBookingEnabled: true, revision: hidden.revision }, operator, 200);
    const search = '/v1/staff/locations?q=Brebu&limit=1&offset=0';
    assert.deepEqual((await (await read(search, operator)).json()).items, []);
    assert.equal((await read(search + '&includeInactive=1', viewer)).status, 403);
    const inclusive = await (await read(search + '&includeInactive=1', operator)).json();
    assert.equal(inclusive.items[0].id, location);
    assert.equal(inclusive.items[0].active, false);
    await patch({ ...changes, serviceBookingEnabled: true, revision: inactive.revision }, operator, 200);
    assert.deepEqual(await (await read(servicePath + '/locations')).json(), [{ id: location, name: changes.name, address: changes.address }]);
    const { rows: [event] } = await pool.query(`SELECT count(*)::int AS count FROM audit_events WHERE resource_id=$1 AND action='locations.update'`, [location]);
    assert.equal(event.count, 3);
  });

  const input = request('moto', { method: 'manual', type: 'motocicletă', manufacturer: 'Manual', model: 'Test' },
    { contact: { name: 'Client test', phone: '0723456789' } });
  for (const overrides of [{ action: 'other' }, { hostname: 'other.example.test' }, { score: 0.2 },
    { challenge_ts: new Date(Date.now() - 180000).toISOString() }, { success: false }]) {
    await submit(input, { captcha: token(overrides), status: 403 });
  }
  const failedKey = randomUUID();
  await submit(input, { key: failedKey, captcha: 'invalid', status: 403 });
  await submit(input, { key: failedKey, files: [new File(['not a png'], 'fake.png', { type: 'image/png' })], status: 400 });
  await submit({ ...input, workshopLocationId: inactive }, { status: 400 });
  const recovered = await submit(input, { key: failedKey });
  assert.match(recovered.reference, /^SR-/);
  await submit({ ...input, notes: 'Changed' }, { key: failedKey, status: 409 });
  await submit(input, { status: 429 });
  const tooMany = Array.from({ length: 6 }, (_, index) => new File([png], index + '.png', { type: 'image/png' }));
  await submit(input, { files: tooMany, status: 400 });
  const tooLarge = new File([Buffer.alloc(10 * 1024 * 1024 + 1)], 'large.png', { type: 'image/png' });
  await submit(input, { files: [tooLarge], status: 413 });
  await submit({ ...input, contact: { ...input.contact, phone: '0710000000' },
    vehicle: { method: 'catalogue', type: 'motocicletă', variantId: randomUUID() } }, { status: 400 });
});
