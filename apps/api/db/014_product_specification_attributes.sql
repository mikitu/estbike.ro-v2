CREATE FUNCTION product_attribute_key(name text) RETURNS text
LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE
AS $$
  SELECT translate(lower(btrim(regexp_replace(normalize(name), '[[:space:]]+', ' ', 'g'))),
    'ăâîșşțţĂÂÎȘŞȚŢ', 'aaissttaaisstt')
$$;

ALTER TABLE products ADD COLUMN specifications_initialized boolean NOT NULL DEFAULT false;

CREATE TABLE product_attribute_definitions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  is_demo boolean NOT NULL,
  name text NOT NULL CHECK (length(name) > 0),
  name_key text GENERATED ALWAYS AS (product_attribute_key(name)) STORED,
  UNIQUE (is_demo, name_key)
);

CREATE TABLE product_specifications (
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  attribute_id uuid NOT NULL REFERENCES product_attribute_definitions(id),
  value text NOT NULL,
  position integer NOT NULL CHECK (position >= 0),
  PRIMARY KEY (product_id, attribute_id),
  UNIQUE (product_id, position)
);
CREATE INDEX product_specifications_attribute_idx ON product_specifications(attribute_id);
CREATE INDEX frontend_demo_product_canonical_idx ON frontend_demo_records(canonical_id)
  WHERE collection = 'products';

-- Keep edited arrays (including empty arrays) ahead of imported snapshots.
CREATE FUNCTION initialize_product_specifications() RETURNS void
LANGUAGE sql
AS $$
  WITH source AS MATERIALIZED (
    SELECT p.id, p.is_demo, p.presentation->'specifications' AS saved, d.payload->'specifications' AS imported
    FROM products p
    LEFT JOIN LATERAL (
      SELECT payload FROM frontend_demo_records
      WHERE collection = 'products' AND canonical_id = p.id AND p.is_demo
      ORDER BY ordinal, source_key LIMIT 1
    ) d ON true
    WHERE NOT p.specifications_initialized
      AND (jsonb_typeof(p.presentation->'specifications') = 'array' OR jsonb_typeof(d.payload->'specifications') = 'object')
    ORDER BY p.id FOR UPDATE OF p
  ), raw_attributes AS (
    SELECT s.id, s.is_demo, entry->>'name' AS name, entry->>'value' AS value, (ordinality-1)::int AS position
    FROM source s CROSS JOIN LATERAL jsonb_array_elements(
      CASE WHEN jsonb_typeof(s.saved) = 'array' THEN s.saved ELSE '[]'::jsonb END
    ) WITH ORDINALITY AS e(entry, ordinality)
    UNION ALL
    SELECT s.id, s.is_demo, kv.key, kv.value, (ordinality-1)::int AS position
    FROM source s CROSS JOIN LATERAL jsonb_each_text(
      CASE WHEN jsonb_typeof(s.saved) IS DISTINCT FROM 'array' AND jsonb_typeof(s.imported) = 'object'
        THEN s.imported ELSE '{}'::jsonb END
    ) WITH ORDINALITY AS kv(key, value, ordinality)
  ), ranked_attributes AS (
    SELECT *, product_attribute_key(name) AS name_key
    FROM raw_attributes WHERE product_attribute_key(name) <> '' AND value IS NOT NULL
  ), definitions AS (
    INSERT INTO product_attribute_definitions (is_demo, name)
    SELECT DISTINCT ON (is_demo, name_key) is_demo, name
    FROM ranked_attributes ORDER BY is_demo, name_key, name, id
    ON CONFLICT (is_demo, name_key) DO UPDATE SET name = product_attribute_definitions.name
    RETURNING id, is_demo, name_key
  ), associations AS (
    INSERT INTO product_specifications (product_id, attribute_id, value, position)
    SELECT DISTINCT ON (a.id, d.id) a.id, d.id, a.value, a.position
    FROM ranked_attributes a JOIN definitions d USING (is_demo, name_key)
    ORDER BY a.id, d.id, a.position
  )
  UPDATE products SET specifications_initialized = true, presentation = presentation - 'specifications'
  WHERE id IN (SELECT id FROM source)
$$;

SELECT initialize_product_specifications();

