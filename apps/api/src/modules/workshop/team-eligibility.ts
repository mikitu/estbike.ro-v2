import { ConflictException } from '@nestjs/common';
import type { PoolClient } from 'pg';

export async function assertDeactivation(db:PoolClient,staff:string,location:string) {
  if ((await db.query(`SELECT 1 FROM workshop_appointment_plans p JOIN requests r ON r.id=p.appointment_id
    WHERE p.technician_id=$1 AND p.location_id=$2 AND p.active AND r.status NOT IN ('completed','cancelled') AND p.slot_end_at>clock_timestamp()
    UNION ALL SELECT 1 FROM workshop_orders o WHERE o.location_id=$2 AND o.status IN ('open','in_progress') AND
      (o.technician_id=$1 OR EXISTS(SELECT 1 FROM workshop_job_operations op WHERE op.order_id=o.id AND op.technician_id=$1
        AND op.status IN ('pending','in_progress'))) LIMIT 1`,[staff,location])).rowCount)
    throw new ConflictException('Review active work orders and upcoming appointments before deactivating this member');
}
export function lockQualifications(db:PoolClient) {
  return db.query("SELECT pg_advisory_xact_lock(hashtext(current_schema()),hashtext('workshop/qualification-policy'))");
}

export async function assertWorkshopQualification(db:PoolClient,location:string,category:string,tech:string|null,day?:string) {
  await lockQualifications(db);
  if ((await db.query(`SELECT 1 FROM workshop_scheduling_requirements req WHERE req.location_id=$1 AND req.service_category=$2
    AND NOT EXISTS(SELECT 1 FROM workshop_competency_assignments a WHERE a.staff_id=$3 AND a.competency_id=req.competency_id
      AND a.active AND a.verified_at IS NOT NULL) LIMIT 1`,[location,category,tech])).rowCount)
    throw new ConflictException('The service requires a verified competency at this workshop');
  if ((await db.query(`SELECT 1 FROM workshop_service_certification_requirements rule WHERE rule.location_id=$1 AND rule.service_category=$2
    AND NOT EXISTS(SELECT 1 FROM workshop_certifications cert WHERE cert.staff_id=$3 AND cert.active AND cert.verified_at IS NOT NULL
      AND cert.manufacturer_id=rule.manufacturer_id AND lower(cert.title)=lower(rule.title)
      AND (cert.issued_on IS NULL OR cert.issued_on<=coalesce($4::date,(clock_timestamp() AT TIME ZONE 'Europe/Bucharest')::date))
      AND (cert.indefinite OR cert.expires_on>=coalesce($4::date,(clock_timestamp() AT TIME ZONE 'Europe/Bucharest')::date))) LIMIT 1`,
  [location,category,tech,day??null])).rowCount) throw new ConflictException('A verified and valid manufacturer certification is required');
}

export async function assertFutureCertifications(db:PoolClient,filter:{staffId?:string;locationId?:string;category?:string}) {
  if ((await db.query(`SELECT 1 FROM workshop_appointment_plans p JOIN requests r ON r.id=p.appointment_id
    JOIN service_requests s ON s.request_id=p.appointment_id JOIN workshop_service_certification_requirements rule
      ON rule.location_id=p.location_id AND rule.service_category=s.category_id
    WHERE p.active AND p.slot_end_at>clock_timestamp() AND r.status NOT IN ('cancelled','completed')
      AND ($1::uuid IS NULL OR p.technician_id=$1) AND ($2::uuid IS NULL OR p.location_id=$2)
      AND ($3::text IS NULL OR s.category_id=$3) AND NOT EXISTS(
        SELECT 1 FROM workshop_certifications cert WHERE cert.staff_id=p.technician_id AND cert.active AND cert.verified_at IS NOT NULL
          AND cert.manufacturer_id=rule.manufacturer_id AND lower(cert.title)=lower(rule.title)
          AND (cert.issued_on IS NULL OR cert.issued_on<=p.day) AND (cert.indefinite OR cert.expires_on>=p.day)) LIMIT 1`,
  [filter.staffId??null,filter.locationId??null,filter.category??null])).rowCount)
    throw new ConflictException('Review upcoming appointments that would lack a valid certification');
}
