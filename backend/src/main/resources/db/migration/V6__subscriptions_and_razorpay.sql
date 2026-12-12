-- V6: Subscription Plans, Razorpay Orders/Payments/Refunds/Webhooks & Seeds

CREATE TABLE subscription_plans (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  code VARCHAR(64) NOT NULL,
  name VARCHAR(255) NOT NULL,
  price DECIMAL(14,2) NOT NULL,
  duration_months INT NOT NULL DEFAULT 12,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_subscription_plans_code (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO subscription_plans (code, name, price, duration_months, active) VALUES
  ('ANNUAL_BOAT', 'KANAKU Annual Boat Plan', 15000.00, 12, TRUE);

ALTER TABLE subscriptions
  ADD COLUMN plan_id BIGINT UNSIGNED NULL AFTER vessel_name_snapshot,
  ADD COLUMN status ENUM('pending', 'active', 'expired', 'cancelled', 'failed') NOT NULL DEFAULT 'active' AFTER expires_at,
  ADD COLUMN payment_provider ENUM('sandbox', 'razorpay') NOT NULL DEFAULT 'sandbox' AFTER mode,
  ADD COLUMN cancelled_at DATETIME(3) NULL AFTER payment_provider,
  ADD COLUMN renewed_from_id BIGINT UNSIGNED NULL AFTER cancelled_at,
  ADD KEY idx_subscriptions_plan (plan_id),
  ADD CONSTRAINT fk_subscriptions_plan FOREIGN KEY (plan_id) REFERENCES subscription_plans (id) ON DELETE RESTRICT,
  ADD CONSTRAINT fk_subscriptions_renewed_from FOREIGN KEY (renewed_from_id) REFERENCES subscriptions (id) ON DELETE SET NULL;

ALTER TABLE discounts
  ADD COLUMN usage_limit_per_user INT NULL AFTER usage_limit;

ALTER TABLE discount_redemptions
  ADD UNIQUE KEY uq_discount_redemption_sub (discount_id, subscription_id);

CREATE TABLE payment_orders (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  owner_user_id BIGINT UNSIGNED NOT NULL,
  vessel_id BIGINT UNSIGNED NOT NULL,
  plan_id BIGINT UNSIGNED NOT NULL,
  subscription_id BIGINT UNSIGNED NULL,
  provider ENUM('razorpay') NOT NULL DEFAULT 'razorpay',
  provider_order_id VARCHAR(64) NOT NULL,
  idempotency_key VARCHAR(64) NULL,
  amount_paise BIGINT UNSIGNED NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'INR',
  status ENUM('created', 'attempted', 'paid', 'failed', 'cancelled', 'expired') NOT NULL DEFAULT 'created',
  coupon_code VARCHAR(64) NULL,
  discount_paise BIGINT UNSIGNED NOT NULL DEFAULT 0,
  notes TEXT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_payment_orders_provider_id (provider_order_id),
  UNIQUE KEY uq_payment_orders_idempotency (idempotency_key),
  KEY idx_payment_orders_owner (owner_user_id),
  KEY idx_payment_orders_status (status),
  CONSTRAINT fk_payment_orders_owner FOREIGN KEY (owner_user_id) REFERENCES users (id) ON DELETE RESTRICT,
  CONSTRAINT fk_payment_orders_vessel FOREIGN KEY (vessel_id) REFERENCES vessels (id) ON DELETE RESTRICT,
  CONSTRAINT fk_payment_orders_plan FOREIGN KEY (plan_id) REFERENCES subscription_plans (id) ON DELETE RESTRICT,
  CONSTRAINT fk_payment_orders_sub FOREIGN KEY (subscription_id) REFERENCES subscriptions (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE payments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_id BIGINT UNSIGNED NOT NULL,
  owner_user_id BIGINT UNSIGNED NOT NULL,
  provider_payment_id VARCHAR(64) NOT NULL,
  amount_paise BIGINT UNSIGNED NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'INR',
  status ENUM('created', 'authorized', 'captured', 'failed', 'refunded', 'partially_refunded') NOT NULL DEFAULT 'created',
  method VARCHAR(32) NULL,
  captured BOOLEAN NOT NULL DEFAULT FALSE,
  signature_verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_payments_provider_id (provider_payment_id),
  KEY idx_payments_order (order_id),
  KEY idx_payments_status (status),
  CONSTRAINT fk_payments_order FOREIGN KEY (order_id) REFERENCES payment_orders (id) ON DELETE RESTRICT,
  CONSTRAINT fk_payments_owner FOREIGN KEY (owner_user_id) REFERENCES users (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE refunds (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  payment_id BIGINT UNSIGNED NOT NULL,
  provider_refund_id VARCHAR(64) NOT NULL,
  amount_paise BIGINT UNSIGNED NOT NULL,
  status ENUM('pending', 'processed', 'failed') NOT NULL DEFAULT 'pending',
  reason VARCHAR(255) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_refunds_provider_id (provider_refund_id),
  KEY idx_refunds_payment (payment_id),
  CONSTRAINT fk_refunds_payment FOREIGN KEY (payment_id) REFERENCES payments (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE payment_webhook_events (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  provider ENUM('razorpay') NOT NULL DEFAULT 'razorpay',
  provider_event_id VARCHAR(64) NOT NULL,
  event_type VARCHAR(64) NOT NULL,
  payload_hash CHAR(64) NOT NULL,
  payload LONGTEXT NULL,
  status ENUM('received', 'processed', 'failed', 'ignored') NOT NULL DEFAULT 'received',
  attempts INT NOT NULL DEFAULT 0,
  last_error VARCHAR(512) NULL,
  received_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  processed_at DATETIME(3) NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_webhook_provider_event (provider_event_id),
  KEY idx_webhook_status (status),
  KEY idx_webhook_type (event_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE subscription_payments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  subscription_id BIGINT UNSIGNED NOT NULL,
  payment_id BIGINT UNSIGNED NOT NULL,
  plan_id BIGINT UNSIGNED NOT NULL,
  period_start DATETIME(3) NOT NULL,
  period_end DATETIME(3) NOT NULL,
  amount_paise BIGINT UNSIGNED NOT NULL,
  status ENUM('paid', 'failed', 'refunded') NOT NULL DEFAULT 'paid',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_sub_payments_sub (subscription_id),
  KEY idx_sub_payments_pay (payment_id),
  CONSTRAINT fk_sub_payments_sub FOREIGN KEY (subscription_id) REFERENCES subscriptions (id) ON DELETE RESTRICT,
  CONSTRAINT fk_sub_payments_pay FOREIGN KEY (payment_id) REFERENCES payments (id) ON DELETE RESTRICT,
  CONSTRAINT fk_sub_payments_plan FOREIGN KEY (plan_id) REFERENCES subscription_plans (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO discounts (code, kind, value, active) VALUES
  ('KANAKU10', 'percent', 10.00, TRUE);

INSERT IGNORE INTO app_settings (setting_key, setting_value) VALUES
  ('BETA_DAILY_RATE', '500'),
  ('ANNUAL_BOAT_PRICE', '15000');
