import { randomUUID } from 'node:crypto';
import { BadRequestException,Body,ConflictException,Controller,Get,NotFoundException,Param,Patch,Post,Query,Req,UseGuards } from '@nestjs/common';
import type { PoolClient } from 'pg';
import type { z } from 'zod';
import { canonicalId,page,pageQuery } from '../../core/commercial';
import { Database } from '../../core/database';
import { validate } from '../../core/validation';
import { commercialWrite } from '../audit/commercial-write';
import { requirePermission,SessionGuard,type SessionRequest } from '../identity/session.guard';
import * as contract from './showroom-contract';

const read=['vehicles.read','products.read'];
const write=['vehicles.manage','products.manage'];
type Staff=SessionRequest['staff'];
const parse=(raw:unknown)=>validate(canonicalId,raw);
const state=`coalesce(r.oem_status,CASE WHEN r.active THEN 'legacy' ELSE 'archived' END)`;
const sql=`SELECT r.id,r.revision,${state} AS status,r.oem_published_at AS "publicSince",r.title,r.oem_reference AS reference,r.evidence,
  p.id AS "productId",s.id AS "productVariantId",p.name AS product,c.name AS category,s.sku,NULL::uuid AS "assetId",
  w.id AS "variantId",w.label AS variant,v.id AS "modelId",v.model,m.id AS "manufacturerId",m.name AS manufacturer,v.universe,
  w.model_year AS "modelYear",g.name AS generation,r.oem_verdict AS verdict,r.source_type AS "sourceType",r.evidence_locator AS locator,
  CASE WHEN $3::boolean OR d.visibility='public' THEN r.evidence_document_id END AS "documentId",
  r.oem_conditions AS conditions,r.oem_reason AS reason,r.reviewed_at AS "reviewedAt",a.display_name AS reviewer,
  r.supersedes_id AS "supersedesId",engine.verdict AS "engineVerdict",cost.amount_minor::text AS "amountMinor",cost.currency,
  stock.quantity::int AS "availableQuantity"
  FROM showroom_references r JOIN vehicle_variants w ON w.id=r.vehicle_variant_id JOIN vehicles v ON v.id=w.vehicle_id
  JOIN manufacturers m ON m.id=v.manufacturer_id JOIN product_variants s ON s.id=r.product_variant_id JOIN products p ON p.id=s.product_id
  JOIN product_categories c ON c.id=p.category_id LEFT JOIN staff_accounts a ON a.id=r.reviewed_by
  LEFT JOIN showroom_assets d ON d.id=r.evidence_document_id LEFT JOIN vehicle_model_years y ON y.vehicle_id=v.id AND y.model_year=w.model_year
  LEFT JOIN vehicle_generations g ON g.id=y.generation_id
  LEFT JOIN LATERAL (SELECT f.id,f.verdict FROM current_compatibility_rules f
    WHERE f.vehicle_variant_id=w.id AND f.product_id=p.id AND (f.product_variant_id=s.id OR f.product_variant_id IS NULL)
    ORDER BY (f.product_variant_id IS NOT NULL) DESC LIMIT 1) engine ON true
  LEFT JOIN LATERAL (SELECT ph.amount_minor,ph.currency FROM product_price_history ph WHERE $1 AND ph.variant_id=s.id
    ORDER BY ph.recorded_at DESC,ph.id DESC LIMIT 1) cost ON true
  LEFT JOIN LATERAL (SELECT sum(greatest(sr.physical_quantity-coalesce(h.amount,0),0)) AS quantity FROM stock_records sr
    JOIN business_locations b ON b.id=sr.location_id
    LEFT JOIN LATERAL (SELECT sum(r.quantity) AS amount FROM stock_reservations r WHERE r.location_id=sr.location_id
      AND r.variant_id=sr.variant_id AND r.status='held' AND r.expires_at>clock_timestamp()) h ON true
    WHERE $2 AND sr.variant_id=s.id AND NOT b.is_demo) stock ON true
  WHERE r.kind='oem' AND NOT(m.is_demo OR v.is_demo OR w.is_demo OR s.is_demo OR p.is_demo)`;
type Entry=z.infer<typeof contract.oemCreate>;

@Controller('v1/staff/showroom-oem')
@UseGuards(SessionGuard)
export class ShowroomOemController {
  constructor(private readonly db:Database) {}
  @Get()
  async list(@Req() {staff}:SessionRequest,@Query() raw:unknown) {
    read.forEach(permission=>requirePermission(staff,permission));
    const f=validate(contract.oemFilters,raw);
    const {rows:[record]}=await this.db.pool.query(`WITH base AS MATERIALIZED (${sql}),filtered AS (SELECT * FROM base
      WHERE ($4::text IS NULL OR strpos(lower(concat_ws(' ',title,product,reference,manufacturer,model,variant,sku)),lower($4))>0)
        AND ($5::text IS NULL OR status=$5) AND ($6::text IS NULL OR universe=$6) AND ($7::uuid IS NULL OR "manufacturerId"=$7)
        AND ($8::uuid IS NULL OR "modelId"=$8) AND ($9::uuid IS NULL OR "variantId"=$9) AND ($10::uuid IS NULL OR "productId"=$10)
        AND ($11::int IS NULL OR "modelYear"=$11)
        AND ($15::text IS NULL OR verdict=$15)
        AND CASE $14::text WHEN 'review' THEN status IN ('review','conflict')
          WHEN 'references' THEN reference IS NOT NULL WHEN 'verified' THEN status='verified' ELSE true END),records AS
      (SELECT * FROM filtered ORDER BY manufacturer,CASE WHEN $14='references' THEN reference END,model,title,id LIMIT $12 OFFSET $13)
      SELECT coalesce((SELECT jsonb_agg(to_jsonb(records) ORDER BY manufacturer,CASE WHEN $14='references' THEN reference END,model,title,id) FROM records),'[]') AS items,
      (SELECT count(*)::int FROM filtered) AS total,
      (SELECT jsonb_build_object('total',count(DISTINCT "productId"),'verified',count(*) FILTER(WHERE status='verified'),
        'review',count(*) FILTER(WHERE status IN ('review','conflict')),'models',count(DISTINCT "modelId") FILTER(WHERE status='verified'),
        'fitment',count(*) FILTER(WHERE "engineVerdict" IS NOT NULL AND status='verified')) FROM filtered) AS summary`,
    [...access(staff),f.q??null,f.status??null,f.universe??null,f.manufacturerId??null,f.modelId??null,f.variantId??null,f.productId??null,f.year??null,
      f.limit,f.offset,f.view??'registry',f.verdict??null]);
    return {...record,limit:f.limit,offset:f.offset,hasMore:f.offset+f.limit<record.total};
  }
  @Get(':id')
  async detail(@Req() {staff}:SessionRequest,@Param('id') raw:unknown) {
    read.forEach(permission=>requirePermission(staff,permission));
    const {rows:[record]}=await this.db.pool.query(sql+' AND r.id=$4',[...access(staff),parse(raw)]);
    if (!record) throw new NotFoundException();
    return record;
  }
  @Post()
  create(@Req() {staff}:SessionRequest,@Body() raw:unknown) {
    write.forEach(permission=>requirePermission(staff,permission));
    const input=validate(contract.oemCreate,raw),id=randomUUID();
    return commercialWrite(this.db,staff.id,'showroom.oem.create',id,db=>createOem(db,id,staff.id,input,staff.permissions.includes('vehicles.manage')));
  }
  @Patch(':id')
  update(@Req() {staff}:SessionRequest,@Param('id') rawId:unknown,@Body() raw:unknown) {
    write.forEach(permission=>requirePermission(staff,permission));
    const input=validate(contract.oemUpdate,raw),id=parse(rawId);
    return commercialWrite(this.db,staff.id,'showroom.oem.update',id,async db=>{
      const record=await lockOem(db,id,input.expectedRevision);
      if (['verified','archived'].includes(record.oem_status)||!record.active) throw new ConflictException('Keep prior evidence and create a new revision');
      if (record.supersedes_id!==input.supersedesId) throw new ConflictException('The documented predecessor cannot be changed');
      await validateOem(db,input,staff.permissions.includes('vehicles.manage'));
      await db.query(`UPDATE showroom_references SET vehicle_variant_id=$2,product_variant_id=$3,title=$4,oem_reference=$5,evidence=$6,
        source_type=$7,evidence_locator=$8,evidence_document_id=$9,oem_verdict=$10,oem_conditions=$11,oem_status='draft',
        oem_reason=NULL,reviewed_by=NULL,reviewed_at=NULL,compatibility_rule_id=NULL WHERE id=$1`,[id,...values(input)]);
      return touch(db,id);
    });
  }
  @Patch(':id/lifecycle')
  lifecycle(@Req() {staff}:SessionRequest,@Param('id') rawId:unknown,@Body() raw:unknown) {
    write.forEach(permission=>requirePermission(staff,permission));
    const input=validate(contract.oemLifecycle,raw),id=parse(rawId);
    if (['verified','rejected','conflict'].includes(input.status)) requirePermission(staff,'compatibility.review');
    return commercialWrite(this.db,staff.id,'showroom.oem.'+input.status,id,async db=>{
      const current=await lockOem(db,id,input.expectedRevision);
      const from=current.oem_status??(current.active?'legacy':'archived');
      if(input.status==='publish'||input.status==='withdraw'){
        requirePermission(staff,'vehicles.publish');
        if(from!=='verified'||!current.active||!current.reviewed_at||!current.oem_reference||
          Boolean(current.oem_published_at)===(input.status==='publish'))throw new ConflictException('Review and publish separately');
        if(input.status==='publish'){
          await db.query("SELECT pg_advisory_xact_lock(hashtext($1), hashtext($2))",[current.vehicle_variant_id,current.product_variant_id]);
          const duplicate=await db.query(`SELECT 1 FROM showroom_references WHERE kind='oem' AND active AND oem_published_at IS NOT NULL
            AND vehicle_variant_id=$1 AND product_variant_id=$2`,[current.vehicle_variant_id,current.product_variant_id]);
          if(duplicate.rowCount)throw new ConflictException('Already published');
        }
        await db.query('UPDATE showroom_references SET oem_published_at=CASE WHEN $2 THEN clock_timestamp() END WHERE id=$1',[id,input.status==='publish']);
        return touch(db,id);
      }
      const allowed:Record<string,string[]>={legacy:['archived'],draft:['review','archived'],review:['verified','conflict','rejected','draft','archived'],
        conflict:['review','rejected','archived'],rejected:['draft','archived'],verified:['archived'],archived:[]};
      if (!allowed[from]?.includes(input.status)) throw new ConflictException('Invalid OEM transition');
      let status:string=input.status,ruleId:null|string=null;
      if (status==='verified') {
        await db.query("SELECT pg_advisory_xact_lock(hashtext($1),hashtext($2))",[current.vehicle_variant_id,current.product_variant_id]);
        await db.query(`SELECT p.id FROM products p JOIN product_variants s ON s.product_id=p.id WHERE s.id=$1 FOR UPDATE OF p`,
          [current.product_variant_id]);
        if (current.evidence_document_id) {
          const doc=await db.query(`SELECT 1 FROM showroom_assets WHERE id=$1 AND kind='document' AND archived_at IS NULL
            AND (object_key IS NOT NULL OR external_url IS NOT NULL) FOR SHARE`,[current.evidence_document_id]);
          if (!doc.rowCount) throw new ConflictException('The evidence version is unavailable');
        }
        const {rows:[rule]}=await db.query(`SELECT a.id,a.verdict,a.conditions FROM current_compatibility_rules a
          JOIN product_variants s ON s.id=$2 WHERE a.vehicle_variant_id=$1 AND a.product_id=s.product_id
          AND (a.product_variant_id=s.id OR a.product_variant_id IS NULL) ORDER BY (a.product_variant_id IS NOT NULL) DESC LIMIT 1`,
        [current.vehicle_variant_id,current.product_variant_id]);
        const differing=await db.query(`SELECT 1 FROM showroom_references WHERE id<>$1 AND vehicle_variant_id=$2
          AND product_variant_id=$3 AND oem_status='verified' AND oem_verdict<>$4 AND id IS DISTINCT FROM $5::uuid LIMIT 1`,
        [id,current.vehicle_variant_id,current.product_variant_id,current.oem_verdict,current.supersedes_id]);
        if (differing.rowCount || (rule&&(rule.verdict!==current.oem_verdict||rule.conditions!==current.oem_conditions))) status='conflict';
        else if (rule&&(!current.oem_conditions||rule.conditions===current.oem_conditions)) ruleId=rule.id;
      }
      await db.query(`UPDATE showroom_references SET oem_status=$2,oem_reason=$3,oem_published_at=NULL,
        reviewed_by=CASE WHEN $4 THEN $5 ELSE reviewed_by END,reviewed_at=CASE WHEN $4 THEN clock_timestamp() ELSE reviewed_at END,
        active=$2<>'archived',compatibility_rule_id=coalesce($6,compatibility_rule_id) WHERE id=$1`,
      [id,status,input.reason,['verified','conflict','rejected'].includes(status),staff.id,ruleId]);
      if (status==='verified'&&current.supersedes_id) await db.query(`UPDATE showroom_references SET oem_status='archived',active=false,oem_published_at=NULL,
        revision=revision+1,updated_at=clock_timestamp() WHERE id=$1 AND kind='oem'`,[current.supersedes_id]);
      return touch(db,id);
    });
  }
  @Get(':id/audit')
  async audit(@Req() {staff}:SessionRequest,@Param('id') rawId:unknown,@Query() raw:unknown) {
    requirePermission(staff,'staff.audit.read');
    const f=validate(pageQuery,raw),id=parse(rawId);
    await this.detail({staff} as SessionRequest,id);
    const {rows}=await this.db.pool.query(`SELECT e.id,e.action,s.display_name AS actor,e.recorded_at AS "recordedAt",e.change_summary AS changes
      FROM audit_events e LEFT JOIN staff_accounts s ON s.id=e.actor_id WHERE e.resource_id=$1 ORDER BY e.recorded_at DESC,e.id LIMIT $2 OFFSET $3`,
    [id,f.limit+1,f.offset]);
    return page(rows,f);
  }
}
function access(staff:Staff) {
  return [staff.permissions.includes('pricing.read'),staff.permissions.includes('inventory.read')&&staff.permissions.includes('locations.all'),
    staff.permissions.includes('vehicles.manage')];
}
function values(input:Entry) {
  return [input.variantId,input.productVariantId,input.title,input.reference,input.evidence,input.sourceType,input.locator,input.documentId,
    input.verdict,input.conditions];
}
export async function validateOem(db:PoolClient,input:Entry,privateAccess:boolean) {
  const {rows:[targets]}=await db.query(`SELECT
    EXISTS(SELECT 1 FROM vehicle_variants w JOIN vehicles v ON v.id=w.vehicle_id JOIN manufacturers m ON m.id=v.manufacturer_id
      WHERE w.id=$1 AND NOT(w.is_demo OR v.is_demo OR m.is_demo)) AS vehicle,
    EXISTS(SELECT 1 FROM product_variants s JOIN products p ON p.id=s.product_id WHERE s.id=$2 AND NOT(s.is_demo OR p.is_demo)) AS sku,
    ($3::uuid IS NULL OR EXISTS(SELECT 1 FROM showroom_assets WHERE id=$3 AND kind='document' AND archived_at IS NULL
      AND ($4 OR visibility='public') AND (object_key IS NOT NULL OR external_url IS NOT NULL))) AS evidence`,
    [input.variantId,input.productVariantId,input.documentId,privateAccess]);
  if (!targets.vehicle||!targets.sku||!targets.evidence) throw new BadRequestException('Select valid operational targets and an available evidence version');
}
export async function createOem(db:PoolClient,id:string,actor:string,input:Entry,privateAccess:boolean) {
  await validateOem(db,input,privateAccess);
  if (input.supersedesId) {
    await lockOem(db,input.supersedesId);
    if ((await db.query("SELECT 1 FROM showroom_references WHERE supersedes_id=$1 AND oem_status<>'archived' LIMIT 1",[input.supersedesId])).rowCount)
      throw new ConflictException('A revision is already in progress');
  }
  await db.query(`INSERT INTO showroom_references(id,vehicle_variant_id,product_variant_id,title,oem_reference,evidence,
    source_type,evidence_locator,evidence_document_id,oem_verdict,oem_conditions,kind,created_by,oem_status,supersedes_id,updated_at)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'oem',$12,'draft',$13,clock_timestamp())`,
  [id,...values(input),actor,input.supersedesId]);
  return {id,revision:1};
}
async function lockOem(db:PoolClient,id:string,revision?:number) {
  const {rows:[record]}=await db.query("SELECT * FROM showroom_references WHERE id=$1 AND kind='oem' FOR UPDATE",[id]);
  if (!record) throw new NotFoundException();
  if (revision!==undefined&&record.revision!==revision) throw new ConflictException('OEM revision changed');
  return record;
}
async function touch(db:PoolClient,id:string) {
  const {rows:[result]}=await db.query(`UPDATE showroom_references SET revision=revision+1,updated_at=clock_timestamp()
    WHERE id=$1 RETURNING id,revision`,[id]);
  return result;
}
