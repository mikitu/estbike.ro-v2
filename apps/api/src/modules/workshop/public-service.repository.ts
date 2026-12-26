import { BadRequestException, ConflictException, HttpException, Injectable } from '@nestjs/common';
import { DeleteObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { createHash, randomUUID } from 'node:crypto';
import type { QueryResultRow } from 'pg';
import type { z } from 'zod';
import { Database } from '../../core/database';
import { storage } from '../catalogue/product-storage';
import { RequestsRepository } from '../requests/requests.repository';
import { publicServiceInput, publicServiceVariant, typesByUniverse } from './public-service-contract';
import { checkFile } from '../vehicles/showroom-file-validation';
import { localServiceBookingEnabled } from './local-service-booking';

const localDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Bucharest', dateStyle: 'short' });
const workshopLocation = `active AND service_booking_enabled AND capabilities @> '["workshop"]'
  AND (CASE WHEN $1::boolean THEN name !~* '^demo[[:space:]]' ELSE NOT is_demo END)`;
const variants = `FROM vehicle_variants a JOIN vehicles v ON v.id=a.vehicle_id
  JOIN manufacturers m ON m.id=v.manufacturer_id
  WHERE v.universe=$1 AND v.archived_at IS NULL AND m.archived_at IS NULL
    AND coalesce(a.publication_state,'published')='published'
    AND ((NOT (a.is_demo OR v.is_demo OR m.is_demo) AND v.published_at IS NOT NULL AND m.published_at IS NOT NULL)
      OR ($2::boolean AND v.is_demo AND v.model !~* '[[:space:]]demo$' AND a.label NOT ILIKE '%demonstrativ%'))`;
const variantFields = `a.id,m.id AS "manufacturerId",m.name AS manufacturer,v.id AS "vehicleId",v.model,
  a.model_year AS year,a.label AS configuration`;
export const intakeReference = (column: string) => `'SR-'||lpad(${column}::text,greatest(6,length(${column}::text)),'0')`;
const sha = (value: string | Buffer) => createHash('sha256').update(value).digest('hex');

type Input = z.infer<typeof publicServiceInput>;
export type ServiceUpload = { originalname: string; mimetype: string; buffer: Buffer; size: number; fieldname: string };
interface Receipt extends QueryResultRow {
  id: string; reference: string; createdAt: Date; public_payload_hash: string; website_account_id: string | null;
  request_copy_status: 'pending' | 'sending' | 'sent' | 'failed' | null;
}
const receipt = (row: Receipt) => ({
  id: row.id, reference: row.reference, createdAt: row.createdAt.toISOString(), status: 'awaiting_confirmation' as const,
  copyStatus: row.request_copy_status === 'sending' ? 'pending' as const : row.request_copy_status ?? undefined,
});

@Injectable()
export class PublicServiceRepository {
  constructor(private readonly database: Database, private readonly requests: RequestsRepository) {}

  async rateLimit(key: string, max: number) {
    const result = await this.database.pool.query(`INSERT INTO service_request_limits(key,expires_at)
      VALUES($1,now()+interval '10 minutes')
      ON CONFLICT(key) DO UPDATE SET
        attempts=CASE WHEN service_request_limits.expires_at<=now() THEN 1 ELSE service_request_limits.attempts+1 END,
        expires_at=CASE WHEN service_request_limits.expires_at<=now() THEN excluded.expires_at ELSE service_request_limits.expires_at END
      WHERE service_request_limits.expires_at<=now() OR service_request_limits.attempts<$2`, [sha(key), max]);
    if (!result.rowCount) throw new HttpException('Prea multe încercări. Încearcă din nou mai târziu.', 429);
    await this.database.pool.query('DELETE FROM service_request_limits WHERE expires_at<=now()');
  }

  async locations() {
    const { rows } = await this.database.pool.query(`SELECT id,name,address FROM business_locations WHERE ${workshopLocation} ORDER BY name,id`, [localServiceBookingEnabled()]);
    return rows;
  }

  async catalogue(universe: Input['universe']) {
    const { rows } = await this.database.pool.query(`SELECT ${variantFields} ${variants}
      ORDER BY m.name,v.model,a.model_year DESC,a.label,a.id`, [universe, localServiceBookingEnabled()]);
    return rows;
  }

  async submit(input: Input, key: string, files: ServiceUpload[], accountId: string | null) {
    const { vehicle, universe, captchaToken: _captchaToken, alternativeDate, flexibleDate, sendCopy, ...details } = input;
    void _captchaToken;
    if (vehicle.method === 'garage') throw new BadRequestException('My Garage nu este disponibil pentru programări.');
    if (!(typesByUniverse[universe] as readonly string[]).includes(vehicle.type)) {
      throw new BadRequestException('Tipul vehiculului nu corespunde universului.');
    }

    const attachments = files.map(file => {
      // Multipart filenames are decoded as Latin-1 by Multer's parser.
      const filename = Buffer.from(file.originalname, 'latin1').toString('utf8').replace(/[\u0000-\u001f\u007f/\\]/g, '').trim().slice(0, 180);
      if (file.fieldname !== 'attachments' || !filename || !file.size
        || !['image/jpeg', 'image/png', 'application/pdf'].includes(file.mimetype)) {
        throw new BadRequestException('Atașează doar fișiere JPG, PNG sau PDF.');
      }
      return { ...file, filename, hash: sha(file.buffer) };
    });
    const fingerprint = sha(JSON.stringify([details, universe, vehicle, alternativeDate, flexibleDate, accountId,
      attachments.map(({ filename, mimetype, hash }) => [filename, mimetype, hash]), ...(sendCopy ? [true] : [])]));
    const stored: string[] = [];
    const bucket = process.env.AWS_S3_BUCKET!;
    let client: ReturnType<typeof storage> | undefined;
    // Use a separate namespace from legacy clients and serialize simultaneous retries.
    const internalKey = 'service-wizard:' + key;
    let prepared = false;
    try {
      return await this.database.transaction(async db => {
        await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [internalKey]);
        const { rows: [existing] } = await db.query<Receipt>(`SELECT r.id,${intakeReference('s.intake_reference')} AS reference,
          r.created_at AS "createdAt",s.public_payload_hash,s.website_account_id,s.request_copy_status
          FROM requests r JOIN service_requests s ON s.request_id=r.id WHERE r.idempotency_key=$1`, [internalKey]);
        if (existing) {
          if (existing.public_payload_hash !== fingerprint || existing.website_account_id !== accountId) {
            throw new ConflictException('Identificatorul de trimitere a fost deja folosit.');
          }
          return receipt(existing);
        }

        const today = localDay.format(new Date());
        if (details.preferredDate < today || (alternativeDate && (alternativeDate < today || alternativeDate === details.preferredDate))) {
          throw new BadRequestException('Alege date diferite, începând de astăzi.');
        }
        if (!(await db.query(`SELECT 1 FROM business_locations WHERE id=$2 AND ${workshopLocation} FOR SHARE`, [localServiceBookingEnabled(), details.workshopLocationId])).rowCount) {
          throw new BadRequestException('Alege o locație service disponibilă.');
        }
        const canonical = vehicle.method === 'catalogue'
          ? (await db.query<z.infer<typeof publicServiceVariant>>(`SELECT ${variantFields} ${variants} AND a.id=$3`, [universe, localServiceBookingEnabled(), vehicle.variantId])).rows[0]
          : undefined;
        if (vehicle.method === 'manual' && vehicle.year
          && (Number(vehicle.year) < 1880 || Number(vehicle.year) > Number(today.slice(0, 4)) + 1)) {
          throw new BadRequestException('Introdu un an de fabricație valid.');
        }
        for (const file of attachments) await checkFile(file.buffer, file.mimetype);
        const snapshot = canonical ? {
          type: vehicle.type, manufacturer: canonical.manufacturer, model: canonical.model,
          year: String(canonical.year), version: canonical.configuration,
        } : vehicle.method === 'manual' ? {
          type: vehicle.type, manufacturer: vehicle.manufacturer, model: vehicle.model, year: vehicle.year, version: vehicle.version,
        } : undefined;
        if (!snapshot) throw new BadRequestException('Configurația nu mai este disponibilă. Alege alta.');
        const { id } = await this.requests.createIn(db,
          { ...details, kind: 'appointment', vehicle: snapshot }, internalKey, 'website');

        const { rows: [row] } = await db.query<Receipt>(`UPDATE service_requests s SET catalogue_vehicle_id=$2,
          catalogue_variant_id=$3,website_account_id=$4,alternative_date=$5,flexible_date=$6,public_payload_hash=$7,
          triage_status='new',request_copy_status=$8 FROM requests r WHERE s.request_id=$1 AND r.id=s.request_id
          RETURNING r.id,${intakeReference('s.intake_reference')} AS reference,r.created_at AS "createdAt",s.request_copy_status`,
        [id, canonical?.vehicleId ?? null, canonical?.id ?? null, accountId, alternativeDate ?? null, flexibleDate, fingerprint, sendCopy ? 'pending' : null]);
        if (attachments.length) client = storage();
        for (const file of attachments) {
          const attachmentId = randomUUID();
          const objectKey = 'workshop/private-service-requests/' + id + '/' + attachmentId;
          stored.push(objectKey);
          await client!.send(new PutObjectCommand({ Bucket: bucket, Key: objectKey, Body: file.buffer, ContentType: file.mimetype }),
            { abortSignal: AbortSignal.timeout(10000) });
          await db.query(`INSERT INTO service_request_attachments(id,request_id,filename,mime,bytes,bucket,object_key)
            VALUES($1,$2,$3,$4,$5,$6,$7)`, [attachmentId, id, file.filename, file.mimetype, file.size, bucket, objectKey]);
        }
        prepared = true;
        return receipt(row);
      });
    } catch (error) {
      // A lost COMMIT response can leave a persisted request. Keep its files in that case.
      if (!prepared && client) {
        await Promise.allSettled(stored.map(Key => client!.send(new DeleteObjectCommand({ Bucket: bucket, Key }),
          { abortSignal: AbortSignal.timeout(5000) })));
      }
      throw error;
    } finally {
      client?.destroy();
    }
  }
}
