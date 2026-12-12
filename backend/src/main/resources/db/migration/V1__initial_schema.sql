CREATE TABLE users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  legacy_uuid VARCHAR(64) NULL,
  email VARCHAR(255) NOT NULL,
  phone VARCHAR(32) NULL,
  display_name VARCHAR(255) NULL,
  password_hash VARCHAR(255) NULL,
  referral_code VARCHAR(32) NULL,
  locale VARCHAR(8) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email),
  UNIQUE KEY uq_users_legacy_uuid (legacy_uuid),
  UNIQUE KEY uq_users_referral_code (referral_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE staff_members (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  email VARCHAR(255) NOT NULL,
  role ENUM('owner', 'developer') NOT NULL,
  password_hash VARCHAR(255) NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_staff_members_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE developer_grants (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  staff_id BIGINT UNSIGNED NOT NULL,
  granted_by BIGINT UNSIGNED NULL,
  expires_at DATETIME(3) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  revoked_at DATETIME(3) NULL,
  PRIMARY KEY (id),
  KEY idx_developer_grants_staff (staff_id),
  KEY idx_developer_grants_granted_by (granted_by),
  CONSTRAINT fk_developer_grants_staff FOREIGN KEY (staff_id) REFERENCES staff_members (id) ON DELETE RESTRICT,
  CONSTRAINT fk_developer_grants_granted_by FOREIGN KEY (granted_by) REFERENCES staff_members (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE vessels (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  owner_user_id BIGINT UNSIGNED NOT NULL,
  legacy_uuid VARCHAR(64) NULL,
  name VARCHAR(255) NOT NULL,
  display_name VARCHAR(255) NULL,
  category ENUM('BOAT', 'VALLAM') NOT NULL,
  reg_number VARCHAR(64) NULL,
  photo_media_id BIGINT UNSIGNED NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_vessels_legacy_uuid (legacy_uuid),
  KEY idx_vessels_owner (owner_user_id),
  CONSTRAINT fk_vessels_owner FOREIGN KEY (owner_user_id) REFERENCES users (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE crew_members (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  vessel_id BIGINT UNSIGNED NOT NULL,
  legacy_uuid VARCHAR(64) NULL,
  name VARCHAR(255) NOT NULL,
  role VARCHAR(128) NULL,
  holder VARCHAR(255) NULL,
  bank VARCHAR(255) NULL,
  last4 VARCHAR(8) NULL,
  ifsc VARCHAR(16) NULL,
  upi VARCHAR(255) NULL,
  verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_crew_members_legacy_uuid (legacy_uuid),
  KEY idx_crew_members_vessel (vessel_id),
  CONSTRAINT fk_crew_members_vessel FOREIGN KEY (vessel_id) REFERENCES vessels (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE trips (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  vessel_id BIGINT UNSIGNED NOT NULL,
  legacy_uuid VARCHAR(64) NULL,
  trip_number VARCHAR(64) NOT NULL,
  start_date DATE NULL,
  end_date DATE NULL,
  days INT NULL,
  workers INT NULL,
  ration_title VARCHAR(255) NULL,
  manpower_agent_name VARCHAR(255) NULL,
  manpower_agent_fee DECIMAL(14,2) NULL,
  diesel_litres DECIMAL(14,4) NULL,
  diesel_price_per_litre DECIMAL(14,4) NULL,
  kerosine_cans DECIMAL(14,4) NULL,
  kerosine_price_per_can DECIMAL(14,4) NULL,
  petrol_litres DECIMAL(14,4) NULL,
  petrol_price_per_litre DECIMAL(14,4) NULL,
  ice_blocks DECIMAL(14,4) NULL,
  ice_price_per_block DECIMAL(14,4) NULL,
  fish_sold_amount DECIMAL(14,2) NULL,
  harbour_commission_pct DECIMAL(7,4) NULL,
  harbour_commission_type ENUM('fixed', 'percentage') NULL,
  harbour_paid DECIMAL(14,2) NULL,
  travel_expenditure DECIMAL(14,2) NULL,
  misc_expenses DECIMAL(14,2) NULL,
  owner_pct DECIMAL(7,4) NULL,
  worker_pct DECIMAL(7,4) NULL,
  owners_count INT NULL,
  vallam_engine_shares DECIMAL(14,4) NULL,
  vallam_vallam_shares DECIMAL(14,4) NULL,
  vallam_owner_extra_shares DECIMAL(14,4) NULL,
  vallam_per_share DECIMAL(14,4) NULL,
  fuel_cost DECIMAL(14,2) NULL,
  ice_cost DECIMAL(14,2) NULL,
  ration_total DECIMAL(14,2) NULL,
  commission_amount DECIMAL(14,2) NULL,
  net_after_deductions DECIMAL(14,2) NULL,
  owner_share DECIMAL(14,2) NULL,
  workers_share DECIMAL(14,2) NULL,
  per_worker_share DECIMAL(14,2) NULL,
  per_owner_share DECIMAL(14,2) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_trips_legacy_uuid (legacy_uuid),
  UNIQUE KEY uq_trips_vessel_trip_number (vessel_id, trip_number),
  KEY idx_trips_vessel (vessel_id),
  CONSTRAINT fk_trips_vessel FOREIGN KEY (vessel_id) REFERENCES vessels (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE trip_crew (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  trip_id BIGINT UNSIGNED NOT NULL,
  crew_member_id BIGINT UNSIGNED NULL,
  name_snapshot VARCHAR(255) NULL,
  role_snapshot VARCHAR(255) NULL,
  PRIMARY KEY (id),
  KEY idx_trip_crew_trip (trip_id),
  KEY idx_trip_crew_crew_member (crew_member_id),
  CONSTRAINT fk_trip_crew_trip FOREIGN KEY (trip_id) REFERENCES trips (id) ON DELETE RESTRICT,
  CONSTRAINT fk_trip_crew_crew_member FOREIGN KEY (crew_member_id) REFERENCES crew_members (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE ration_items (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  trip_id BIGINT UNSIGNED NOT NULL,
  legacy_uuid VARCHAR(64) NULL,
  label VARCHAR(255) NOT NULL,
  amount DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  PRIMARY KEY (id),
  UNIQUE KEY uq_ration_items_legacy_uuid (legacy_uuid),
  KEY idx_ration_items_trip (trip_id),
  CONSTRAINT fk_ration_items_trip FOREIGN KEY (trip_id) REFERENCES trips (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE equipment_purchases (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  vessel_id BIGINT UNSIGNED NOT NULL,
  legacy_uuid VARCHAR(64) NULL,
  name VARCHAR(255) NOT NULL,
  cost DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  purchase_date DATE NULL,
  frequency ENUM('once', 'monthly', 'yearly') NOT NULL DEFAULT 'once',
  category VARCHAR(128) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_equipment_purchases_legacy_uuid (legacy_uuid),
  KEY idx_equipment_purchases_vessel (vessel_id),
  CONSTRAINT fk_equipment_purchases_vessel FOREIGN KEY (vessel_id) REFERENCES vessels (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE vessel_documents (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  vessel_id BIGINT UNSIGNED NOT NULL,
  legacy_uuid VARCHAR(64) NULL,
  type ENUM('licence', 'insurance', 'permit', 'other') NOT NULL DEFAULT 'other',
  label VARCHAR(255) NULL,
  doc_number VARCHAR(255) NULL,
  expiry_date DATE NULL,
  notify_30 BOOLEAN NOT NULL DEFAULT TRUE,
  notify_15 BOOLEAN NOT NULL DEFAULT TRUE,
  notify_7 BOOLEAN NOT NULL DEFAULT TRUE,
  notify_day BOOLEAN NOT NULL DEFAULT TRUE,
  document_media_id BIGINT UNSIGNED NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_vessel_documents_legacy_uuid (legacy_uuid),
  KEY idx_vessel_documents_vessel (vessel_id),
  CONSTRAINT fk_vessel_documents_vessel FOREIGN KEY (vessel_id) REFERENCES vessels (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE salaries (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  crew_member_id BIGINT UNSIGNED NOT NULL,
  vessel_id BIGINT UNSIGNED NOT NULL,
  legacy_uuid VARCHAR(64) NULL,
  month CHAR(7) NOT NULL,
  mode ENUM('share', 'monthly', 'daily', 'hybrid') NOT NULL,
  rate DECIMAL(14,2) NULL,
  days INT NULL,
  percentage DECIMAL(7,4) NULL,
  demo_trip DECIMAL(14,2) NULL,
  extra DECIMAL(14,2) NULL,
  bonus DECIMAL(14,2) NULL,
  advance DECIMAL(14,2) NULL,
  deduction DECIMAL(14,2) NULL,
  salary_multiplier TINYINT NULL,
  beta_amount DECIMAL(14,2) NULL,
  beta_multiplier TINYINT NULL,
  beta_mode ENUM('per-day', 'manual') NULL,
  frozen BOOLEAN NOT NULL DEFAULT FALSE,
  frozen_basic DECIMAL(14,2) NULL,
  frozen_trip DECIMAL(14,2) NULL,
  frozen_salary_top_up DECIMAL(14,2) NULL,
  frozen_beta DECIMAL(14,2) NULL,
  frozen_beta_days INT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_salaries_legacy_uuid (legacy_uuid),
  KEY idx_salaries_crew_member (crew_member_id),
  KEY idx_salaries_vessel (vessel_id),
  KEY idx_salaries_month (month),
  CONSTRAINT fk_salaries_crew_member FOREIGN KEY (crew_member_id) REFERENCES crew_members (id) ON DELETE RESTRICT,
  CONSTRAINT fk_salaries_vessel FOREIGN KEY (vessel_id) REFERENCES vessels (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE salary_trips (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  salary_id BIGINT UNSIGNED NOT NULL,
  trip_id BIGINT UNSIGNED NOT NULL,
  kind ENUM('earning', 'beta') NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_salary_trips_salary_trip_kind (salary_id, trip_id, kind),
  KEY idx_salary_trips_salary (salary_id),
  KEY idx_salary_trips_trip (trip_id),
  CONSTRAINT fk_salary_trips_salary FOREIGN KEY (salary_id) REFERENCES salaries (id) ON DELETE RESTRICT,
  CONSTRAINT fk_salary_trips_trip FOREIGN KEY (trip_id) REFERENCES trips (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE transfers (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  vessel_id BIGINT UNSIGNED NOT NULL,
  crew_member_id BIGINT UNSIGNED NULL,
  legacy_uuid VARCHAR(64) NULL,
  name_snapshot VARCHAR(255) NULL,
  boat_snapshot VARCHAR(255) NULL,
  month CHAR(7) NULL,
  transferred_at DATE NULL,
  method ENUM('Bank', 'UPI') NOT NULL,
  destination VARCHAR(255) NULL,
  amount DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  status ENUM('Processing', 'Success', 'Failed', 'Pending') NOT NULL DEFAULT 'Pending',
  outcome VARCHAR(255) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_transfers_legacy_uuid (legacy_uuid),
  KEY idx_transfers_vessel (vessel_id),
  KEY idx_transfers_crew_member (crew_member_id),
  CONSTRAINT fk_transfers_vessel FOREIGN KEY (vessel_id) REFERENCES vessels (id) ON DELETE RESTRICT,
  CONSTRAINT fk_transfers_crew_member FOREIGN KEY (crew_member_id) REFERENCES crew_members (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE transfer_allocations (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  transfer_id BIGINT UNSIGNED NOT NULL,
  salary_id BIGINT UNSIGNED NOT NULL,
  amount DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  PRIMARY KEY (id),
  KEY idx_transfer_allocations_transfer (transfer_id),
  KEY idx_transfer_allocations_salary (salary_id),
  CONSTRAINT fk_transfer_allocations_transfer FOREIGN KEY (transfer_id) REFERENCES transfers (id) ON DELETE RESTRICT,
  CONSTRAINT fk_transfer_allocations_salary FOREIGN KEY (salary_id) REFERENCES salaries (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE transfer_breakdown (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  transfer_id BIGINT UNSIGNED NOT NULL,
  label VARCHAR(255) NOT NULL,
  amount DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  PRIMARY KEY (id),
  KEY idx_transfer_breakdown_transfer (transfer_id),
  CONSTRAINT fk_transfer_breakdown_transfer FOREIGN KEY (transfer_id) REFERENCES transfers (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE payroll_audit (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  vessel_id BIGINT UNSIGNED NOT NULL,
  legacy_uuid VARCHAR(64) NULL,
  `at` DATETIME(3) NOT NULL,
  action TEXT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_payroll_audit_legacy_uuid (legacy_uuid),
  KEY idx_payroll_audit_vessel (vessel_id),
  CONSTRAINT fk_payroll_audit_vessel FOREIGN KEY (vessel_id) REFERENCES vessels (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE subscription_accounts (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  owner_user_id BIGINT UNSIGNED NOT NULL,
  referral_code VARCHAR(32) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_subscription_accounts_owner (owner_user_id),
  UNIQUE KEY uq_subscription_accounts_referral_code (referral_code),
  CONSTRAINT fk_subscription_accounts_owner FOREIGN KEY (owner_user_id) REFERENCES users (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE discounts (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  code VARCHAR(64) NOT NULL,
  kind ENUM('percent', 'fixed') NOT NULL,
  value DECIMAL(10,2) NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  expires_at DATETIME NULL,
  usage_limit INT NULL,
  referral_owner_user_id BIGINT UNSIGNED NULL,
  created_by_staff_id BIGINT UNSIGNED NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_discounts_code (code),
  KEY idx_discounts_referral_owner (referral_owner_user_id),
  KEY idx_discounts_created_by_staff (created_by_staff_id),
  CONSTRAINT fk_discounts_referral_owner FOREIGN KEY (referral_owner_user_id) REFERENCES users (id) ON DELETE RESTRICT,
  CONSTRAINT fk_discounts_created_by_staff FOREIGN KEY (created_by_staff_id) REFERENCES staff_members (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE subscriptions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  owner_user_id BIGINT UNSIGNED NOT NULL,
  vessel_id BIGINT UNSIGNED NULL,
  legacy_uuid VARCHAR(64) NULL,
  vessel_name_snapshot VARCHAR(255) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  starts_at DATETIME(3) NULL,
  expires_at DATETIME(3) NULL,
  subtotal DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  discount DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  total DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  code VARCHAR(64) NULL,
  mode ENUM('sandbox') NOT NULL DEFAULT 'sandbox',
  PRIMARY KEY (id),
  UNIQUE KEY uq_subscriptions_legacy_uuid (legacy_uuid),
  KEY idx_subscriptions_owner (owner_user_id),
  KEY idx_subscriptions_vessel (vessel_id),
  CONSTRAINT fk_subscriptions_owner FOREIGN KEY (owner_user_id) REFERENCES users (id) ON DELETE RESTRICT,
  CONSTRAINT fk_subscriptions_vessel FOREIGN KEY (vessel_id) REFERENCES vessels (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE discount_redemptions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  discount_id BIGINT UNSIGNED NOT NULL,
  subscription_id BIGINT UNSIGNED NOT NULL,
  owner_user_id BIGINT UNSIGNED NOT NULL,
  redeemed_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_discount_redemptions_discount (discount_id),
  KEY idx_discount_redemptions_subscription (subscription_id),
  KEY idx_discount_redemptions_owner (owner_user_id),
  CONSTRAINT fk_discount_redemptions_discount FOREIGN KEY (discount_id) REFERENCES discounts (id) ON DELETE RESTRICT,
  CONSTRAINT fk_discount_redemptions_subscription FOREIGN KEY (subscription_id) REFERENCES subscriptions (id) ON DELETE RESTRICT,
  CONSTRAINT fk_discount_redemptions_owner FOREIGN KEY (owner_user_id) REFERENCES users (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE admin_audit (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  legacy_uuid VARCHAR(64) NULL,
  staff_id BIGINT UNSIGNED NULL,
  role ENUM('owner', 'developer') NOT NULL,
  action VARCHAR(255) NOT NULL,
  detail TEXT NULL,
  `at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_admin_audit_legacy_uuid (legacy_uuid),
  KEY idx_admin_audit_staff (staff_id),
  CONSTRAINT fk_admin_audit_staff FOREIGN KEY (staff_id) REFERENCES staff_members (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE app_settings (
  setting_key VARCHAR(128) NOT NULL,
  setting_value TEXT NULL,
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (setting_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
