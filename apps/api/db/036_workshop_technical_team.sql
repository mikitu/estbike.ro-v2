CREATE TABLE workshop_technical_profiles (
  staff_id uuid PRIMARY KEY REFERENCES staff_accounts(id),
  role_name varchar(120) NOT NULL CHECK (length(trim(role_name))>0),
  universes text[] NOT NULL DEFAULT '{}' CHECK(universes <@ ARRAY['moto','velo','atv-ssv','snow','marine']),
  revision integer NOT NULL DEFAULT 1,
  updated_at timestamptz(3) NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE workshop_competencies (
  id uuid PRIMARY KEY,
  name varchar(120) NOT NULL CHECK (length(trim(name))>0),
  category varchar(120) NOT NULL DEFAULT '',
  universe text CHECK(universe IN ('moto','velo','atv-ssv','snow','marine')),
  manufacturer_id uuid REFERENCES manufacturers(id)
);
CREATE UNIQUE INDEX workshop_competency_name_scope ON workshop_competencies(lower(name),coalesce(universe,''),
  coalesce(manufacturer_id,'00000000-0000-0000-0000-000000000000'::uuid));
CREATE TABLE workshop_competency_assignments (
  staff_id uuid NOT NULL REFERENCES staff_accounts(id),
  competency_id uuid NOT NULL REFERENCES workshop_competencies(id),
  active boolean NOT NULL,
  verified_by uuid REFERENCES staff_accounts(id),
  verified_at timestamptz(3),
  note varchar(500) NOT NULL DEFAULT '',
  PRIMARY KEY(staff_id,competency_id)
);
CREATE TABLE workshop_certifications (
  id uuid PRIMARY KEY,
  staff_id uuid NOT NULL REFERENCES staff_accounts(id),
  title varchar(120) NOT NULL,
  issuer varchar(120) NOT NULL,
  manufacturer_id uuid REFERENCES manufacturers(id),
  reference varchar(120) NOT NULL,
  issued_on date,
  expires_on date,
  indefinite boolean NOT NULL DEFAULT false,
  verified_by uuid REFERENCES staff_accounts(id),
  verified_at timestamptz(3),
  notes varchar(500) NOT NULL,
  revision integer NOT NULL DEFAULT 1,
  active boolean NOT NULL DEFAULT true,
  CHECK (NOT indefinite OR expires_on IS NULL),
  CHECK (expires_on IS NULL OR issued_on IS NULL OR issued_on<=expires_on)
);
CREATE INDEX workshop_certifications_staff ON workshop_certifications(staff_id) WHERE active;
CREATE TABLE workshop_scheduling_requirements (
  location_id uuid NOT NULL REFERENCES business_locations(id),
  service_category text NOT NULL,
  competency_id uuid NOT NULL REFERENCES workshop_competencies(id),
  PRIMARY KEY(location_id,service_category,competency_id)
);
CREATE TABLE workshop_hours_history (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  schedule_id uuid NOT NULL REFERENCES workshop_planning_hours(id),
  previous_open smallint NOT NULL,previous_close smallint NOT NULL,
  changed_by uuid NOT NULL REFERENCES staff_accounts(id),
  changed_at timestamptz(3) NOT NULL DEFAULT clock_timestamp()
);
ALTER TABLE workshop_job_time ADD COLUMN recorded_at timestamptz(3);
ALTER TABLE workshop_job_time ALTER COLUMN recorded_at SET DEFAULT clock_timestamp();
CREATE TABLE workshop_certification_files (
  id uuid PRIMARY KEY,
  certification_id uuid NOT NULL REFERENCES workshop_certifications(id),
  filename varchar(180) NOT NULL,
  bytes integer NOT NULL CHECK(bytes BETWEEN 5 AND 10485760),
  bucket varchar(120) NOT NULL,
  object_key text,
  created_by uuid NOT NULL REFERENCES staff_accounts(id),
  created_at timestamptz(3) NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX workshop_certification_files_record ON workshop_certification_files(certification_id);

CREATE TABLE workshop_schedule_versions (
  id uuid PRIMARY KEY,
  location_id uuid NOT NULL REFERENCES business_locations(id),
  staff_id uuid,
  resource_id uuid,
  weekday smallint NOT NULL CHECK(weekday BETWEEN 1 AND 7),
  starts_on date NOT NULL,ends_on date,
  open_minute smallint NOT NULL CHECK(open_minute BETWEEN 0 AND 1439),
  close_minute smallint NOT NULL CHECK(close_minute BETWEEN 1 AND 1440),
  recorded_by uuid NOT NULL REFERENCES staff_accounts(id),
  recorded_at timestamptz(3) NOT NULL DEFAULT clock_timestamp(),
  CHECK (ends_on IS NULL OR starts_on<=ends_on),
  CHECK (open_minute<close_minute AND num_nonnulls(staff_id,resource_id)<=1),
  FOREIGN KEY(location_id,staff_id) REFERENCES workshop_team_assignments(location_id,staff_id),
  FOREIGN KEY(resource_id,location_id) REFERENCES workshop_planning_resources(id,location_id)
);
CREATE INDEX workshop_schedule_version_period ON workshop_schedule_versions(location_id,weekday,starts_on,ends_on);

CREATE FUNCTION workshop_hours_on(location uuid, member uuid, resource uuid, work_day date)
RETURNS TABLE(id uuid,open_minute smallint,close_minute smallint)
LANGUAGE sql STABLE AS $$
  SELECT versions.id,versions.open_minute,versions.close_minute FROM (
    SELECT v.id,v.open_minute,v.close_minute,0 AS priority
      FROM workshop_schedule_versions v WHERE v.location_id=location
        AND v.staff_id IS NOT DISTINCT FROM member AND v.resource_id IS NOT DISTINCT FROM resource
        AND v.weekday=extract(isodow FROM work_day) AND v.starts_on<=work_day AND (v.ends_on IS NULL OR v.ends_on>=work_day)
    UNION ALL
    SELECT h.id,h.open_minute,h.close_minute,1 FROM workshop_planning_hours h WHERE h.location_id=location
      AND h.staff_id IS NOT DISTINCT FROM member AND h.resource_id IS NOT DISTINCT FROM resource
      AND h.weekday=extract(isodow FROM work_day)
  ) versions ORDER BY versions.priority LIMIT 1
$$;

CREATE FUNCTION workshop_staff_capacity(location uuid, member uuid, work_day date)
RETURNS TABLE(minute smallint, allocated boolean)
LANGUAGE sql STABLE AS $$
  SELECT m::smallint, EXISTS (SELECT 1 FROM workshop_appointment_plans p JOIN requests r ON r.id=p.appointment_id
    WHERE p.technician_id=member AND p.day=work_day AND p.active AND r.status NOT IN ('completed','cancelled')
      AND m>=p.begin_minute AND m<p.end_minute)
  FROM workshop_hours_on(location,member,NULL,work_day) shift
  CROSS JOIN workshop_hours_on(location,NULL,NULL,work_day) loc
  CROSS JOIN LATERAL generate_series(greatest(shift.open_minute,loc.open_minute), least(shift.close_minute,loc.close_minute)-1) m
  WHERE NOT EXISTS (SELECT 1 FROM workshop_planning_blocks b WHERE b.active AND b.day=work_day
      AND (b.staff_id=member OR (b.location_id=location AND b.staff_id IS NULL AND b.resource_id IS NULL))
      AND m>=b.from_minute AND m<b.to_minute)
$$;

ALTER TABLE workshop_planning_resources
  ADD COLUMN simultaneous_slots smallint NOT NULL DEFAULT 1 CHECK(simultaneous_slots BETWEEN 1 AND 20);
