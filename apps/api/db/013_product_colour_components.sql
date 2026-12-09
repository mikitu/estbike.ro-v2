ALTER TABLE products ADD COLUMN colour_components jsonb NOT NULL DEFAULT '{}'::jsonb
  CHECK (jsonb_typeof(colour_components) = 'object');
