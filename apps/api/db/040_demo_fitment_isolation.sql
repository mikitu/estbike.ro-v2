CREATE OR REPLACE VIEW current_compatibility_rules AS
SELECT a.* FROM latest_compatibility_rules a
JOIN vehicle_variants w ON w.id=a.vehicle_variant_id
JOIN vehicles v ON v.id=w.vehicle_id
JOIN manufacturers m ON m.id=v.manufacturer_id
JOIN products p ON p.id=a.product_id
LEFT JOIN product_variants s ON s.id=a.product_variant_id
WHERE NOT a.archived AND a.verification_status='verified'
  AND NOT (w.is_demo OR v.is_demo OR m.is_demo OR p.is_demo OR coalesce(s.is_demo,false))
  AND NOT coalesce(a.fitment_details ? 'demoScenario',false)
  AND (a.matched_year IS NULL OR (a.matched_year=w.model_year AND w.publication_state IS DISTINCT FROM 'archived'));
