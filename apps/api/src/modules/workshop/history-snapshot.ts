import type {PoolClient} from 'pg';

export function snapshotCompletedJob(db:PoolClient,id:string,actor:string) {
  return db.query(`INSERT INTO workshop_service_history(id,order_id,workshop_id,record_type,happened_at,subject_key,category,customer_label,
    vehicle_label,summary,snapshot,recorded_by)
    SELECT o.id,o.id,o.location_id,'completed_order',o.handed_over_at,
      CASE WHEN nullif(trim(w.vehicle_serial),'') IS NOT NULL THEN 'serial:'||lower(trim(w.vehicle_serial)) END,s.category_id,r.contact_name,
      concat_ws(' ',s.manufacturer,s.model,s.model_year),o.summary,jsonb_build_object(
        'diagnosis',o.diagnosis,'quality',o.quality_note,'handover',o.handover_note,
        'reception',jsonb_build_object('arrivedAt',w.arrived_at,'mileage',w.mileage::text,'readingUnit',w.reading_unit,
          'registration',w.registration,'serial',w.vehicle_serial,'issue',w.issue,'condition',w.condition_note),
        'operations',coalesce((SELECT jsonb_agg(jsonb_build_object('label',j.label,'status',j.status,'plannedMinutes',j.planned_minutes,
          'actualMinutes',coalesce((SELECT sum(coalesce(t.manual_minutes,floor(extract(epoch FROM (t.stopped_at-t.started_at))/60)))
            FROM workshop_job_time t WHERE t.operation_id=j.id),0)) ORDER BY j.label,j.id)
          FROM workshop_job_operations j WHERE j.order_id=o.id),'[]'),
        'parts',coalesce((SELECT jsonb_agg(jsonb_build_object('title',p.title,'quantity',d.quantity,'reference',d.reference,'at',d.created_at)
          ORDER BY d.created_at,d.id) FROM workshop_part_dispositions d JOIN workshop_part_issues a ON a.id=d.issue_id
          JOIN workshop_part_requirements p ON p.id=a.requirement_id WHERE p.order_id=o.id AND d.kind='consumed'),'[]'),
        'used',(SELECT coalesce(sum(d.quantity),0) FROM workshop_part_dispositions d JOIN workshop_part_issues a ON a.id=d.issue_id
          JOIN workshop_part_requirements p ON p.id=a.requirement_id WHERE p.order_id=o.id AND d.kind='consumed'),
        'quotations',coalesce((SELECT jsonb_agg(jsonb_build_object('id',e.id,'currency',e.currency,'netMinor',e.net_minor::text,
          'status',e.status,'version',e.version_number) ORDER BY e.version_number,e.id) FROM workshop_estimates e WHERE e.order_id=o.id),'[]')
      ),$2 FROM workshop_orders o JOIN service_requests s ON s.request_id=o.appointment_id JOIN requests r ON r.id=s.request_id
    JOIN workshop_receptions w ON w.appointment_id=o.appointment_id AND w.outcome='arrived'
    WHERE o.id=$1 AND o.status='completed' AND o.handed_over_at IS NOT NULL ON CONFLICT(order_id) DO NOTHING`,[id,actor]);
}
