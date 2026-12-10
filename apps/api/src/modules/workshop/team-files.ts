import { randomUUID } from 'node:crypto';
import { BadRequestException,Body,ConflictException,Controller,Get,NotFoundException,Param,Post,Req,Res,UseGuards } from '@nestjs/common';
import { GetObjectCommand,PutObjectCommand } from '@aws-sdk/client-s3';
import { createPresignedPost } from '@aws-sdk/s3-presigned-post';
import { canonicalId } from '../../core/commercial';
import { Database } from '../../core/database';
import { validate } from '../../core/validation';
import { commercialWrite } from '../audit/commercial-write';
import { storage } from '../catalogue/product-storage';
import { SessionGuard,type SessionRequest } from '../identity/session.guard';
import { checkFile } from '../vehicles/showroom-file-validation';
import { jobAccess } from './jobs';
import { certificationFile,certificationFileComplete } from './team-contract';

const mime='application/pdf';
type FileResponse={setHeader(key:string,value:string):void;end(bytes:Uint8Array):void};

@Controller('v1/staff/workshop/certification-files')
@UseGuards(SessionGuard)
export class WorkshopCertificationFilesController {
  constructor(private readonly db:Database) {}

  @Post(':id')
  async prepare(@Req() {staff}:SessionRequest,@Param('id') rawId:unknown,@Body() raw:unknown) {
    jobAccess(staff,true);
    const id=validate(canonicalId,rawId),input=validate(certificationFile,raw),uploadId=randomUUID();
    const client=storage(),bucket=process.env.AWS_S3_BUCKET!;
    try {
      const grant=await createPresignedPost(client,{Bucket:bucket,Key:'pending/'+uploadId,Expires:300,
        Fields:{'Content-Type':mime},Conditions:[['content-length-range',input.bytes,input.bytes],['eq','$Content-Type',mime]]});
      if (!(await this.db.pool.query(`INSERT INTO workshop_certification_files(id,certification_id,filename,bytes,bucket,created_by)
        SELECT $1,c.id,$3,$4,$5,$6 FROM workshop_certifications c WHERE c.id=$2 AND c.active`,
      [uploadId,id,input.filename,input.bytes,bucket,staff.id])).rowCount) throw new NotFoundException();
      return {uploadId,...grant};
    } finally {client.destroy();}
  }

  @Post(':id/complete')
  complete(@Req() {staff}:SessionRequest,@Param('id') rawId:unknown,@Body() raw:unknown) {
    jobAccess(staff,true);
    const id=validate(canonicalId,rawId),{uploadId}=validate(certificationFileComplete,raw);
    return commercialWrite(this.db,staff.id,'workshop.technical.certification.evidence',id,async db=>{
      const {rows:[record]}=await db.query(`SELECT f.* FROM workshop_certification_files f JOIN workshop_certifications c ON c.id=f.certification_id
        WHERE f.id=$1 AND c.id=$2 AND f.created_by=$3 AND c.active FOR UPDATE OF f,c`,[uploadId,id,staff.id]);
      if (!record) throw new NotFoundException();
      if (record.object_key) return {id:uploadId,revision:1};
      if (Date.now()-record.created_at.getTime()>600000) throw new ConflictException('Upload expired');
      const client=storage();
      try {
        const rawFile=await client.send(new GetObjectCommand({Bucket:record.bucket,Key:'pending/'+uploadId}));
        if (rawFile.ContentType!==mime||rawFile.ContentLength!==record.bytes||!rawFile.Body) throw new BadRequestException('Invalid PDF upload');
        const bytes=Buffer.from(await rawFile.Body.transformToByteArray());
        await checkFile(bytes,mime);
        const key='workshop/private-certifications/'+id+'/'+uploadId;
        await client.send(new PutObjectCommand({Bucket:record.bucket,Key:key,Body:bytes,ContentType:mime}));
        await db.query('UPDATE workshop_certification_files SET object_key=$2 WHERE id=$1',[uploadId,key]);
        return {id:uploadId,revision:1};
      } finally {client.destroy();}
    });
  }

  @Get(':id')
  async download(@Req() {staff}:SessionRequest,@Param('id') rawId:unknown,@Res() response:FileResponse) {
    jobAccess(staff,true);
    const id=validate(canonicalId,rawId);
    const {rows:[record]}=await this.db.pool.query(`SELECT filename,bytes,bucket,object_key FROM workshop_certification_files
      WHERE id=$1 AND object_key IS NOT NULL`,[id]);
    if (!record) throw new NotFoundException();
    const client=storage();
    try {
      const file=await client.send(new GetObjectCommand({Bucket:record.bucket,Key:record.object_key}));
      if (file.ContentLength!==record.bytes||file.ContentType!==mime||!file.Body) throw new NotFoundException();
      const name=encodeURIComponent(record.filename).replace(/['()*]/g,character=>'%'+character.charCodeAt(0).toString(16));
      response.setHeader('Content-Type',mime);
      response.setHeader('Content-Disposition',"attachment; filename*=UTF-8''"+name);
      response.setHeader('X-Content-Type-Options','nosniff');
      response.setHeader('Content-Security-Policy',"sandbox; default-src 'none'");
      response.setHeader('Cache-Control','private, no-store');
      response.end(await file.Body.transformToByteArray());
    } finally {client.destroy();}
  }
}
