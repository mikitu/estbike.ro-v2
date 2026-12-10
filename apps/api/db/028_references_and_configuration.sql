CREATE TABLE showroom_references (
  id uuid PRIMARY KEY,
  vehicle_variant_id uuid NOT NULL REFERENCES vehicle_variants(id),
  product_variant_id uuid REFERENCES product_variants(id),
  kind text NOT NULL CHECK(kind IN ('oem','manual','certificate','bulletin')),
  title varchar(120) NOT NULL,
  evidence varchar(120) NOT NULL,
  url varchar(1500),
  active boolean NOT NULL DEFAULT true,
  revision integer NOT NULL DEFAULT 1 CHECK(revision>0),
  created_by uuid NOT NULL REFERENCES staff_accounts(id),
  created_at timestamptz(3) NOT NULL DEFAULT clock_timestamp(),
  CHECK ((kind='oem' AND product_variant_id IS NOT NULL AND url IS NULL) OR
    (kind<>'oem' AND product_variant_id IS NULL AND url IS NOT NULL))
);
CREATE UNIQUE INDEX showroom_oem_ref_unique ON showroom_references(vehicle_variant_id,product_variant_id,lower(evidence))
  WHERE kind='oem' AND active;
CREATE UNIQUE INDEX showroom_doc_ref_unique ON showroom_references(vehicle_variant_id,kind,url)
  WHERE kind<>'oem' AND active;

CREATE TABLE inventory_reservation_settings (
  singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
  duration_minutes integer NOT NULL CHECK(duration_minutes BETWEEN 1 AND 10080),
  revision integer NOT NULL CHECK(revision>0)
);
INSERT INTO inventory_reservation_settings (duration_minutes,revision) VALUES (60,1);

CREATE TABLE commercial_exchange_quotes (
  id uuid PRIMARY KEY,
  side text NOT NULL CHECK(side IN ('buy_eur','sell_eur')),
  effective_on date NOT NULL,
  rate numeric(18,8) NOT NULL CHECK(rate>0),
  evidence varchar(120) NOT NULL,
  recorded_by uuid NOT NULL REFERENCES staff_accounts(id),
  recorded_at timestamptz(3) NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (side,effective_on)
);
INSERT INTO staff_role_permissions (role_code,permission)
SELECT role.code,grant_name FROM staff_roles role CROSS JOIN (VALUES ('staff.settings.manage'),('staff.integrations.read')) grants(grant_name)
WHERE role.code='admin' ON CONFLICT DO NOTHING;
