const { readFile } = require('node:fs/promises');
const { resolve } = require('node:path');
const { isDeepStrictEqual } = require('node:util');
const sharp = require('sharp');
const { z } = require('zod');
const { Database } = require('../../dist/core/database');
const { AdventureContent } = require('../../dist/modules/adventure/content.repository');
const { contentInput, destinationDetails, recordMediaInput } = require('../../dist/modules/adventure/contracts');
const { commercialWrite } = require('../../dist/modules/audit/commercial-write');

const canonicalId = z.uuid();
const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const link = z.strictObject({ id: canonicalId, slug });
const relationKinds = {
  routes: 'route',
  experiences: 'experience',
  collections: 'season',
  destinations: 'destination',
  guides: 'article',
};
const repositoryMedia = z.strictObject({
  id: canonicalId,
  role: z.enum(['hero', 'gallery']),
  reference: z.string().regex(/^\/assets\/adventure\/(?:[a-z0-9-]+\/)*[a-z0-9-]+\.(?:webp|jpg|jpeg|png)$/),
  caption: z.string().trim().min(1).max(200),
  alt: z.string().trim().min(1).max(200),
  credit: z.string().trim().min(1).max(200),
  provenance: z.url({ protocol: /^https$/ }).max(200),
  rights: z.literal('cleared'),
  illustrative: z.boolean(),
  licenseUrl: z.url({ protocol: /^https$/ }).optional(),
});
const manifestSchema = z.strictObject({
  version: z.literal(1),
  target: link.extend({ baselineRevision: z.number().int().positive() }),
  content: z.strictObject({
    title: z.string().trim().min(1).max(200),
    summary: z.string().trim().min(1).max(12000),
    subtitle: z.string().trim().min(1).max(200),
    details: destinationDetails,
  }),
  media: z.array(repositoryMedia).min(1).max(40),
  relations: z.strictObject(Object.fromEntries(Object.keys(relationKinds).map(key => [key, z.array(link).max(20)]))),
  unavailable: z.array(z.string().trim().min(1)),
});
const publicRoot = resolve(__dirname, '../../../web/public');
const defaultManifest = resolve(__dirname, 'zarnesti-destination-v1.json');

function distinct(values, label) {
  if (new Set(values).size !== values.length) throw new Error('Duplicat în manifest · ' + label);
}

async function validateManifest(path) {
  const manifest = manifestSchema.parse(JSON.parse(await readFile(path, 'utf8')));
  const { details } = manifest.content;
  const mediaIds = new Set(manifest.media.map(media => media.id));
  distinct(manifest.media.map(media => media.id), 'UUID media');
  distinct(manifest.media.map(media => media.reference), 'referință media');
  if (manifest.media.filter(media => media.role === 'hero').length !== 1) {
    throw new Error('Propunerea cere o singură copertă.');
  }
  for (const [bucket, records] of Object.entries(manifest.relations)) {
    distinct(records.map(record => record.id), bucket + ' · UUID');
    distinct(records.map(record => record.slug), bucket + ' · slug');
    if (records.some(record => record.id === manifest.target.id)) throw new Error('Relație către aceeași destinație.');
  }
  const ownedPhotos = [
    details.featuredMediaId,
    ...(details.points ?? []).map(point => point.mediaId),
    ...(details.highlights ?? []).map(highlight => highlight.mediaId),
  ].filter(Boolean);
  if (details.videoMediaId || ownedPhotos.some(id => !mediaIds.has(id))) {
    throw new Error('Rol media nerezolvat în manifestul de imagini.');
  }
  for (const media of manifest.media) await validateRepositoryMedia(media);
  return manifest;
}

async function validateRepositoryMedia(media) {
  const { id, reference, ...metadata } = media;
  // The repository-managed asset is validated locally. Validate its metadata with the existing media contract.
  recordMediaInput.parse({ ...metadata, reference: 'https://example.invalid' + reference });
  const image = await sharp(resolve(publicRoot, '.' + reference)).metadata();
  if (!['jpeg', 'png', 'webp'].includes(image.format) || image.width < 350 || image.height < 200) {
    throw new Error('Imaginea nu are formatul sau dimensiunea minimă · ' + reference);
  }
}

function assertLocalDatabase() {
  const url = new URL(process.env.DATABASE_URL ?? 'file:');
  if (process.env.ENVIRONMENT !== 'development' || process.env.NODE_ENV === 'production'
      || process.env.VERCEL || process.env.VERCEL_ENV || process.env.VERCEL_TARGET_ENV
      || !['postgres:', 'postgresql:'].includes(url.protocol) || url.hostname !== '127.0.0.1'
      || url.port !== '5432' || url.pathname !== '/km0_demo_local' || url.search || url.hash) {
    throw new Error('Importul destinației cere PostgreSQL local de dezvoltare, km0_demo_local pe 127.0.0.1:5432.');
  }
}

const normalTitle = title => title.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]/g, '');
const ids = records => records.map(record => record.id);
const addMissing = (existing, additions) => [...new Set([...existing, ...additions])];

async function resolveRelations(rows, manifest) {
  const source = manifest.relations;
  for (const [bucket, kind] of Object.entries(relationKinds)) {
    if (source[bucket].length === 0) continue;
    const candidates = kind === 'article'
      ? await rows(`SELECT id, slug FROM adventure_articles WHERE id=ANY($1::uuid[])
          AND published_revision IS NOT NULL AND archived_at IS NULL AND NOT is_demo`, [ids(source[bucket])])
      : await rows(`SELECT id, slug FROM adventure_discovery_content(false)
          WHERE id=ANY($1::uuid[]) AND kind=$2 AND NOT is_demo`, [ids(source[bucket]), kind]);
    for (const record of source[bucket]) {
      if (!candidates.some(candidate => candidate.id === record.id && candidate.slug === record.slug)) {
        throw new Error('Relație canonică nerezolvată · ' + kind + ' · ' + record.slug);
      }
    }
  }
}

async function planMedia(rows, manifest) {
  const current = await rows(`SELECT id, content_id, role, reference, caption, alt, credit, provenance,
    rights, illustrative, position, license_url AS "licenseUrl", detached_at
    FROM adventure_media WHERE content_id=$1 OR id=ANY($2::uuid[])`, [manifest.target.id, ids(manifest.media)]);
  const result = [];
  let position = Math.max(-1, ...current.filter(media => media.content_id === manifest.target.id).map(media => media.position));
  for (const item of manifest.media) {
    const matching = current.find(media => media.id === item.id);
    if (matching) {
      const { content_id, position, licenseUrl, detached_at, ...fields } = matching;
      if (detached_at || content_id !== manifest.target.id || !isDeepStrictEqual({...fields, licenseUrl:licenseUrl ?? undefined}, {...item, licenseUrl:item.licenseUrl})) {
        throw new Error('Identitatea sau metadatele media au fost operate · ' + item.reference);
      }
      continue;
    }
    if (current.some(media => media.content_id === manifest.target.id &&
      (media.reference === item.reference || (media.role === 'hero' && item.role === 'hero')))) {
      throw new Error('Există un cadru echivalent sau o copertă operată · ' + item.reference);
    }
    position += 1;
    result.push({ ...item, position });
  }
  return result;
}

async function planContent(rows, manifest, current) {
  const id = current.id;
  const universes = (await rows('SELECT universe FROM adventure_universes WHERE content_id=$1 ORDER BY universe', [id]))
    .map(row => row.universe);
  const disciplines = await rows('SELECT universe, discipline FROM adventure_disciplines WHERE content_id=$1', [id]);
  const links = await rows('SELECT target_id AS id, role FROM adventure_links WHERE source_id=$1 ORDER BY target_id, role', [id]);
  const incoming = await rows(`SELECT l.source_id AS id, l.source_kind AS kind
    FROM adventure_links l JOIN adventure_content c ON c.id=l.source_id
    WHERE l.target_id=$1 AND NOT c.is_demo AND (
      (l.role='destination' AND l.source_kind IN ('route','experience')) OR (l.role='related' AND l.source_kind='season'))`, [id]);
  const guideIds = (await rows('SELECT article_id AS id FROM adventure_content_guides WHERE content_id=$1 ORDER BY position', [id]))
    .map(row => row.id);
  const existingLinks = new Set(links.filter(existing => existing.role === 'related').map(existing => existing.id));
  const related = manifest.relations.destinations.filter(destination => !existingLinks.has(destination.id));
  const relations = {};
  for (const [property, key] of [['routeIds','routes'], ['experienceIds','experiences'], ['collectionIds','collections']]) {
    const existing = ids(incoming.filter(link => link.kind === relationKinds[key]));
    const next = addMissing(existing,ids(manifest.relations[key]));
    if (next.length > existing.length) relations[property] = next;
  }
  const newGuides = addMissing(guideIds, ids(manifest.relations.guides));
  if (newGuides.length > guideIds.length) relations.guideIds = newGuides;

  const { subtitle, ...currentDetails } = current.details;
  const details = { ...currentDetails, ...manifest.content.details };
  const changed = current.title !== manifest.content.title || current.summary !== manifest.content.summary ||
    subtitle !== manifest.content.subtitle || !isDeepStrictEqual(details,currentDetails) || related.length > 0 ||
    Object.keys(relations).length > 0;
  const payload = contentInput.parse({
    kind:'destination', slug:current.slug, ...manifest.content, details, universes, disciplines,
    blocks:current.blocks, featured:current.featured, seoTitle:current.seo_title ?? undefined,
    seoDescription:current.seo_description ?? undefined, expectedRevision:current.revision,
    links:[...links, ...related.map(link => ({id:link.id, role:'related'}))], ...relations,
  });
  return { payload, changed };
}

async function writePlannedMedia(database, actor, contentId, media) {
  await commercialWrite(database,actor,'adventure.media.add',contentId,async db => {
    for (const item of media) {
      await db.query(`INSERT INTO adventure_media
        (id,content_id,role,reference,caption,alt,credit,provenance,rights,illustrative,position,created_by,license_url)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
      [item.id,contentId,item.role,item.reference,item.caption,item.alt,item.credit,item.provenance,
        item.rights,item.illustrative,item.position,actor,item.licenseUrl ?? null]);
    }
  });
}

async function selectImportActor(rows) {
  const [actor] = await rows(`SELECT account.id FROM staff_accounts account JOIN staff_account_roles role ON role.staff_id=account.id
    WHERE account.active AND role.role_code='admin' AND ($1::uuid IS NULL OR account.id=$1) ORDER BY account.id LIMIT 1`,
  [process.env.ADVENTURE_IMPORT_ACTOR_ID || null]);
  if (!actor) throw new Error('Lipsește operatorul activ pentru audit.');
  return actor.id;
}

async function inspect(connection, manifest, apply) {
  await connection.query(apply
    ? 'SET TRANSACTION ISOLATION LEVEL SERIALIZABLE'
    : 'SET TRANSACTION ISOLATION LEVEL SERIALIZABLE READ ONLY');
  const rows = async (query, parameters = []) => (await connection.query(query, parameters)).rows;
  const [current] = await rows('SELECT * FROM adventure_content WHERE id=$1 AND kind=\'destination\' AND NOT is_demo', [manifest.target.id]);
  if (!current || current.slug !== manifest.target.slug || !['published','review'].includes(current.publication)) {
    throw new Error('Fișa canonică nu corespunde propunerii · ' + manifest.target.slug);
  }
  const comparable = await rows(`SELECT slug, title FROM adventure_content WHERE kind='destination' AND id<>$1 AND NOT is_demo`, [current.id]);
  if (comparable.some(record => record.slug === current.slug || normalTitle(record.title) === normalTitle(manifest.content.title))) {
    throw new Error('Există o destinație canonică duplicată · ' + manifest.content.title);
  }
  await resolveRelations(rows,manifest);
  const media = await planMedia(rows,manifest);
  const { payload, changed } = await planContent(rows,manifest,current);
  const edits = changed || media.length > 0;
  if (edits && current.revision !== manifest.target.baselineRevision) {
    throw new Error('Revizia a fost operată. Verifică diferențele și actualizează explicit propunerea.');
  }
  if (apply && edits) {
    const actor = await selectImportActor(rows);
    const database = { pool:connection, transaction:callback => callback(connection) };
    if (media.length) await writePlannedMedia(database,actor,current.id,media);
    await new AdventureContent(database).save(actor,payload,current.id);
  }
  return {
    mode:apply?'apply':'dry-run', version:manifest.version, destinationId:current.id, slug:current.slug,
    baselineRevision:current.revision, result:edits?'enrichment':'unchanged',
    mediaToAdd:media.length, resolved:manifest.relations, unavailable:manifest.unavailable,
  };
}

async function main([mode = '--dry-run', path = defaultManifest, ...unknown]) {
  if (!['--validate','--dry-run','--apply'].includes(mode) || unknown.length) {
    throw new Error('Folosește --validate, --dry-run sau --apply, urmat opțional de manifest.');
  }
  const manifest = await validateManifest(path);
  if (mode === '--validate') return { mode, version:manifest.version, media:manifest.media.length, unavailable:manifest.unavailable };

  assertLocalDatabase();
  const database = await Database.create();
  try {
    return await database.transaction(connection => inspect(connection,manifest,mode === '--apply'));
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

module.exports = {
  assertLocalDatabase, distinct, inspect, planMedia, repositoryMedia, selectImportActor, validateManifest,
  validateRepositoryMedia, writePlannedMedia,
};
