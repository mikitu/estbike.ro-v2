CREATE TABLE promotion_campaigns (
  id uuid PRIMARY KEY,
  name text NOT NULL,
  status text NOT NULL CHECK (status IN ('draft','scheduled','active','paused','archived')),
  version integer NOT NULL DEFAULT 1,
  configuration jsonb NOT NULL,
  created_by uuid NOT NULL REFERENCES staff_accounts(id),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE promotion_targets (
  id uuid PRIMARY KEY,
  campaign_id uuid NOT NULL REFERENCES promotion_campaigns(id),
  mode text NOT NULL CHECK (mode IN ('include','exclude')),
  descendants boolean NOT NULL DEFAULT false,
  brand_id uuid REFERENCES product_brands(id),
  category_id uuid REFERENCES product_categories(id),
  product_id uuid REFERENCES products(id),
  variant_id uuid REFERENCES product_variants(id),
  customer_id uuid REFERENCES customers(id),
  CHECK (num_nonnulls(brand_id, category_id, product_id, variant_id, customer_id) = 1),
  CHECK (NOT descendants OR category_id IS NOT NULL)
);
CREATE INDEX promotion_targets_campaign_idx ON promotion_targets(campaign_id);

CREATE TABLE promotion_partners (
  id uuid PRIMARY KEY,
  name text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('influencer','ambassador','affiliate','club','community','commercial')),
  created_by uuid NOT NULL REFERENCES staff_accounts(id),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE promotion_codes (
  id uuid PRIMARY KEY,
  campaign_id uuid NOT NULL REFERENCES promotion_campaigns(id),
  code_hash text NOT NULL UNIQUE,
  hint text NOT NULL,
  customer_id uuid REFERENCES customers(id),
  partner_id uuid REFERENCES promotion_partners(id),
  starts_at timestamptz,
  ends_at timestamptz,
  max_redemptions integer CHECK (max_redemptions > 0),
  per_customer integer CHECK (per_customer > 0),
  active boolean NOT NULL DEFAULT true,
  created_by uuid NOT NULL REFERENCES staff_accounts(id),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CHECK (ends_at > starts_at),
  UNIQUE (campaign_id, id)
);
CREATE INDEX promotion_codes_campaign_idx ON promotion_codes(campaign_id, created_at, id);

CREATE TABLE promotion_policies (
  id uuid PRIMARY KEY,
  brand_id uuid UNIQUE REFERENCES product_brands(id),
  product_id uuid UNIQUE REFERENCES products(id),
  variant_id uuid UNIQUE REFERENCES product_variants(id),
  configuration jsonb NOT NULL,
  version integer NOT NULL DEFAULT 1,
  approved_by uuid NOT NULL REFERENCES staff_accounts(id),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CHECK (num_nonnulls(brand_id, product_id, variant_id) = 1)
);

CREATE TABLE promotion_redemptions (
  id uuid PRIMARY KEY,
  checkout_key uuid NOT NULL UNIQUE,
  campaign_id uuid NOT NULL,
  code_id uuid NOT NULL,
  customer_id uuid REFERENCES customers(id),
  partner_id uuid REFERENCES promotion_partners(id),
  order_id uuid UNIQUE,
  fingerprint text NOT NULL,
  status text NOT NULL CHECK (status IN ('reserved','confirmed','released')),
  release_reason text CHECK (release_reason IN ('payment_failed','cancelled','expired')),
  expires_at timestamptz NOT NULL,
  snapshot jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  confirmed_at timestamptz,
  released_at timestamptz,
  FOREIGN KEY (campaign_id, code_id) REFERENCES promotion_codes(campaign_id, id),
  CHECK (status <> 'confirmed' OR (order_id IS NOT NULL AND confirmed_at IS NOT NULL)),
  CHECK ((status = 'released') = (released_at IS NOT NULL AND release_reason IS NOT NULL))
);
CREATE INDEX promotion_redemptions_usage_idx ON promotion_redemptions(campaign_id, status, expires_at);
CREATE INDEX promotion_redemptions_partner_idx ON promotion_redemptions(partner_id) WHERE partner_id IS NOT NULL;

ALTER TABLE audit_events ADD COLUMN source text NOT NULL DEFAULT 'staff';
ALTER TABLE audit_events ALTER COLUMN actor_id DROP NOT NULL;
ALTER TABLE audit_events ADD CONSTRAINT audit_events_actor_source CHECK (
  (source = 'staff' AND actor_id IS NOT NULL) OR (source = 'checkout' AND actor_id IS NULL)
);

CREATE TABLE promotion_configuration_revisions (
  resource_type text NOT NULL CHECK (resource_type IN ('campaign','policy')),
  resource_id uuid NOT NULL,
  version integer NOT NULL,
  configuration jsonb NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (resource_type, resource_id, version)
);

CREATE FUNCTION preserve_promotion_revision() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO promotion_configuration_revisions (resource_type, resource_id, version, configuration)
  VALUES (TG_ARGV[0], NEW.id, NEW.version, to_jsonb(NEW));
  RETURN NEW;
END;
$$;

CREATE TRIGGER promotion_campaign_revision AFTER INSERT OR UPDATE ON promotion_campaigns
  FOR EACH ROW EXECUTE FUNCTION preserve_promotion_revision('campaign');
CREATE TRIGGER promotion_policy_revision AFTER INSERT OR UPDATE ON promotion_policies
  FOR EACH ROW EXECUTE FUNCTION preserve_promotion_revision('policy');
