ALTER TABLE adventure_route_versions ADD COLUMN IF NOT EXISTS elevation_profile jsonb
  CHECK (elevation_profile IS NULL OR jsonb_typeof(elevation_profile) = 'array');
