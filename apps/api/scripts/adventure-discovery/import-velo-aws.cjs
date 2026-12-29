const { GetObjectCommand, PutObjectCommand } = require('@aws-sdk/client-s3');
const { createHash } = require('node:crypto');

const bucketPattern = /^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/;
const taskArnPattern = /^arn:aws(?:-[a-z-]+)?:ecs:([a-z0-9-]+):([0-9]{12}):task\/(?:[a-zA-Z0-9_-]+\/)?[a-f0-9]{32}$/;
const assetMime = 'image/webp';

class ImportTargetError extends Error {}

async function taskIdentity(env) {
  const uri = URL.parse(env.ECS_CONTAINER_METADATA_URI_V4 ?? '');
  if (!uri || uri.origin !== 'http://169.254.170.2' || uri.username || uri.password || uri.search || uri.hash
    || !/^\/v4\/[a-z0-9-]+$/i.test(uri.pathname)
    || !/^\/v2\/credentials\/[a-f0-9-]{36}$/i.test(env.AWS_CONTAINER_CREDENTIALS_RELATIVE_URI ?? '')
    || !/^[a-zA-Z0-9_-]{1,255}$/.test(env.ADVENTURE_IMPORT_TASK_FAMILY ?? '')) {
    throw new ImportTargetError('Importul AWS necesită un task ECS dedicat, cu metadate v4, IAM task role și ADVENTURE_IMPORT_TASK_FAMILY.');
  }
  const task = await fetch(new URL(uri.pathname + '/task', uri), {
    redirect: 'error', signal: AbortSignal.timeout(2000),
  }).then(response => response.ok ? response.json() : null).catch(() => null);
  const arn = typeof task?.TaskARN === 'string' && task.TaskARN.match(taskArnPattern);
  if (!arn || arn[1] !== env.AWS_REGION || task.Family !== env.ADVENTURE_IMPORT_TASK_FAMILY || task.ServiceName) {
    throw new ImportTargetError('Taskul ECS curent nu corespunde familiei și regiunii de import declarate.');
  }
  return { account: arn[2], family: task.Family };
}

async function awsTarget(env, apply) {
  const target = env.ADVENTURE_IMPORT_TARGET;
  const database = env.ADVENTURE_IMPORT_DATABASE;
  if (env.ENVIRONMENT !== 'production' || env.NODE_ENV !== 'production' || 'DATABASE_URL' in env
    || !env.DATABASE_SECRET_ID?.trim() || !env.DATABASE_SSL_CA_FILE?.trim()
    || !database || database !== env.DATABASE_NAME || !/^[-a-zA-Z0-9_]+$/.test(database)
    || !['production', 'staging'].includes(target) || (apply && target !== 'production')) {
    throw new ImportTargetError('Configurează ENVIRONMENT și NODE_ENV production, secretul RDS, certificatul TLS și ADVENTURE_IMPORT_DATABASE egal cu DATABASE_NAME. Folosește ADVENTURE_IMPORT_TARGET=production pentru aplicare sau staging pentru simulare.');
  }
  const bucket = env.AWS_S3_BUCKET;
  if (!/^[a-z]{2}(?:-[a-z0-9]+)+-[1-9]\d*$/.test(env.AWS_REGION ?? '') || !bucketPattern.test(bucket ?? '')) {
    throw new ImportTargetError('Configurează AWS_REGION și AWS_S3_BUCKET cu regiunea și bucketul media privat al platformei.');
  }
  if (Object.keys(env).some(key => env[key] && (key.startsWith('AWS_ENDPOINT_URL') || [
    'AWS_ACCESS_KEY_ID', 'AWS_SECRET_ACCESS_KEY', 'AWS_SESSION_TOKEN', 'AWS_PROFILE', 'AWS_DEFAULT_PROFILE',
    'AWS_SHARED_CREDENTIALS_FILE', 'AWS_CONFIG_FILE', 'AWS_WEB_IDENTITY_TOKEN_FILE', 'AWS_ROLE_ARN', 'AWS_CONTAINER_CREDENTIALS_FULL_URI',
  ].includes(key)))) {
    throw new ImportTargetError('Importul AWS folosește endpointurile AWS și identitatea rolului taskului ECS.');
  }
  const actorId = env.ADVENTURE_IMPORT_ACTOR_ID?.trim();
  if (!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(actorId ?? '')) {
    throw new ImportTargetError('Configurează ADVENTURE_IMPORT_ACTOR_ID cu UUID-ul administratorului activ care a aprobat importul.');
  }
  const {account,family} = await taskIdentity(env);
  const { storage } = require('../../dist/modules/catalogue/product-storage');
  const { databaseOptions } = require('../../dist/core/database-config');
  const client = storage();
  try {
    await client.config.credentials();
    const options = await databaseOptions(env);
    if (options.connectionString || options.database !== database || options.ssl?.rejectUnauthorized !== true) {
      throw new ImportTargetError('Configurația RDS nu corespunde bazei declarate și conexiunii TLS verificate.');
    }
    return { target, database, actorId, options, storage: { client, bucket, account }, family };
  } catch (error) {
    client.destroy();
    if (error instanceof ImportTargetError) throw error;
    throw new ImportTargetError('Nu am putut valida rolul ECS și setările de conectare RDS.');
  }
}

async function verifyDatabase(db, aws, apply) {
  const { rows: [identity] } = await db.query(`SELECT current_database() AS database, pg_is_in_recovery() AS replica,
    inet_server_addr() IS NOT NULL AND NOT (inet_server_addr() <<= inet '127.0.0.0/8'
      OR inet_server_addr() = inet '::1') AS remote,
    COALESCE((SELECT ssl FROM pg_stat_ssl WHERE pid=pg_backend_pid()),false) AS tls`);
  if (identity?.database !== aws.database || !identity.remote || !identity.tls || (apply && identity.replica)) {
    throw new ImportTargetError('Sesiunea PostgreSQL nu corespunde țintei RDS declarate, conexiunii TLS sau instanței inscriptibile.');
  }
}

async function verifyExistingObject(client, object, bytes, checksum) {
  const existing = await client.send(new GetObjectCommand(object), { abortSignal: AbortSignal.timeout(10000) });
  if (!existing.Body || existing.ContentLength !== bytes.length || existing.ContentType !== assetMime) {
    existing.Body?.destroy();
    return false;
  }
  const digest = createHash('sha256');
  for await (const chunk of existing.Body) digest.update(chunk);
  return digest.digest('base64') === checksum;
}

async function putAsset(storage, version, id, bytes) {
  const {client,bucket,account} = storage;
  const key = `adventure/velo-discovery/v${version}/${id}.webp`;
  const checksum = createHash('sha256').update(bytes).digest('base64');
  const object = { Bucket: bucket, Key: key, ExpectedBucketOwner: account };
  const input = { ...object, Body: bytes, ContentType: assetMime, IfNoneMatch: '*', ChecksumSHA256: checksum };
  const send = () => client.send(new PutObjectCommand(input), { abortSignal: AbortSignal.timeout(10000) });
  try {
    await send().catch(error => {
      if (error?.$metadata?.httpStatusCode !== 409) throw error;
      return send();
    });
  } catch (error) {
    const matches = error?.$metadata?.httpStatusCode === 412
      && await verifyExistingObject(client, object, bytes, checksum).catch(() => false);
    if (!matches) {
      throw new ImportTargetError('Imaginea nu a putut fi stocată în siguranță sau cheia conține alți octeți: ' + id);
    }
  }
  return { bucket, key, mime: assetMime };
}

module.exports = { awsTarget, verifyDatabase, putAsset, verifyExistingObject, ImportTargetError };
