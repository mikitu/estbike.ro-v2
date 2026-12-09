ALTER TABLE products ADD COLUMN IF NOT EXISTS catalogue_facets jsonb NOT NULL DEFAULT '{}'::jsonb
  CHECK (jsonb_typeof(catalogue_facets) = 'object');
ALTER TABLE product_price_history ADD COLUMN IF NOT EXISTS compare_at_minor bigint
  CHECK (compare_at_minor > amount_minor);

UPDATE products p SET catalogue_facets = jsonb_strip_nulls(jsonb_build_object(
  'universeIds', d.payload->'universeIds',
  'productTypes', d.payload->'attributes'->'tip',
  'materials', d.payload->'materials',
  'ridingStyles', d.payload->'attributes'->'stil',
  'allowPreorder', to_jsonb(COALESCE(d.payload->>'availability' = 'preorder', false))
))
FROM frontend_demo_records d
WHERE d.collection = 'products' AND d.canonical_id = p.id AND p.is_demo AND p.catalogue_facets = '{}'::jsonb;
