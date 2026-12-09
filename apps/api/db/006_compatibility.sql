CREATE TABLE IF NOT EXISTS compatibility_assertions (
  id uuid PRIMARY KEY,
  sequence_no bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
  vehicle_variant_id uuid NOT NULL,
  product_variant_id uuid NOT NULL,
  verdict text CHECK (verdict IN ('compatible', 'incompatible', 'unknown')) NOT NULL,
  evidence VARCHAR(400) NOT NULL,
  reviewed_by uuid NOT NULL,
  reviewed_at timestamptz(3) NOT NULL,
  FOREIGN KEY (vehicle_variant_id) REFERENCES vehicle_variants(id),
  FOREIGN KEY (product_variant_id) REFERENCES product_variants(id),
  FOREIGN KEY (reviewed_by) REFERENCES staff_accounts(id)
);

CREATE INDEX IF NOT EXISTS compatibility_latest_idx ON compatibility_assertions (vehicle_variant_id, product_variant_id, sequence_no DESC);
