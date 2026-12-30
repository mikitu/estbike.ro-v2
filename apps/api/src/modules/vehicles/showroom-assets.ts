import {
  BadRequestException, Body, ConflictException, Controller, Get, NotFoundException, Param, Patch, Post, Query, Req, Res, UseGuards,
} from '@nestjs/common';
import { createPresignedPost } from '@aws-sdk/s3-presigned-post';
import { GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { randomUUID } from 'node:crypto';
import { canonicalId,page,pageQuery } from '../../core/commercial';
import { demoContentEnabled } from '../../core/config';
import { Database } from '../../core/database';
import { validate } from '../../core/validation';
import { commercialWrite } from '../audit/commercial-write';
import { storage,storageEnabled } from '../catalogue/product-storage';
import { checkFile } from './showroom-file-validation';
import { requirePermission, SessionGuard,type SessionRequest } from '../identity/session.guard';
import { assetKind,demoImage,mediaAuthorize,mediaChange,mediaComplete,showroomKind } from './showroom-contract';
import { lockManufacturerContent,lockModelContent,lockShowroom,touchShowroom,writeGrant,type Owner } from './showroom-management';

const ownerColumn={manufacturers:'manufacturer_id',models:'vehicle_id',configurations:'variant_id'} as const;
const readGrant=(kind:Owner)=>kind==='manufacturers'?'manufacturers.read':'vehicles.read';
const requestFilters=pageQuery.extend({kind:assetKind.optional()});
const variantPermissions=(row:{manufacturer_id:string|null})=> row.manufacturer_id ? 'manufacturers' : 'models';
type FileResponse={ setHeader(key:string,value:string):void;end(bytes:Uint8Array):void };
const metadataColumns=`a.id,a.kind,a.title,a.filename,a.mime,a.visibility,a.document_type AS "documentType",a.completed_at AS "recordedAt",
  a.supersedes_id AS "supersedesId",a.superseded_at AS "supersededAt",a.archived_at AS "archivedAt"`;
const assetOwners=`LEFT JOIN vehicle_variants w ON w.id=a.variant_id
  LEFT JOIN vehicles v ON v.id=coalesce(a.vehicle_id,w.vehicle_id) LEFT JOIN manufacturers m ON m.id=coalesce(a.manufacturer_id,v.manufacturer_id)`;
const demoAsset='(coalesce(m.is_demo,false) OR coalesce(v.is_demo,false) OR coalesce(w.is_demo,false))';
type Transaction=Parameters<Parameters<Database['transaction']>[0]>[0];
function lockAssetOwner(db:Transaction,kind:Owner,id:string,revision?:number) {
  if (kind==='manufacturers') return lockManufacturerContent(db,id,revision);
  if (kind==='models') return lockModelContent(db,id,revision);
  return lockShowroom(db,kind,id,revision);
}
function requireDemoAsset(owner:Owner,demo:boolean|undefined,kind:string) {
  if (demo&&kind!==(owner==='manufacturers'?'logo':'image')) throw new ConflictException('This asset type is unavailable for demo editing');
}

@Controller('v1/staff/showroom-manager')
@UseGuards(SessionGuard)
export class ShowroomAssetController {
  constructor(private readonly db:Database) {}

  @Get(':kind/:id/assets')
  async list(@Req() {staff}:SessionRequest,@Param('kind') raw:unknown,@Param('id') rawId:unknown,@Query() query:unknown) {
    const kind=validate(showroomKind,raw),id=validate(canonicalId,rawId),filter=validate(requestFilters,query);
    requirePermission(staff,readGrant(kind));
    const {rows}=await this.db.pool.query(`SELECT ${metadataColumns} FROM showroom_assets a ${assetOwners} WHERE a.${ownerColumn[kind]}=$1
      AND a.completed_at IS NOT NULL AND ($2 OR a.visibility='public') AND ($5::text IS NULL OR a.kind=$5)
      AND ($6 OR NOT ${demoAsset})
      ORDER BY a.archived_at NULLS FIRST,a.superseded_at NULLS FIRST,a.completed_at DESC,a.id LIMIT $3 OFFSET $4`,
    [id,staff.permissions.includes(writeGrant(kind)),filter.limit+1,filter.offset,filter.kind??null,demoContentEnabled()]);
    return {...page(rows,filter),storageConfigured:storageEnabled()};
  }

  @Post(':kind/:id/assets')
  async start(@Req() {staff}:SessionRequest,@Param('kind') raw:unknown,@Param('id') rawId:unknown,@Body() payload:unknown) {
    const kind=validate(showroomKind,raw),id=validate(canonicalId,rawId),input=validate(mediaAuthorize,payload);
    requirePermission(staff,writeGrant(kind));
    const document=input.kind==='document';
    if (document!==Boolean(input.documentType)||document!==(input.mime==='application/pdf')||
      (input.kind==='logo'&&kind!=='manufacturers')||(input.kind==='image'&&kind==='manufacturers'&&input.supersedesId)||
      (input.documentType==='agreement'&&input.visibility!=='internal')||(!document&&input.visibility!=='public')||
      (input.supersedesId&&!document)) throw new BadRequestException('Invalid file purpose or visibility');
    const client=storage(),bucket=process.env.AWS_S3_BUCKET!,uploadId=randomUUID();
    try {
      const details=await createPresignedPost(client,{Bucket:bucket,Key:'pending/'+uploadId,Expires:300,
        Fields:{'Content-Type':input.mime},Conditions:[['content-length-range',input.bytes,input.bytes],['eq','$Content-Type',input.mime]]});
      await this.db.transaction(async db=>{
        const record=await lockAssetOwner(db,kind,id,input.expectedRevision);
        requireDemoAsset(kind,record.showroom_demo,input.kind);
        if (record.archived_at||record.publication_state==='archived') throw new ConflictException('Archived record');
        if (input.supersedesId&&!(await db.query(`SELECT 1 FROM showroom_assets WHERE id=$1 AND ${ownerColumn[kind]}=$2
          AND kind='document' AND document_type=$3 AND visibility=$4 AND completed_at IS NOT NULL AND archived_at IS NULL AND superseded_at IS NULL`,
        [input.supersedesId,id,input.documentType,input.visibility])).rowCount) throw new ConflictException('Document version changed');
        await db.query(`INSERT INTO showroom_assets(id,${ownerColumn[kind]},kind,title,filename,mime,bytes,bucket,visibility,document_type,supersedes_id,created_by)
          VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
        [uploadId,id,input.kind,input.title,input.filename,input.mime,input.bytes,bucket,input.visibility,input.documentType??null,input.supersedesId??null,staff.id]);
      });
      return {uploadId,...details};
    } finally {client.destroy();}
  }

  @Post(':kind/:id/assets/complete')
  complete(@Req() {staff}:SessionRequest,@Param('kind') raw:unknown,@Param('id') rawId:unknown,@Body() payload:unknown) {
    const kind=validate(showroomKind,raw),id=validate(canonicalId,rawId),input=validate(mediaComplete,payload);
    requirePermission(staff,writeGrant(kind));
    return commercialWrite(this.db,staff.id,'showroom.'+kind+'.asset.associate',id,async db=>{
      const record=await lockAssetOwner(db,kind,id);
      const {rows:[asset]}=await db.query(`SELECT * FROM showroom_assets WHERE id=$1 AND ${ownerColumn[kind]}=$2 AND created_by=$3 FOR UPDATE`,
      [input.uploadId,id,staff.id]);
      if (!asset) throw new NotFoundException();
      requireDemoAsset(kind,record.showroom_demo,asset.kind);
      if (asset.completed_at) return {id,revision:record.revision};
      if (record.revision!==input.expectedRevision||record.archived_at||record.publication_state==='archived'||
          Date.now()-asset.created_at.getTime()>600000) throw new ConflictException('Upload expired or record changed');
      const client=storage();
      try {
        const object=await client.send(new GetObjectCommand({Bucket:asset.bucket,Key:'pending/'+asset.id}));
        if (!object.Body||object.ContentLength!==asset.bytes||object.ContentType!==asset.mime)
          throw new BadRequestException('File length or format differs from the authorized upload');
        const bytes=Buffer.from(await object.Body.transformToByteArray());
        await checkFile(bytes,asset.mime);
        if (asset.supersedes_id) {
          const replaced=await db.query(`UPDATE showroom_assets SET superseded_at=clock_timestamp()
            WHERE id=$1 AND superseded_at IS NULL AND archived_at IS NULL`,[asset.supersedes_id]);
          if (!replaced.rowCount) throw new ConflictException('Document version changed');
        }
        const key='showroom/'+kind+'/'+id+'/'+asset.id;
        await client.send(new PutObjectCommand({Bucket:asset.bucket,Key:key,ContentType:asset.mime,Body:bytes}));
        await db.query('UPDATE showroom_assets SET object_key=$2,completed_at=clock_timestamp() WHERE id=$1',[asset.id,key]);
        if (asset.kind==='logo'||(asset.kind==='image'&&!(kind==='configurations'?record.asset_id:record.profile.assetId))) {
          await primaryAsset(db,kind,id,asset.id);
        }
        return touchShowroom(db,kind,id);
      } finally {client.destroy();}
    });
  }

  @Patch(':kind/:id/assets/:assetId')
  change(@Req() {staff}:SessionRequest,@Param('kind') raw:unknown,@Param('id') rawId:unknown,
    @Param('assetId') rawAsset:unknown,@Body() payload:unknown) {
    const kind=validate(showroomKind,raw),id=validate(canonicalId,rawId),assetId=validate(canonicalId,rawAsset);
    const input=validate(mediaChange,payload);
    requirePermission(staff,writeGrant(kind));
    return commercialWrite(this.db,staff.id,'showroom.'+kind+'.asset.'+input.action,id,async db=>{
      const record=await lockAssetOwner(db,kind,id,input.expectedRevision);
      const {rows:[asset]}=await db.query(`SELECT kind FROM showroom_assets WHERE id=$1 AND ${ownerColumn[kind]}=$2
        AND completed_at IS NOT NULL AND archived_at IS NULL FOR UPDATE`,[assetId,id]);
      if (!asset) throw new NotFoundException();
      requireDemoAsset(kind,record.showroom_demo,asset.kind);
      if (input.action==='primary') {
        if (asset.kind==='document') throw new BadRequestException('Select an image');
        await primaryAsset(db,kind,id,assetId);
      } else {
        if (asset.kind==='document'&&(await db.query("SELECT 1 FROM showroom_references WHERE evidence_document_id=$1 AND oem_status='verified' LIMIT 1",[assetId])).rowCount)
          throw new ConflictException('Document supports a verified OEM association');
        await db.query('UPDATE showroom_assets SET archived_at=clock_timestamp() WHERE id=$1',[assetId]);
        if ((kind==='configurations'?record.asset_id:record.profile.assetId)===assetId) await primaryAsset(db,kind,id,null);
        if (kind!=='configurations'&&record.profile.socialImageId===assetId) {
          const tab=kind==='manufacturers'?'manufacturers':'vehicles';
          await db.query(`UPDATE ${tab} SET profile=profile-'socialImageId' WHERE id=$1`,[id]);
        }
      }
      return touchShowroom(db,kind,id);
    });
  }
}

async function primaryAsset(db:Transaction,kind:Owner,id:string,assetId:string|null) {
  if (kind==='configurations') await db.query('UPDATE vehicle_variants SET asset_id=$2 WHERE id=$1',[id,assetId]);
  else await db.query(`UPDATE ${kind==='manufacturers'?'manufacturers':'vehicles'} SET profile=profile||jsonb_build_object('assetId',$2::uuid) WHERE id=$1`,[id,assetId]);
}

@Controller('v1/staff/showroom-assets')
@UseGuards(SessionGuard)
export class ShowroomFileController {
  constructor(private readonly db:Database) {}
  @Get('demo-image')
  async demoImage(@Req() {staff}:SessionRequest,@Query('path') raw:unknown,@Res() res:FileResponse) {
    if (!demoContentEnabled()) throw new NotFoundException();
    const path=validate(demoImage,raw);
    if (!staff.permissions.includes('vehicles.read')) requirePermission(staff,'manufacturers.read');
    const client=storage();
    try {
      const file=await client.send(new GetObjectCommand({Bucket:process.env.AWS_S3_BUCKET!,Key:'assets/'+path}));
      if (!file.Body||!/^image\/(?:avif|webp|jpeg|png)$/.test(file.ContentType??''))
        throw new NotFoundException();
      res.setHeader('Content-Type',file.ContentType!);
      res.setHeader('Cache-Control','private, no-store');
      res.setHeader('X-Content-Type-Options','nosniff');
      res.setHeader('Content-Security-Policy',"sandbox; default-src 'none'");
      res.end(await file.Body.transformToByteArray());
    } catch (error) {
      if (error instanceof Error&&error.name==='NoSuchKey') throw new NotFoundException();
      throw error;
    } finally {client.destroy();}
  }

  @Get(':id')
  file(@Req() {staff}:SessionRequest,@Param('id') raw:unknown,@Query('download') download:unknown,@Res() res:FileResponse) {
    return deliver(this.db,validate(canonicalId,raw),res,staff,download==='1');
  }
}

@Controller('v1/public/showroom-assets')
export class PublicShowroomAssetController {
  constructor(private readonly db:Database) {}
  @Get(':id')
  file(@Param('id') raw:unknown,@Res() res:FileResponse) {
    return deliver(this.db,validate(canonicalId,raw),res,null,false);
  }
}

async function deliver(db:Database,id:string,res:FileResponse,staff:SessionRequest['staff']|null,download:boolean) {
  const {rows:[file]}=await db.pool.query(`SELECT a.*,${demoAsset} AS is_demo,(m.id IS NULL OR (m.published_at IS NOT NULL AND m.archived_at IS NULL))
    AND (v.id IS NULL OR (v.published_at IS NOT NULL AND v.archived_at IS NULL))
    AND (w.id IS NULL OR w.publication_state IS NULL OR w.publication_state='published') AS published
    FROM showroom_assets a ${assetOwners}
    WHERE a.id=$1 AND a.completed_at IS NOT NULL AND a.object_key IS NOT NULL`,[id]);
  if (!file || (file.is_demo&&(!staff||!demoContentEnabled())) ||
      (staff===null&&(!file.published||file.visibility!=='public'||file.archived_at||file.superseded_at||(file.kind==='document'&&(file.publication_state!=='published'||!file.rights_reference?.trim()||file.document_type==='agreement'||file.document_type==='price_list')))))
    throw new NotFoundException();
  if (staff) {
    const kind=variantPermissions(file);
    requirePermission(staff,readGrant(kind));
    if (file.visibility==='internal') requirePermission(staff,writeGrant(kind));
  }
  const client=storage();
  try {
    const object=await client.send(new GetObjectCommand({Bucket:file.bucket,Key:file.object_key}));
    if (!object.Body) throw new NotFoundException();
    res.setHeader('Content-Type',file.mime);
    res.setHeader('Cache-Control','private, no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Content-Security-Policy',"sandbox; default-src 'none'");
    if (download||file.kind==='document')
      res.setHeader('Content-Disposition',(download?'attachment':'inline')+"; filename*=UTF-8''"+encodeURIComponent(file.filename));
    res.end(await object.Body.transformToByteArray());
  } finally {client.destroy();}
}
