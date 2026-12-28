const { readFile } = require('node:fs/promises');
const { resolve } = require('node:path');
const { z } = require('zod');
const { Database } = require('../../dist/core/database');
const {
  assertLocalDatabase, distinct, planMedia, repositoryMedia, selectImportActor, validateRepositoryMedia, writePlannedMedia,
} = require('./import-destination.cjs');

const schema = z.strictObject({
  version: z.literal(1),
  records: z.array(z.strictObject({
    id: z.uuid(),
    slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    baselineRevision: z.number().int().positive(),
    media: repositoryMedia.extend({ role:z.literal('hero') }),
  })).min(1).max(200),
});
const defaultManifest = resolve(__dirname,'destination-covers-v1.json');

async function validateCovers(path = defaultManifest) {
  const manifest = schema.parse(JSON.parse(await readFile(path,'utf8')));
  distinct(manifest.records.map(record => record.id),'UUID destinație');
  distinct(manifest.records.map(record => record.slug),'slug destinație');
  distinct(manifest.records.map(record => record.media.id),'UUID copertă');
  distinct(manifest.records.map(record => record.media.reference),'fișier copertă');
  distinct(manifest.records.map(record => record.media.provenance),'sursă copertă');
  for (const {media} of manifest.records) await validateRepositoryMedia(media);
  return manifest;
}

async function inspectCovers(connection,manifest,apply) {
  await connection.query(apply
    ? 'SET TRANSACTION ISOLATION LEVEL SERIALIZABLE'
    : 'SET TRANSACTION ISOLATION LEVEL SERIALIZABLE READ ONLY');
  const rows = async (sql,params = []) => (await connection.query(sql,params)).rows;
  const result = { mode:apply?'apply':'dry-run', version:manifest.version, add:[], unchanged:[], preserved:[], conflicts:[] };
  const plans = [];
  const records = [...manifest.records].sort((a,b) => a.id.localeCompare(b.id));
  for (const { id, slug, baselineRevision, media } of records) {
    const [current] = await rows(`SELECT c.slug,c.revision,c.publication,c.is_demo,
      (SELECT m.id FROM adventure_media m WHERE m.content_id=c.id AND m.role='hero' AND m.detached_at IS NULL) AS "coverId"
      FROM adventure_content c WHERE c.id=$1 AND c.kind='destination' ${apply?'FOR UPDATE OF c':''}`,[id]);
    if (!current || current.slug !== slug || current.is_demo || current.publication !== 'published') {
      result.conflicts.push({ slug, reason:'Identitate canonică publicată nerezolvată.' });
      continue;
    }
    if (current.coverId && current.coverId !== media.id) {
      result.preserved.push({ slug, reason:'Copertă existentă.' });
      continue;
    }
    // A detached or manually changed candidate retains its existing visibility and metadata.
    try {
      const assets = await planMedia(rows,{target:{id},media:[media]});
      if (!assets.length) {
        result.unchanged.push(slug);
      } else if (current.revision !== baselineRevision) {
        result.conflicts.push({ slug, reason:'Revizia a fost operată. Verifică propunerea pentru revizia actuală.' });
      } else {
        plans.push({ id, assets });
        result.add.push(slug);
      }
    } catch (error) {
      result.conflicts.push({ slug, reason:error.message });
    }
  }
  if (apply && result.conflicts.length) {
    throw new Error('Import blocat · ' + JSON.stringify(result.conflicts));
  }
  if (apply && plans.length) {
    const actor = await selectImportActor(rows);
    const database = { transaction: callback => callback(connection) };
    for (const {id,assets} of plans) await writePlannedMedia(database,actor,id,assets);
  }
  return result;
}

async function main([mode = '--dry-run', path = defaultManifest, ...unknown]) {
  if (!['--validate','--dry-run','--apply'].includes(mode) || unknown.length) {
    throw new Error('Folosește --validate, --dry-run sau --apply, urmat opțional de manifest.');
  }
  const manifest = await validateCovers(path);
  if (mode === '--validate') return { mode, version:manifest.version, covers:manifest.records.length };
  assertLocalDatabase();
  const database = await Database.create();
  try {
    const result = await database.transaction(connection => inspectCovers(connection,manifest,mode === '--apply'));
    if (result.conflicts.length) process.exitCode = 1;
    return result;
  } finally {
    await database.onApplicationShutdown();
  }
}

if (require.main === module) {
  main(process.argv.slice(2)).then(result => console.log(JSON.stringify(result,null,2))).catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = { inspectCovers, validateCovers };
