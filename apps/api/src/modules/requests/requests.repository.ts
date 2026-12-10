import { createHash, randomUUID } from 'node:crypto';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { PoolClient, QueryResultRow } from 'pg';
import type { Filters, RequestStatus, StatusUpdate, Submission } from './contracts';
import { Database } from '../../core/database';
import { assertWorkshopQualification } from '../workshop/team-eligibility';
import { writeAudit } from '../audit/audit';

interface ReceiptRow extends QueryResultRow {
  id: string;
  kind: Submission['kind'];
  initial_status: RequestStatus;
  created_at: Date;
  payload_hash: string | null;
}

interface RequestRow extends ReceiptRow {
  contact_name: string;
  contact_phone: string | null;
  contact_email: string | null;
  status: RequestStatus;
  version: number;
  updated_at: Date;
  vehicle_context: Extract<Submission, { kind: 'vehicle-enquiry' }>['context'] | null;
  message: string | null;
  vehicle_type: Extract<Submission, { kind: 'appointment' }>['vehicle']['type'] | null;
  manufacturer: string | null;
  model: string | null;
  model_year: string | null;
  vehicle_version: string | null;
  engine: string | null;
  vehicle_id: string | null;
  category_id: string | null;
  description: string | null;
  notes: string | null;
  workshop_location_id: string | null;
  preferred_date: string | null;
  confirmed_date: string | null;
}

interface DetailRow extends RequestRow {
  from_status: RequestStatus | null;
  to_status: RequestStatus;
  changed_at: Date;
  changed_by: string | null;
  history_note: string | null;
}

const columns = `
  r.id, r.kind, r.status, r.version, r.created_at, r.updated_at, r.contact_name, r.contact_phone, r.contact_email,
  q.vehicle_context, q.message, s.vehicle_type, s.manufacturer, s.model, s.model_year, s.vehicle_version,
  s.engine, s.vehicle_id, s.category_id, s.description, s.notes, s.workshop_location_id, s.preferred_date,
  s.confirmed_date`;
const requestJoin = `FROM requests r
  LEFT JOIN quote_requests q ON q.request_id = r.id
  LEFT JOIN service_requests s ON s.request_id = r.id`;
const todayInRomania = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Bucharest', year: 'numeric', month: '2-digit', day: '2-digit',
});

function receipt(row: Pick<ReceiptRow, 'id' | 'kind' | 'initial_status' | 'created_at'>) {
  return { id: row.id, kind: row.kind, status: row.initial_status, createdAt: row.created_at.toISOString() };
}

function requestFields(row: RequestRow) {
  const common = {
    id: row.id,
    status: row.status,
    version: row.version,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
    contact: {
      name: row.contact_name,
      phone: row.contact_phone ?? undefined,
      email: row.contact_email ?? undefined,
    },
  };
  if (row.kind === 'vehicle-enquiry') {
    return {
      ...common, kind: row.kind, enquiryType: 'quote',
      context: row.vehicle_context, message: row.message ?? undefined,
    };
  }
  return {
    ...common,
    kind: row.kind,
    vehicle: {
      type: row.vehicle_type,
      manufacturer: row.manufacturer,
      model: row.model,
      year: row.model_year ?? undefined,
      version: row.vehicle_version ?? undefined,
      engine: row.engine ?? undefined,
    },
    vehicleId: row.vehicle_id ?? undefined,
    categoryId: row.category_id,
    description: row.description,
    notes: row.notes ?? undefined,
    workshopLocationId: row.workshop_location_id ?? undefined,
    preferredDate: row.preferred_date,
    confirmedDate: row.confirmed_date ?? undefined,
  };
}

function payloadFingerprint(payload: Submission) {
  const canonical = payload.kind === 'vehicle-enquiry'
    ? { ...payload, context: Object.fromEntries(Object.entries(payload.context).sort(([a], [b]) => a < b ? -1 : 1)) }
    : payload;
  return createHash('sha256').update(JSON.stringify(canonical)).digest('hex');
}

@Injectable()
export class RequestsRepository {
  constructor(private readonly database: Database) {}

  create(payload: Submission, key?: string, source?: 'website') {
    return this.database.transaction(connection=>this.createIn(connection,payload,key,source));
  }

  async createIn(connection: PoolClient,payload: Submission,key?: string,source?: 'website') {
      const id = randomUUID();
      const status = payload.kind === 'appointment' ? 'awaiting_confirmation' : 'requested';
      const createdAt = new Date();
      const fingerprint = key ? payloadFingerprint(payload) : null;
      const contact = payload.contact;
      const created = await connection.query(
        `INSERT INTO requests (id, kind, contact_name, contact_phone, contact_email,
           status, initial_status, created_at, updated_at, idempotency_key, payload_hash)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
         ON CONFLICT (idempotency_key) DO NOTHING`,
        [id, payload.kind, contact.name, contact.phone ?? null, contact.email ?? null,
          status, status, createdAt, createdAt, key ?? null, fingerprint],
      );
      if (!created.rowCount) {
        const { rows: [existing] } = await connection.query<ReceiptRow>(
          `SELECT id, kind, payload_hash, initial_status, created_at
           FROM requests WHERE idempotency_key = $1`, [key],
        );
        if (!existing || existing.payload_hash !== fingerprint) throw new ConflictException('Idempotency-Key already used');
        return receipt(existing);
      }

      await this.insertDetails(connection, id, payload, source);
      await connection.query(
        `INSERT INTO request_status_history (request_id, version, to_status, changed_at)
         VALUES ($1, 1, $2, $3)`, [id, status, createdAt],
      );
      return receipt({ id, kind: payload.kind, initial_status: status, created_at: createdAt });
  }

  private async insertDetails(connection: PoolClient, id: string, payload: Submission,source?: 'website') {
    if (payload.kind === 'vehicle-enquiry') {
      await connection.query(
        'INSERT INTO quote_requests (request_id, vehicle_context, message) VALUES ($1, $2, $3)',
        [id, JSON.stringify(payload.context), payload.message ?? null],
      );
      return;
    }

    if (payload.preferredDate < todayInRomania.format(new Date())) {
      throw new BadRequestException('preferredDate must be today or later in Romania');
    }
    const vehicle = payload.vehicle;
    await connection.query(
      `INSERT INTO service_requests (request_id, vehicle_type, manufacturer, model, model_year, vehicle_version,
         engine, vehicle_id, category_id, description, notes, workshop_location_id, preferred_date, source_channel)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13,$14)`,
      [id, vehicle.type, vehicle.manufacturer, vehicle.model, vehicle.year ?? null,
        vehicle.version ?? null, vehicle.engine ?? null, payload.vehicleId ?? null, payload.categoryId,
        payload.description, payload.notes ?? null, payload.workshopLocationId ?? null, payload.preferredDate,source??null],
    );
  }

  async list({ kind, status, limit, offset, assignedTo }: Filters & {assignedTo?:string}) {
    const conditions: string[] = [];
    const parameters: (string | number)[] = [];
    if (kind) {
      conditions.push(`r.kind = $${parameters.length + 1}`);
      parameters.push(kind);
    }
    if (status) {
      conditions.push(`r.status = $${parameters.length + 1}`);
      parameters.push(status);
    }
    if (assignedTo) {
      parameters.push(assignedTo);
      conditions.push(`EXISTS(SELECT 1 FROM sales_assignments a WHERE a.request_id=r.id AND a.staff_id=$${parameters.length})`);
    }
    const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';
    const { rows: rows } = await this.database.pool.query<RequestRow>(
      `SELECT ${columns} ${requestJoin} ${where} ORDER BY r.created_at DESC, r.id DESC LIMIT $${parameters.length + 1} OFFSET $${parameters.length + 2}`,
      [...parameters, limit + 1, offset],
    );
    return { items: rows.slice(0, limit).map(requestFields), limit, offset, hasMore: rows.length > limit };
  }

  async detail(id: string, connection: Pick<PoolClient, 'query'> = this.database.pool, expectedKind?: Submission['kind']) {
    const { rows: rows } = await connection.query<DetailRow>(
      `SELECT ${columns}, h.from_status, h.to_status, h.changed_by, h.changed_at, h.note AS history_note
       ${requestJoin} JOIN request_status_history h ON h.request_id = r.id
       WHERE r.id = $1 ORDER BY h.version`, [id],
    );
    if (!rows.length || (expectedKind && rows[0].kind !== expectedKind)) throw new NotFoundException('Request not found');
    return {
      ...requestFields(rows[0]),
      history: rows.map(event => ({
        fromStatus: event.from_status,
        toStatus: event.to_status,
        changedAt: event.changed_at.toISOString(),
        changedBy: event.changed_by,
        note: event.history_note ?? undefined,
      })),
    };
  }

  updateStatus(id: string, update: StatusUpdate, staffId: string, confirmAppointment = false) {
    return this.database.transaction(connection=>this.updateStatusIn(connection,id,update,staffId,confirmAppointment));
  }

  async updateStatusIn(connection:PoolClient,id:string,update:StatusUpdate,staffId:string,confirmAppointment=false) {
      const { rows: [current] } = await connection.query<RequestRow>(
        `SELECT r.kind, r.status, r.version, s.confirmed_date ${requestJoin} WHERE r.id = $1 FOR UPDATE OF r`, [id],
      );
      if (!current || (confirmAppointment && current.kind !== 'appointment')) throw new NotFoundException('Request not found');
      if (confirmAppointment && !['requested', 'awaiting_confirmation', 'confirmed'].includes(current.status)) {
        throw new ConflictException('This appointment can no longer be confirmed');
      }
      if (current.version !== update.expectedVersion) {
        throw new ConflictException('Request version changed. Reload before updating the status.');
      }
      if (update.confirmedDate !== undefined && current.kind !== 'appointment') {
        throw new BadRequestException('confirmedDate is only available for appointments');
      }

      if (update.confirmedDate!==undefined && update.confirmedDate!==current.confirmed_date &&
          (await connection.query("SELECT 1 FROM workshop_appointment_plans WHERE appointment_id=$1 AND active AND day IS DISTINCT FROM $2::date",[id,update.confirmedDate])).rowCount) {
        throw new ConflictException('Reschedule the allocated workshop interval from the calendar');
      }
      const nextDate = update.confirmedDate === undefined ? current.confirmed_date : update.confirmedDate;
      if (current.kind==='appointment'&&update.status==='confirmed'&&(current.status!=='confirmed'||current.confirmed_date!==nextDate)) {
        const {rows:[scope]}=await connection.query(`SELECT home.id AS location,s.category_id,plan.technician_id
          FROM service_requests s LEFT JOIN workshop_appointment_plans plan ON plan.appointment_id=s.request_id AND plan.active
          JOIN LATERAL (SELECT id FROM business_locations l WHERE l.id=plan.location_id OR
            (plan.location_id IS NULL AND (l.id::text=s.workshop_location_id OR l.slug=s.workshop_location_id))
            ORDER BY (l.id=plan.location_id) DESC,l.id LIMIT 1) home ON true WHERE s.request_id=$1`,[id]);
        if (scope) await assertWorkshopQualification(connection,scope.location,scope.category_id,scope.technician_id,nextDate??undefined);
      }
      if (current.status !== update.status || current.confirmed_date !== nextDate || update.note) {
        const nextVersion = current.version + 1;
        const changedAt = new Date();
        await connection.query(
          'UPDATE requests SET status = $1, version = $2, updated_at = $3 WHERE id = $4',
          [update.status, nextVersion, changedAt, id],
        );
        if (current.confirmed_date !== nextDate) {
          await connection.query(`UPDATE service_requests SET confirmed_date=$1,appointment_reference=CASE WHEN $1::date IS NOT NULL
            THEN coalesce(appointment_reference,nextval('workshop_appointment_reference_seq')) ELSE appointment_reference END WHERE request_id=$2`, [nextDate, id]);
        }
        await connection.query(
          `INSERT INTO request_status_history (request_id, version, from_status, to_status, changed_at, changed_by, note)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [id, nextVersion, current.status, update.status, changedAt, staffId, update.note ?? null],
        );
        if (update.status==='cancelled')
          await connection.query('UPDATE workshop_appointment_plans SET active=false,updated_at=clock_timestamp() WHERE appointment_id=$1',[id]);
        if (confirmAppointment) await writeAudit(connection, staffId, 'workshop.appointment.confirm', id);
      }

      return this.detail(id, connection);
  }
}
