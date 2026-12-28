import { BadRequestException } from '@nestjs/common';
import type { PoolClient } from 'pg';
import type { z } from 'zod';
import type { contentInput, destinationDetails } from './contracts';

type Destination = Extract<z.infer<typeof contentInput>, {kind:'destination'}>;
type Verification = NonNullable<z.infer<typeof destinationDetails>['verification']>;

export async function saveDestinationRelations(db: PoolClient, actor: string, id: string, input: Destination) {
  for (const [kind, ids] of [['route',input.routeIds],['experience',input.experienceIds]] as const) {
    if (!ids) continue;
    const wanted = [...new Set(ids)];
    const found = await db.query(`SELECT c.id FROM adventure_content c
      WHERE c.id=ANY($1::uuid[]) AND c.kind=$2 AND NOT c.is_demo AND (c.publication<>'archived'
        OR EXISTS (SELECT 1 FROM adventure_links l WHERE l.source_id=c.id AND l.target_id=$3 AND l.role='destination'))`, [wanted,kind,id]);
    if (found.rowCount !== wanted.length) throw new BadRequestException('Alege fișe canonice active pentru destinație.');
    const removed = await db.query<{source_id:string}>(`DELETE FROM adventure_links l USING adventure_content other
      WHERE l.target_id=$1 AND l.source_kind=$2 AND l.role='destination' AND other.id=l.source_id
        AND NOT other.is_demo AND NOT (l.source_id=ANY($3::uuid[])) RETURNING l.source_id`, [id,kind,wanted]);
    const added = await db.query<{source_id:string}>(`INSERT INTO adventure_links (source_id,source_kind,target_id,target_kind,role)
      SELECT source_id,$2,$1,'destination','destination' FROM unnest($3::uuid[]) AS source_id
      ON CONFLICT DO NOTHING RETURNING source_id`, [id,kind,wanted]);
    const changed = [...removed.rows,...added.rows].map(row => row.source_id);
    if (changed.length) {
      await db.query(`UPDATE adventure_content SET updated_by=$2, updated_at=now(), revision=revision+1
        WHERE id=ANY($1::uuid[])`, [changed,actor]);
    }
  }
  if (input.collectionIds) {
    const wanted = [...new Set(input.collectionIds)];
    const found = await db.query(`SELECT c.id FROM adventure_content c
      WHERE c.id=ANY($1::uuid[]) AND c.kind='season' AND NOT c.is_demo AND (c.publication='published'
        OR EXISTS (SELECT 1 FROM adventure_links l WHERE l.source_id=c.id AND l.target_id=$2 AND l.role='related'))`, [wanted,id]);
    if (found.rowCount !== wanted.length) throw new BadRequestException('Alege colecții Adventure 365 publicate.');
    await db.query(`DELETE FROM adventure_links l USING adventure_content other
      WHERE l.role='related' AND other.id=l.source_id AND l.target_id=$1 AND other.kind='season'
        AND NOT other.is_demo AND NOT (l.source_id=ANY($2::uuid[]))`, [id,wanted]);
    await db.query(`INSERT INTO adventure_links (source_id,source_kind,target_id,target_kind,role)
      SELECT source_id,'season',$1,'destination','related' FROM unnest($2::uuid[]) AS source_id
      ON CONFLICT DO NOTHING`, [id,wanted]);
  }
}

export async function validateDestinationMedia(db: PoolClient, id: string, {details}: Destination) {
  const imageIds = new Set([
    details.featuredMediaId, ...(details.points ?? []).map(point => point.mediaId),
    ...(details.highlights ?? []).map(highlight => highlight.mediaId),
  ].filter((id):id is string => !!id));
  if (imageIds.size) {
    const selected = await db.query(`SELECT id FROM adventure_media
      WHERE content_id=$1 AND id=ANY($2::uuid[]) AND role IN ('hero','gallery') AND detached_at IS NULL`, [id,[...imageIds]]);
    if (selected.rowCount !== imageIds.size) throw new BadRequestException('Alege imagini din fișa destinației.');
  }
  if (details.videoMediaId) {
    const selected = await db.query(`SELECT id FROM adventure_media
      WHERE content_id=$1 AND id=$2 AND role='video' AND detached_at IS NULL`, [id,details.videoMediaId]);
    if (!selected.rowCount) throw new BadRequestException('Alege un material video din fișa destinației.');
  }
}

export async function recordDestinationVerification(db: PoolClient, id: string, revision: number, actor: string,
  previous?: Verification, next?: Verification) {
  if (previous?.status === next?.status && previous?.verifiedOn === next?.verifiedOn && previous?.notes === next?.notes) return;
  if (next?.verifiedOn) {
    const { rows:[date] } = await db.query<{valid:boolean}>(`SELECT $1::date <= (now() AT TIME ZONE 'Europe/Bucharest')::date AS valid`, [next.verifiedOn]);
    if (!date.valid) throw new BadRequestException('Data verificării nu poate fi în viitor.');
  }
  await db.query(`INSERT INTO adventure_destination_verifications
    (destination_id,content_revision,status,verified_on,notes,recorded_by) VALUES ($1,$2,$3,$4,$5,$6)`,
  [id,revision,next?.status ?? null,next?.verifiedOn ?? null,next?.notes ?? null,actor]);
}
