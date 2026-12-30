import { Body, ConflictException, Controller, ForbiddenException, Get, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { canonicalId, pageQuery, slug } from '../../core/commercial';
import { Database } from '../../core/database';
import { validate } from '../../core/validation';
import { requirePermission, SessionGuard, type SessionRequest, type StaffPrincipal } from '../identity/session.guard';
import { writeAudit } from '../audit/audit';

const state = z.enum(['pending','approved','rejected','history']);
const kind = z.enum(['model','product','variant','duplicate','changed','missing']);
export const newsDecision = z.strictObject({ decision:z.enum(['approved','rejected']) });
const filters = pageQuery.extend({
  period:z.enum(['initial','daily']).optional(),supplier:slug.optional(), kind:kind.optional(), state:state.optional(), q:z.string().trim().max(120).optional(),
});
const text = z.string().trim().min(1).max(500).refine(s => !s.includes('\u0000'));
export const observation = z.strictObject({
  sku:text, name:text, type:z.enum(['bike','product']), gtin:text.optional(), model:text.optional(),
  price:text.optional(), stock:text.optional(), photo:text.optional(), specs:text.optional(),
});
const count = z.int().nonnegative();
export const newsPage = z.object({
  canDecide:z.boolean(), total:count, offset:count, limit:count,
  sources:z.array(z.object({
    code:z.string(),name:z.string(), checked:z.string().nullable(), observed:z.string().nullable(),
    scope:z.string().nullable(), status:z.string().nullable(), issue:z.string().nullable(),
    lines:count, pending:count, changes:count, stale:z.boolean(),
  })),
  items:z.array(z.object({
    id:z.string(), supplier:z.string(), sku:z.string(), initial:z.boolean(), kind, state, recorded:z.string(),
    previous:observation.nullable(), proposed:observation.nullable(), decided:z.string().nullable(),
  })),
});

function access(staff:StaffPrincipal) {
  for (const permission of ['suppliers.manage','imports.read','pricing.cost.read']) requirePermission(staff,permission);
  return staff.permissions.includes('imports.review') && staff.id===process.env.SUPPLIER_NEWS_OWNER_ID;
}

@Controller('v1/staff/supplier-news')
@UseGuards(SessionGuard)
export class SupplierNewsController {
  constructor(private readonly db:Database) {}

  @Get()
  async list(@Req() {staff}:SessionRequest,@Query() query:unknown) {
    const canDecide=access(staff);
    const {supplier,period,kind,state='pending',q,limit,offset}=validate(filters,query);
    const sources=await this.db.pool.query(`
      SELECT s.code,s.name,r.checked_at AS checked,r.observed_at AS observed,r.scope,r.status,r.issue,
        coalesce(r.observed_at < now()-interval '24 hours',true) AS stale,
        coalesce(r.line_count,0) AS lines,coalesce(r.changes,0) AS changes,
        (SELECT count(*)::int FROM supplier_news n WHERE n.supplier_id=s.id AND n.state='pending' AND n.superseded_at IS NULL) AS pending
      FROM suppliers s LEFT JOIN LATERAL (
        SELECT * FROM supplier_news_runs WHERE supplier_id=s.id ORDER BY checked_at DESC LIMIT 1
      ) r ON true WHERE s.code NOT LIKE 'demo-%' ORDER BY s.name`);
    const where=`FROM supplier_news n JOIN suppliers s ON s.id=n.supplier_id
      JOIN (SELECT DISTINCT ON (supplier_id,scope) supplier_id,scope,id FROM supplier_news_runs
            WHERE status<>'error' ORDER BY supplier_id,scope,checked_at,id) first_run
        ON first_run.supplier_id=n.supplier_id AND first_run.scope=n.scope
      WHERE s.code NOT LIKE 'demo-%' AND ($1::text IS NULL OR s.code=$1) AND ($2::text IS NULL OR n.kind=$2)
      AND (CASE WHEN $3='history' THEN n.superseded_at IS NOT NULL ELSE n.state=$3 AND n.superseded_at IS NULL END)
      AND ($5::text IS NULL OR (n.run_id=first_run.id)=($5='initial'))
      AND ($4::text IS NULL OR strpos(lower(n.sku || ' ' || coalesce(n.proposed->>'name',n.previous->>'name','')),lower($4))>0)`;
    const args=[supplier,kind,state,q,period];
    const {rows:[{total}]}=await this.db.pool.query('SELECT count(*)::int AS total '+where,args);
    const start=Math.min(offset, Math.max(0,Math.floor((total-1)/limit)*limit));
    const {rows}=await this.db.pool.query(`SELECT n.id,n.run_id=first_run.id AS initial,s.name AS supplier,n.sku,n.kind,n.state,n.previous,n.proposed,
      n.recorded_at AS recorded,n.decided_at AS decided ${where} ORDER BY n.recorded_at DESC,n.id LIMIT $6 OFFSET $7`,[...args,limit,start]);
    return {canDecide,total,limit,offset:start,sources:sources.rows,items:rows};
  }

  @Post(':id/decision')
  async decide(@Req() {staff}:SessionRequest,@Param('id') raw:unknown,@Body() body:unknown) {
    if (!access(staff)) throw new ForbiddenException();
    const id=validate(canonicalId,raw);
    const {decision}=validate(newsDecision,body);
    return this.db.transaction(async client=>{
      const {rowCount}=await client.query(`UPDATE supplier_news SET state=$2,decided_by=$3,decided_at=now()
        WHERE id=$1 AND state='pending' AND superseded_at IS NULL AND (kind<>'duplicate' OR $2='rejected')`,
        [id,decision,staff.id]);
      if (!rowCount) throw new ConflictException('Proposal unavailable');
      await writeAudit(client,staff.id,'supplier-news.'+decision,id);
      return {id};
    });
  }
}
