-- V4: Payroll Fixes, Maintenance Assets, Fishing Nets, Capital Shareholders & Inventory

ALTER TABLE salaries
  ADD COLUMN overtime DECIMAL(14,2) NOT NULL DEFAULT 0.00 AFTER extra,
  ADD COLUMN frozen_net DECIMAL(14,2) NULL AFTER frozen,
  ADD COLUMN approved BOOLEAN NOT NULL DEFAULT FALSE AFTER frozen_beta_days,
  ADD COLUMN approved_at DATETIME(3) NULL AFTER approved,
  ADD COLUMN approved_by_user_id BIGINT UNSIGNED NULL AFTER approved_at,
  ADD UNIQUE KEY uq_salaries_crew_month (crew_member_id, month);

CREATE TABLE machine_assets (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  vessel_id BIGINT UNSIGNED NOT NULL,
  legacy_uuid VARCHAR(64) NULL,
  category ENUM('engine', 'generator', 'battery') NOT NULL,
  name VARCHAR(255) NOT NULL,
  model VARCHAR(255) NULL,
  installed_at DATE NULL,
  last_service_at DATE NULL,
  next_service_at DATE NULL,
  last_oil_change_at DATE NULL,
  next_oil_change_at DATE NULL,
  notes TEXT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_machine_assets_legacy_uuid (legacy_uuid),
  KEY idx_machine_assets_vessel (vessel_id),
  KEY idx_machine_assets_category (category),
  CONSTRAINT fk_machine_assets_vessel FOREIGN KEY (vessel_id) REFERENCES vessels (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE maintenance_records (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  asset_id BIGINT UNSIGNED NOT NULL,
  legacy_uuid VARCHAR(64) NULL,
  service_at DATE NOT NULL,
  type VARCHAR(64) NOT NULL,
  notes TEXT NULL,
  cost DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_maintenance_records_legacy_uuid (legacy_uuid),
  KEY idx_maintenance_records_asset (asset_id),
  KEY idx_maintenance_records_service_at (service_at),
  CONSTRAINT fk_maintenance_records_asset FOREIGN KEY (asset_id) REFERENCES machine_assets (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE fishing_nets (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  vessel_id BIGINT UNSIGNED NOT NULL,
  legacy_uuid VARCHAR(64) NULL,
  net_type VARCHAR(128) NOT NULL,
  custom_name VARCHAR(128) NULL,
  season VARCHAR(64) NULL,
  quantity INT NOT NULL DEFAULT 1,
  length_m DECIMAL(14,4) NOT NULL DEFAULT 0.0000,
  purchase_at DATE NULL,
  cost DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  condition_status ENUM('good', 'fair', 'poor', 'replaced') NOT NULL DEFAULT 'good',
  notes TEXT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_fishing_nets_legacy_uuid (legacy_uuid),
  KEY idx_fishing_nets_vessel (vessel_id),
  CONSTRAINT fk_fishing_nets_vessel FOREIGN KEY (vessel_id) REFERENCES vessels (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE capital_purchases (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  vessel_id BIGINT UNSIGNED NOT NULL,
  legacy_uuid VARCHAR(64) NULL,
  name VARCHAR(255) NOT NULL,
  category VARCHAR(64) NOT NULL,
  total_cost DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  purchase_at DATE NULL,
  notes TEXT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_capital_purchases_legacy_uuid (legacy_uuid),
  KEY idx_capital_purchases_vessel (vessel_id),
  CONSTRAINT fk_capital_purchases_vessel FOREIGN KEY (vessel_id) REFERENCES vessels (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE capital_shareholders (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  capital_purchase_id BIGINT UNSIGNED NOT NULL,
  legacy_uuid VARCHAR(64) NULL,
  name VARCHAR(255) NOT NULL,
  share_amount DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  amount_paid DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  paid_at DATE NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_capital_shareholders_legacy_uuid (legacy_uuid),
  KEY idx_capital_shareholders_purchase (capital_purchase_id),
  CONSTRAINT fk_capital_shareholders_purchase FOREIGN KEY (capital_purchase_id) REFERENCES capital_purchases (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE capital_payments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  capital_purchase_id BIGINT UNSIGNED NOT NULL,
  shareholder_id BIGINT UNSIGNED NOT NULL,
  legacy_uuid VARCHAR(64) NULL,
  amount DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  paid_at DATE NOT NULL,
  method VARCHAR(32) NULL,
  notes VARCHAR(255) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_capital_payments_legacy_uuid (legacy_uuid),
  KEY idx_capital_payments_purchase (capital_purchase_id),
  KEY idx_capital_payments_shareholder (shareholder_id),
  CONSTRAINT fk_capital_payments_purchase FOREIGN KEY (capital_purchase_id) REFERENCES capital_purchases (id) ON DELETE CASCADE,
  CONSTRAINT fk_capital_payments_shareholder FOREIGN KEY (shareholder_id) REFERENCES capital_shareholders (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE inventory_items (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  vessel_id BIGINT UNSIGNED NOT NULL,
  legacy_uuid VARCHAR(64) NULL,
  name VARCHAR(255) NOT NULL,
  category VARCHAR(64) NOT NULL,
  unit VARCHAR(32) NOT NULL DEFAULT 'units',
  quantity DECIMAL(14,4) NOT NULL DEFAULT 0.0000,
  min_threshold DECIMAL(14,4) NOT NULL DEFAULT 0.0000,
  unit_cost DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  notes TEXT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_inventory_items_legacy_uuid (legacy_uuid),
  KEY idx_inventory_items_vessel (vessel_id),
  CONSTRAINT fk_inventory_items_vessel FOREIGN KEY (vessel_id) REFERENCES vessels (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE inventory_movements (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  item_id BIGINT UNSIGNED NOT NULL,
  movement_type ENUM('IN', 'OUT', 'ADJUST') NOT NULL,
  quantity_delta DECIMAL(14,4) NOT NULL,
  unit_cost DECIMAL(14,2) NULL,
  reference VARCHAR(128) NULL,
  notes VARCHAR(255) NULL,
  moved_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_inventory_movements_item (item_id),
  KEY idx_inventory_movements_moved_at (moved_at),
  CONSTRAINT fk_inventory_movements_item FOREIGN KEY (item_id) REFERENCES inventory_items (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
