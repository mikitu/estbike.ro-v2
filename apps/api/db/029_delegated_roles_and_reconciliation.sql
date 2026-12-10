ALTER TABLE staff_roles
  ADD COLUMN managed boolean NOT NULL DEFAULT false,
  ADD COLUMN revision integer NOT NULL DEFAULT 1 CHECK(revision>0);

CREATE TABLE stock_reconciliation_runs (
  id uuid PRIMARY KEY,
  location_id uuid NOT NULL REFERENCES business_locations(id),
  external_warehouse varchar(120) NOT NULL,
  snapshot_reference varchar(120) NOT NULL,
  captured_at timestamptz(3) NOT NULL,
  compared_at timestamptz(3) NOT NULL DEFAULT clock_timestamp(),
  compared_by uuid NOT NULL REFERENCES staff_accounts(id),
  rows jsonb NOT NULL CHECK(jsonb_typeof(rows)='array')
);
CREATE INDEX stock_reconciliation_location_idx ON stock_reconciliation_runs(location_id,compared_at DESC,id);
