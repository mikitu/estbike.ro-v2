ALTER TABLE compatibility_assertions
  ADD COLUMN association_id uuid,
  ADD COLUMN verification_status text NOT NULL DEFAULT 'verified'
    CHECK (verification_status IN ('pending', 'verified', 'rejected')),
  ADD COLUMN matched_year smallint,
  ADD COLUMN fitment_details jsonb,
  ADD COLUMN evidence_document_id uuid REFERENCES showroom_assets(id);

CREATE INDEX compatibility_association_idx ON compatibility_assertions (association_id, sequence_no DESC)
  WHERE association_id IS NOT NULL;
CREATE INDEX compatibility_vehicle_register_idx ON compatibility_assertions (vehicle_variant_id, sequence_no DESC);

CREATE OR REPLACE VIEW latest_compatibility_rules AS
SELECT DISTINCT ON (product_id, vehicle_variant_id, product_variant_id) *
  FROM compatibility_assertions
  ORDER BY product_id, vehicle_variant_id, product_variant_id, sequence_no DESC;

CREATE OR REPLACE VIEW current_compatibility_rules AS
SELECT a.* FROM latest_compatibility_rules a JOIN vehicle_variants w ON w.id=a.vehicle_variant_id
WHERE NOT a.archived AND a.verification_status='verified'
  AND (a.matched_year IS NULL OR (a.matched_year=w.model_year AND w.publication_state IS DISTINCT FROM 'archived'));
