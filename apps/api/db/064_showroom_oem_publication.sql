-- Approval for the public finder is independent from the technical review.
ALTER TABLE showroom_references ADD COLUMN IF NOT EXISTS oem_published_at timestamptz;
CREATE INDEX IF NOT EXISTS showroom_public_oem_variant ON showroom_references(vehicle_variant_id)
  WHERE kind='oem' AND active AND oem_published_at IS NOT NULL;
