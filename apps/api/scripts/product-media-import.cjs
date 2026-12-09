// Run from apps/api after building. Inventory is read-only. Apply targets the local demo only.
const { createHash } = require("node:crypto");
const { readFile, realpath } = require("node:fs/promises");
const { join, resolve, sep, basename } = require("node:path");
const { Pool } = require("pg");
const sharp = require("sharp");
const { S3Client, PutObjectCommand, GetObjectCommand } = require("@aws-sdk/client-s3");
const { gallery } = require("../dist/modules/catalogue/presentation");
const { owner } = require("../dist/modules/catalogue/product-workspace");
const { tokenHash } = require("../dist/modules/identity/session.guard");
const { writeAudit } = require("../dist/modules/audit/audit");

async function main() {
  const [mode, id] = process.argv.slice(2);
  if (!["inventory", "apply"].includes(mode) || !/^[a-f0-9-]{36}$/i.test(id))
    throw Error("Expected inventory|apply and the canonical product UUID");
  const dbUrl = new URL(process.env.DATABASE_URL);
  if (
    !["localhost", "127.0.0.1"].includes(dbUrl.hostname) ||
    process.env.ENVIRONMENT !== "development" ||
    process.env.NODE_ENV === "production"
  )
    throw Error("Use the local development database");
  const apply = mode === "apply";
  if (
    apply &&
    (process.env.AWS_ENDPOINT_URL !== "http://127.0.0.1:4567" ||
      process.env.AWS_S3_BUCKET !== "estbike-media-dev")
  )
    throw Error("Use the dedicated EST BIKE local bucket");
  const pool = new Pool({ connectionString: dbUrl.toString() }),
    db = await pool.connect();
  const client = apply
    ? new S3Client({
        endpoint: process.env.AWS_ENDPOINT_URL,
        region: process.env.AWS_REGION,
        forcePathStyle: true,
      })
    : null;
  try {
    await db.query(apply ? "BEGIN" : "BEGIN READ ONLY");
    const product = await owner(db, id, apply);
    if (!product.payload) throw Error("An imported demonstration product is required");
    const media = gallery(product.payload, product.presentation),
      root = await realpath(resolve(__dirname, "../../web/public/assets"));
    const legacy = media.filter((m) => !m.src.startsWith("managed/"));
    let actor;
    if (apply && legacy.length) {
      const {
        rows: [staff],
      } = await db.query(
        `SELECT s.staff_id FROM staff_sessions s JOIN staff_accounts a ON a.id=s.staff_id JOIN staff_account_roles ar ON ar.staff_id=a.id JOIN staff_role_permissions p ON ar.role_code=p.role_code WHERE s.token_hash=$1 AND a.active AND s.revoked_at IS NULL AND s.expires_at>now() AND s.issued_via='development' AND p.permission='products.manage' LIMIT 1`,
        [tokenHash(process.env.KM0_DEV_STAFF_TOKEN ?? "")],
      );
      if (!staff) throw Error("An active development operator session with products.manage is required");
      actor = staff.staff_id;
    }
    for (const m of legacy) {
      const path = await realpath(join(root, m.src));
      if (!path.startsWith(root + sep)) throw Error("Invalid source path");
      const bytes = await readFile(path);
      if (bytes.length > 8 * 1024 * 1024) throw Error("Image exceeds upload limit");
      const image = sharp(bytes, { limitInputPixels: 32000000, failOn: "warning" }),
        meta = await image.metadata();
      if (!["png", "jpeg", "webp"].includes(meta.format) || (meta.pages ?? 1) > 1)
        throw Error("Unsupported image");
      await image.stats();
      const hash = createHash("sha256").update(bytes).digest("hex");
      console.log(m.role, m.src, meta.width + "×" + meta.height, bytes.length, hash);
      if (!apply) continue;
      // Retry after a database rollback reuses the same key for identical source bytes.
      const hex = createHash("sha256").update([id, m.src, hash].join("|")).digest("hex");
      const mediaId = [
        hex.slice(0, 8),
        hex.slice(8, 12),
        "5" + hex.slice(13, 16),
        "a" + hex.slice(17, 20),
        hex.slice(20, 32),
      ].join("-");
      const bucket = process.env.AWS_S3_BUCKET,
        key = "products/" + id + "/" + mediaId + "/" + hash,
        mime = "image/" + meta.format;
      await client.send(new PutObjectCommand({ Bucket: bucket, Key: key, ContentType: mime, Body: bytes }));
      const object = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
      const stored = createHash("sha256")
        .update(await object.Body.transformToByteArray())
        .digest("hex");
      if (stored !== hash) throw Error("Stored bytes failed checksum verification");
      await db.query(
        `INSERT INTO product_media_uploads(id,product_id,actor_id,filename,mime,bytes,bucket,completed_at,width,height,checksum,object_key)
        VALUES($1,$2,$3,$4,$5,$6,$7,now(),$8,$9,$10,$11) ON CONFLICT(id) DO NOTHING`,
        [mediaId, id, actor, basename(path), mime, bytes.length, bucket, meta.width, meta.height, hash, key],
      );
      m.src = "managed/" + mediaId;
    }
    if (apply && legacy.length) {
      await db.query(
        "UPDATE products SET presentation=jsonb_set(presentation,'{media}',$2),version=version+1 WHERE id=$1",
        [id, JSON.stringify(media)],
      );
      await writeAudit(db, actor, "catalogue.product.media.import", id);
    }
    await db.query("COMMIT");
    console.log(legacy.length + " source files · " + mode);
  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  } finally {
    client?.destroy();
    db.release();
    await pool.end();
  }
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
