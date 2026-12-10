ALTER TABLE manufacturers
  ADD COLUMN revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  ADD COLUMN updated_at timestamptz(3),
  ADD COLUMN archived_at timestamptz(3),
  ADD COLUMN slug_locked boolean NOT NULL DEFAULT false,
  ADD COLUMN profile jsonb NOT NULL DEFAULT '{}',
  ADD COLUMN universes text[] NOT NULL DEFAULT '{}' CHECK (universes <@ ARRAY['moto','velo','atv-ssv','snow','marine']),
  ADD COLUMN relationship jsonb;
ALTER TABLE vehicles
  ADD COLUMN revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  ADD COLUMN updated_at timestamptz(3),
  ADD COLUMN archived_at timestamptz(3),
  ADD COLUMN slug_locked boolean NOT NULL DEFAULT false,
  ADD COLUMN profile jsonb NOT NULL DEFAULT '{}',
  ADD COLUMN discipline varchar(120),
  ADD COLUMN technical_specs jsonb NOT NULL DEFAULT '{}';
UPDATE manufacturers SET slug_locked=true WHERE published_at IS NOT NULL;
UPDATE vehicles SET slug_locked=true WHERE published_at IS NOT NULL;

CREATE TABLE showroom_dealer_locations (
  manufacturer_id uuid NOT NULL REFERENCES manufacturers(id),
  location_id uuid NOT NULL REFERENCES business_locations(id),
  capabilities text[] NOT NULL CHECK (cardinality(capabilities)>0 AND capabilities <@ ARRAY['showroom','sales','service','oem','parts']),
  PRIMARY KEY (manufacturer_id,location_id)
);
CREATE TABLE vehicle_generations (
  id uuid PRIMARY KEY,
  vehicle_id uuid NOT NULL REFERENCES vehicles(id),
  name varchar(120) NOT NULL,
  production_start smallint CHECK (production_start BETWEEN 1880 AND 2200),
  production_end smallint CHECK (production_end BETWEEN 1880 AND 2200),
  CHECK (production_end>=production_start),
  UNIQUE (vehicle_id,name),
  UNIQUE (id,vehicle_id)
);
CREATE TABLE vehicle_model_years (
  vehicle_id uuid NOT NULL REFERENCES vehicles(id),
  model_year smallint NOT NULL CHECK (model_year BETWEEN 1880 AND 2200),
  generation_id uuid,
  PRIMARY KEY (vehicle_id,model_year),
  FOREIGN KEY (generation_id,vehicle_id) REFERENCES vehicle_generations(id,vehicle_id)
);
CREATE TABLE showroom_assets (
  id uuid PRIMARY KEY,
  manufacturer_id uuid REFERENCES manufacturers(id),
  vehicle_id uuid REFERENCES vehicles(id),
  CONSTRAINT showroom_asset_owner_initial CHECK (num_nonnulls(manufacturer_id,vehicle_id)=1),
  kind text NOT NULL CHECK (kind IN ('logo','image','document')),
  title varchar(120) NOT NULL,
  filename varchar(200) NOT NULL,
  mime varchar(60) NOT NULL,
  bytes integer NOT NULL CHECK (bytes>0 AND bytes<=8388608),
  bucket text NOT NULL,
  object_key text,
  visibility text NOT NULL CHECK (visibility IN ('public','internal')),
  document_type text,
  supersedes_id uuid REFERENCES showroom_assets(id),
  superseded_at timestamptz(3),
  created_by uuid NOT NULL REFERENCES staff_accounts(id),
  created_at timestamptz(3) NOT NULL DEFAULT clock_timestamp(),
  completed_at timestamptz(3),
  archived_at timestamptz(3),
  CONSTRAINT showroom_asset_document_type CHECK ((kind='document')=(document_type IS NOT NULL))
);
CREATE INDEX showroom_asset_manufacturer ON showroom_assets(manufacturer_id,kind) WHERE completed_at IS NOT NULL;
CREATE INDEX showroom_asset_vehicle ON showroom_assets(vehicle_id,kind) WHERE completed_at IS NOT NULL;
CREATE INDEX showroom_reference_variant ON showroom_references(vehicle_variant_id);
CREATE INDEX showroom_vehicle_manufacturer ON vehicles(manufacturer_id);
CREATE INDEX showroom_variant_vehicle ON vehicle_variants(vehicle_id,model_year);
CREATE INDEX IF NOT EXISTS showroom_entity_audit ON audit_events(resource_id,recorded_at DESC,id);

ALTER TABLE vehicle_variants
  ADD COLUMN revision integer NOT NULL DEFAULT 1 CHECK (revision>0),
  ADD COLUMN updated_at timestamptz(3),
  ADD COLUMN publication_state text CHECK (publication_state IN ('draft','published','archived'));
ALTER TABLE vehicle_listings
  ADD COLUMN publication_state text CHECK (publication_state IN ('draft','published','archived','suspended')),
  ADD COLUMN updated_at timestamptz(3),
  ADD COLUMN commercial_reference varchar(120),
  ADD COLUMN amount_minor bigint CHECK (amount_minor>=0),
  ADD COLUMN currency text CHECK (currency IN ('RON','EUR')),
  ADD COLUMN price_visibility text CHECK (price_visibility IN ('fixed','on_request')),
  ADD COLUMN location_id uuid REFERENCES business_locations(id),
  ADD COLUMN availability text CHECK (availability IN ('available','on_order','reserved','unavailable')),
  ADD COLUMN availability_at timestamptz(3),
  ADD COLUMN valid_until date,
  ADD COLUMN conditions text,
  ADD COLUMN vehicle_condition text CHECK (vehicle_condition IN ('new','demonstration','used')),
  ADD CONSTRAINT showroom_listing_amount_pair CHECK (num_nonnulls(amount_minor,currency) IN (0,2));
CREATE UNIQUE INDEX showroom_commercial_reference ON vehicle_listings(lower(commercial_reference))
  WHERE commercial_reference IS NOT NULL;
ALTER TABLE showroom_assets ADD COLUMN variant_id uuid REFERENCES vehicle_variants(id),
  DROP CONSTRAINT showroom_asset_owner_initial,
  ADD CONSTRAINT showroom_asset_owner CHECK (num_nonnulls(manufacturer_id,vehicle_id,variant_id)=1);
CREATE INDEX showroom_asset_variant ON showroom_assets(variant_id,kind) WHERE completed_at IS NOT NULL;
ALTER TABLE vehicle_variants ADD COLUMN asset_id uuid REFERENCES showroom_assets(id);
ALTER TABLE audit_events ADD COLUMN change_summary jsonb;
ALTER TABLE vehicle_listings ADD COLUMN public_title varchar(120),
  ADD COLUMN public_description text,
  ADD COLUMN availability_evidence varchar(250);
