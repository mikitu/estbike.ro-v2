CREATE SEQUENCE workshop_order_reference_seq;
ALTER TABLE workshop_orders
  ADD COLUMN reference_number bigint NOT NULL DEFAULT nextval('workshop_order_reference_seq'),
  ADD COLUMN workflow_stage text CHECK(workflow_stage IN ('open','diagnosis','awaiting_approval','awaiting_parts','in_progress','quality','handover','delivered','cancelled')),
  ADD COLUMN diagnosis varchar(4000),
  ADD COLUMN expected_on date,
  ADD COLUMN quality_note varchar(2000),
  ADD COLUMN quality_passed boolean,
  ADD COLUMN quality_at timestamptz(3),
  ADD COLUMN handover_note varchar(2000),
  ADD COLUMN handed_over_at timestamptz(3);
ALTER SEQUENCE workshop_order_reference_seq OWNED BY workshop_orders.reference_number;
CREATE UNIQUE INDEX workshop_order_reference_unique ON workshop_orders(reference_number);

CREATE TABLE workshop_job_operations (
  id uuid PRIMARY KEY,order_id uuid NOT NULL REFERENCES workshop_orders(id),
  label varchar(120) NOT NULL,notes varchar(2000) NOT NULL,
  planned_minutes integer CHECK(planned_minutes BETWEEN 1 AND 1440),
  technician_id uuid REFERENCES staff_accounts(id),
  status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','in_progress','completed','cancelled')),
  revision integer NOT NULL DEFAULT 1 CHECK(revision>0)
);
CREATE INDEX workshop_job_operation_order ON workshop_job_operations(order_id,id);
CREATE TABLE workshop_job_time (
  id uuid PRIMARY KEY,operation_id uuid NOT NULL REFERENCES workshop_job_operations(id),
  technician_id uuid NOT NULL REFERENCES staff_accounts(id),actor_id uuid NOT NULL REFERENCES staff_accounts(id),
  started_at timestamptz(3),stopped_at timestamptz(3),manual_minutes integer CHECK(manual_minutes BETWEEN 1 AND 1440),
  note varchar(250),
  CHECK((started_at IS NOT NULL)<>(manual_minutes IS NOT NULL)),
  CHECK(stopped_at>=started_at)
);
CREATE UNIQUE INDEX workshop_job_running_timer ON workshop_job_time(technician_id)
  WHERE started_at IS NOT NULL AND stopped_at IS NULL;

CREATE SEQUENCE workshop_estimate_reference_seq;
ALTER TABLE workshop_estimates
  DROP CONSTRAINT workshop_estimates_net_minor_check,
  ADD CONSTRAINT workshop_estimate_net_value CHECK(net_minor>=0),
  ADD COLUMN reference_number bigint NOT NULL DEFAULT nextval('workshop_estimate_reference_seq'),
  ADD COLUMN version_number integer NOT NULL DEFAULT 1 CHECK(version_number>0),
  ADD COLUMN predecessor_id uuid REFERENCES workshop_estimates(id),
  ADD COLUMN structured boolean NOT NULL DEFAULT false,
  ADD COLUMN valid_until date,
  ADD COLUMN issued_at timestamptz(3),
  ADD COLUMN accepted_at timestamptz(3),
  ADD COLUMN approval_method text CHECK(approval_method IN ('in_person','written','phone','other')),
  ADD COLUMN rejection_reason varchar(250),
  ADD COLUMN on_hold boolean NOT NULL DEFAULT false;
ALTER SEQUENCE workshop_estimate_reference_seq OWNED BY workshop_estimates.reference_number;
CREATE UNIQUE INDEX workshop_estimate_reference_unique ON workshop_estimates(reference_number,version_number);
ALTER TABLE workshop_estimates DROP CONSTRAINT workshop_estimates_status_check;
ALTER TABLE workshop_estimates ADD CONSTRAINT workshop_estimate_status CHECK(status IN ('draft','issued','accepted','withdrawn','rejected'));

CREATE TABLE workshop_estimate_lines (
  id uuid PRIMARY KEY,estimate_id uuid NOT NULL REFERENCES workshop_estimates(id),
  sku_id uuid REFERENCES product_variants(id),operation_id uuid REFERENCES workshop_job_operations(id),
  kind text NOT NULL CHECK(kind IN ('labour','part','consumable','additional')),
  description varchar(250) NOT NULL,quantity_thousandths integer NOT NULL CHECK(quantity_thousandths BETWEEN 1 AND 10000000),
  unit_minor bigint NOT NULL CHECK(unit_minor>=0),
  discount_basis_points integer NOT NULL CHECK(discount_basis_points BETWEEN 0 AND 10000),
  vat_basis_points integer NOT NULL CHECK(vat_basis_points BETWEEN 0 AND 10000),
  tax_reference varchar(120) NOT NULL,
  price_reference varchar(120) NOT NULL,
  CHECK(sku_id IS NULL OR kind IN ('part','consumable')),
  CHECK(operation_id IS NULL OR kind='labour')
);
CREATE INDEX workshop_estimate_line_lookup ON workshop_estimate_lines(estimate_id,id);
