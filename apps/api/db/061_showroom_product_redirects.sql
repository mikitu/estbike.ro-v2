-- Keep retired public URLs independent of private supplier data and future model renames.
CREATE TABLE IF NOT EXISTS showroom_product_redirects (
  product_slug text PRIMARY KEY CHECK (product_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  vehicle_id uuid NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE
);

DO $$
BEGIN
  IF to_regclass('showroom_supplier_models') IS NOT NULL THEN
    INSERT INTO showroom_product_redirects (product_slug, vehicle_id)
    SELECT s.source_record->>'slug', s.vehicle_id
    FROM showroom_supplier_models s
    JOIN vehicles v ON v.id=s.vehicle_id
    JOIN manufacturers m ON m.id=v.manufacturer_id
    WHERE v.universe='velo' AND NOT v.is_demo AND NOT m.is_demo
      AND m.slug IN ('orbea','cube') AND s.source_record->>'slug' LIKE m.slug || '-%'
    ON CONFLICT (product_slug) DO NOTHING;
  END IF;
END $$;
