CREATE TABLE commercial_orders (
  id uuid PRIMARY KEY,
  offer_id uuid NOT NULL UNIQUE REFERENCES commercial_offers(id),
  customer_id uuid REFERENCES customers(id),
  reference varchar(120) NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'recorded' CHECK (status IN ('recorded','fulfilled','cancelled')),
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  created_by uuid NOT NULL REFERENCES staff_accounts(id),
  created_at timestamptz(3) NOT NULL DEFAULT clock_timestamp(),
  settled_at timestamptz(3)
);
CREATE INDEX commercial_order_customer_idx ON commercial_orders(customer_id,created_at DESC,id);
CREATE UNIQUE INDEX commercial_orders_reference_ci ON commercial_orders(lower(reference));

CREATE TABLE commercial_returns (
  id uuid PRIMARY KEY,
  order_id uuid NOT NULL UNIQUE REFERENCES commercial_orders(id),
  reason varchar(120) NOT NULL,
  status text NOT NULL DEFAULT 'recorded' CHECK (status IN ('recorded','received','closed','cancelled')),
  resolution varchar(120),
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  created_by uuid NOT NULL REFERENCES staff_accounts(id),
  created_at timestamptz(3) NOT NULL DEFAULT clock_timestamp(),
  CHECK ((status='closed')=(resolution IS NOT NULL))
);
