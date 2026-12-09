CREATE TABLE IF NOT EXISTS compatibility_assertions (
  id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  sequence_no BIGINT UNSIGNED NOT NULL AUTO_INCREMENT UNIQUE,
  vehicle_variant_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  product_variant_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  verdict ENUM('compatible', 'incompatible', 'unknown') NOT NULL,
  evidence VARCHAR(400) NOT NULL,
  reviewed_by CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  reviewed_at DATETIME(3) NOT NULL,
  INDEX compatibility_latest_idx (vehicle_variant_id, product_variant_id, sequence_no DESC),
  FOREIGN KEY (vehicle_variant_id) REFERENCES vehicle_variants(id),
  FOREIGN KEY (product_variant_id) REFERENCES product_variants(id),
  FOREIGN KEY (reviewed_by) REFERENCES staff_accounts(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
