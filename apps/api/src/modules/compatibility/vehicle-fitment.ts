import { randomUUID } from 'node:crypto';
import {
  BadRequestException, Body, ConflictException, Controller, Get, Injectable, NotFoundException,
  Param, Patch, Post, Query, Req, UseGuards,
} from '@nestjs/common';
import type { PoolClient } from 'pg';
import type { z } from 'zod';
import { canonicalId, pageQuery, rethrowWrite } from '../../core/commercial';
import { awsDemoCatalogueEnabled, demoContentEnabled, localDemoDatabaseEnabled } from '../../core/config';
import { Database } from '../../core/database';
import { validate } from '../../core/validation';
import { writeAudit } from '../audit/audit';
import { requirePermission, SessionGuard, type SessionRequest } from '../identity/session.guard';
import { fitmentInput, fitmentOptionsQuery, fitmentQuery, fitmentReview, fitmentRevision, origin, type FitmentInput } from './vehicle-fitment-contract';
import { fitmentOptions, publicFitment, readFitment } from './vehicle-fitment-register';

type Actor = SessionRequest['staff'];
type Review = z.infer<typeof fitmentReview>;
type Target = { id: string; year: number; demo: boolean };
type Assertion = {
  id: string; vehicle_variant_id: string; product_id: string; product_variant_id: string | null;
  matched_year: number | null; archived: boolean; verification_status: 'pending' | 'verified' | 'rejected';
  fitment_details: Details | null; evidence_document_id: string | null;
  verdict: 'compatible' | 'incompatible' | 'unknown'; conditions: string | null; evidence: string;
};
type Details = Omit<FitmentInput, 'productId' | 'productVariantId' | 'documentId' | 'evidence' | 'conditions' | 'verdict'> & {
  reviewReason?: string;
  demoScenario?: { reference: string; conflictEvidence?: string };
};
const read = (staff: Actor) => ['vehicles.read','products.read','compatibility.review'].forEach(grant => requirePermission(staff,grant));
const write = (staff: Actor) => { read(staff); requirePermission(staff,'vehicles.manage'); };
const parse = (key: unknown) => validate(canonicalId,key);
const emptyPage = {offset:0,limit:1};
function detailsOf(input: FitmentInput): Details {
  return {
    applicability:input.applicability,configurationIds:input.configurationIds,excludedConfigurationIds:input.excludedConfigurationIds,
    fromYear:input.fromYear,toYear:input.toYear,origin:input.origin,usage:input.usage,exclusions:input.exclusions,
    requiredComponentIds:input.requiredComponentIds,evidenceType:input.evidenceType,documentPage:input.documentPage,notes:input.notes,
  };
}

async function modelRecord(db: Pick<PoolClient, 'query'>, id: string, lock = false) {
  const {rows:[model]}=await db.query<{demo:boolean;archived:boolean}>(`
    SELECT (v.is_demo OR m.is_demo) AS demo,(v.archived_at IS NOT NULL OR m.archived_at IS NOT NULL) AS archived
    FROM vehicles v JOIN manufacturers m ON m.id=v.manufacturer_id
    WHERE v.id=$1 AND ($2 OR NOT(v.is_demo OR m.is_demo)) ${lock?'FOR UPDATE OF v':''}`,[id,demoContentEnabled()]);
  if (!model) throw new NotFoundException('Vehicle model not found');
  if (lock && model.archived) throw new ConflictException('Archived model cannot be edited');
  return model;
}

async function currentAssociation(db: PoolClient, modelId: string, association: string) {
  const {rows}=await db.query<Assertion>(`SELECT a.* FROM latest_compatibility_rules a
    JOIN vehicle_variants w ON w.id=a.vehicle_variant_id WHERE w.vehicle_id=$1
      AND (a.association_id=$2 OR (a.association_id IS NULL AND a.id=$2)) AND NOT a.archived
    ORDER BY a.sequence_no DESC`,[modelId,association]);
  if (!rows.length) throw new NotFoundException('Compatibility association not found');
  return rows;
}

async function productRecord(db: PoolClient, productId: string, sku: string | null, components: string[]) {
  const {rows:[product]}=await db.query<{mode:string|null;demo:boolean;personal:boolean;sku:boolean;componentCount:number}>(`
    WITH RECURSIVE category_tree AS (
      SELECT c.id,c.parent_id,c.slug FROM product_categories c JOIN products p ON p.category_id=c.id WHERE p.id=$1
      UNION
      SELECT c.id,c.parent_id,c.slug FROM product_categories c JOIN category_tree child ON c.id=child.parent_id
    )
    SELECT p.compatibility_mode AS mode,(p.is_demo OR coalesce(s.is_demo,false)) AS demo,
      EXISTS(SELECT 1 FROM category_tree WHERE slug ~ '^(casti|casca|echipamente-personale|echipament-personal|imbracaminte|incaltaminte|jachete|manusi|ochelari|pantaloni|cizme)(-|$)') AS personal,
      ($2::uuid IS NULL OR s.id IS NOT NULL) AS sku,
      (SELECT count(*)::int FROM product_variants k JOIN products kp ON kp.id=k.product_id
        WHERE k.id=ANY($3::uuid[]) AND kp.id<>p.id AND ($4 OR NOT(k.is_demo OR kp.is_demo))) AS "componentCount"
    FROM products p LEFT JOIN product_variants s ON s.id=$2 AND s.product_id=p.id
    WHERE p.id=$1 AND ($4 OR NOT(p.is_demo OR coalesce(s.is_demo,false))) FOR UPDATE OF p`,
    [productId,sku,components,demoContentEnabled()]);
  if (!product || !product.sku) throw new BadRequestException('Product or catalogue SKU is unavailable');
  if (product.personal || product.mode==='not_applicable')
    throw new BadRequestException('Personal equipment cannot be assigned mechanical fitment');
  if (product.componentCount!==new Set(components).size)
    throw new BadRequestException('Choose valid catalogue components from other products');
  return product;
}

async function resolveTargets(db: PoolClient, modelId: string, input: FitmentInput) {
  const {rows}=await db.query<Target>(`SELECT id,model_year AS year,is_demo AS demo FROM vehicle_variants
    WHERE vehicle_id=$1 AND publication_state IS DISTINCT FROM 'archived' AND ($2 OR NOT is_demo)
    ORDER BY model_year,id LIMIT 201 FOR SHARE`,[modelId,demoContentEnabled()]);
  if (rows.length>200) throw new BadRequestException('Explicit configuration selection is limited to models with up to 200 configurations');
  const known = new Set(rows.map(row=>row.id));
  if ([...input.configurationIds,...input.excludedConfigurationIds].some(id=>!known.has(id)))
    throw new BadRequestException('Select only active configurations from this model');
  const scoped=rows.filter(row=>input.applicability==='configurations' ? input.configurationIds.includes(row.id)
    : input.applicability==='years' ? row.year>=input.fromYear! && row.year<=input.toYear! : true);
  if (input.excludedConfigurationIds.some(id=>!scoped.some(row=>row.id===id)))
    throw new BadRequestException('An exclusion is outside the selected applicability');
  const included=scoped.filter(row=>!input.excludedConfigurationIds.includes(row.id));
  if (!included.length) throw new BadRequestException('Select at least one applicable configuration');
  if (input.applicability==='years' && (!scoped.some(row=>row.year===input.fromYear)||!scoped.some(row=>row.year===input.toYear)))
    throw new BadRequestException('Select model years supported by existing configurations');
  return included;
}

async function documentAvailable(db: PoolClient, id: string | null, modelId: string, configurations: string[]) {
  if (!id) return true;
  const {rowCount}=await db.query(`SELECT 1 FROM showroom_assets d JOIN vehicles v ON v.id=$2
    WHERE d.id=$1 AND d.kind='document' AND d.archived_at IS NULL
      AND (d.object_key IS NOT NULL OR d.external_url IS NOT NULL)
      AND NOT EXISTS (
        SELECT 1 FROM vehicle_variants w
        LEFT JOIN vehicle_model_years y ON y.vehicle_id=w.vehicle_id AND y.model_year=w.model_year
        WHERE w.id=ANY($3::uuid[]) AND NOT (
          EXISTS (SELECT 1 FROM showroom_document_applicability x WHERE x.document_id=d.id AND (
            x.variant_id=w.id OR x.manufacturer_id=v.manufacturer_id OR (
              x.vehicle_id=v.id AND (x.model_year IS NULL OR x.model_year=w.model_year)
              AND (x.generation_id IS NULL OR x.generation_id=y.generation_id)
            )
          )) OR (
            NOT EXISTS (SELECT 1 FROM showroom_document_applicability x WHERE x.document_id=d.id)
            AND (d.variant_id IS NULL OR d.variant_id=w.id) AND (d.vehicle_id IS NULL OR d.vehicle_id=v.id)
            AND (d.manufacturer_id IS NULL OR d.manufacturer_id=v.manufacturer_id)
          )
        )
      ) FOR UPDATE OF d`,[id,modelId,configurations]);
  return Boolean(rowCount);
}

async function assertNoOverlap(db: PoolClient, targets: string[], productId: string, sku: string|null, previous: Assertion[]) {
  const {rowCount}=await db.query(`SELECT 1 FROM latest_compatibility_rules
    WHERE vehicle_variant_id=ANY($1::uuid[]) AND product_id=$2
      AND (product_variant_id IS NULL OR $3::uuid IS NULL OR product_variant_id=$3)
      AND NOT archived AND NOT(id=ANY($4::uuid[])) LIMIT 1`,[targets,productId,sku,previous.map(row=>row.id)]);
  if (rowCount) throw new ConflictException('An existing association overlaps these configurations and product scope');
}
const baseVerdict = (input: FitmentInput['verdict']) => input==='conditional'?'compatible':input;
async function assertOemEvidence(db: PoolClient, targets: string[], product: string, sku: string|null,
  verdict: Assertion['verdict'], conditions: string|null, requested: Details['origin']) {
  const {rows:[facts]}=await db.query<{applies:number;conflict:boolean}>(`
    SELECT count(DISTINCT r.vehicle_variant_id) FILTER(WHERE r.product_variant_id=$3 AND r.oem_reference IS NOT NULL)::int AS applies,
      coalesce(bool_or(r.oem_verdict IS DISTINCT FROM $4 OR (r.oem_conditions IS NOT NULL AND r.oem_conditions IS DISTINCT FROM $5)),false) AS conflict
    FROM showroom_references r JOIN product_variants s ON s.id=r.product_variant_id
    WHERE r.kind='oem' AND r.active AND r.oem_status='verified' AND r.vehicle_variant_id=ANY($1::uuid[])
      AND s.product_id=$2 AND ($3::uuid IS NULL OR s.id=$3)`,[targets,product,sku,verdict,conditions]);
  if (facts.conflict) throw new ConflictException('A verified OEM record has a conflicting verdict or conditions');
  if (requested==='oem' && facts.applies!==targets.length)
    throw new ConflictException('OEM origin requires a verified reference for the selected SKU on every configuration');
}

async function append(db: PoolClient, actor: string, association: string, row: Omit<Assertion,'id'|'fitment_details'>, details: Details) {
  const id=randomUUID();
  await db.query(`INSERT INTO compatibility_assertions
    (id,association_id,vehicle_variant_id,product_id,product_variant_id,matched_year,
      verdict,evidence,conditions,archived,reviewed_by,reviewed_at,verification_status,fitment_details,evidence_document_id)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,clock_timestamp(),$12,$13,$14)`,
    [id,association,row.vehicle_variant_id,row.product_id,row.product_variant_id,row.matched_year,row.verdict,row.evidence,
      row.conditions,row.archived,actor,row.verification_status,JSON.stringify(details),row.evidence_document_id]);
  return id;
}

@Injectable()
export class VehicleFitment {
  constructor(readonly db: Database) {}
  async save(modelId: string, actor: string, input: FitmentInput, target?: {id:string;revision:string}) {
    return this.db.transaction(async db => {
      await modelRecord(db,modelId,true);
      const previous=target?await currentAssociation(db,modelId,target.id):[];
      const before=previous[0];
      if (target && before?.id!==target.revision) throw new ConflictException('Association changed. Reload and try again');
      if (before && (before.product_id!==input.productId || before.product_variant_id!==input.productVariantId))
        throw new BadRequestException('The catalogue identity of an existing association cannot change');
      const components=[...new Set(input.requiredComponentIds)];
      const product=await productRecord(db,input.productId,input.productVariantId,components);
      if (product.mode==='universal' && baseVerdict(input.verdict)==='compatible')
        throw new BadRequestException('Only exclusions or unknown results apply to universal products');
      const configurations=await resolveTargets(db,modelId,input);
      const ids=configurations.map(row=>row.id);
      await assertNoOverlap(db,ids,input.productId,input.productVariantId,previous);
      if (!await documentAvailable(db,input.documentId,modelId,ids))
        throw new BadRequestException('Select an available evidence version applicable to this model');
      const association=target?.id??randomUUID();
      const demoScenario=before?.fitment_details?.demoScenario;
      const details={...detailsOf(input),requiredComponentIds:components,...(demoScenario&&{demoScenario})};
      for (const row of previous.filter(row=>!ids.includes(row.vehicle_variant_id)))
        await append(db,actor,association,{...row,archived:true,verification_status:'pending'},row.fitment_details??details);
      let revision=association;
      for (const configuration of configurations) revision=await append(db,actor,association,{
        product_id:input.productId,product_variant_id:input.productVariantId,vehicle_variant_id:configuration.id,
        matched_year:configuration.year,verdict:baseVerdict(input.verdict),evidence:input.evidence,conditions:input.conditions,
        archived:false,verification_status:'pending',evidence_document_id:input.documentId,
      },details);
      await writeAudit(db,actor,target?'compatibility.fitment.update':'compatibility.fitment.create',modelId,'staff',{
        association, before: before ? {revision:before.id,verdict:before.verdict,evidence:before.evidence,
          documentId:before.evidence_document_id,conditions:before.conditions,settings:before.fitment_details,
          configurations:previous.map(row=>row.vehicle_variant_id),verification:before.verification_status} : null,
        after: {revision,verdict:input.verdict,evidence:input.evidence,documentId:input.documentId,conditions:input.conditions,
          settings:details,configurations:ids,verification:'pending',productId:input.productId,productVariantId:input.productVariantId},
      });
      return {id:association,revision};
    }).catch(rethrowWrite);
  }

  async review(modelId: string, association: string, actor: string, input: Review) {
    return this.db.transaction(async db => {
      const model=await modelRecord(db,modelId,true);
      const rows=await currentAssociation(db,modelId,association);
      const first=rows[0];
      if (first.id!==input.expectedRevision || first.verification_status!=='pending'||!first.fitment_details)
        throw new ConflictException('Only the current pending revision can be reviewed');
      const simulation=Boolean(model.demo && first.fitment_details.demoScenario
        && (localDemoDatabaseEnabled() || awsDemoCatalogueEnabled()));
      if (first.fitment_details.demoScenario && !simulation)
        throw new ConflictException('Demo reviews require a local development database');
      const product=await productRecord(db,first.product_id,first.product_variant_id,first.fitment_details.requiredComponentIds);
      const ids=rows.map(row=>row.vehicle_variant_id);
      if (input.status==='verified') {
        const configuration=await db.query(`SELECT 1 FROM vehicle_variants
          WHERE id=ANY($1::uuid[]) AND is_demo=$2 AND publication_state IS DISTINCT FROM 'archived' FOR SHARE`,[ids,simulation]);
        if ((!simulation && (model.demo || product.demo)) || configuration.rowCount!==ids.length)
          throw new ConflictException('Demonstration and archived configurations cannot be verified');
        if (!simulation && product.mode!=='vehicle_specific' && product.mode!=='universal')
          throw new ConflictException('Configure the compatibility mode in the product editor first');
        if (product.mode==='universal' && first.verdict==='compatible')
          throw new ConflictException('Product eligibility changed');
        const unchanged=await db.query(`SELECT count(*)::int AS count FROM vehicle_variants w
          JOIN compatibility_assertions a ON a.vehicle_variant_id=w.id AND a.matched_year=w.model_year WHERE a.id=ANY($1::uuid[])`,
        [rows.map(row=>row.id)]);
        if (unchanged.rows[0].count!==rows.length) throw new ConflictException('Configuration years changed. Review applicability first');
        if (!await documentAvailable(db,first.evidence_document_id,modelId,ids))
          throw new ConflictException('Evidence version is unavailable');
        await assertNoOverlap(db,ids,first.product_id,first.product_variant_id,rows);
        if (!simulation)
          await assertOemEvidence(db,ids,first.product_id,first.product_variant_id,first.verdict,first.conditions,first.fitment_details.origin);
        if (!simulation && first.evidence_document_id) {
          const sealed=await db.query(`UPDATE showroom_assets SET publication_sealed=true,revision=revision+1,updated_at=clock_timestamp()
            WHERE id=$1 AND NOT publication_sealed`,[first.evidence_document_id]);
          if (sealed.rowCount) await writeAudit(db,actor,'showroom.document.evidence_sealed',first.evidence_document_id,'staff',{association});
        }
      }
      let revision=first.id;
      for (const row of rows) revision=await append(db,actor,association,{...row,verification_status:input.status},{
        ...first.fitment_details,reviewReason:input.reason,
      });
      await writeAudit(db,actor,'compatibility.fitment.'+(simulation?'demo_':'')+input.status,modelId,'staff',{
        association,before:{revision:first.id,verification:first.verification_status},
        after:{revision,verification:input.status,reason:input.reason},
      });
      return {id:association,revision};
    }).catch(rethrowWrite);
  }
}

@Controller('v1/staff/showroom-manager/models/:id/fitment')
@UseGuards(SessionGuard)
export class VehicleFitmentController {
  constructor(private readonly fitment: VehicleFitment) {}
  @Get()
  async list(@Req() {staff}:SessionRequest,@Param('id') raw:unknown,@Query() query:unknown) {
    read(staff);
    const id=parse(raw),filters=validate(fitmentQuery,query);
    await modelRecord(this.fitment.db.pool,id);
    return readFitment(this.fitment.db,id,filters,demoContentEnabled(),staff.permissions.includes('vehicles.manage'));
  }
  @Get('options')
  async options(@Req() {staff}:SessionRequest,@Param('id') raw:unknown,@Query() query:unknown) {
    read(staff);
    await modelRecord(this.fitment.db.pool,parse(raw));
    return fitmentOptions(this.fitment.db,validate(fitmentOptionsQuery,query),demoContentEnabled());
  }
  @Get(':association')
  async detail(@Req() {staff}:SessionRequest,@Param('id') raw:unknown,@Param('association') association:unknown) {
    read(staff);
    const id=parse(raw),selection=parse(association);
    await modelRecord(this.fitment.db.pool,id);
    const {items:[item]}=await readFitment(this.fitment.db,id,emptyPage,demoContentEnabled(),staff.permissions.includes('vehicles.manage'),selection);
    if (!item) throw new NotFoundException('Compatibility association not found');
    return item;
  }
  @Post()
  create(@Req() {staff}:SessionRequest,@Param('id') raw:unknown,@Body() body:unknown) {
    write(staff);
    return this.fitment.save(parse(raw),staff.id,validate(fitmentInput,body));
  }
  @Patch(':association')
  update(@Req() {staff}:SessionRequest,@Param('id') raw:unknown,@Param('association') association:unknown,@Body() body:unknown) {
    write(staff);
    const {expectedRevision,fitment}=validate(fitmentRevision,body);
    return this.fitment.save(parse(raw),staff.id,fitment,{id:parse(association),revision:expectedRevision});
  }
  @Patch(':association/review')
  review(@Req() {staff}:SessionRequest,@Param('id') raw:unknown,@Param('association') association:unknown,@Body() body:unknown) {
    write(staff);
    return this.fitment.review(parse(raw),parse(association),staff.id,validate(fitmentReview,body));
  }
}

@Controller('v1/public/vehicles/:id/accessories')
export class PublicFitmentController {
  constructor(private readonly fitment: VehicleFitment) {}
  @Get()
  list(@Param('id') raw:unknown,@Query() query:unknown) {
    const {configurationId,limit,offset,origin:filterOrigin}=validate(pageQuery.extend({configurationId:canonicalId,origin:origin.optional()}),query);
    return publicFitment(this.fitment.db,parse(raw),configurationId,{limit,offset},filterOrigin);
  }
}
