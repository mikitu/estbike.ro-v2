ALTER TABLE products
  ADD COLUMN compatibility_mode text CHECK (compatibility_mode IN ('not_applicable', 'universal', 'vehicle_specific')),
  ADD COLUMN compatibility_conditions varchar(1000),
  ADD COLUMN compatibility_source varchar(400),
  ADD CONSTRAINT product_compatibility_universal_details
    CHECK (compatibility_mode IS NOT DISTINCT FROM 'universal'
      OR (compatibility_conditions IS NULL AND compatibility_source IS NULL));

ALTER TABLE product_variants ADD CONSTRAINT product_variants_product_identity UNIQUE (id, product_id);

ALTER TABLE compatibility_assertions
  ADD COLUMN product_id uuid REFERENCES products(id),
  ADD COLUMN conditions varchar(1000),
  ADD COLUMN archived boolean NOT NULL DEFAULT false;

UPDATE compatibility_assertions a SET product_id = pv.product_id
FROM product_variants pv WHERE pv.id = a.product_variant_id;

ALTER TABLE compatibility_assertions
  ALTER COLUMN product_id SET NOT NULL,
  ALTER COLUMN product_variant_id DROP NOT NULL,
  ADD CONSTRAINT compatibility_product_variant
    FOREIGN KEY (product_variant_id, product_id) REFERENCES product_variants(id, product_id);

CREATE INDEX compatibility_product_scope_idx ON compatibility_assertions
  (product_id, vehicle_variant_id, product_variant_id, sequence_no DESC);

CREATE VIEW latest_compatibility_rules AS
SELECT DISTINCT ON (product_id, vehicle_variant_id, product_variant_id) *
  FROM compatibility_assertions
  ORDER BY product_id, vehicle_variant_id, product_variant_id, sequence_no DESC;

CREATE VIEW current_compatibility_rules AS
SELECT * FROM latest_compatibility_rules WHERE NOT archived;
