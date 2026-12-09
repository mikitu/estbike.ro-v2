CREATE TABLE IF NOT EXISTS customers (
  id uuid PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(254),
  phone VARCHAR(25),
  created_at timestamptz(3) NOT NULL,
  CHECK (email IS NOT NULL OR phone IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS customers_name_idx ON customers (name, id);

CREATE TABLE IF NOT EXISTS manufacturers (
  id uuid PRIMARY KEY,
  slug VARCHAR(100) COLLATE "C" UNIQUE NOT NULL,
  name VARCHAR(120) NOT NULL,
  description TEXT,
  published_at timestamptz(3)
);

CREATE TABLE IF NOT EXISTS vehicles (
  id uuid PRIMARY KEY,
  manufacturer_id uuid NOT NULL,
  slug VARCHAR(100) COLLATE "C" NOT NULL,
  model VARCHAR(120) NOT NULL,
  universe text CHECK (universe IN ('moto', 'velo', 'atv-ssv', 'snow', 'marine')) NOT NULL,
  published_at timestamptz(3),
  UNIQUE (manufacturer_id, slug),
  FOREIGN KEY (manufacturer_id) REFERENCES manufacturers(id)
);

CREATE TABLE IF NOT EXISTS vehicle_variants (
  id uuid PRIMARY KEY,
  vehicle_id uuid NOT NULL,
  code VARCHAR(100) COLLATE "C" NOT NULL,
  label VARCHAR(120) NOT NULL,
  model_year smallint NOT NULL,
  specifications jsonb NOT NULL,
  UNIQUE (vehicle_id, code, model_year),
  FOREIGN KEY (vehicle_id) REFERENCES vehicles(id)
);

CREATE TABLE IF NOT EXISTS vehicle_listings (
  id uuid PRIMARY KEY,
  variant_id uuid NOT NULL UNIQUE,
  sale_mode text CHECK (sale_mode IN ('quote_required', 'direct_purchase', 'availability_confirmation', 'enquiry_only')) NOT NULL,
  FOREIGN KEY (variant_id) REFERENCES vehicle_variants(id)
);

CREATE TABLE IF NOT EXISTS product_categories (
  id uuid PRIMARY KEY,
  parent_id uuid,
  slug VARCHAR(100) COLLATE "C" UNIQUE NOT NULL,
  name VARCHAR(120) NOT NULL,
  FOREIGN KEY (parent_id) REFERENCES product_categories(id)
);

CREATE TABLE IF NOT EXISTS products (
  id uuid PRIMARY KEY,
  category_id uuid NOT NULL,
  slug VARCHAR(100) COLLATE "C" UNIQUE NOT NULL,
  name VARCHAR(120) NOT NULL,
  description TEXT,
  published_at timestamptz(3),
  FOREIGN KEY (category_id) REFERENCES product_categories(id)
);

CREATE TABLE IF NOT EXISTS product_variants (
  id uuid PRIMARY KEY,
  product_id uuid NOT NULL,
  sku VARCHAR(100) COLLATE "C" UNIQUE NOT NULL,
  label VARCHAR(120) NOT NULL,
  attributes jsonb NOT NULL,
  FOREIGN KEY (product_id) REFERENCES products(id)
);
