-- V2: Auth, RBAC, OTP Challenges, Refresh Tokens, Staff Boat Assignments & Schema Fixes

ALTER TABLE users
  MODIFY COLUMN email VARCHAR(255) NULL,
  ADD UNIQUE KEY uq_users_phone (phone);

ALTER TABLE staff_members
  MODIFY COLUMN role ENUM('owner', 'developer') NULL,
  ADD COLUMN phone VARCHAR(32) NULL AFTER email,
  ADD COLUMN display_name VARCHAR(255) NULL AFTER phone,
  ADD COLUMN owner_user_id BIGINT UNSIGNED NULL AFTER display_name,
  ADD COLUMN failed_login_attempts INT NOT NULL DEFAULT 0 AFTER active,
  ADD COLUMN locked_until DATETIME(3) NULL AFTER failed_login_attempts,
  ADD COLUMN updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) AFTER created_at,
  ADD UNIQUE KEY uq_staff_members_phone (phone),
  ADD KEY idx_staff_members_owner (owner_user_id),
  ADD CONSTRAINT fk_staff_members_owner FOREIGN KEY (owner_user_id) REFERENCES users (id) ON DELETE RESTRICT;

ALTER TABLE admin_audit
  MODIFY COLUMN role VARCHAR(32) NULL;

CREATE TABLE roles (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  code VARCHAR(32) NOT NULL,
  name VARCHAR(128) NOT NULL,
  description VARCHAR(255) NULL,
  is_system BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_roles_code (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE permissions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  code VARCHAR(64) NOT NULL,
  description VARCHAR(255) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_permissions_code (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE role_permissions (
  role_id BIGINT UNSIGNED NOT NULL,
  permission_id BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (role_id, permission_id),
  KEY idx_role_permissions_perm (permission_id),
  CONSTRAINT fk_role_permissions_role FOREIGN KEY (role_id) REFERENCES roles (id) ON DELETE CASCADE,
  CONSTRAINT fk_role_permissions_perm FOREIGN KEY (permission_id) REFERENCES permissions (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE user_roles (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  role_id BIGINT UNSIGNED NOT NULL,
  granted_by_staff_id BIGINT UNSIGNED NULL,
  granted_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  revoked_at DATETIME(3) NULL,
  active_grant TINYINT GENERATED ALWAYS AS (CASE WHEN revoked_at IS NULL THEN 1 ELSE NULL END) STORED,
  PRIMARY KEY (id),
  UNIQUE KEY uq_user_roles_active (user_id, role_id, active_grant),
  KEY idx_user_roles_role (role_id),
  KEY idx_user_roles_granted_by (granted_by_staff_id),
  CONSTRAINT fk_user_roles_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE RESTRICT,
  CONSTRAINT fk_user_roles_role FOREIGN KEY (role_id) REFERENCES roles (id) ON DELETE RESTRICT,
  CONSTRAINT fk_user_roles_granted_by FOREIGN KEY (granted_by_staff_id) REFERENCES staff_members (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE staff_roles (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  staff_id BIGINT UNSIGNED NOT NULL,
  role_id BIGINT UNSIGNED NOT NULL,
  granted_by_staff_id BIGINT UNSIGNED NULL,
  granted_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  revoked_at DATETIME(3) NULL,
  active_grant TINYINT GENERATED ALWAYS AS (CASE WHEN revoked_at IS NULL THEN 1 ELSE NULL END) STORED,
  PRIMARY KEY (id),
  UNIQUE KEY uq_staff_roles_active (staff_id, role_id, active_grant),
  KEY idx_staff_roles_role (role_id),
  KEY idx_staff_roles_granted_by (granted_by_staff_id),
  CONSTRAINT fk_staff_roles_staff FOREIGN KEY (staff_id) REFERENCES staff_members (id) ON DELETE RESTRICT,
  CONSTRAINT fk_staff_roles_role FOREIGN KEY (role_id) REFERENCES roles (id) ON DELETE RESTRICT,
  CONSTRAINT fk_staff_roles_granted_by FOREIGN KEY (granted_by_staff_id) REFERENCES staff_members (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE staff_vessel_assignments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  staff_id BIGINT UNSIGNED NOT NULL,
  vessel_id BIGINT UNSIGNED NOT NULL,
  permitted_modules VARCHAR(512) NOT NULL DEFAULT 'DASHBOARD,TRIPS,CREW,MAINTENANCE,DOCUMENTS,REPORTS',
  assigned_by_user_id BIGINT UNSIGNED NULL,
  assigned_by_staff_id BIGINT UNSIGNED NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_staff_vessel (staff_id, vessel_id),
  KEY idx_sva_vessel (vessel_id),
  CONSTRAINT fk_sva_staff FOREIGN KEY (staff_id) REFERENCES staff_members (id) ON DELETE CASCADE,
  CONSTRAINT fk_sva_vessel FOREIGN KEY (vessel_id) REFERENCES vessels (id) ON DELETE CASCADE,
  CONSTRAINT fk_sva_by_user FOREIGN KEY (assigned_by_user_id) REFERENCES users (id) ON DELETE SET NULL,
  CONSTRAINT fk_sva_by_staff FOREIGN KEY (assigned_by_staff_id) REFERENCES staff_members (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE otp_challenges (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  phone_e164 VARCHAR(20) NOT NULL,
  realm ENUM('user', 'staff') NOT NULL,
  purpose ENUM('login', 'register', 'reset') NOT NULL DEFAULT 'login',
  otp_hash CHAR(64) NOT NULL,
  otp_salt CHAR(32) NOT NULL,
  attempts INT NOT NULL DEFAULT 0,
  max_attempts INT NOT NULL DEFAULT 5,
  expires_at DATETIME(3) NOT NULL,
  consumed_at DATETIME(3) NULL,
  ip VARCHAR(45) NULL,
  user_agent VARCHAR(255) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_otp_phone_realm (phone_e164, realm),
  KEY idx_otp_expires (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE refresh_tokens (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NULL,
  staff_id BIGINT UNSIGNED NULL,
  token_hash CHAR(64) NOT NULL,
  family_id CHAR(36) NOT NULL,
  issued_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  expires_at DATETIME(3) NOT NULL,
  revoked_at DATETIME(3) NULL,
  replaced_by_id BIGINT UNSIGNED NULL,
  reuse_detected_at DATETIME(3) NULL,
  ip VARCHAR(45) NULL,
  user_agent VARCHAR(255) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_refresh_tokens_hash (token_hash),
  KEY idx_refresh_family (family_id),
  KEY idx_refresh_expires (expires_at),
  KEY idx_refresh_user (user_id),
  KEY idx_refresh_staff (staff_id),
  CONSTRAINT chk_refresh_subject CHECK ((user_id IS NOT NULL AND staff_id IS NULL) OR (user_id IS NULL AND staff_id IS NOT NULL)),
  CONSTRAINT fk_refresh_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_refresh_staff FOREIGN KEY (staff_id) REFERENCES staff_members (id) ON DELETE CASCADE,
  CONSTRAINT fk_refresh_replaced_by FOREIGN KEY (replaced_by_id) REFERENCES refresh_tokens (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE password_reset_tokens (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NULL,
  staff_id BIGINT UNSIGNED NULL,
  token_hash CHAR(64) NOT NULL,
  expires_at DATETIME(3) NOT NULL,
  used_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_prt_hash (token_hash),
  KEY idx_prt_expires (expires_at),
  CONSTRAINT chk_prt_subject CHECK ((user_id IS NOT NULL AND staff_id IS NULL) OR (user_id IS NULL AND staff_id IS NOT NULL)),
  CONSTRAINT fk_prt_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_prt_staff FOREIGN KEY (staff_id) REFERENCES staff_members (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE auth_events (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NULL,
  staff_id BIGINT UNSIGNED NULL,
  realm ENUM('user', 'staff') NULL,
  phone_e164 VARCHAR(20) NULL,
  event VARCHAR(64) NOT NULL,
  ip VARCHAR(45) NULL,
  user_agent VARCHAR(255) NULL,
  detail VARCHAR(512) NULL,
  at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_auth_events_event (event),
  KEY idx_auth_events_at (at),
  KEY idx_auth_events_user (user_id),
  KEY idx_auth_events_staff (staff_id),
  CONSTRAINT chk_auth_events_actor CHECK (user_id IS NULL OR staff_id IS NULL),
  CONSTRAINT fk_auth_events_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL,
  CONSTRAINT fk_auth_events_staff FOREIGN KEY (staff_id) REFERENCES staff_members (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO roles (code, name, description, is_system) VALUES
  ('OWNER', 'Boat Owner', 'Full owner access to own business and boats', TRUE),
  ('ADMIN', 'Business Admin', 'Administrative access across authorized business boats', TRUE),
  ('STAFF', 'Boat Staff', 'Restricted access to assigned boats and permitted modules', TRUE),
  ('DEVELOPER', 'Developer', 'Technical diagnostics and time-boxed coupon access only', TRUE);

INSERT IGNORE INTO permissions (code, description) VALUES
  ('vessel.read', 'Read vessel records'),
  ('vessel.write', 'Create/update/delete vessels'),
  ('trip.read', 'Read trips'),
  ('trip.write', 'Create/update/delete trips'),
  ('crew.read', 'Read crew records'),
  ('crew.write', 'Manage crew records'),
  ('payroll.read', 'Read payroll and salaries'),
  ('payroll.write', 'Edit and approve payroll'),
  ('transfer.execute', 'Record payroll transfers'),
  ('document.read', 'Read vessel documents'),
  ('document.write', 'Manage vessel documents'),
  ('maintenance.read', 'Read maintenance, nets, equipment, capital'),
  ('maintenance.write', 'Manage maintenance, nets, equipment, capital'),
  ('inventory.read', 'Read inventory items and movements'),
  ('inventory.write', 'Manage inventory items and movements'),
  ('ledger.read', 'Read financial ledger'),
  ('ledger.write', 'Create/edit financial ledger transactions'),
  ('subscription.read', 'Read subscriptions'),
  ('subscription.manage', 'Purchase/manage subscriptions'),
  ('coupon.manage', 'Manage coupons'),
  ('referral.read', 'Read referrals'),
  ('staff.manage', 'Manage staff and boat assignments'),
  ('audit.read', 'Read audit logs'),
  ('developer.tools', 'Time-boxed developer operations'),
  ('report.export', 'Export reports PDF/CSV/Excel'),
  ('settings.manage', 'Manage app settings'),
  ('attachment.read', 'Download attachments'),
  ('attachment.write', 'Upload/delete attachments');

-- OWNER gets all business permissions (except developer.tools)
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code <> 'developer.tools' WHERE r.code = 'OWNER';

-- ADMIN gets all business operational permissions
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code IN (
  'vessel.read','vessel.write','trip.read','trip.write','crew.read','crew.write',
  'payroll.read','payroll.write','transfer.execute','document.read','document.write',
  'maintenance.read','maintenance.write','inventory.read','inventory.write',
  'ledger.read','ledger.write','subscription.read','subscription.manage',
  'coupon.manage','referral.read','staff.manage','audit.read','report.export',
  'attachment.read','attachment.write'
) WHERE r.code = 'ADMIN';

-- STAFF gets operational module permissions (scoped per assigned boat at service layer)
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code IN (
  'vessel.read','trip.read','trip.write','crew.read','crew.write',
  'document.read','document.write','maintenance.read','maintenance.write',
  'inventory.read','inventory.write','ledger.read','ledger.write',
  'report.export','attachment.read','attachment.write'
) WHERE r.code = 'STAFF';

-- DEVELOPER gets strictly restricted technical permissions
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code IN (
  'vessel.read','audit.read','developer.tools'
) WHERE r.code = 'DEVELOPER';
