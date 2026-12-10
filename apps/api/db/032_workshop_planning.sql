CREATE TABLE workshop_planning_resources (
  id uuid PRIMARY KEY,
  location_id uuid NOT NULL REFERENCES business_locations(id),
  name varchar(120) NOT NULL,
  type text NOT NULL CHECK (type IN ('bay','lift','diagnostics','equipment','other')),
  active boolean NOT NULL DEFAULT true,
  UNIQUE (id,location_id),
  UNIQUE(location_id,name)
);
CREATE TABLE workshop_planning_hours (
  id uuid PRIMARY KEY,
  location_id uuid NOT NULL REFERENCES business_locations(id),
  staff_id uuid,
  resource_id uuid,
  weekday smallint NOT NULL CHECK(weekday BETWEEN 1 AND 7),
  open_minute smallint NOT NULL CHECK(open_minute BETWEEN 0 AND 1439),
  close_minute smallint NOT NULL CHECK(close_minute BETWEEN 1 AND 1440),
  CHECK (open_minute<close_minute),
  CHECK (num_nonnulls(staff_id,resource_id)<=1),
  FOREIGN KEY(location_id,staff_id) REFERENCES workshop_team_assignments(location_id,staff_id),
  FOREIGN KEY(resource_id,location_id) REFERENCES workshop_planning_resources(id,location_id)
);
CREATE UNIQUE INDEX workshop_hour_owner_day ON workshop_planning_hours(location_id,weekday,
  coalesce(staff_id,'00000000-0000-0000-0000-000000000000'::uuid),
  coalesce(resource_id,'00000000-0000-0000-0000-000000000000'::uuid));

CREATE TABLE workshop_planning_blocks (
  id uuid PRIMARY KEY,
  location_id uuid NOT NULL REFERENCES business_locations(id),
  staff_id uuid,
  resource_id uuid,
  day date NOT NULL,
  from_minute smallint NOT NULL CHECK(from_minute BETWEEN 0 AND 1439),
  to_minute smallint NOT NULL CHECK(to_minute BETWEEN 1 AND 1440),
  active boolean NOT NULL DEFAULT true,
  reason varchar(250) NOT NULL,
  CHECK (from_minute<to_minute),
  CHECK (num_nonnulls(staff_id,resource_id)<=1),
  FOREIGN KEY(location_id,staff_id) REFERENCES workshop_team_assignments(location_id,staff_id),
  FOREIGN KEY(resource_id,location_id) REFERENCES workshop_planning_resources(id,location_id)
);
CREATE INDEX workshop_block_day ON workshop_planning_blocks(location_id,day) WHERE active;

CREATE TABLE workshop_appointment_plans (
  appointment_id uuid PRIMARY KEY REFERENCES service_requests(request_id),
  location_id uuid NOT NULL REFERENCES business_locations(id),
  customer_id uuid REFERENCES customers(id),
  technician_id uuid,
  resource_id uuid,
  day date NOT NULL,
  begin_minute smallint NOT NULL CHECK(begin_minute BETWEEN 0 AND 1439),
  end_minute smallint NOT NULL CHECK(end_minute BETWEEN 1 AND 1440),
  slot_start_at timestamptz NOT NULL,
  slot_end_at timestamptz NOT NULL,
  note varchar(1000) NOT NULL,
  active boolean NOT NULL DEFAULT true,
  updated_by uuid NOT NULL REFERENCES staff_accounts(id),
  updated_at timestamptz(3) NOT NULL DEFAULT clock_timestamp(),
  CHECK(begin_minute<end_minute AND slot_start_at<slot_end_at),
  FOREIGN KEY(location_id,technician_id) REFERENCES workshop_team_assignments(location_id,staff_id),
  FOREIGN KEY(resource_id,location_id) REFERENCES workshop_planning_resources(id,location_id)
);
CREATE INDEX workshop_plan_day ON workshop_appointment_plans(location_id,day);
CREATE INDEX workshop_plan_technician ON workshop_appointment_plans(technician_id,day) WHERE active;
CREATE INDEX workshop_plan_resource ON workshop_appointment_plans(resource_id,day) WHERE active;
ALTER TABLE service_requests ADD COLUMN customer_id uuid REFERENCES customers(id);
