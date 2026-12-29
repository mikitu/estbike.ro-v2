import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { GetObjectCommand, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { createHash, randomUUID } from 'node:crypto';
import sharp from 'sharp';
import type { PoolClient } from 'pg';
import type { z } from 'zod';
import { Database } from '../../core/database';
import { demoContentEnabled, developmentDemoContentEnabled, localDemoDatabaseEnabled } from '../../core/config';
import { commercialWrite } from '../audit/commercial-write';
import { storage } from '../catalogue/product-storage';
import { checkRevision, lockContent } from './content.repository';
import { parseGpxTrack } from './gpx';
import type * as contract from './contracts';

import { eventContentSource } from './public-events';

async function lockAssetOwner(db:PoolClient, id:string, article:boolean) {
  if (!article) return lockContent(db,id);
  const {rowCount} = await db.query('SELECT id FROM adventure_articles WHERE id=$1 AND ($2 OR NOT is_demo) FOR UPDATE',
    [id,developmentDemoContentEnabled()]);
  if (!rowCount) throw new NotFoundException();
}

type AssetResponse = { setHeader(name: string, value: string): void; end(bytes: Uint8Array): void };

async function withUpload<T>(id: string, bytes: Buffer, mime: string, persist: (bucket: string, key: string) => Promise<T>) {
  const client = storage();
  const bucket = process.env.AWS_S3_BUCKET!;
  const key = 'adventure/' + id;
  try {
    await client.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: bytes, ContentType: mime }));
    try { return await persist(bucket,key); }
    catch (error) {
      await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key })).catch(() => undefined);
      throw error;
    }
  } finally { client.destroy(); }
}

@Injectable()
export class AdventureAssets {
  constructor(private readonly db: Database) {}

  uploadGpx(actor: string, route: string, input: z.infer<typeof contract.gpxInput>) {
    const { geometry, elevationProfile } = parseGpxTrack(input.gpx);
    const bytes = Buffer.from(input.gpx);
    const checksum = createHash('sha256').update(bytes).digest('hex');
    const id = randomUUID();
    const asset = randomUUID();
    const mime = 'application/gpx+xml';
    return withUpload(asset,bytes,mime,(bucket,key) =>
      commercialWrite(this.db, actor,'adventure.gpx.upload',route,async db => {
        const content = await lockContent(db,route,'route');
        checkRevision(input.expectedRevision,content.revision);
        await db.query(`INSERT INTO adventure_media(id,content_id,role,bucket,object_key,mime,provenance,rights,created_by)
          VALUES ($1,$2,'gpx',$3,$4,$5,$6,'restricted',$7)`,[asset,route,bucket,key,mime,input.sourceReference,actor]);
        await db.query(`INSERT INTO adventure_route_versions(id,route_id,version_number,gpx_media_id,geometry,checksum,source_reference,created_by,activity,elevation_profile)
          SELECT $1,$2,coalesce(max(version_number),0)+1,$3,$4,$5,$6,$7,
            (SELECT details->>'activity' FROM adventure_content WHERE id=$2),$8::jsonb
          FROM adventure_route_versions WHERE route_id=$2`,
        [id,route,asset,geometry,checksum,input.sourceReference,actor,elevationProfile ? JSON.stringify(elevationProfile) : null]);
        await db.query(`UPDATE adventure_content SET publication=CASE WHEN publication='published' THEN 'review' ELSE publication END,
          revision=revision+1,updated_at=now(),updated_by=$2 WHERE id=$1`,[route,actor]);
        return { id };
      }));
  }

  approve(actor: string, route: string, version: string) {
    return commercialWrite(this.db,actor,'adventure.gpx.approve',route,async db => {
      await lockContent(db,route,'route');
      const result = await db.query(`UPDATE adventure_route_versions SET approved_by=$3,approved_at=now()
        WHERE route_id=$1 AND id=$2 AND approved_at IS NULL AND version_number=
          (SELECT max(version_number) FROM adventure_route_versions WHERE route_id=$1)`,[route,version,actor]);
      if (!result.rowCount) throw new ConflictException('Selectează versiunea GPX curentă, neaprobată.');
      return { id: version };
    });
  }

  saveAccessAuthority(actor: string, route: string, authority: z.infer<typeof contract.accessAuthorityInput>['authority']) {
    return commercialWrite(this.db,actor,'adventure.access.authority',route,async db => {
      await lockContent(db,route,'route');
      if (authority) {
        await db.query(`INSERT INTO adventure_route_access_authorities (route_id,institution,phone,website)
          VALUES ($1,$2,$3,$4) ON CONFLICT (route_id) DO UPDATE SET
          institution=excluded.institution,phone=excluded.phone,website=excluded.website`,
        [route,authority.institution,authority.phone,authority.website]);
      } else {
        await db.query('DELETE FROM adventure_route_access_authorities WHERE route_id=$1',[route]);
      }
      return { id: route };
    });
  }

  verify(actor: string, route: string, input: z.infer<typeof contract.verificationInput>) {
    const id = randomUUID();
    if (Date.parse(input.validUntil) <= Date.now()) throw new BadRequestException('Data de expirare trebuie să fie în viitor.');
    return commercialWrite(this.db,actor,'adventure.access.verify',route,async db => {
      const current = await lockContent(db,route,'route');
      if (!input.versionId) {
        const { rows: [routeState] } = await db.query(`SELECT c.details->>'activity' AS activity,a.version_id
          FROM adventure_content c JOIN adventure_route_access a ON a.id=c.id WHERE c.id=$1`,[route]);
        if (current.revision !== input.expectedRevision || routeState.version_id)
          throw new ConflictException('Fișa s-a modificat. Reîncarcă și verifică versiunea curentă.');
        if (!routeState.activity) throw new BadRequestException('Configurează activitatea traseului.');
      }
      if (input.confirmedAt) {
        const { rows: [period] } = await db.query(`SELECT $1::date <= (now() AT TIME ZONE 'Europe/Bucharest')::date
          AND $1::date <= ($2::timestamptz AT TIME ZONE 'Europe/Bucharest')::date AS valid`,[input.confirmedAt,input.validUntil]);
        if (!period.valid) throw new BadRequestException('Verifică data răspunsului și perioada de valabilitate.');
      }
      if (input.evidenceMediaId) {
        const evidence = await db.query(`SELECT id FROM adventure_media WHERE content_id=$1 AND id=$2 AND role='evidence' AND NOT illustrative`,[route,input.evidenceMediaId]);
        if (!evidence.rowCount) throw new BadRequestException('Selectează o dovadă documentară a traseului.');
      }
      await db.query(`INSERT INTO adventure_route_verifications(id,route_id,route_version_id,result,verification_type,
        source_name,source_url,reference,evidence_media_id,notes,verified_by,valid_until,
        route_revision,confirmed_at,authority_contact,segment_reference,public_conditions)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)`,[id,route,input.versionId ?? null,input.result,input.type,input.sourceName,
        input.sourceUrl ?? null,input.reference ?? null,input.evidenceMediaId ?? null,input.notes ?? null,actor,input.validUntil,
        input.versionId ? null : current.revision,input.confirmedAt ?? null,input.authorityContact ?? null,
        input.segmentReference ?? null,input.publicConditions ?? null]);
      return { id };
    });
  }

  restrict(actor: string, route: string, input: z.infer<typeof contract.restrictionInput>) {
    const id = randomUUID();
    if (input.effectiveFrom && input.effectiveUntil && Date.parse(input.effectiveUntil) <= Date.parse(input.effectiveFrom))
      throw new BadRequestException('Verifică perioada restricției.');
    return commercialWrite(this.db,actor,'adventure.access.restrict',route,async db => {
      await lockContent(db,route,'route');
      await db.query(`INSERT INTO adventure_route_restrictions(id,route_id,route_version_id,verification_id,kind,activity,
        segment_reference,effective_from,effective_until,recurring_rule,description,source_reference)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,[id,route,input.versionId,input.verificationId ?? null,input.kind,
        input.activity ?? null,input.segmentReference ?? null,input.effectiveFrom ?? null,input.effectiveUntil ?? null,
        input.recurringRule ?? null,input.description,input.sourceReference]);
      return { id };
    });
  }

  async media(actor: string, content: string, input: z.infer<typeof contract.recordMediaInput>,article=false) {
    if (article && input.role === 'evidence') throw new BadRequestException('Alege un fișier media editorial.');
    if (input.role === 'video' && !input.reference) throw new BadRequestException('Adaugă o referință video HTTPS.');
    const id = randomUUID();
    const persist = (bucket: string | null, key: string | null) => commercialWrite(this.db,actor,'adventure.media.add',content,async db => {
      await lockAssetOwner(db,content,article);
      const owner = article ? 'article_id' : 'content_id';
      const role = article && input.role === 'hero' ? 'gallery' : input.role;
      await db.query(`INSERT INTO adventure_media(id,${owner},role,bucket,object_key,mime,reference,caption,alt,credit,
        provenance,rights,illustrative,position,created_by,license_url) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,
      [id,content,role,bucket,key,input.mime ?? null,input.reference ?? null,input.caption ?? null,input.alt ?? null,
        input.credit ?? null,input.provenance,input.rights,input.illustrative,input.position,actor,input.licenseUrl ?? null]);
      return { id };
    });
    if (!input.data || !input.mime) return persist(null,null);
    const bytes = Buffer.from(input.data,'base64');
    if (!bytes.length || bytes.toString('base64') !== input.data) throw new BadRequestException('Fișierul media este invalid.');
    if (input.mime === 'application/pdf') {
      if (!bytes.subarray(0,5).equals(Buffer.from('%PDF-'))) throw new BadRequestException('Documentul PDF este invalid.');
    } else {
      const image = await sharp(bytes,{ limitInputPixels: 24_000_000 }).metadata().catch(() => null);
      if (!image || input.mime !== 'image/' + image.format) throw new BadRequestException('Formatul imaginii nu corespunde fișierului.');
    }
    return withUpload(id,bytes,input.mime,persist);
  }

  updateMedia(actor: string, content: string, id: string, input: z.infer<typeof contract.recordMediaUpdate>,article=false) {
    return commercialWrite(this.db,actor,'adventure.media.edit',content,async db => {
      const record = await lockAssetOwner(db,content,article);
      const owner = article ? 'article_id' : 'content_id';
      if (input.detached !== undefined) {
        if (!record || !['destination','experience'].includes(record.kind) || input.makeHero)
          throw new BadRequestException('Actualizează separat coperta și vizibilitatea din galerie.');
        const selected = await db.query(`SELECT 1 FROM adventure_media WHERE content_id=$1 AND id=$2 AND role IN ('hero','gallery','video')`,[content,id]);
        if (!selected.rowCount) throw new NotFoundException();
        if (input.detached) {
          const inUse = await db.query(`SELECT 1 FROM adventure_content c WHERE c.id=$1 AND (
            c.details->>'kitMediaId'=$2 OR c.details->'itinerary' @> jsonb_build_array(jsonb_build_object('mediaId',$2::text))
            OR c.details->>'featuredMediaId'=$2 OR c.details->>'videoMediaId'=$2
            OR c.details->'points' @> jsonb_build_array(jsonb_build_object('mediaId',$2::text))
            OR c.details->'highlights' @> jsonb_build_array(jsonb_build_object('mediaId',$2::text))
            OR EXISTS (SELECT 1 FROM adventure_discovery_pages p WHERE p.hero_media_id=$2::uuid)
            OR EXISTS (SELECT 1 FROM adventure_discovery_navigation n WHERE n.hero_media_id=$2::uuid)
            OR EXISTS (SELECT 1 FROM adventure_article_references r JOIN adventure_articles a ON a.id=r.article_id
              WHERE r.kind='media' AND r.target_id=$2::uuid AND r.revision=a.published_revision AND a.archived_at IS NULL)
          )`,[content,id]);
          if (inUse.rowCount) throw new ConflictException('Înlocuiește sau elimină referințele către acest material înainte de ascundere.');
        }
      }
      if (record?.kind==='experience' && input.makeHero) {
        const used=await db.query(`SELECT 1 FROM adventure_content WHERE id=$1 AND (details->>'featuredMediaId'=$2
          OR details->>'kitMediaId'=$2 OR details->'itinerary' @> jsonb_build_array(jsonb_build_object('mediaId',$2::text)))`,[content,id]);
        if (used.rowCount) throw new ConflictException('Înlocuiește imaginea din itinerar înainte să o alegi drept copertă.');
      }
      if (input.makeHero) {
        if (article || input.rights!=='cleared') throw new BadRequestException('Alege o imagine autorizată pentru copertă.');
        const candidate = await db.query(`SELECT 1 FROM adventure_media m
          WHERE m.content_id=$1 AND m.id=$2 AND m.role IN ('hero','gallery') AND m.detached_at IS NULL
          AND NOT EXISTS (SELECT 1 FROM adventure_discovery_pages p WHERE p.hero_media_id=m.id)
          AND NOT EXISTS (SELECT 1 FROM adventure_discovery_navigation n WHERE n.hero_media_id=m.id)`,[content,id]);
        if (!candidate.rowCount) throw new BadRequestException('Alege o imagine din galeria fișei.');
        await db.query(`UPDATE adventure_media SET role='gallery' WHERE content_id=$1 AND id<>$2 AND role='hero' AND detached_at IS NULL`,[content,id]);
      }
      const result = await db.query(`UPDATE adventure_media SET provenance=coalesce($12,provenance),illustrative=CASE WHEN role='evidence' THEN illustrative ELSE coalesce($13,illustrative) END,rights=$3,caption=$4,alt=$5,credit=$6,position=coalesce($7,position),
        role=CASE WHEN $8 THEN 'hero' ELSE role END,
        license_url=CASE WHEN $9 THEN $10 ELSE license_url END,
        detached_at=CASE WHEN $11::boolean THEN coalesce(detached_at,now()) WHEN NOT $11 THEN NULL ELSE detached_at END
        WHERE ${owner}=$1 AND id=$2 AND role<>'gpx'`,
      [content,id,input.rights,input.caption ?? null,input.alt ?? null,input.credit ?? null,input.position ?? null,input.makeHero ?? false,
        input.licenseUrl !== undefined,input.licenseUrl ?? null,input.detached ?? null,input.provenance ?? null,input.illustrative ?? null]);
      if (!result.rowCount) throw new NotFoundException();
      return { id };
    });
  }

  withdrawVerification(actor: string, route: string, id: string, reason: string) {
    return commercialWrite(this.db,actor,'adventure.access.withdraw',route,async db => {
      await lockContent(db,route,'route');
      const result = await db.query(`UPDATE adventure_route_verifications SET withdrawn_at=now(),withdrawn_by=$3,withdrawal_reason=$4
        WHERE route_id=$1 AND id=$2 AND withdrawn_at IS NULL`,[route,id,actor,reason]);
      if (!result.rowCount) throw new NotFoundException();
      return { id };
    });
  }

  async deliver(id: string, publicOnly: boolean, response: AssetResponse) {
    const { rows: [row] } = await this.db.pool.query<{ bucket: string; object_key: string; mime: string; role: string }>(`
      SELECT m.bucket,m.object_key,m.mime,m.role FROM adventure_media m LEFT JOIN adventure_content c ON c.id=m.content_id
      LEFT JOIN adventure_articles owner ON owner.id=m.article_id
      LEFT JOIN ${eventContentSource('$4')} visible ON visible.id=c.id LEFT JOIN adventure_route_access a ON a.id=c.id
      WHERE m.id=$1 AND m.object_key IS NOT NULL AND (
        (NOT $3 AND ($2 OR NOT coalesce(c.is_demo,owner.is_demo))) OR
        ($3 AND m.detached_at IS NULL AND (
          (m.role IN ('hero','gallery') AND m.rights='cleared' AND EXISTS (
            SELECT 1 FROM adventure_article_references rel JOIN adventure_articles article ON article.id=rel.article_id
            WHERE rel.kind='media' AND rel.target_id=m.id AND rel.revision=article.published_revision
              AND article.archived_at IS NULL AND ($4 OR NOT article.is_demo)
          )) OR ((visible.id IS NOT NULL OR (c.editorial_concept AND c.publication='published')
            OR (NOT c.is_demo AND (EXISTS (SELECT 1 FROM adventure_discovery_pages p WHERE p.hero_media_id=m.id)
              OR EXISTS (SELECT 1 FROM adventure_discovery_navigation n WHERE n.hero_media_id=m.id))))
            AND m.role IN ('hero','gallery') AND m.rights='cleared')
          OR (visible.id IS NOT NULL AND m.role='gpx' AND NOT c.is_demo AND NOT c.editorial_concept
            AND a.approved_at IS NOT NULL AND a.access='permitted' AND a.verification='verified'
            AND EXISTS(SELECT 1 FROM adventure_route_versions v WHERE v.id=a.version_id AND v.gpx_media_id=m.id))
        ))
      )`,
    [id,!publicOnly && demoContentEnabled(),publicOnly,publicOnly && localDemoDatabaseEnabled()]);
    if (!row) throw new NotFoundException();
    const client = storage();
    try {
      const file = await client.send(new GetObjectCommand({ Bucket: row.bucket, Key: row.object_key }));
      if (!file.Body) throw new NotFoundException();
      response.setHeader('Content-Type',row.mime);
      response.setHeader('X-Content-Type-Options','nosniff');
      response.setHeader('Cache-Control','private, no-store');
      if (row.role === 'gpx' || row.mime === 'application/pdf') {
        response.setHeader('Content-Disposition',row.role === 'gpx' ? 'attachment; filename="traseu.gpx"' : 'attachment; filename="dovada.pdf"');
      }
      response.end(await file.Body.transformToByteArray());
    } finally { client.destroy(); }
  }
}
