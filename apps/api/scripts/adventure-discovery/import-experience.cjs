const { readFile } = require("node:fs/promises");
const { isDeepStrictEqual: same } = require("node:util");
const { join } = require("node:path");
const { Database } = require("../../dist/core/database");
const {
  AdventureContent,
} = require("../../dist/modules/adventure/content.repository");
const { contentInput } = require("../../dist/modules/adventure/contracts");
const { fields } = require("../../dist/modules/adventure/daily-tips.contract");
const {
  assertLocalDatabase,
  distinct,
  planMedia,
  repositoryMedia,
  validateRepositoryMedia,
  writePlannedMedia,
  selectImportActor,
} = require("./import-destination.cjs");

async function validate(path = join(__dirname, "retezat-experience-v1.json")) {
  const manifest = JSON.parse(await readFile(path, "utf8"));
  const { target, relations } = manifest;
  const input = contentInput.parse(manifest.input);
  if (
    manifest.version !== 1 ||
    input.kind !== "experience" ||
    !input.editorialConcept ||
    input.details.mode !== "information" ||
    input.details.operationalStatus !== "planning" ||
    input.details.pricing !== "unannounced" ||
    input.slug !== target.slug ||
    input.expectedRevision !== target.baselineRevision ||
    !target.baselineRevision
  )
    throw Error("Verifică versiunea și identitatea propunerii.");
  if (manifest.draftTip) fields.parse(manifest.draftTip);
  const media = manifest.media.map((m) => repositoryMedia.parse(m));
  distinct(
    media.map((m) => m.id),
    "media",
  );
  distinct(
    media.map((m) => m.reference),
    "fișier",
  );
  distinct(
    input.links.map((l) => l.id),
    "relații",
  );
  distinct(input.guideIds ?? [], "articole");
  if (
    !same(
      input.links,
      relations.map(({ id, role }) => ({ id, role })),
    ) ||
    input.links.some((l) => l.id === target.id)
  )
    throw Error("Relații neconcordante.");
  for (const m of media) await validateRepositoryMedia(m);
  return { ...manifest, input, media };
}
const {
  DailyTips,
} = require("../../dist/modules/adventure/daily-tips.repository");
const {
  commercialWrite,
} = require("../../dist/modules/audit/commercial-write");
const {
  awsTarget,
  verifyDatabase,
  putAsset,
  verifyExistingObject,
} = require("./import-velo-aws.cjs");
const { createHash } = require("node:crypto");

async function verifyAsset(storage, item, upload) {
  const bytes = await readFile(
    join(__dirname, "../../../web/public", item.reference),
  );
  if (upload) await putAsset(storage, 1, item.id, bytes);
  const object = {
    Bucket: storage.bucket,
    Key: `adventure/velo-discovery/v1/${item.id}.webp`,
    ExpectedBucketOwner: storage.account,
  };
  if (
    !(await verifyExistingObject(
      storage.client,
      object,
      bytes,
      createHash("sha256").update(bytes).digest("base64"),
    ))
  )
    throw Error("Imagine S3 diferită");
  return object.Key;
}

async function inspect(db, m, apply = false, approved = false, storage) {
  const rows = async (sql, args) => (await db.query(sql, args)).rows;
  const {
    input,
    target: { id },
    relations,
  } = m;
  const [current] = await rows(
    "SELECT * FROM adventure_content WHERE kind='experience' AND id=$1 AND NOT is_demo AND publication IN ('published','review')",
    [id],
  );
  if (
    !current ||
    !current.editorial_concept ||
    current.slug !== input.slug ||
    current.title !== input.title ||
    current.organiser_id ||
    (
      await rows(
        "SELECT 1 FROM adventure_content WHERE kind='experience' AND id<>$1 AND (slug=$2 OR lower(title)=lower($3))",
        [id, input.slug, input.title],
      )
    ).length
  )
    throw Error("Fișa lipsește, a fost modificată sau este duplicată.");
  for (const l of relations)
    if (
      !(
        await rows(
          "SELECT 1 FROM adventure_content WHERE id=$1 AND slug=$2 AND kind=$3 AND publication='published' AND NOT is_demo",
          [l.id, l.slug, l.kind],
        )
      ).length
    )
      throw Error("Relație indisponibilă · " + l.slug);
  const guides = await rows(
    "SELECT id,is_demo FROM adventure_articles WHERE id=ANY($1::uuid[]) AND published_revision IS NOT NULL AND archived_at IS NULL AND (NOT is_demo OR EXISTS (SELECT 1 FROM adventure_content_guides WHERE content_id=$2 AND article_id=adventure_articles.id))",
    [input.guideIds ?? [], id],
  );
  if (guides.length !== (input.guideIds ?? []).length)
    throw Error("Articole nepublicate.");
  const media = await planMedia(async (sql, params) => {
    const records = await rows(sql, params);
    if (storage) {
      for (const item of m.media) {
        const record = records.find((r) => r.id === item.id);
        if (!record) continue;
        const key = await verifyAsset(storage, item, false);
        if (
          record.reference !== null ||
          !(
            await rows(
              "SELECT 1 FROM adventure_media WHERE id=$1 AND bucket=$2 AND object_key=$3 AND mime='image/webp'",
              [item.id, storage.bucket, key],
            )
          ).length
        )
          throw Error("Referință S3 diferită");
        record.reference = item.reference;
      }
    }
    return records;
  }, m);
  const linkedGuides = await rows(
    "SELECT article_id AS id FROM adventure_content_guides WHERE content_id=$1 ORDER BY position",
    [id],
  );
  const database = { pool: db, transaction: (run) => run(db) };
  const repository = new AdventureContent(database);
  const before = await repository.get(id);
  const linked = before.links.map(({ id, role }) => ({ id, role }));
  if (
    linked.some((a) => !input.links.some((b) => same(a, b))) ||
    linkedGuides.some((g) => !input.guideIds?.includes(g.id)) ||
    before.supportingOrganisers.length ||
    !same(before.universes.toSorted(), input.universes.toSorted()) ||
    !same(before.disciplines, input.disciplines)
  )
    throw Error("Păstrează relațiile și disciplinele operate manual.");
  const preserveGuides = same(
    linkedGuides.map((g) => g.id),
    input.guideIds ?? [],
  );
  if (!preserveGuides && guides.some((g) => g.is_demo))
    throw Error("Nu modifica legăturile locale de test.");
  const payload = {
    ...input,
    guideIds: preserveGuides ? undefined : input.guideIds,
    featured: current.featured,
    seoTitle: current.seo_title ?? undefined,
    seoDescription: current.seo_description ?? undefined,
    subtitle: current.details.subtitle,
  };
  let createTip = false;
  if (approved && !m.draftTip) {
    const ids = input.dailyTipIds ?? [];
    const eligible = await rows(
      `SELECT t.id FROM adventure_daily_tips t
       JOIN adventure_daily_tip_publications p ON p.tip_id=t.id AND p.version=t.published_version
       WHERE t.id=ANY($1::uuid[]) AND p.universe=ANY($2::text[]) AND t.withdrawn_at IS NULL
       AND coalesce(t.scheduled_for::timestamp AT TIME ZONE 'Europe/Bucharest',t.first_published_at)<=statement_timestamp()`,
      [ids, input.universes],
    );
    if (
      current.publication !== "published" ||
      !ids.length ||
      eligible.length !== ids.length ||
      before.dailyTipIds.some((id) => !ids.includes(id))
    )
      throw Error("Fișa sau sfaturile publicate nu corespund aprobării.");
  } else if (approved) {
    if (current.publication !== "published" || !m.tipId || !m.draftTip)
      throw Error("Identitate neaprobată");
    const tips = await rows(
      "SELECT * FROM adventure_daily_tips WHERE id=$1 OR lower(headline)=lower($2)",
      [m.tipId, m.draftTip.headline],
    );
    if (
      tips.length > 1 ||
      tips.some(
        (t) =>
          t.id !== m.tipId ||
          !t.published_version ||
          t.withdrawn_at ||
          t.working_state ||
          Object.entries(m.draftTip).some(([k, v]) => t[k] !== v),
      ) ||
      before.dailyTipIds.some((t) => t !== m.tipId)
    )
      throw Error("Sfat modificat");
    createTip = !tips.length;
    payload.dailyTipIds = [m.tipId];
  }
  const changed =
    (approved &&
      (createTip || !same(before.dailyTipIds, payload.dailyTipIds))) ||
    media.length ||
    !same(
      current.details,
      JSON.parse(
        JSON.stringify({ ...input.details, subtitle: payload.subtitle }),
      ),
    ) ||
    current.summary !== input.summary ||
    !same(current.blocks, input.blocks) ||
    linked.length !== input.links.length ||
    !same(
      linkedGuides.map((g) => g.id),
      input.guideIds ?? [],
    );
  if (changed && current.revision !== input.expectedRevision)
    throw Error("Revizie modificată. Revizuiește propunerea.");
  if (changed && apply) {
    const actor = await selectImportActor(rows);
    if (createTip) {
      const tips = new DailyTips(database);
      await tips.create(actor, fields.parse(m.draftTip), m.tipId);
      await tips.transition(actor, m.tipId, {
        action: "submit",
        expectedVersion: 1,
      });
      await tips.transition(actor, m.tipId, {
        action: "publish",
        expectedVersion: 2,
      });
    }
    if (media.length && storage)
      await commercialWrite(
        database,
        actor,
        "adventure.media.add",
        id,
        async (connection) => {
          for (const item of media) {
            const key = await verifyAsset(storage, item, true);
            await connection.query(
              `INSERT INTO adventure_media(id,content_id,role,bucket,object_key,mime,caption,alt,credit,provenance,rights,illustrative,position,created_by,license_url)
 VALUES($1,$2,$3,$4,$5,'image/webp',$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
              [
                item.id,
                id,
                item.role,
                storage.bucket,
                key,
                item.caption,
                item.alt,
                item.credit,
                item.provenance,
                item.rights,
                item.illustrative,
                item.position,
                actor,
                item.licenseUrl ?? null,
              ],
            );
          }
        },
      );
    else if (media.length) await writePlannedMedia(database, actor, id, media);
    await repository.save(actor, payload, id);
    if (approved)
      await repository.changePublication(actor, id, {
        expectedRevision: current.revision + 1,
        publication: "published",
      });
  }
  return {
    id,
    revision: current.revision,
    result: changed ? "enrichment" : "unchanged",
    media: media.length,
    localOnlyGuides: guides.filter((g) => g.is_demo).length,
    unavailable: m.unavailable,
  };
}
async function main(args) {
  const bucovina = args.includes("--bucovina");
  const apuseni = args.includes("--apuseni");
  const ohaba = args.includes("--ohaba");
  const transilvania = args.includes("--transilvania");
  const approved = args.includes("--approved"),
    remote = args.includes("--aws");
  const [mode = "--dry-run", path, ...rest] = args.filter(
    (a) => !["--approved", "--aws", "--transilvania", "--ohaba", "--apuseni", "--bucovina"].includes(a),
  );
  const selected = [ohaba, transilvania, apuseni, bucovina].filter(Boolean).length;
  if (selected > 1 || ((approved || selected) && path) || (remote && !approved))
    throw Error("Aprobarea se aplică exclusiv manifestului inclus.");
  if (!["--validate", "--dry-run", "--apply"].includes(mode) || rest.length)
    throw Error("Mod invalid.");
  const manifest = await validate(
    bucovina ? join(__dirname, "bucovina-experience-v1.json") :
    apuseni ? join(__dirname, "apuseni-experience-v1.json") :
    ohaba ? join(__dirname, "retezat-experience-ohaba.json") :
    transilvania ? join(__dirname, "transilvania-experience-v1.json") : path,
  );
  if (
    transilvania &&
    (manifest.target.id !== "6b389d3e-2213-5499-8803-c76a57d231b5" ||
      manifest.draftTip)
  )
    throw Error(
      "Manifestul Transilvania trebuie să folosească fișa existentă și sfaturi publicate.",
    );
  if (ohaba && (manifest.target.id !== "3b2cc91c-63e7-5c8c-8e84-e3c0fa8e88ea" || manifest.draftTip))
    throw Error("Returul prin Ohaba necesită fișa Retezat și sfatul publicat.");
  if (bucovina && (manifest.target.id !== "b5b6b351-2a1c-5dc9-8f81-9622cc178766" ||
      manifest.tipId !== "cab2b9f0-50f7-5726-b251-89240dc0ee64" || !manifest.draftTip))
    throw Error("Identitatea experienței Bucovina sau a sfatului aprobat diferă.");
  if (apuseni && (manifest.target.id !== "02a42559-b532-5fce-867a-1f2308960f28" ||
      manifest.tipId !== "9cb4268c-53eb-553e-b795-10079ea37497" || !manifest.draftTip))
    throw Error("Identitatea experienței Apuseni sau a sfatului aprobat diferă.");
  if (mode === "--validate") return { mode, version: manifest.version };
  if (!remote) assertLocalDatabase();
  const aws = remote ? await awsTarget(process.env, mode === "--apply") : null;
  const database = await Database.create();
  try {
    return await database.transaction(async (db) => {
      await db.query(
        "SET TRANSACTION ISOLATION LEVEL SERIALIZABLE" +
          (mode === "--apply" ? "" : " READ ONLY"),
      );
      if (aws) await verifyDatabase(db, aws, mode === "--apply");
      const plan = await inspect(
        db,
        manifest,
        mode === "--apply",
        approved,
        aws?.storage,
      );
      if (
        mode === "--apply" &&
        (await inspect(db, manifest, false, approved, aws?.storage)).result !==
          "unchanged"
      )
        throw Error("Reverifică importul");
      return { mode, ...plan };
    });
  } finally {
    aws?.storage.client.destroy();
    await database.onApplicationShutdown();
  }
}
module.exports = { validate, inspect };
if (require.main === module)
  main(process.argv.slice(2))
    .then(console.log)
    .catch((e) => {
      console.error(e.message);
      process.exitCode = 1;
    });
