CREATE TABLE IF NOT EXISTS suppliers (
  id uuid PRIMARY KEY,
  code VARCHAR(100) COLLATE "C" UNIQUE NOT NULL,
  name VARCHAR(120) NOT NULL
);

CREATE TABLE IF NOT EXISTS supplier_catalogue_sources (
  id uuid PRIMARY KEY,
  supplier_id uuid NOT NULL,
  format text CHECK (format IN ('csv')) NOT NULL,
  UNIQUE (supplier_id, format),
  FOREIGN KEY (supplier_id) REFERENCES suppliers(id)
);

CREATE TABLE IF NOT EXISTS supplier_import_batches (
  id uuid PRIMARY KEY,
  source_id uuid NOT NULL,
  sequence_no bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
  raw_csv text NOT NULL,
  review_status text CHECK (review_status IN ('staged', 'reviewed')) NOT NULL DEFAULT 'staged',
  staged_at timestamptz(3) NOT NULL,
  reviewed_at timestamptz(3),
  FOREIGN KEY (source_id) REFERENCES supplier_catalogue_sources(id)
);

CREATE INDEX IF NOT EXISTS supplier_import_source_idx ON supplier_import_batches (source_id, sequence_no DESC);

CREATE TABLE IF NOT EXISTS supplier_import_rows (
  batch_id uuid NOT NULL,
  source_row integer NOT NULL CHECK (source_row > 0),
  supplier_sku VARCHAR(100) COLLATE "C",
  source_fields jsonb NOT NULL,
  normalized jsonb,
  change_type text CHECK (change_type IN ('new', 'changed', 'unchanged', 'missing', 'invalid')) NOT NULL,
  error_message VARCHAR(120),
  PRIMARY KEY (batch_id, source_row),
  FOREIGN KEY (batch_id) REFERENCES supplier_import_batches(id)
);

CREATE TABLE IF NOT EXISTS exchange_rates (
  id uuid PRIMARY KEY,
  base_currency text CHECK (base_currency IN ('EUR', 'RON')) NOT NULL,
  quote_currency text CHECK (quote_currency IN ('EUR', 'RON')) NOT NULL,
  rate DECIMAL(18,8) NOT NULL CHECK (rate > 0),
  source VARCHAR(120) NOT NULL,
  effective_date DATE NOT NULL,
  UNIQUE (base_currency, quote_currency, source, effective_date),
  CHECK (base_currency <> quote_currency)
);

CREATE TABLE IF NOT EXISTS pricing_rules (
  id uuid PRIMARY KEY,
  code VARCHAR(100) COLLATE "C" UNIQUE NOT NULL,
  rule_type text CHECK (rule_type IN ('markup', 'gross_margin')) NOT NULL,
  basis_points integer NOT NULL CHECK (basis_points >= 0),
  CHECK (rule_type <> 'gross_margin' OR basis_points < 10000)
);

CREATE TABLE IF NOT EXISTS product_price_history (
  id uuid PRIMARY KEY,
  variant_id uuid NOT NULL,
  currency text CHECK (currency IN ('EUR', 'RON')) NOT NULL,
  amount_minor bigint NOT NULL CHECK (amount_minor >= 0),
  recorded_by uuid NOT NULL,
  recorded_at timestamptz(3) NOT NULL,
  FOREIGN KEY (variant_id) REFERENCES product_variants(id),
  FOREIGN KEY (recorded_by) REFERENCES staff_accounts(id)
);

CREATE INDEX IF NOT EXISTS product_price_variant_idx ON product_price_history (variant_id, recorded_at DESC, id DESC);

CREATE TABLE IF NOT EXISTS stock_records (
  location_id uuid NOT NULL,
  variant_id uuid NOT NULL,
  physical_quantity INT NOT NULL DEFAULT 0 CHECK (physical_quantity >= 0),
  PRIMARY KEY (location_id, variant_id),
  FOREIGN KEY (location_id) REFERENCES business_locations(id),
  FOREIGN KEY (variant_id) REFERENCES product_variants(id)
);

CREATE TABLE IF NOT EXISTS stock_movements (
  id uuid PRIMARY KEY,
  location_id uuid NOT NULL,
  variant_id uuid NOT NULL,
  delta INT NOT NULL CHECK (delta <> 0),
  physical_after INT NOT NULL CHECK (physical_after >= 0),
  reason VARCHAR(120) NOT NULL,
  recorded_by uuid NOT NULL,
  recorded_at timestamptz(3) NOT NULL,
  FOREIGN KEY (location_id, variant_id) REFERENCES stock_records(location_id, variant_id),
  FOREIGN KEY (recorded_by) REFERENCES staff_accounts(id)
);

CREATE INDEX IF NOT EXISTS stock_movements_idx ON stock_movements (location_id, variant_id, recorded_at DESC, id DESC);
