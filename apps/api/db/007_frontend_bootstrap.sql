ALTER TABLE manufacturers ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false;
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false;
ALTER TABLE vehicle_variants ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false;
ALTER TABLE vehicle_listings ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false;
ALTER TABLE product_categories ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false;
ALTER TABLE products ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false;
ALTER TABLE product_variants ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false;
ALTER TABLE business_locations ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false;

-- Source fixtures can share one legacy website route across universes.
ALTER TABLE vehicles DROP CONSTRAINT IF EXISTS vehicles_manufacturer_id_slug_key;
CREATE UNIQUE INDEX IF NOT EXISTS vehicles_identity_idx ON vehicles (manufacturer_id, slug, universe);
CREATE UNIQUE INDEX IF NOT EXISTS vehicles_nondemo_route_idx ON vehicles (manufacturer_id, slug) WHERE NOT is_demo;

CREATE TABLE IF NOT EXISTS product_brands (
  id uuid PRIMARY KEY,
  slug varchar(100) COLLATE "C" NOT NULL UNIQUE,
  name varchar(120) NOT NULL,
  is_demo boolean NOT NULL DEFAULT false
);
ALTER TABLE products ADD COLUMN IF NOT EXISTS brand_id uuid REFERENCES product_brands(id);
ALTER TABLE products ADD COLUMN IF NOT EXISTS source_sku varchar(100) COLLATE "C";
ALTER TABLE products ADD COLUMN IF NOT EXISTS source_subcategory text;
ALTER TABLE products ADD COLUMN IF NOT EXISTS demo_price_minor bigint CHECK (demo_price_minor >= 0);
ALTER TABLE products ADD COLUMN IF NOT EXISTS demo_currency text CHECK (demo_currency IN ('RON', 'EUR'));
ALTER TABLE products ADD COLUMN IF NOT EXISTS demo_stock_quantity integer CHECK (demo_stock_quantity >= 0);
ALTER TABLE product_variants ADD COLUMN IF NOT EXISTS demo_price_minor bigint CHECK (demo_price_minor >= 0);
ALTER TABLE product_variants ADD COLUMN IF NOT EXISTS demo_stock_quantity integer CHECK (demo_stock_quantity >= 0);
CREATE UNIQUE INDEX IF NOT EXISTS products_source_sku_idx ON products(source_sku) WHERE source_sku IS NOT NULL;

CREATE TABLE IF NOT EXISTS frontend_demo_collections (
  name text PRIMARY KEY,
  audience text NOT NULL CHECK (audience IN ('public', 'staff')),
  sources jsonb NOT NULL
);

CREATE TABLE IF NOT EXISTS frontend_demo_records (
  collection text NOT NULL REFERENCES frontend_demo_collections(name),
  source_key text NOT NULL,
  source_file text NOT NULL,
  ordinal integer NOT NULL CHECK (ordinal >= 0),
  payload jsonb NOT NULL,
  canonical_id uuid,
  is_demo boolean GENERATED ALWAYS AS (true) STORED,
  PRIMARY KEY (collection, source_key)
);

CREATE INDEX IF NOT EXISTS frontend_demo_order_idx ON frontend_demo_records(collection, ordinal, source_key);

CREATE TABLE IF NOT EXISTS frontend_demo_links (
  from_collection text NOT NULL,
  from_key text NOT NULL,
  relationship text NOT NULL,
  to_collection text NOT NULL,
  to_key text NOT NULL,
  PRIMARY KEY (from_collection, from_key, relationship, to_collection, to_key),
  FOREIGN KEY (from_collection, from_key) REFERENCES frontend_demo_records(collection, source_key),
  FOREIGN KEY (to_collection, to_key) REFERENCES frontend_demo_records(collection, source_key)
);
