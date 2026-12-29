const { test } = require("node:test");
const assert = require("node:assert/strict");
const { Client } = require("pg");
const { contentInput } = require("../dist/modules/adventure/contracts");
const {
  validate,
  inspect,
} = require("../scripts/adventure-discovery/import-experience.cjs");
const {
  assertLocalDatabase,
} = require("../scripts/adventure-discovery/import-destination.cjs");

test("Experience days preserve ordering and metrics require evidence", async () => {
  const { input } = await validate();
  const days = input.details.itinerary;
  assert.equal(days[0].finish, days[1].start);
  days.reverse();
  assert.equal(contentInput.parse(input).details.itinerary[0].start, "Sibișel");
  delete days[0].evidence;
  days[0].distanceMeters = 1000;
  assert.equal(contentInput.safeParse(input).success, false);
  days[0].evidence = "https://example.org/evidence";
  assert.equal(contentInput.safeParse(input).success, true);
  days[0].stages[0].routeId = "unknown";
  assert.equal(contentInput.safeParse(input).success, false);
});

test(
  "Local rehearsal on temporary copies preserves identity, guards edits and is idempotent",
  { skip: !process.env.EXPERIENCE_REHEARSAL },
  async () => {
    assertLocalDatabase();
    const db = new Client({ connectionString: process.env.DATABASE_URL });
    await db.connect();
    try {
      await db.query("BEGIN");
      const m = await validate();
      for (const table of [
        "adventure_content",
        "adventure_media",
        "adventure_links",
        "adventure_universes",
        "adventure_disciplines",
        "adventure_supporting_organisers",
        "adventure_content_guides",
        "adventure_content_tips",
        "adventure_daily_tips",
        "adventure_daily_tip_publications",
        "audit_events",
      ]) {
        await db.query(
          "CREATE TEMP TABLE " +
            table +
            " (LIKE public." +
            table +
            " INCLUDING ALL) ON COMMIT DROP",
        );
        if (table !== "audit_events")
          await db.query(
            "INSERT INTO pg_temp." + table + " SELECT * FROM public." + table,
          );
      }
      await db.query(
        "ALTER TABLE pg_temp.adventure_disciplines ADD FOREIGN KEY (content_id,universe) REFERENCES pg_temp.adventure_universes(content_id,universe) ON DELETE CASCADE",
      );
      // Rebuild a controlled pre-import fixture even when the local demo is already enriched.
      await db.query(
        "UPDATE pg_temp.adventure_content SET revision=1,publication='published',summary='Test' WHERE id=$1",
        [m.target.id],
      );
      await db.query(
        "DELETE FROM pg_temp.adventure_media WHERE id=ANY($1::uuid[])",
        [m.media.map((x) => x.id)],
      );
      await db.query(
        "DELETE FROM pg_temp.adventure_content_tips WHERE content_id=$1",
        [m.target.id],
      );
      await db.query(
        "DELETE FROM pg_temp.adventure_daily_tip_publications WHERE tip_id=$1",
        [m.tipId],
      );
      await db.query("DELETE FROM pg_temp.adventure_daily_tips WHERE id=$1", [
        m.tipId,
      ]);
      await db.query("SAVEPOINT before_approval");
      assert.equal((await inspect(db, m, true, true)).result, "enrichment");
      assert.equal((await inspect(db, m, true, true)).result, "unchanged");
      assert.equal(
        (
          await db.query(
            "SELECT publication FROM pg_temp.adventure_content WHERE id=$1",
            [m.target.id],
          )
        ).rows[0].publication,
        "published",
      );
      await db.query("ROLLBACK TO before_approval");
      assert.equal((await inspect(db, m, true)).result, "enrichment");
      assert.equal((await inspect(db, m, true)).result, "unchanged");
      const {
        rows: [row],
      } = await db.query(
        "SELECT publication,details FROM pg_temp.adventure_content WHERE id=$1",
        [m.target.id],
      );
      assert.equal(row.publication, "review");
      assert.deepEqual(row.details.itinerary, m.input.details.itinerary);
      await db.query(
        "UPDATE pg_temp.adventure_content SET summary='Intervenție manuală' WHERE id=$1",
        [m.target.id],
      );
      await assert.rejects(inspect(db, m, true), /Revizie/);
    } finally {
      await db.query("ROLLBACK");
      await db.end();
    }
  },
);

test("Bikepacking prin Transilvania preserves the full Retezat composition and evidences estimates", async () => {
  const draft = await validate(
    require.resolve(
      "../scripts/adventure-discovery/transilvania-experience-v1.json",
    ),
  );
  assert.equal(draft.target.id, "6b389d3e-2213-5499-8803-c76a57d231b5");
  const { input, media } = draft;
  const { itinerary, featuredMediaId, kitMediaId } = input.details;
  assert.equal(itinerary.length, 2);
  const used = [
    featuredMediaId,
    kitMediaId,
    ...itinerary.map((day) => day.mediaId),
  ];
  assert.equal(new Set(used).size, used.length);
  const photos = media.filter(
    (m) => m.rights === "cleared" && m.role === "gallery",
  );
  assert(used.every((id) => photos.some((m) => m.id === id)));
  assert(photos.filter((m) => !used.includes(m.id)).length >= 4);
  assert.equal(input.dailyTipIds.length, 1);
  assert.equal(input.guideIds.length, 2);
  for (const type of ["introduction", "highlights", "equipment", "practical"])
    assert(input.blocks.some((b) => b.type === type && b.text.trim()));
  for (const day of itinerary) {
    assert(day.stages.length);
    assert(day.evidence.startsWith("https://www.openstreetmap.org/"));
    assert.equal(day.distanceMeters, 16800);
    assert.equal(day.durationMinutes, 120);
    assert.equal(day.elevationGainMeters, undefined);
  }
});
