ALTER TABLE product_variants
  ADD COLUMN gtin varchar(14) CHECK (gtin ~ '^([0-9]{8}|[0-9]{12}|[0-9]{13}|[0-9]{14})$'),
  ADD COLUMN manufacturer_part_number varchar(120);

CREATE UNIQUE INDEX product_variants_gtin_key
  ON product_variants (lpad(gtin, 14, '0')) WHERE gtin IS NOT NULL;
CREATE INDEX product_variants_catalogue_product ON product_variants (product_id, sku, id);
CREATE INDEX products_catalogue_name ON products (name, id);

CREATE TABLE staff_catalogue_preferences (
  staff_id uuid PRIMARY KEY REFERENCES staff_accounts(id),
  revision integer NOT NULL CHECK (revision > 0),
  configuration jsonb NOT NULL
);

CREATE TABLE catalogue_bulk_runs (
  id uuid PRIMARY KEY,
  actor_id uuid NOT NULL REFERENCES staff_accounts(id),
  signature text NOT NULL,
  operation text NOT NULL,
  item_count integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT current_timestamp
);
CREATE INDEX catalogue_bulk_runs_history_idx ON catalogue_bulk_runs (created_at DESC, id DESC);

CREATE TABLE catalogue_supplier_mappings (
  supplier_id uuid NOT NULL REFERENCES suppliers(id),
  variant_id uuid NOT NULL REFERENCES product_variants(id),
  supplier_sku varchar(120),
  supplier_reference varchar(120),
  PRIMARY KEY (supplier_id, variant_id)
);
CREATE INDEX catalogue_supplier_variant_idx ON catalogue_supplier_mappings (variant_id);
CREATE UNIQUE INDEX catalogue_supplier_sku_key
  ON catalogue_supplier_mappings (supplier_id, lower(supplier_sku)) WHERE supplier_sku IS NOT NULL;
CREATE UNIQUE INDEX catalogue_supplier_reference_key
  ON catalogue_supplier_mappings (supplier_id, lower(supplier_reference)) WHERE supplier_reference IS NOT NULL;

CREATE TABLE catalogue_smartbill_verifications (
  company text NOT NULL,
  variant_id uuid NOT NULL REFERENCES product_variants(id),
  gtin varchar(14) NOT NULL,
  status text NOT NULL CHECK (status IN ('matched','not_found','conflict')),
  external_reference text,
  verified_at timestamptz NOT NULL DEFAULT current_timestamp,
  PRIMARY KEY (company, variant_id)
);
