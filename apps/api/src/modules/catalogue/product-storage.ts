import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  NotFoundException,
  Param,
  Post,
  Req,
  Res,
  ServiceUnavailableException,
  UseGuards,
} from "@nestjs/common";
import { S3Client, GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { createPresignedPost } from "@aws-sdk/s3-presigned-post";
import { randomUUID, createHash } from "node:crypto";
import sharp from "sharp";
import { z } from "zod";
import { Database } from "../../core/database";
import { validate } from "../../core/validation";
import { canonicalId } from "../../core/commercial";
import { demoContentEnabled, deploymentEnvironment } from "../../core/config";
import { commercialWrite } from "../audit/commercial-write";
import { requirePermission, SessionGuard, type SessionRequest } from "../identity/session.guard";
import { gallery, type Gallery } from "./presentation";
import { owner } from "./product-workspace";

import { mediaSource, mediaType, mediaUploadPolicy } from "./product-media-policy";
export const uploadRequest = z.strictObject({
  filename: z.string().trim().min(1).max(200),
  type: mediaType,
  bytes: z.number().int().min(1).max(mediaUploadPolicy.maxBytes),
  expectedVersion: z.number().int().positive(),
  replaceSrc: mediaSource.optional(),
});
export const uploadComplete = z.strictObject({
  uploadId: canonicalId,
  expectedVersion: z.number().int().positive(),
});
function checkMediaSlot(media: Gallery, replaceSrc: string | undefined) {
  if (replaceSrc !== undefined) {
    const index = media.findIndex(image => image.src === replaceSrc);
    if (index === -1) throw new ConflictException("Replacement image is no longer associated with the product");
    return index;
  }
  if (media.length >= mediaUploadPolicy.maxAssets) throw new ConflictException("Product gallery is full");
  return -1;
}

export function storageEnabled() {
  return Boolean(process.env.AWS_S3_BUCKET);
}
export function storage() {
  if (!storageEnabled()) throw new ServiceUnavailableException("Media storage not configured");
  const endpoint = process.env.AWS_ENDPOINT_URL;
  if (deploymentEnvironment() === "production" && endpoint)
    throw new ServiceUnavailableException("Local endpoint disabled in production");
  return new S3Client({ region: process.env.AWS_REGION, endpoint, forcePathStyle: !!endpoint });
}
type ImageResponse = { setHeader: (key: string, value: string) => void; end: (bytes: Uint8Array) => void };
async function deliver(db: Database, id: string, publicOnly: boolean, res: ImageResponse) {
  const {
    rows: [r],
  } = await db.pool.query(
    `SELECT m.bucket,m.object_key,m.mime FROM product_media_uploads m JOIN products p ON p.id=m.product_id
    WHERE m.id=$1 AND m.completed_at IS NOT NULL AND (NOT p.is_demo OR $2)
    AND (NOT $3 OR ((p.published_at IS NOT NULL OR (p.is_demo AND $2 AND EXISTS(SELECT 1 FROM website_demo_bindings wb JOIN frontend_demo_records d ON d.collection=wb.collection AND d.source_key=wb.source_key WHERE d.collection='products' AND d.canonical_id=p.id AND wb.section='detail'))) AND EXISTS(SELECT 1 FROM jsonb_array_elements(p.presentation->'media') img WHERE img->>'src'='managed/'||m.id)))`,
    [validate(canonicalId, id), demoContentEnabled(), publicOnly],
  );
  if (!r) throw new NotFoundException();
  const client = storage();
  try {
    const file = await client.send(new GetObjectCommand({ Bucket: r.bucket, Key: r.object_key }));
    if (!file.Body) throw new NotFoundException();
    res.setHeader("Content-Type", r.mime);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "private, no-store");
    res.end(await file.Body.transformToByteArray());
  } finally {
    client.destroy();
  }
}
@Controller("v1/public/product-media")
export class PublicMediaController {
  constructor(private readonly db: Database) {}
  @Get(":id") file(@Param("id") id: string, @Res() res: ImageResponse) {
    return deliver(this.db, id, true, res);
  }
}
@Controller("v1/staff")
@UseGuards(SessionGuard)
export class ProductMediaController {
  constructor(private readonly db: Database) {}
  @Get("product-media/:id") file(
    @Req() { staff }: SessionRequest,
    @Param("id") id: string,
    @Res() res: ImageResponse,
  ) {
    requirePermission(staff, "products.read");
    return deliver(this.db, id, false, res);
  }
  @Post("products/:id/uploads")
  async authorize(@Req() { staff }: SessionRequest, @Param("id") raw: string, @Body() body: unknown) {
    requirePermission(staff, "products.manage");
    const id = validate(canonicalId, raw),
      input = validate(uploadRequest, body);
    const product = await owner(this.db.pool, id);
    if (product.version !== input.expectedVersion) throw new ConflictException("Product version changed");
    const media = gallery(product.payload ?? undefined, product.presentation);
    checkMediaSlot(media, input.replaceSrc);

    const client = storage(),
      bucket = process.env.AWS_S3_BUCKET!,
      uploadId = randomUUID();
    try {
      const post = await createPresignedPost(client, {
        Bucket: bucket,
        Key: "pending/" + uploadId,
        Expires: 300,
        Fields: { "Content-Type": input.type },
        Conditions: [
          ["content-length-range", input.bytes, input.bytes],
          ["eq", "$Content-Type", input.type],
        ],
      });
      await this.db.pool.query(
        "INSERT INTO product_media_uploads(id,product_id,actor_id,filename,mime,bytes,bucket,replace_src) VALUES($1,$2,$3,$4,$5,$6,$7,$8)",
        [uploadId, id, staff.id, input.filename, input.type, input.bytes, bucket, input.replaceSrc ?? null],
      );
      return { uploadId, ...post };
    } finally {
      client.destroy();
    }
  }
  @Post("products/:id/uploads/complete")
  async complete(@Req() { staff }: SessionRequest, @Param("id") raw: string, @Body() body: unknown) {
    requirePermission(staff, "products.manage");
    const id = validate(canonicalId, raw),
      input = validate(uploadComplete, body);
    return commercialWrite(this.db, staff.id, "catalogue.product.upload", id, async (db) => {
      const p = await owner(db, id, true);
      const {
        rows: [m],
      } = await db.query(
        `SELECT * FROM product_media_uploads WHERE id=$1 AND product_id=$2 AND actor_id=$3 FOR UPDATE`,
        [input.uploadId, id, staff.id],
      );
      if (!m) throw new NotFoundException();
      if (m.completed_at) return { id, version: p.version };
      if (p.version !== input.expectedVersion || Date.now() - new Date(m.created_at).getTime() > 600000)
        throw new ConflictException("Upload expired or product version changed");
      const media = gallery(p.payload ?? undefined, p.presentation);
      const index = checkMediaSlot(media, m.replace_src ?? undefined);
      const client = storage();
      try {
        const file = await client.send(new GetObjectCommand({ Bucket: m.bucket, Key: "pending/" + m.id }));
        if (!file.Body || file.ContentLength !== m.bytes || file.ContentType !== m.mime)
          throw new BadRequestException("File length or type mismatch");
        const bytes = Buffer.from(await file.Body.transformToByteArray());
        const image = sharp(bytes, { limitInputPixels: mediaUploadPolicy.maxPixels, failOn: "warning" });
        const metadata = await image.metadata().catch(() => {
          throw new BadRequestException("Invalid image");
        });
        if (
          "image/" + metadata.format !== m.mime ||
          !metadata.width ||
          !metadata.height ||
          (metadata.pages ?? 1) > 1
        )
          throw new BadRequestException("Invalid image format");
        await image.stats().catch(() => {
          throw new BadRequestException("Invalid image data");
        });
        const checksum = createHash("sha256").update(bytes).digest("hex"),
          key = "products/" + id + "/" + m.id + "/" + checksum;
        await client.send(
          new PutObjectCommand({ Bucket: m.bucket, Key: key, ContentType: m.mime, Body: bytes }),
        );
        await db.query(
          "UPDATE product_media_uploads SET width=$2,height=$3,checksum=$4,object_key=$5,completed_at=now() WHERE id=$1",
          [m.id, metadata.width, metadata.height, checksum, key],
        );
        const src = "managed/" + m.id;
        if (index === -1) media.push({ src, role: "product", colours: [], alt: "", caption: "" });
        else media[index] = { ...media[index], src };
        const seo = p.presentation.seo;
        const presentation = seo?.socialImage && seo.socialImage === m.replace_src
          ? { media, seo: { ...seo, socialImage: src } } : { media };
        const {
          rows: [result],
        } = await db.query(
          "UPDATE products SET presentation=presentation||$2::jsonb,version=version+1 WHERE id=$1 RETURNING id,version",
          [id, JSON.stringify(presentation)],
        );
        return result;
      } finally {
        client.destroy();
      }
    });
  }
}
