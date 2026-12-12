-- V5: Financial Ledger, Attachments, Notifications, Legacy Payroll Archive & Import Batches

CREATE TABLE transaction_categories (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  scope ENUM('income', 'expense') NOT NULL,
  name VARCHAR(128) NOT NULL,
  is_system BOOLEAN NOT NULL DEFAULT TRUE,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_tx_categories_scope_name (scope, name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO transaction_categories (scope, name, is_system, active) VALUES
  ('income', 'Fish Sale', TRUE, TRUE),
  ('income', 'Subsidy / Grant', TRUE, TRUE),
  ('income', 'Other Income', TRUE, TRUE),
  ('expense', 'Fuel', TRUE, TRUE),
  ('expense', 'Ice', TRUE, TRUE),
  ('expense', 'Ration', TRUE, TRUE),
  ('expense', 'BETA', TRUE, TRUE),
  ('expense', 'Harbour Commission', TRUE, TRUE),
  ('expense', 'Manpower Agent Fee', TRUE, TRUE),
  ('expense', 'Travel', TRUE, TRUE),
  ('expense', 'Maintenance', TRUE, TRUE),
  ('expense', 'Equipment', TRUE, TRUE),
  ('expense', 'Other Expense', TRUE, TRUE);

CREATE TABLE transactions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  vessel_id BIGINT UNSIGNED NOT NULL,
  trip_id BIGINT UNSIGNED NULL,
  type ENUM('income', 'expense') NOT NULL,
  category_id BIGINT UNSIGNED NULL,
  amount DECIMAL(14,2) NOT NULL,
  txn_date DATE NOT NULL,
  payment_method VARCHAR(32) NULL,
  description VARCHAR(255) NULL,
  reference VARCHAR(128) NULL,
  legacy_uuid VARCHAR(64) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_transactions_legacy_uuid (legacy_uuid),
  KEY idx_transactions_vessel (vessel_id),
  KEY idx_transactions_trip (trip_id),
  KEY idx_transactions_category (category_id),
  KEY idx_transactions_date (txn_date),
  CONSTRAINT fk_transactions_vessel FOREIGN KEY (vessel_id) REFERENCES vessels (id) ON DELETE RESTRICT,
  CONSTRAINT fk_transactions_trip FOREIGN KEY (trip_id) REFERENCES trips (id) ON DELETE SET NULL,
  CONSTRAINT fk_transactions_category FOREIGN KEY (category_id) REFERENCES transaction_categories (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE attachments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  storage_provider ENUM('local', 's3') NOT NULL DEFAULT 'local',
  storage_key VARCHAR(512) NOT NULL,
  original_name VARCHAR(255) NOT NULL,
  mime_type VARCHAR(128) NOT NULL,
  size_bytes BIGINT UNSIGNED NOT NULL,
  checksum_sha256 CHAR(64) NOT NULL,
  vessel_id BIGINT UNSIGNED NULL,
  transaction_id BIGINT UNSIGNED NULL,
  maintenance_record_id BIGINT UNSIGNED NULL,
  vessel_document_id BIGINT UNSIGNED NULL,
  capital_purchase_id BIGINT UNSIGNED NULL,
  uploaded_by_user_id BIGINT UNSIGNED NULL,
  uploaded_by_staff_id BIGINT UNSIGNED NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_attachments_storage (storage_provider, storage_key),
  KEY idx_attachments_vessel (vessel_id),
  KEY idx_attachments_tx (transaction_id),
  KEY idx_attachments_maint (maintenance_record_id),
  KEY idx_attachments_doc (vessel_document_id),
  KEY idx_attachments_capital (capital_purchase_id),
  CONSTRAINT chk_attachments_single_owner CHECK (
    (CASE WHEN vessel_id IS NOT NULL THEN 1 ELSE 0 END +
     CASE WHEN transaction_id IS NOT NULL THEN 1 ELSE 0 END +
     CASE WHEN maintenance_record_id IS NOT NULL THEN 1 ELSE 0 END +
     CASE WHEN vessel_document_id IS NOT NULL THEN 1 ELSE 0 END +
     CASE WHEN capital_purchase_id IS NOT NULL THEN 1 ELSE 0 END) = 1
  ),
  CONSTRAINT fk_attachments_vessel FOREIGN KEY (vessel_id) REFERENCES vessels (id) ON DELETE CASCADE,
  CONSTRAINT fk_attachments_tx FOREIGN KEY (transaction_id) REFERENCES transactions (id) ON DELETE CASCADE,
  CONSTRAINT fk_attachments_maint FOREIGN KEY (maintenance_record_id) REFERENCES maintenance_records (id) ON DELETE CASCADE,
  CONSTRAINT fk_attachments_doc FOREIGN KEY (vessel_document_id) REFERENCES vessel_documents (id) ON DELETE CASCADE,
  CONSTRAINT fk_attachments_capital FOREIGN KEY (capital_purchase_id) REFERENCES capital_purchases (id) ON DELETE CASCADE,
  CONSTRAINT fk_attachments_user FOREIGN KEY (uploaded_by_user_id) REFERENCES users (id) ON DELETE SET NULL,
  CONSTRAINT fk_attachments_staff FOREIGN KEY (uploaded_by_staff_id) REFERENCES staff_members (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE storage_cleanup_jobs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  attachment_id BIGINT UNSIGNED NULL,
  storage_provider ENUM('local', 's3') NOT NULL DEFAULT 'local',
  storage_key VARCHAR(512) NOT NULL,
  attempts INT NOT NULL DEFAULT 0,
  next_attempt_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  status ENUM('pending', 'done', 'failed') NOT NULL DEFAULT 'pending',
  last_error TEXT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_cleanup_status_next (status, next_attempt_at),
  CONSTRAINT fk_cleanup_attachment FOREIGN KEY (attachment_id) REFERENCES attachments (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE notifications (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  owner_user_id BIGINT UNSIGNED NOT NULL,
  vessel_id BIGINT UNSIGNED NULL,
  type VARCHAR(64) NOT NULL,
  severity ENUM('info', 'warning', 'critical') NOT NULL DEFAULT 'info',
  title VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  related_entity_type VARCHAR(64) NULL,
  related_entity_id BIGINT UNSIGNED NULL,
  read_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_notifications_owner (owner_user_id),
  KEY idx_notifications_vessel (vessel_id),
  KEY idx_notifications_read (read_at),
  CONSTRAINT fk_notifications_owner FOREIGN KEY (owner_user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_notifications_vessel FOREIGN KEY (vessel_id) REFERENCES vessels (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE legacy_payroll_v1_entries (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  vessel_id BIGINT UNSIGNED NOT NULL,
  legacy_uuid VARCHAR(64) NOT NULL,
  worker_name VARCHAR(255) NOT NULL,
  mode ENUM('trip', 'daily', 'monthly') NOT NULL,
  trip_legacy_uuid VARCHAR(64) NULL,
  period VARCHAR(32) NOT NULL,
  gross DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  advance DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_legacy_p1_vessel_uuid (vessel_id, legacy_uuid),
  CONSTRAINT fk_legacy_p1_vessel FOREIGN KEY (vessel_id) REFERENCES vessels (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE legacy_payroll_v1_payments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  entry_id BIGINT UNSIGNED NOT NULL,
  legacy_uuid VARCHAR(64) NOT NULL,
  amount DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  paid_date DATE NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_legacy_p1_pay_uuid (entry_id, legacy_uuid),
  CONSTRAINT fk_legacy_p1_pay_entry FOREIGN KEY (entry_id) REFERENCES legacy_payroll_v1_entries (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE legacy_import_batches (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  owner_user_id BIGINT UNSIGNED NOT NULL,
  idempotency_key VARCHAR(64) NOT NULL,
  status ENUM('preview', 'completed', 'partial_failure') NOT NULL,
  summary_json LONGTEXT NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_import_batch_idemp (owner_user_id, idempotency_key),
  CONSTRAINT fk_import_batch_owner FOREIGN KEY (owner_user_id) REFERENCES users (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
