ALTER TABLE stock_reservations ADD COLUMN workshop_order_id uuid REFERENCES workshop_orders(id);
CREATE INDEX stock_reservations_workshop_idx ON stock_reservations(workshop_order_id,created_at DESC,id) WHERE workshop_order_id IS NOT NULL;

CREATE TABLE workshop_estimates (
  id uuid PRIMARY KEY,
  order_id uuid NOT NULL REFERENCES workshop_orders(id),
  currency text NOT NULL CHECK (currency IN ('RON','EUR')),
  net_minor bigint NOT NULL CHECK (net_minor > 0),
  vat_basis_points integer NOT NULL CHECK (vat_basis_points BETWEEN 0 AND 10000),
  tax_reference varchar(120) NOT NULL,
  scope varchar(2000) NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','issued','accepted','withdrawn')),
  acceptance_reference varchar(120),
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  created_by uuid NOT NULL REFERENCES staff_accounts(id),
  created_at timestamptz(3) NOT NULL DEFAULT clock_timestamp(),
  CHECK ((status='accepted')=(acceptance_reference IS NOT NULL))
);
CREATE INDEX workshop_estimates_order_idx ON workshop_estimates(order_id,created_at DESC,id);
