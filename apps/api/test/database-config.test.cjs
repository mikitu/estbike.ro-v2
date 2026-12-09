const assert = require('node:assert/strict');
const { test } = require('node:test');
const { databaseOptions } = require('../dist/core/database-config');

const localUrl = 'postgresql://local:example@localhost:5432/estbike';
const secretId = 'estbike/test/database';

test('development and test use the PostgreSQL URL without calling AWS', async () => {
  for (const ENVIRONMENT of ['development', 'test']) {
    const options = await databaseOptions({ ENVIRONMENT, DATABASE_URL: localUrl, DATABASE_SECRET_ID: secretId },
      () => assert.fail('Secrets Manager must not be called'));
    assert.deepEqual(options, { connectionString: localUrl });
  }
  await assert.rejects(databaseOptions({ ENVIRONMENT: 'prodution', DATABASE_URL: localUrl }), /ENVIRONMENT must be/);
});

test('production takes credentials from Secrets Manager and verifies TLS', async () => {
  const options = await databaseOptions({ ENVIRONMENT: 'production', DATABASE_SECRET_ID: secretId, DATABASE_URL: localUrl }, async id => {
    assert.equal(id, secretId);
    return JSON.stringify({
      engine: 'postgres', host: 'db.example.test', port: 5433, dbname: 'estbike',
      username: 'operator', password: 'example@special:p%ass',
    });
  });
  assert.deepEqual(options, {
    host: 'db.example.test', port: 5433, database: 'estbike',
    user: 'operator', password: 'example@special:p%ass', ssl: { rejectUnauthorized: true },
  });
});

test('production supports an RDS-managed secret with only username and password', async () => {
  const options = await databaseOptions({
    ENVIRONMENT: 'production', DATABASE_SECRET_ID: secretId, DATABASE_HOST: 'db.example.test', DATABASE_NAME: 'estbike',
  }, async () => '{"username":"operator","password":"example"}');
  assert.equal(options.port, 5432);
  assert.equal(options.database, 'estbike');
});

test('production fails closed and reports invalid secrets without disclosing contents', async () => {
  await assert.rejects(databaseOptions({ ENVIRONMENT: 'production', DATABASE_URL: localUrl }), /DATABASE_SECRET_ID/);
  const env = { ENVIRONMENT: 'production', DATABASE_SECRET_ID: secretId, DATABASE_URL: localUrl };
  await assert.rejects(databaseOptions(env, async () => { throw new Error('sensitive contents'); }), {
    message: 'Could not read the database secret from AWS Secrets Manager.',
  });
  await assert.rejects(databaseOptions(env, async () => 'sensitive contents'), /JSON SecretString/);
  await assert.rejects(databaseOptions(env, async () => '{"username":"operator","password":"example"}'), /Provide a PostgreSQL host/);
});
