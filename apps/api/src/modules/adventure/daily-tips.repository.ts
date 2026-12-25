import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { PoolClient } from 'pg';
import type { z } from 'zod';
import { page } from '../../core/commercial';
import { Database } from '../../core/database';
import { commercialWrite } from '../audit/commercial-write';
import { checkRevision, paged } from './content.repository';
import * as contract from './daily-tips.contract';

type Fields = z.infer<typeof contract.fields>;
type StaffTip = z.infer<typeof contract.staffTip>;
type LockedTip = Pick<StaffTip, 'version' | 'workingState' | 'publishedVersion' | 'withdrawnAt'>;

const localDay = "(statement_timestamp() AT TIME ZONE 'Europe/Bucharest')::date";
const publicationTime = "coalesce(t.scheduled_for::timestamp AT TIME ZONE 'Europe/Bucharest',t.first_published_at)";
export const publicDailyTipVisibility = `t.published_version IS NOT NULL AND t.withdrawn_at IS NULL
  AND ${publicationTime} <= statement_timestamp()`;
const publication = `CASE WHEN withdrawn_at IS NOT NULL THEN 'archived'
  WHEN scheduled_for > ${localDay} THEN 'scheduled'
  WHEN published_version IS NOT NULL THEN 'published' ELSE working_state END`;
const staffFields = `id, headline, content, universe, category, version, ${publication} AS publication,
  working_state AS "workingState", updated_at AS "updatedAt", first_published_at AS "publishedAt",
  published_version AS "publishedVersion", scheduled_for AS "scheduledFor", withdrawn_at AS "withdrawnAt"`;

async function lock(db: PoolClient, id: string, expectedVersion: number) {
  const { rows: [tip] } = await db.query<LockedTip>(`
    SELECT version, working_state AS "workingState", published_version AS "publishedVersion",
      withdrawn_at AS "withdrawnAt" FROM adventure_daily_tips WHERE id=$1 FOR UPDATE`, [id]);
  if (!tip) throw new NotFoundException('Sfatul nu există.');
  checkRevision(expectedVersion, tip.version);
  return tip;
}

function requireTransition(allowed: boolean) {
  if (!allowed) throw new ConflictException('Acțiunea nu este disponibilă în starea curentă.');
}

async function writePublication(db: PoolClient, id: string, actor: string, scheduledFor?: string) {
  await db.query(`WITH publication AS (
    INSERT INTO adventure_daily_tip_publications
      (tip_id,version,headline,content,universe,category,published_by,published_at)
    SELECT id,version+1,headline,content,universe,category,$2,statement_timestamp()
    FROM adventure_daily_tips WHERE id=$1
    RETURNING version,published_at
  )
  UPDATE adventure_daily_tips SET working_state=NULL,published_version=publication.version,
    first_published_at=coalesce(first_published_at,publication.published_at),withdrawn_at=NULL,
    scheduled_for=coalesce($3::date,scheduled_for),version=publication.version,
    updated_by=$2,updated_at=publication.published_at
  FROM publication WHERE id=$1`, [id, actor, scheduledFor ?? null]);
}

@Injectable()
export class DailyTips {
  constructor(private readonly db: Database) {}

  async publicList(filters: z.infer<typeof contract.publicQuery>) {
    const { rows } = await this.db.pool.query<z.infer<typeof contract.publicTip>>(`
      SELECT t.id, p.headline, p.content, p.universe, p.category, ${publicationTime} AS "publishedAt"
      FROM adventure_daily_tips t
      JOIN adventure_daily_tip_publications p ON p.tip_id=t.id AND p.version=t.published_version
      WHERE ${publicDailyTipVisibility}
        AND (NOT $3::boolean OR (${publicationTime} AT TIME ZONE 'Europe/Bucharest')::date=${localDay})
      ORDER BY CASE WHEN $3 AND t.scheduled_for IS NOT NULL THEN 0 ELSE 1 END, "publishedAt" DESC, t.id
      LIMIT $1 OFFSET $2`, [filters.limit + 1, filters.offset, filters.scope === 'today']);
    return page(rows, filters);
  }

  staffList(filters: z.infer<typeof contract.staffQuery>) {
    return paged<StaffTip>(this.db.pool, `SELECT ${staffFields} FROM adventure_daily_tips
      WHERE ($1::text IS NULL OR strpos(lower(headline), lower($1))>0)
        AND ($2::text IS NULL OR (${publication})=$2)`,
    [filters.q ?? null, filters.publication ?? null], filters, '"updatedAt" DESC');
  }

  async get(id: string) {
    const { rows: [tip] } = await this.db.pool.query<StaffTip>(
      `SELECT ${staffFields} FROM adventure_daily_tips WHERE id=$1`, [id]);
    if (!tip) throw new NotFoundException('Sfatul nu există.');
    return tip;
  }

  create(actor: string, input: Fields) {
    const id = randomUUID();
    return commercialWrite(this.db, actor, 'adventure.daily-tip.create', id, async db => {
      await db.query(`INSERT INTO adventure_daily_tips (id,headline,content,universe,category,created_by,updated_by)
        VALUES ($1,$2,$3,$4,$5,$6,$6)`, [id, input.headline, input.content, input.universe, input.category, actor]);
      return { id };
    });
  }

  save(actor: string, id: string, input: z.infer<typeof contract.edit>) {
    return commercialWrite(this.db, actor, 'adventure.daily-tip.edit', id, async db => {
      const tip = await lock(db, id, input.expectedVersion);
      requireTransition(tip.workingState === 'draft');
      await db.query(`UPDATE adventure_daily_tips SET headline=$3,content=$4,universe=$5,category=$6,
        version=version+1,updated_by=$2,updated_at=now() WHERE id=$1`,
      [id, actor, input.headline, input.content, input.universe, input.category]);
      return { id };
    });
  }

  schedule(actor: string, id: string, input: z.infer<typeof contract.schedule>) {
    return commercialWrite(this.db, actor, 'adventure.daily-tip.schedule', id, async db => {
      const tip = await lock(db, id, input.expectedVersion);
      const { rows: [date] } = await db.query<{ available: boolean }>(
        `SELECT $1::date >= ${localDay} AS available`, [input.date]);
      if (!date.available) throw new BadRequestException('Alege ziua curentă sau o dată viitoare.');
      const reviewing = tip.workingState === 'review';
      requireTransition(reviewing || (tip.publishedVersion !== null && tip.withdrawnAt === null && tip.workingState === null));

      if (reviewing) {
        await writePublication(db, id, actor, input.date);
      } else {
        await db.query(`UPDATE adventure_daily_tips SET scheduled_for=$3,
          version=version+1,updated_by=$2,updated_at=statement_timestamp()
          WHERE id=$1`, [id, actor, input.date]);
      }
      return { id };
    });
  }

  transition(actor: string, id: string, input: z.infer<typeof contract.lifecycle>) {
    return commercialWrite(this.db, actor, 'adventure.daily-tip.' + input.action, id, async db => {
      const tip = await lock(db, id, input.expectedVersion);
      switch (input.action) {
        case 'submit':
          requireTransition(tip.workingState === 'draft');
          await db.query("UPDATE adventure_daily_tips SET working_state='review' WHERE id=$1", [id]);
          break;
        case 'return':
          requireTransition(tip.workingState === 'review');
          await db.query("UPDATE adventure_daily_tips SET working_state='draft' WHERE id=$1", [id]);
          break;
        case 'revise':
          requireTransition(tip.workingState === null && tip.publishedVersion !== null);
          await db.query("UPDATE adventure_daily_tips SET working_state='draft' WHERE id=$1", [id]);
          break;
        case 'publish':
          requireTransition(tip.workingState === 'review');
          await writePublication(db, id, actor);
          return { id };
        case 'withdraw':
          requireTransition(tip.publishedVersion !== null && tip.withdrawnAt === null);
          await db.query('UPDATE adventure_daily_tips SET withdrawn_at=now() WHERE id=$1', [id]);
          break;
      }
      await db.query('UPDATE adventure_daily_tips SET version=version+1,updated_by=$2,updated_at=now() WHERE id=$1', [id, actor]);
      return { id };
    });
  }
}
