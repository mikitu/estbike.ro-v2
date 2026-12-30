-- The original catalogue transfer already created these tables on existing environments.
CREATE TABLE IF NOT EXISTS showroom_supplier_models (
  source_id uuid PRIMARY KEY,
  vehicle_id uuid NOT NULL REFERENCES vehicles,
  model_year integer,
  asset_id uuid REFERENCES showroom_assets,
  source_record jsonb NOT NULL,
  specifications jsonb NOT NULL,
  media jsonb
);
CREATE TABLE IF NOT EXISTS showroom_supplier_skus (
  source_id uuid PRIMARY KEY,
  model_source_id uuid NOT NULL REFERENCES showroom_supplier_models,
  configuration_id uuid UNIQUE REFERENCES vehicle_variants,
  supplier_id uuid NOT NULL REFERENCES suppliers,
  supplier_sku text NOT NULL,
  gtin text,
  source_record jsonb NOT NULL,
  mapping jsonb NOT NULL,
  UNIQUE(supplier_id,supplier_sku)
);
CREATE INDEX IF NOT EXISTS showroom_supplier_models_vehicle ON showroom_supplier_models(vehicle_id);
CREATE INDEX IF NOT EXISTS showroom_supplier_skus_source ON showroom_supplier_skus(model_source_id);
CREATE INDEX IF NOT EXISTS showroom_supplier_skus_gtin ON showroom_supplier_skus(gtin) WHERE gtin IS NOT NULL;
CREATE INDEX IF NOT EXISTS showroom_vehicle_photos ON showroom_assets(vehicle_id) WHERE kind='image';
