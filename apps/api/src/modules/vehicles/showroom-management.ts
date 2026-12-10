import { randomUUID } from 'node:crypto';
import { BadRequestException, Body, ConflictException, Controller, Get, Injectable, NotFoundException, Param,
  Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import type { PoolClient,QueryResultRow } from 'pg';
import { z } from 'zod';
import { canonicalId,page,pageQuery,rethrowWrite } from '../../core/commercial';
import { createSlug } from '../../core/catalogue-slug';
import { demoContentEnabled } from '../../core/config';
import { Database } from '../../core/database';
import { validate } from '../../core/validation';
import { writeAudit } from '../audit/audit';
import { commercialWrite } from '../audit/commercial-write';
import { requirePermission, SessionGuard,type SessionRequest } from '../identity/session.guard';
import * as contract from './showroom-contract';
import { showroomDemonstration } from './showroom-demonstration';
import { getShowroomRecord,publicRow,showroomPage,visibleVariant,type Register } from './showroom-register';

export type Owner = z.infer<typeof contract.showroomKind>;
const table = { manufacturers:'manufacturers',models:'vehicles',configurations:'vehicle_variants',listings:'vehicle_listings' } as const;
type Staff = SessionRequest['staff'];
const readGrant = (kind:Register) => kind==='manufacturers'?'manufacturers.read':'vehicles.read';
export const writeGrant = (kind:Register) => kind==='manufacturers'?'manufacturers.manage':'vehicles.manage';

export async function lockShowroom(db:PoolClient,kind:Register,id:string,revision?:number) {
  const {rows:[row]}=await db.query(`SELECT * FROM ${table[kind]} WHERE id=$1 AND NOT is_demo FOR UPDATE`,[id]);
  if (!row) throw new NotFoundException('Operational showroom record required');
  if (revision!==undefined && row.revision!==revision) throw new ConflictException('Showroom revision changed');
  return row;
}
export async function touchShowroom(db:PoolClient,kind:Register,id:string) {
  const {rows:[result]}=await db.query(`UPDATE ${table[kind]} SET revision=revision+1,updated_at=clock_timestamp()
    WHERE id=$1 RETURNING id,revision`,[id]);
  return result as {id:string;revision:number};
}
function readAccess(staff:Staff,kind:Register) {
  requirePermission(staff,readGrant(kind));
  return kind==='listings'?staff.permissions.includes('sales.enquiries.read'):staff.permissions.includes(writeGrant(kind));
}
function safeSpecs(values:Record<string,unknown>) {
  return Object.fromEntries(Object.entries(values).filter(([key])=>!['constructor','prototype','__proto__'].includes(key)));
}
export async function publicationChecks(db:PoolClient,kind:'manufacturers'|'models',row:QueryResultRow) {
  const blocking:string[]=[];
  if (row.is_demo) blocking.push('demo');
  if (!String(row.name??row.model??'').trim() ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(row.slug)) blocking.push('identity');
  if (kind==='models' && !(await db.query('SELECT 1 FROM manufacturers WHERE id=$1 AND published_at IS NOT NULL AND archived_at IS NULL AND NOT is_demo',
    [row.manufacturer_id])).rowCount) blocking.push('manufacturer');
  return blocking;
}

@Injectable()
export class ShowroomManagement {
  constructor(private readonly database:Database) {}

  write(staff:Staff,kind:Register,id:string,action:string,save:(db:PoolClient)=>Promise<{id:string;revision:number}>) {
    requirePermission(staff,writeGrant(kind));
    return commercialWrite(this.database,staff.id,'showroom.'+kind+'.'+action,id,save);
  }

  async detail(staff:Staff,kind:Register,id:string) {
    const record=await getShowroomRecord(this.database,kind,id,demoContentEnabled(),readAccess(staff,kind));
    if (kind==='manufacturers') {
      const {rows:locations}=await this.database.pool.query(`SELECT l.id,l.name,r.capabilities FROM showroom_dealer_locations r
        JOIN business_locations l ON l.id=r.location_id WHERE r.manufacturer_id=$1 ORDER BY l.name,l.id`,[id]);
      return { ...publicRow(kind,record),officialName:record.officialName,configuredUniverses:record.configuredUniverses,
        slugLocked:record.slugLocked,profile:record.profile,relationship:record.relationship,locations,
        readiness:{eligible:!record.isDemo,blocking:record.isDemo?['demo']:[],hasPublishedModels:false} };
    }
    if (kind==='models') {
      const [{rows:generationRows},{rows:yearRows},demo]=await Promise.all([
        this.database.pool.query(`SELECT id,name,production_start AS "productionStart",production_end AS "productionEnd"
          FROM vehicle_generations WHERE vehicle_id=$1 ORDER BY production_start NULLS LAST,name,id`,[id]),
        this.database.pool.query(`SELECT y.model_year AS year,y.generation_id AS "generationId",false AS inferred FROM vehicle_model_years y WHERE y.vehicle_id=$1
          UNION ALL SELECT DISTINCT w.model_year,NULL::uuid,true FROM vehicle_variants w WHERE w.vehicle_id=$1
          AND ($2 OR NOT w.is_demo) AND NOT EXISTS(SELECT 1 FROM vehicle_model_years y WHERE y.vehicle_id=$1 AND y.model_year=w.model_year)
          ORDER BY year DESC`,[id,demoContentEnabled()]),
        record.isDemo?showroomDemonstration(this.database,id):undefined,
      ]);
      const blocking=[...(record.isDemo?['demo']:[]),...(!record.manufacturerPublished?['manufacturer']:[])];
      return { ...publicRow(kind,record),discipline:record.discipline??demo?.segment??null,
        profile:demo?{...record.profile,description:record.profile.description||demo.content.summary,
          extendedDescription:record.profile.extendedDescription||demo.content.introduction}:record.profile,
        slugLocked:record.slugLocked,specifications:demo?{...demo.specs,...record.specifications}:record.specifications,
        demonstration:demo?.content,
        generationRows,yearRows,readiness:{eligible:!blocking.length,blocking,hasPublishedModels:false} };
    }
    return publicRow(kind,record);
  }

  createManufacturer(staff:Staff,input:z.infer<typeof contract.manufacturerCreate>) {
    const id=randomUUID();
    return this.write(staff,'manufacturers',id,'create',async db=>{
      const slug=await createSlug(db,'manufacturers',input.name,input.slug);
      await uniqueName(db,'manufacturers',input.name,id);
      await db.query(`INSERT INTO manufacturers(id,slug,name,universes,profile,updated_at) VALUES($1,$2,$3,$4,$5,clock_timestamp())`,
        [id,slug,input.name,[...new Set(input.universes)],{website:input.website}]);
      return {id,revision:1};
    });
  }

  updateManufacturer(staff:Staff,id:string,input:z.infer<typeof contract.manufacturerIdentity>) {
    return this.write(staff,'manufacturers',id,'identity',async db=>{
      await createSlug(db,'manufacturers',input.name,input.slug);
      const row=await lockShowroom(db,'manufacturers',id,input.expectedRevision);
      editable(row);
      if (row.slug_locked && row.slug!==input.slug) throw new ConflictException('Published URL is preserved');
      if (row.name!==input.name) await uniqueName(db,'manufacturers',input.name,id);
      const {displayName,website,country,extendedDescription}=input;
      await db.query(`UPDATE manufacturers SET name=$2,slug=$3,universes=$4,description=$5,profile=profile||$6::jsonb WHERE id=$1`,
        [id,input.name,input.slug,[...new Set(input.universes)],input.description||null,{displayName,website,country,extendedDescription}]);
      return touchShowroom(db,'manufacturers',id);
    });
  }

  createModel(staff:Staff,input:z.infer<typeof contract.modelCreate>) {
    const id=randomUUID();
    return this.write(staff,'models',id,'create',async db=>{
      editable(await lockShowroom(db,'manufacturers',input.manufacturerId));
      const slug=await createSlug(db,'vehicles',input.model,input.slug);
      await uniqueModel(db,input.manufacturerId,input.model,input.universe,id);
      await db.query(`INSERT INTO vehicles(id,manufacturer_id,model,slug,universe,discipline,profile,updated_at)
        VALUES($1,$2,$3,$4,$5,$6,$7,clock_timestamp())`,
      [id,input.manufacturerId,input.model,slug,input.universe,input.discipline??null,{description:input.description}]);
      return {id,revision:1};
    });
  }

  updateModel(staff:Staff,id:string,input:z.infer<typeof contract.modelIdentity>) {
    return this.write(staff,'models',id,'identity',async db=>{
      editable(await lockShowroom(db,'manufacturers',input.manufacturerId));
      const row=await lockShowroom(db,'models',id,input.expectedRevision);
      editable(row);
      if (row.slug_locked && (row.slug!==input.slug || row.manufacturer_id!==input.manufacturerId || row.universe!==input.universe))
        throw new ConflictException('Published URL is preserved');
      if ((row.manufacturer_id!==input.manufacturerId || row.universe!==input.universe) &&
          (await db.query('SELECT 1 FROM vehicle_variants WHERE vehicle_id=$1 LIMIT 1',[id])).rowCount)
        throw new ConflictException('Keep the manufacturer and universe of existing configurations');
      if (row.model!==input.model || row.universe!==input.universe || row.manufacturer_id!==input.manufacturerId)
        await uniqueModel(db,input.manufacturerId,input.model,input.universe,id);
      await db.query(`UPDATE vehicles SET manufacturer_id=$2,model=$3,slug=$4,universe=$5,discipline=$6,profile=profile||$7::jsonb WHERE id=$1`,
        [id,input.manufacturerId,input.model,input.slug,input.universe,input.discipline,
          {description:input.description,extendedDescription:input.extendedDescription,publicVideo:input.publicVideo}]);
      return touchShowroom(db,'models',id);
    });
  }

  seo(staff:Staff,kind:'manufacturers'|'models',id:string,input:z.infer<typeof contract.showroomSeo>) {
    return this.write(staff,kind,id,'seo',async db=>{
      editable(await lockShowroom(db,kind,id,input.expectedRevision));
      const key=kind==='manufacturers'?'manufacturer_id':'vehicle_id';
      if (input.socialImageId && !(await db.query(`SELECT 1 FROM showroom_assets WHERE id=$1 AND ${key}=$2
        AND kind<>'document' AND visibility='public' AND completed_at IS NOT NULL AND archived_at IS NULL`,[input.socialImageId,id])).rowCount) {
        throw new BadRequestException('Choose a public image associated with this record');
      }
      const {expectedRevision,...data}=input;
      void expectedRevision;
      await db.query(`UPDATE ${table[kind]} SET profile=profile||$2::jsonb WHERE id=$1`,[id,data]);
      return touchShowroom(db,kind,id);
    });
  }

  lifecycle(staff:Staff,kind:'manufacturers'|'models',id:string,input:z.infer<typeof contract.showroomLifecycle>) {
    if (kind==='models') requirePermission(staff,'vehicles.publish');
    return this.write(staff,kind,id,'lifecycle.'+input.status,async db=>{
      const row=await lockShowroom(db,kind,id,input.expectedRevision);
      if (input.status==='published') {
        editable(row);
        const blocking=await publicationChecks(db,kind,row);
        if (blocking.length) throw new ConflictException('Publication blocked: '+blocking.join(', '));
      }
      await db.query(`UPDATE ${table[kind]} SET
        published_at=CASE WHEN $2='published' THEN coalesce(published_at,clock_timestamp()) END,
        archived_at=CASE WHEN $2='archived' THEN coalesce(archived_at,clock_timestamp()) END,
        slug_locked=slug_locked OR $2='published' WHERE id=$1`,[id,input.status]);
      return touchShowroom(db,kind,id);
    });
  }

  relationship(staff:Staff,id:string,input:z.infer<typeof contract.relationshipInput>) {
    return this.write(staff,'manufacturers',id,'relationship',async db=>{
      editable(await lockShowroom(db,'manufacturers',id,input.expectedRevision));
      const {expectedRevision,...data}=input;
      void expectedRevision;
      if ((data.authorised===true || data.status==='active')&&!data.evidence)
        throw new BadRequestException('An active or authorised relationship requires a business reference');
      await db.query('UPDATE manufacturers SET relationship=$2 WHERE id=$1',[id,data]);
      return touchShowroom(db,'manufacturers',id);
    });
  }

  location(staff:Staff,id:string,input:z.infer<typeof contract.dealershipLocation>) {
    requirePermission(staff,'locations.read');
    return this.write(staff,'manufacturers',id,'location',async db=>{
      editable(await lockShowroom(db,'manufacturers',id,input.expectedRevision));
      await validLocation(db,input.locationId);
      if (input.capabilities.length) {
        await db.query(`INSERT INTO showroom_dealer_locations(manufacturer_id,location_id,capabilities) VALUES($1,$2,$3)
          ON CONFLICT(manufacturer_id,location_id) DO UPDATE SET capabilities=EXCLUDED.capabilities`,
        [id,input.locationId,[...new Set(input.capabilities)]]);
      } else await db.query('DELETE FROM showroom_dealer_locations WHERE manufacturer_id=$1 AND location_id=$2',[id,input.locationId]);
      return touchShowroom(db,'manufacturers',id);
    });
  }

  specifications(staff:Staff,id:string,input:z.infer<typeof contract.modelSpecifications>) {
    return this.write(staff,'models',id,'specifications',async db=>{
      editable(await lockShowroom(db,'models',id,input.expectedRevision));
      await db.query('UPDATE vehicles SET technical_specs=$2 WHERE id=$1',[id,safeSpecs(input.values)]);
      return touchShowroom(db,'models',id);
    });
  }

  generation(staff:Staff,id:string,input:z.infer<typeof contract.modelGeneration>) {
    return this.write(staff,'models',id,'generation',async db=>{
      editable(await lockShowroom(db,'models',id,input.expectedRevision));
      if (input.id) {
        if (!(await db.query(`UPDATE vehicle_generations SET name=$3,production_start=$4,production_end=$5 WHERE id=$1 AND vehicle_id=$2`,
          [input.id,id,input.name,input.productionStart,input.productionEnd])).rowCount) throw new NotFoundException();
      } else await db.query(`INSERT INTO vehicle_generations(id,vehicle_id,name,production_start,production_end) VALUES($1,$2,$3,$4,$5)`,
        [randomUUID(),id,input.name,input.productionStart,input.productionEnd]);
      return touchShowroom(db,'models',id);
    });
  }

  year(staff:Staff,id:string,input:z.infer<typeof contract.modelYear>) {
    return this.write(staff,'models',id,'model_year',async db=>{
      editable(await lockShowroom(db,'models',id,input.expectedRevision));
      await db.query(`INSERT INTO vehicle_model_years(vehicle_id,model_year,generation_id) VALUES($1,$2,$3)
        ON CONFLICT(vehicle_id,model_year) DO UPDATE SET generation_id=EXCLUDED.generation_id`,[id,input.year,input.generationId]);
      return touchShowroom(db,'models',id);
    });
  }

  configuration(staff:Staff,id:string|undefined,input:z.infer<typeof contract.configurationCreate>|z.infer<typeof contract.vehicleConfiguration>) {
    const key=id??randomUUID();
    return this.write(staff,'configurations',key,id?'identity':'create',async db=>{
      const hasModel='modelId' in input;
      const variant=hasModel?undefined:await lockShowroom(db,'configurations',key,input.expectedRevision);
      const model=hasModel?input.modelId:variant?.vehicle_id;
      if (variant?.publication_state==='archived') throw new ConflictException('Restore the archived configuration first');
      const modelRow=await db.query('SELECT 1 FROM vehicles WHERE id=$1 AND NOT is_demo AND archived_at IS NULL',[model]);
      if (!modelRow.rowCount) throw new NotFoundException('Operational model required');
      if (variant && variant.model_year!==input.modelYear &&
          (await db.query(`SELECT 1 FROM compatibility_assertions WHERE vehicle_variant_id=$1 UNION ALL
            SELECT 1 FROM showroom_references WHERE vehicle_variant_id=$1 UNION ALL SELECT 1 FROM vehicle_listings WHERE variant_id=$1 LIMIT 1`,[key])).rowCount)
        throw new ConflictException('The model year is already referenced');
      if (hasModel) {
        await db.query(`INSERT INTO vehicle_variants(id,vehicle_id,code,label,model_year,specifications,publication_state,updated_at)
          VALUES($1,$2,$3,$4,$5,$6,'draft',clock_timestamp())`,[key,model,input.code,input.label,input.modelYear,safeSpecs(input.specifications)]);
        return {id:key,revision:1};
      }
      await db.query(`UPDATE vehicle_variants SET code=$2,label=$3,model_year=$4,specifications=$5 WHERE id=$1`,
        [key,input.code,input.label,input.modelYear,safeSpecs(input.specifications)]);
      return touchShowroom(db,'configurations',key);
    });
  }

  changeConfiguration(staff:Staff,id:string,input:z.infer<typeof contract.showroomLifecycle>) {
    requirePermission(staff,'vehicles.publish');
    return this.write(staff,'configurations',id,'lifecycle.'+input.status,async db=>{
      const row=await lockShowroom(db,'configurations',id,input.expectedRevision);
      if (input.status==='published' && (row.publication_state==='archived'||!(await db.query(`SELECT 1 FROM vehicles v JOIN manufacturers m
        ON m.id=v.manufacturer_id WHERE v.id=$1 AND NOT(v.is_demo OR m.is_demo) AND v.published_at IS NOT NULL AND m.published_at IS NOT NULL`,[row.vehicle_id])).rowCount))
        throw new ConflictException('Publish the model first or restore the archived configuration');
      await db.query('UPDATE vehicle_variants SET publication_state=$2 WHERE id=$1',[id,input.status]);
      return touchShowroom(db,'configurations',id);
    });
  }

  listing(staff:Staff,id:string|undefined,input:z.infer<typeof contract.listingCreate>|z.infer<typeof contract.listingUpdate>) {
    requirePermission(staff,'vehicles.manage');
    const key=id??randomUUID();
    const fields={ reference:'commercial_reference',saleMode:'sale_mode',amountMinor:'amount_minor',currency:'currency',
      priceVisibility:'price_visibility',locationId:'location_id',availability:'availability',validUntil:'valid_until',
      conditions:'conditions',vehicleCondition:'vehicle_condition',publicTitle:'public_title',publicDescription:'public_description',
      availabilityEvidence:'availability_evidence' } as const;
    const entries=Object.entries(fields) as [keyof typeof fields,string][];
    const values=entries.map(([field])=>input[field]);
    const assignments=entries.map(([,column],index)=>column+'=$'+(index+2)).join(',');
    return this.database.transaction(async db=>{
      try {
        if (input.locationId) { requirePermission(staff,'locations.read');await validLocation(db,input.locationId); }
        if (input.availability && !input.availabilityEvidence) throw new BadRequestException('Availability evidence required');
        const changes:Record<string,unknown>={};
        let result:{id:string;revision:number};
        if ('variantId' in input) {
          const variant=await lockShowroom(db,'configurations',input.variantId);
          if (variant.publication_state==='archived') throw new ConflictException('Archived configuration');
          const columns=entries.map(([,column])=>column).join(',');
          const params=values.map((_,index)=>'$'+(index+3)).join(',');
          await db.query(`INSERT INTO vehicle_listings(id,variant_id,${columns},publication_state,updated_at,availability_at)
            VALUES($1,$2,${params},'draft',clock_timestamp(),CASE WHEN $${entries.findIndex(([key])=>key==='availability')+3}::text IS NOT NULL THEN clock_timestamp() END)`,
          [key,input.variantId,...values]);
          result={id:key,revision:1};
        } else {
          const previous=await lockShowroom(db,'listings',key,input.expectedRevision);
          if (previous.publication_state==='archived') throw new ConflictException('Restore the archived listing first');
          if (previous.publication_state==='published' && !listingTermsReady(input)) throw new ConflictException('Published listing must meet the conditions of its commercial mode');
          for (const [field,column] of entries) {
            const value=previous[column] instanceof Date?previous[column].toISOString().slice(0,10):previous[column];
            if ((value??null)!==input[field]) changes[field]={before:value??null,after:input[field]};
          }
          await db.query(`UPDATE vehicle_listings SET ${assignments},availability_at=CASE WHEN $${values.length+2}::boolean
            THEN clock_timestamp() ELSE availability_at END WHERE id=$1`,
          [key,...values, Boolean(changes.availability||changes.availabilityEvidence)]);
          result=await touchShowroom(db,'listings',key);
        }
        await writeAudit(db,staff.id,'showroom.listings.'+(id?'commercial':'create'),key,'staff',changes);
        return result;
      } catch (error) { return rethrowWrite(error); }
    });
  }

  changeListing(staff:Staff,id:string,input:z.infer<typeof contract.listingLifecycle>) {
    requirePermission(staff,'vehicles.publish');
    return this.write(staff,'listings',id,'lifecycle.'+input.status,async db=>{
      const row=await lockShowroom(db,'listings',id,input.expectedRevision);
      if (input.status==='published') {
        if (row.publication_state==='archived'||!listingTermsReady({saleMode:row.sale_mode,amountMinor:row.amount_minor,
          priceVisibility:row.price_visibility,validUntil:row.valid_until ? new Date(row.valid_until).toISOString().slice(0,10) : null})) throw new ConflictException('Listing terms or lifecycle prevent publication');
        if (!(await db.query(`SELECT 1 FROM vehicle_variants w JOIN vehicles v ON v.id=w.vehicle_id
          JOIN manufacturers m ON m.id=v.manufacturer_id WHERE w.id=$1 AND NOT(w.is_demo OR v.is_demo OR m.is_demo)
          AND (${visibleVariant})`,[row.variant_id])).rowCount) throw new ConflictException('Publish the vehicle and its configuration first');
      }
      await db.query('UPDATE vehicle_listings SET publication_state=$2 WHERE id=$1',[id,input.status]);
      return touchShowroom(db,'listings',id);
    });
  }
}
function listingTermsReady(input:{saleMode:string;amountMinor:string|null;priceVisibility:string|null;validUntil:string|null}) {
  const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Bucharest'}).format(new Date());
  return (input.saleMode!=='direct_purchase'||(input.priceVisibility==='fixed'&&Number(input.amountMinor)>0)) &&
    (!input.validUntil||input.validUntil>=today);
}
function editable(row:QueryResultRow) {
  if (row.archived_at) throw new ConflictException('Restore the archived record first');
}
async function uniqueName(db:PoolClient,kind:'manufacturers',name:string,id:string) {
  if ((await db.query(`SELECT 1 FROM ${kind} WHERE lower(trim(name))=lower($1) AND id<>$2 LIMIT 1`,[name,id])).rowCount)
    throw new ConflictException('Manufacturer name already exists');
}
async function uniqueModel(db:PoolClient,manufacturer:string,model:string,universe:string,id:string) {
  if ((await db.query(`SELECT 1 FROM vehicles WHERE manufacturer_id=$1 AND lower(trim(model))=lower($2) AND universe=$3 AND id<>$4 LIMIT 1`,
    [manufacturer,model,universe,id])).rowCount) throw new ConflictException('Model name already exists for this manufacturer and universe');
}
async function validLocation(db:PoolClient,id:string) {
  if (!(await db.query('SELECT 1 FROM business_locations WHERE id=$1 AND NOT is_demo',[id])).rowCount)
    throw new BadRequestException('Operational showroom location required');
}

const allRegisters=z.enum(['manufacturers','models','configurations','listings']);
const parentKind=z.enum(['manufacturers','models']);
const filterSchemas={manufacturers:contract.manufacturerFilters,models:contract.modelFilters,
  configurations:contract.configurationFilters,listings:contract.listingFilters};

@Controller('v1/staff/showroom-manager')
@UseGuards(SessionGuard)
export class ShowroomManagementController {
  constructor(private readonly db:Database,private readonly manager:ShowroomManagement) {}

  @Get(':kind')
  list(@Req() {staff}:SessionRequest,@Param('kind') raw:unknown,@Query() query:unknown) {
    const kind=validate(allRegisters,raw);
    return showroomPage(this.db,kind,validate(filterSchemas[kind] as z.ZodType<Parameters<typeof showroomPage>[2]>,query),
      demoContentEnabled(),readAccess(staff,kind));
  }
  @Get(':kind/:id')
  detail(@Req() {staff}:SessionRequest,@Param('kind') raw:unknown,@Param('id') id:unknown) {
    return this.manager.detail(staff,validate(allRegisters,raw),validate(canonicalId,id));
  }
  @Post('manufacturers')
  createManufacturer(@Req() {staff}:SessionRequest,@Body() body:unknown) {
    return this.manager.createManufacturer(staff,validate(contract.manufacturerCreate,body));
  }
  @Post('models')
  createModel(@Req() {staff}:SessionRequest,@Body() body:unknown) {
    return this.manager.createModel(staff,validate(contract.modelCreate,body));
  }
  @Post('configurations')
  createConfiguration(@Req() {staff}:SessionRequest,@Body() body:unknown) {
    return this.manager.configuration(staff,undefined,validate(contract.configurationCreate,body));
  }
  @Post('listings')
  createListing(@Req() {staff}:SessionRequest,@Body() body:unknown) {
    return this.manager.listing(staff,undefined,validate(contract.listingCreate,body));
  }
  @Patch('manufacturers/:id')
  updateManufacturer(@Req() {staff}:SessionRequest,@Param('id') id:unknown,@Body() body:unknown) {
    return this.manager.updateManufacturer(staff,validate(canonicalId,id),validate(contract.manufacturerIdentity,body));
  }
  @Patch('models/:id')
  updateModel(@Req() {staff}:SessionRequest,@Param('id') id:unknown,@Body() body:unknown) {
    return this.manager.updateModel(staff,validate(canonicalId,id),validate(contract.modelIdentity,body));
  }
  @Patch('configurations/:id')
  updateConfiguration(@Req() {staff}:SessionRequest,@Param('id') id:unknown,@Body() body:unknown) {
    return this.manager.configuration(staff,validate(canonicalId,id),validate(contract.vehicleConfiguration,body));
  }
  @Patch('listings/:id')
  updateListing(@Req() {staff}:SessionRequest,@Param('id') id:unknown,@Body() body:unknown) {
    return this.manager.listing(staff,validate(canonicalId,id),validate(contract.listingUpdate,body));
  }
  @Patch(':kind/:id/seo')
  seo(@Req() {staff}:SessionRequest,@Param('kind') kind:unknown,@Param('id') id:unknown,@Body() body:unknown) {
    return this.manager.seo(staff,validate(parentKind,kind),validate(canonicalId,id),validate(contract.showroomSeo,body));
  }
  @Patch(':kind/:id/lifecycle')
  lifecycle(@Req() {staff}:SessionRequest,@Param('kind') raw:unknown,@Param('id') candidate:unknown,@Body() body:unknown) {
    const kind=validate(allRegisters,raw),id=validate(canonicalId,candidate);
    if (kind==='listings') return this.manager.changeListing(staff,id,validate(contract.listingLifecycle,body));
    const input=validate(contract.showroomLifecycle,body);
    if (kind==='configurations') return this.manager.changeConfiguration(staff,id,input);
    return this.manager.lifecycle(staff,kind,id,input);
  }
  @Patch('manufacturers/:id/relationship')
  relationship(@Req() {staff}:SessionRequest,@Param('id') id:unknown,@Body() body:unknown) {
    return this.manager.relationship(staff,validate(canonicalId,id),validate(contract.relationshipInput,body));
  }
  @Patch('manufacturers/:id/locations')
  location(@Req() {staff}:SessionRequest,@Param('id') id:unknown,@Body() body:unknown) {
    return this.manager.location(staff,validate(canonicalId,id),validate(contract.dealershipLocation,body));
  }
  @Patch('models/:id/specifications')
  specs(@Req() {staff}:SessionRequest,@Param('id') id:unknown,@Body() body:unknown) {
    return this.manager.specifications(staff,validate(canonicalId,id),validate(contract.modelSpecifications,body));
  }
  @Post('models/:id/generations')
  generation(@Req() {staff}:SessionRequest,@Param('id') id:unknown,@Body() body:unknown) {
    return this.manager.generation(staff,validate(canonicalId,id),validate(contract.modelGeneration,body));
  }
  @Post('models/:id/years')
  year(@Req() {staff}:SessionRequest,@Param('id') id:unknown,@Body() body:unknown) {
    return this.manager.year(staff,validate(canonicalId,id),validate(contract.modelYear,body));
  }
  @Get(':kind/:id/audit')
  async audit(@Req() {staff}:SessionRequest,@Param('kind') raw:unknown,@Param('id') rawId:unknown,@Query() query:unknown) {
    const kind=validate(allRegisters,raw),id=validate(canonicalId,rawId),filters=validate(pageQuery,query);
    requirePermission(staff,'staff.audit.read');
    await getShowroomRecord(this.db,kind,id,demoContentEnabled(),readAccess(staff,kind));
    const {rows}=await this.db.pool.query(`SELECT e.id,e.action,a.display_name AS actor,e.recorded_at AS "recordedAt",e.change_summary AS changes
      FROM audit_events e LEFT JOIN staff_accounts a ON a.id=e.actor_id
      WHERE e.resource_id=$1 ORDER BY e.recorded_at DESC,e.id LIMIT $2 OFFSET $3`,[id,filters.limit+1,filters.offset]);
    return page(rows,filters);
  }
  @Get('models/:id/compatibility')
  async compatibility(@Req() {staff}:SessionRequest,@Param('id') rawId:unknown,@Query() query:unknown) {
    requirePermission(staff,'vehicles.read');requirePermission(staff,'compatibility.review');requirePermission(staff,'products.read');
    const id=validate(canonicalId,rawId),filters=validate(pageQuery,query);
    await getShowroomRecord(this.db,'models',id,demoContentEnabled(),false);
    const {rows}=await this.db.pool.query(`SELECT a.id,w.label AS variant,p.id AS "productId",p.name AS product,coalesce(s.sku,'') AS sku,
      a.verdict,a.evidence,a.reviewed_at AS "reviewedAt" FROM current_compatibility_rules a
      JOIN vehicle_variants w ON w.id=a.vehicle_variant_id JOIN products p ON p.id=a.product_id
      LEFT JOIN product_variants s ON s.id=a.product_variant_id WHERE w.vehicle_id=$1
      AND ($4 OR NOT(w.is_demo OR p.is_demo OR coalesce(s.is_demo,false)))
      ORDER BY a.reviewed_at DESC,a.id LIMIT $2 OFFSET $3`,[id,filters.limit+1,filters.offset,demoContentEnabled()]);
    return page(rows,filters);
  }
  @Get('listings/:id/quotations')
  async quotations(@Req() {staff}:SessionRequest,@Param('id') rawId:unknown,@Query() query:unknown) {
    requirePermission(staff,'sales.enquiries.read');
    const id=validate(canonicalId,rawId),filters=validate(pageQuery,query);
    await getShowroomRecord(this.db,'listings',id,demoContentEnabled(),readAccess(staff,'listings'));
    const {rows}=await this.db.pool.query(`SELECT o.id,o.enquiry_id AS "enquiryId",o.status,o.currency,o.amount_minor::text AS "amountMinor",
      to_char(o.valid_until,'YYYY-MM-DD') AS "validUntil",r.id AS "orderId" FROM commercial_offers o
      LEFT JOIN commercial_orders r ON r.offer_id=o.id WHERE o.listing_id=$1 ORDER BY o.created_at DESC,o.id LIMIT $2 OFFSET $3`,
    [id,filters.limit+1,filters.offset]);
    return page(rows,filters);
  }
}
