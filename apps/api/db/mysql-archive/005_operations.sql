CREATE TABLE IF NOT EXISTS suppliers (
  id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  code VARCHAR(100) CHARACTER SET ascii COLLATE ascii_bin UNIQUE NOT NULL,
  name VARCHAR(120) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS supplier_catalogue_sources (
  id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  supplier_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  format ENUM('csv') NOT NULL,
  UNIQUE (supplier_id, format),
  FOREIGN KEY (supplier_id) REFERENCES suppliers(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS supplier_import_batches (
  id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  source_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  sequence_no BIGINT UNSIGNED NOT NULL AUTO_INCREMENT UNIQUE,
  raw_csv MEDIUMTEXT NOT NULL,
  review_status ENUM('staged', 'reviewed') NOT NULL DEFAULT 'staged',
  staged_at DATETIME(3) NOT NULL,
  reviewed_at DATETIME(3),
  INDEX supplier_import_source_idx (source_id, sequence_no DESC),
  FOREIGN KEY (source_id) REFERENCES supplier_catalogue_sources(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS supplier_import_rows (
  batch_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  source_row INT UNSIGNED NOT NULL,
  supplier_sku VARCHAR(100) CHARACTER SET ascii COLLATE ascii_bin,
  source_fields JSON NOT NULL,
  normalized JSON,
  change_type ENUM('new', 'changed', 'unchanged', 'missing', 'invalid') NOT NULL,
  error_message VARCHAR(120),
  PRIMARY KEY (batch_id, source_row),
  FOREIGN KEY (batch_id) REFERENCES supplier_import_batches(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS exchange_rates (
  id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  base_currency ENUM('EUR', 'RON') NOT NULL,
  quote_currency ENUM('EUR', 'RON') NOT NULL,
  rate DECIMAL(18,8) NOT NULL CHECK (rate > 0),
  source VARCHAR(120) NOT NULL,
  effective_date DATE NOT NULL,
  UNIQUE (base_currency, quote_currency, source, effective_date),
  CHECK (base_currency <> quote_currency)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS pricing_rules (
  id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  code VARCHAR(100) CHARACTER SET ascii COLLATE ascii_bin UNIQUE NOT NULL,
  rule_type ENUM('markup', 'gross_margin') NOT NULL,
  basis_points INT UNSIGNED NOT NULL,
  CHECK (rule_type <> 'gross_margin' OR basis_points < 10000)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS product_price_history (
  id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  variant_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  currency ENUM('EUR', 'RON') NOT NULL,
  amount_minor BIGINT UNSIGNED NOT NULL,
  recorded_by CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  recorded_at DATETIME(3) NOT NULL,
  INDEX product_price_variant_idx (variant_id, recorded_at DESC, id DESC),
  FOREIGN KEY (variant_id) REFERENCES product_variants(id),
  FOREIGN KEY (recorded_by) REFERENCES staff_accounts(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS stock_records (
  location_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  variant_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  physical_quantity INT NOT NULL DEFAULT 0 CHECK (physical_quantity >= 0),
  PRIMARY KEY (location_id, variant_id),
  FOREIGN KEY (location_id) REFERENCES business_locations(id),
  FOREIGN KEY (variant_id) REFERENCES product_variants(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS stock_movements (
  id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  location_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  variant_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  delta INT NOT NULL CHECK (delta <> 0),
  physical_after INT NOT NULL CHECK (physical_after >= 0),
  reason VARCHAR(120) NOT NULL,
  recorded_by CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  recorded_at DATETIME(3) NOT NULL,
  INDEX stock_movements_idx (location_id, variant_id, recorded_at DESC, id DESC),
  FOREIGN KEY (location_id, variant_id) REFERENCES stock_records(location_id, variant_id),
  FOREIGN KEY (recorded_by) REFERENCES staff_accounts(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
