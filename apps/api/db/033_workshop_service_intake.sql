CREATE SEQUENCE workshop_intake_reference_seq;
ALTER TABLE service_requests
  ADD COLUMN intake_reference bigint,
  ADD COLUMN source_channel varchar(32) CHECK(source_channel IN ('website','phone','email','in_person','other')),
  ADD COLUMN triage_status text CHECK(triage_status IN ('new','assessment','waiting_customer','ready','closed','rejected')),
  ADD COLUMN assigned_to uuid REFERENCES staff_accounts(id),
  ADD COLUMN priority text CHECK(priority IN ('normal','high','low')),
  ADD COLUMN assessment text,
  ADD COLUMN estimate_minutes integer CHECK(estimate_minutes BETWEEN 1 AND 1440),
  ADD COLUMN follow_up_on date;
UPDATE service_requests s SET intake_reference=nextval('workshop_intake_reference_seq')
FROM (SELECT request_id FROM service_requests ORDER BY request_id) existing WHERE existing.request_id=s.request_id;
ALTER TABLE service_requests ALTER COLUMN intake_reference SET NOT NULL;
ALTER TABLE service_requests ALTER COLUMN intake_reference SET DEFAULT nextval('workshop_intake_reference_seq');
ALTER SEQUENCE workshop_intake_reference_seq OWNED BY service_requests.intake_reference;
CREATE UNIQUE INDEX workshop_intake_reference ON service_requests(intake_reference);
CREATE INDEX workshop_intake_owner ON service_requests(assigned_to) WHERE assigned_to IS NOT NULL;
CREATE TABLE workshop_intake_activity (
  id uuid PRIMARY KEY,
  request_id uuid NOT NULL REFERENCES service_requests(request_id),
  actor_id uuid NOT NULL REFERENCES staff_accounts(id),
  kind text NOT NULL CHECK(kind IN ('note','contact','assessment','transition')),
  channel text CHECK(channel IN ('phone','email','in_person','other')),
  outcome varchar(120),
  note varchar(2000) NOT NULL,
  occurred_at timestamptz(3) NOT NULL,
  created_at timestamptz(3) NOT NULL DEFAULT clock_timestamp(),
  CHECK((kind='contact')=(channel IS NOT NULL))
);
CREATE INDEX workshop_intake_activity_order ON workshop_intake_activity(request_id,occurred_at DESC,id);
ALTER TABLE service_requests ADD COLUMN appointment_reference bigint;
CREATE SEQUENCE workshop_appointment_reference_seq OWNED BY service_requests.appointment_reference;
UPDATE service_requests SET appointment_reference=nextval('workshop_appointment_reference_seq') WHERE confirmed_date IS NOT NULL;
CREATE UNIQUE INDEX workshop_appointment_reference ON service_requests(appointment_reference) WHERE appointment_reference IS NOT NULL;

CREATE TABLE workshop_receptions (
  appointment_id uuid PRIMARY KEY REFERENCES service_requests(request_id),
  outcome text NOT NULL CHECK(outcome IN ('arrived','no_show')),
  recorded_at timestamptz(3) NOT NULL DEFAULT clock_timestamp(),
  actor_id uuid NOT NULL REFERENCES staff_accounts(id),
  arrived_at timestamptz(3),
  mileage numeric(12,2) CHECK(mileage>=0),
  reading_unit text CHECK(reading_unit IN ('km','h')),
  registration varchar(40),
  vehicle_serial varchar(120),
  issue varchar(1000),
  condition_note varchar(1000),
  reason varchar(1000),
  CHECK((outcome='arrived')=(arrived_at IS NOT NULL)),
  CHECK(num_nonnulls(mileage,reading_unit) IN (0,2))
);
