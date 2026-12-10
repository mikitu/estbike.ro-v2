CREATE INDEX audit_actor_timeline_idx ON audit_events (actor_id, recorded_at DESC, id DESC);
CREATE INDEX audit_timeline_idx ON audit_events (recorded_at DESC, id DESC);
CREATE INDEX appointment_confirmed_date_idx ON service_requests (confirmed_date, request_id) WHERE confirmed_date IS NOT NULL;

ALTER TABLE staff_accounts ADD COLUMN profile_revision integer NOT NULL DEFAULT 1 CHECK (profile_revision > 0);

CREATE TABLE staff_tasks (
  id uuid PRIMARY KEY,
  title varchar(120) NOT NULL,
  detail varchar(2000),
  due_on date,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','done','cancelled')),
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  assignee_id uuid NOT NULL REFERENCES staff_accounts(id),
  created_by uuid NOT NULL REFERENCES staff_accounts(id),
  created_at timestamptz(3) NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX staff_tasks_assignee_idx ON staff_tasks (assignee_id, status, due_on, id);
CREATE INDEX staff_tasks_creator_idx ON staff_tasks (created_by, status, due_on, id);

CREATE TABLE staff_notifications (
  id uuid PRIMARY KEY,
  recipient_id uuid NOT NULL REFERENCES staff_accounts(id),
  task_id uuid NOT NULL REFERENCES staff_tasks(id),
  created_at timestamptz(3) NOT NULL DEFAULT clock_timestamp(),
  read_at timestamptz(3)
);
CREATE INDEX staff_notifications_recipient_idx ON staff_notifications (recipient_id, created_at DESC, id DESC);

INSERT INTO staff_role_permissions (role_code,permission)
SELECT role.code, grant_name
FROM staff_roles role CROSS JOIN (VALUES ('staff.directory.read'),('staff.directory.manage'),('staff.audit.read'),('staff.tasks.assign')) grants(grant_name)
WHERE role.code='admin' ON CONFLICT DO NOTHING;

ALTER TABLE vehicle_listings ADD COLUMN revision integer NOT NULL DEFAULT 1 CHECK (revision > 0);
