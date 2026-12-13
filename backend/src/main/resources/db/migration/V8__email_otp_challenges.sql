-- V8: Support Email OTP challenges tied to email and expected_role

ALTER TABLE otp_challenges
  MODIFY COLUMN phone_e164 VARCHAR(20) NULL,
  ADD COLUMN email VARCHAR(255) NULL AFTER phone_e164,
  ADD COLUMN expected_role VARCHAR(32) NULL AFTER purpose,
  ADD KEY idx_otp_email_realm (email, realm, created_at);
