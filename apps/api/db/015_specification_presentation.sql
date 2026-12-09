ALTER TABLE product_specifications ADD COLUMN visible_on_website boolean NOT NULL DEFAULT true;
ALTER TABLE product_specifications ADD COLUMN filter_key text CHECK (filter_key IN ('productTypes','materials','ridingStyles'));
CREATE UNIQUE INDEX product_specifications_filter_idx ON product_specifications(product_id,filter_key) WHERE filter_key IS NOT NULL;

WITH mappings AS (
  SELECT * FROM (VALUES ('tip','productTypes'),('material','materials'),('utilizare','ridingStyles')) AS t(name_key, filter_key)
)
UPDATE product_specifications s SET filter_key=m.filter_key
FROM products p, product_attribute_definitions a JOIN mappings m ON m.name_key=a.name_key
WHERE p.id=s.product_id AND a.id=s.attribute_id
  AND product_attribute_key(s.value)=product_attribute_key(
    (SELECT string_agg(value,', ' ORDER BY ordinality)
     FROM jsonb_array_elements_text(COALESCE(p.catalogue_facets->m.filter_key,'[]'::jsonb)) WITH ORDINALITY)
  );

