ALTER TABLE supplier_import_batches
  ADD COLUMN application_revision integer NOT NULL DEFAULT 1 CHECK (application_revision > 0),
  ADD COLUMN applied_at timestamptz(3),
  ADD COLUMN applied_by uuid REFERENCES staff_accounts(id),
  ADD COLUMN application_rows jsonb CHECK (jsonb_typeof(application_rows)='array'),
  ADD CONSTRAINT supplier_import_application_actor CHECK ((applied_at IS NULL) = (applied_by IS NULL));

CREATE TABLE supplier_import_decisions (
  batch_id uuid NOT NULL,
  source_row integer NOT NULL,
  variant_id uuid REFERENCES product_variants(id),
  reason varchar(120) NOT NULL,
  decided_by uuid NOT NULL REFERENCES staff_accounts(id),
  PRIMARY KEY (batch_id, source_row),
  FOREIGN KEY (batch_id, source_row) REFERENCES supplier_import_rows(batch_id, source_row)
);
CREATE TABLE supplier_offers (
  source_id uuid NOT NULL REFERENCES supplier_catalogue_sources(id),
  variant_id uuid NOT NULL REFERENCES product_variants(id),
  batch_id uuid NOT NULL,
  source_row integer NOT NULL,
  supplier_sku varchar(120) NOT NULL,
  currency text NOT NULL CHECK (currency IN ('RON','EUR')),
  amount_minor bigint NOT NULL CHECK (amount_minor >= 0),
  supplier_quantity integer NOT NULL CHECK (supplier_quantity >= 0),
  PRIMARY KEY (source_id, variant_id),
  FOREIGN KEY (batch_id, source_row) REFERENCES supplier_import_rows(batch_id, source_row)
);

CREATE TABLE pricing_cost_records (
  id uuid PRIMARY KEY,
  variant_id uuid NOT NULL REFERENCES product_variants(id),
  currency text NOT NULL CHECK (currency IN ('RON','EUR')),
  amount_minor bigint NOT NULL CHECK (amount_minor >= 0),
  reference varchar(120) NOT NULL,
  recorded_by uuid NOT NULL REFERENCES staff_accounts(id),
  recorded_at timestamptz(3) NOT NULL
);
CREATE INDEX pricing_cost_variant_idx ON pricing_cost_records (variant_id,currency,recorded_at DESC,id DESC);
CREATE TABLE pricing_tax_records (
  id uuid PRIMARY KEY,
  variant_id uuid NOT NULL REFERENCES product_variants(id),
  currency text NOT NULL CHECK (currency IN ('RON','EUR')),
  vat_basis_points integer NOT NULL CHECK (vat_basis_points BETWEEN 0 AND 10000),
  price_basis text NOT NULL CHECK (price_basis IN ('net','gross')),
  reference varchar(120) NOT NULL,
  recorded_by uuid NOT NULL REFERENCES staff_accounts(id),
  recorded_at timestamptz(3) NOT NULL
);
CREATE INDEX pricing_tax_variant_idx ON pricing_tax_records (variant_id,currency,recorded_at DESC,id DESC);

CREATE TABLE stock_reservations (
  id uuid PRIMARY KEY,
  location_id uuid NOT NULL,
  variant_id uuid NOT NULL,
  quantity integer NOT NULL CHECK (quantity > 0),
  duration_minutes integer NOT NULL CHECK (duration_minutes BETWEEN 1 AND 10080),
  reference varchar(120) NOT NULL,
  status text NOT NULL DEFAULT 'held' CHECK (status IN ('held','released','consumed')),
  created_by uuid NOT NULL REFERENCES staff_accounts(id),
  created_at timestamptz(3) NOT NULL DEFAULT clock_timestamp(),
  expires_at timestamptz(3) NOT NULL,
  settled_by uuid REFERENCES staff_accounts(id),
  settled_at timestamptz(3),
  movement_id uuid UNIQUE REFERENCES stock_movements(id),
  FOREIGN KEY (location_id, variant_id) REFERENCES stock_records(location_id, variant_id),
  CHECK ((status = 'held') = (settled_at IS NULL AND settled_by IS NULL)),
  CHECK ((status = 'consumed') = (movement_id IS NOT NULL))
);
CREATE INDEX stock_reservations_active_idx ON stock_reservations (location_id,variant_id,expires_at) WHERE status='held';
CREATE INDEX stock_reservations_location_idx ON stock_reservations (location_id,created_at DESC,id DESC);
