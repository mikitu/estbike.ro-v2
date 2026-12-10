CREATE TABLE workshop_consumption_warehouses (
  workshop_id uuid PRIMARY KEY REFERENCES business_locations(id),
  warehouse_id uuid NOT NULL REFERENCES business_locations(id)
);
CREATE TABLE workshop_part_requirements (
  id uuid PRIMARY KEY,workshop_id uuid NOT NULL REFERENCES business_locations(id),
  order_id uuid REFERENCES workshop_orders(id),variant_id uuid REFERENCES product_variants(id),
  title varchar(120) NOT NULL,quantity integer NOT NULL CHECK(quantity>0),
  note varchar(1000) NOT NULL,cancelled_at timestamptz(3),
  revision integer NOT NULL DEFAULT 1 CHECK(revision>0),
  created_by uuid NOT NULL REFERENCES staff_accounts(id),
  created_at timestamptz(3) NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX workshop_requirement_lookup ON workshop_part_requirements(order_id,workshop_id,created_at DESC,id);
ALTER TABLE stock_reservations ADD COLUMN workshop_requirement_id uuid REFERENCES workshop_part_requirements(id);
CREATE INDEX workshop_requirement_reservations ON stock_reservations(workshop_requirement_id);

CREATE TABLE workshop_part_issues (
  id uuid PRIMARY KEY,requirement_id uuid NOT NULL REFERENCES workshop_part_requirements(id),
  reservation_id uuid NOT NULL UNIQUE REFERENCES stock_reservations(id),quantity integer NOT NULL CHECK(quantity>0),
  movement_id uuid NOT NULL UNIQUE REFERENCES stock_movements(id),issued_by uuid NOT NULL REFERENCES staff_accounts(id),
  issued_at timestamptz(3) NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE workshop_part_dispositions (
  id uuid PRIMARY KEY,issue_id uuid NOT NULL REFERENCES workshop_part_issues(id),
  kind text NOT NULL CHECK(kind IN ('consumed','returned','defective')),
  quantity integer NOT NULL CHECK(quantity>0),reference varchar(120) NOT NULL,
  movement_id uuid UNIQUE REFERENCES stock_movements(id),
  actor_id uuid NOT NULL REFERENCES staff_accounts(id),created_at timestamptz(3) NOT NULL DEFAULT clock_timestamp(),
  CHECK((kind='returned')=(movement_id IS NOT NULL))
);
CREATE INDEX workshop_part_disposition_lookup ON workshop_part_dispositions(issue_id);
CREATE TABLE workshop_procurement_requests (
  id uuid PRIMARY KEY,requirement_id uuid NOT NULL REFERENCES workshop_part_requirements(id),
  supplier_id uuid REFERENCES suppliers(id),quantity integer NOT NULL CHECK(quantity>0),
  reference varchar(120) NOT NULL,status text NOT NULL DEFAULT 'requested' CHECK(status IN ('requested','cancelled','closed')),
  actor_id uuid NOT NULL REFERENCES staff_accounts(id),created_at timestamptz(3) NOT NULL DEFAULT clock_timestamp()
);
CREATE UNIQUE INDEX workshop_procurement_open ON workshop_procurement_requests(requirement_id) WHERE status='requested';

CREATE TABLE workshop_service_history (
  id uuid PRIMARY KEY,order_id uuid UNIQUE REFERENCES workshop_orders(id),
  workshop_id uuid NOT NULL REFERENCES business_locations(id),
  record_type text NOT NULL CHECK(record_type IN ('completed_order','legacy_order','external_record')),
  happened_at timestamptz(3) NOT NULL,
  subject_key varchar(180),
  category varchar(40) NOT NULL,
  customer_label varchar(120) NOT NULL,
  vehicle_label varchar(250) NOT NULL,
  summary varchar(4000) NOT NULL,
  source_reference varchar(250),
  snapshot jsonb NOT NULL,
  recorded_by uuid NOT NULL REFERENCES staff_accounts(id),
  recorded_at timestamptz(3) NOT NULL DEFAULT clock_timestamp(),
  CHECK((record_type='external_record')=(order_id IS NULL))
);
CREATE INDEX workshop_service_history_sort ON workshop_service_history(happened_at DESC,id);
CREATE INDEX workshop_service_history_subject ON workshop_service_history(subject_key,happened_at DESC,id) WHERE subject_key IS NOT NULL;
INSERT INTO workshop_service_history(id,order_id,workshop_id,record_type,happened_at,subject_key,category,customer_label,vehicle_label,summary,
  snapshot,recorded_by,recorded_at)
SELECT o.id,o.id,o.location_id,'legacy_order',o.finished_at,NULL,s.category_id,r.contact_name,concat_ws(' ',s.manufacturer,s.model),
  o.summary,jsonb_build_object('source','legacy_order','operations',jsonb_build_array(),'parts',jsonb_build_array()),o.created_by,o.finished_at
FROM workshop_orders o JOIN service_requests s ON s.request_id=o.appointment_id JOIN requests r ON r.id=s.request_id
WHERE o.status='completed' AND o.finished_at IS NOT NULL;

CREATE TABLE workshop_service_history_addenda (
  id uuid PRIMARY KEY,history_id uuid NOT NULL REFERENCES workshop_service_history(id),
  kind text NOT NULL CHECK(kind IN ('correction','recommendation')),
  note varchar(2000) NOT NULL,reference varchar(250) NOT NULL,due_on date,
  actor_id uuid NOT NULL REFERENCES staff_accounts(id),created_at timestamptz(3) NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX workshop_history_addenda_sort ON workshop_service_history_addenda(history_id,created_at DESC,id);
