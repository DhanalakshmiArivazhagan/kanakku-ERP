# KANAKU ERP — Phase 3B Design Specification (Rev. 4)

> **Status: DRAFT — AWAITING USER APPROVAL. DO NOT APPLY.**
> **Date:** 2026-12-10
> **Type:** Specification only. No SQL migration, no `V1` change, no Java/frontend/config change, no
> dependency install, no DB execution, no SMS, no Razorpay order/payment, no localStorage change.
> **Supersedes:** Rev. 3 (and Rev. 2).
> **Revision 4** = final read-only review against the applied `V1__initial_schema.sql`; see §0.5.

---

## Revision 3 — corrections vs Rev. 2

| # | Correction | Evidence |
|---|------------|----------|
| C1 | `fishing_nets.condition` changed from `new/good/worn/retired` to `good/fair/poor/replaced` | `MaintenanceScreen.tsx` `FishingNet` uses `Good/Fair/Poor/Replaced` |
| C2 | Machine model expanded to real fields: `installed_at`, `last_service_at`, `next_service_at`, `last_oil_change_at`, `next_oil_change_at`, `notes`, plus service history | `MachineRecord`/`ServiceEntry` in `MaintenanceScreen.tsx` |
| C3 | `maintenance_records` references the asset only (no redundant `vessel_id`) | derived via `machine_assets.vessel_id`; avoids inconsistency |
| C4 | Added `salaries.frozen_net DECIMAL(14,2)`; V1 `salaries.frozen BOOLEAN` cannot hold the frontend's numeric `frozen` value | frontend `Salary.frozen?: number` vs V1 `frozen BOOLEAN` |
| C5 | Added Razorpay tables (`payment_orders`, `payments`, `refunds`, `payment_webhook_events`, `subscription_payments`) | no payment provider exists; `subscriptions.mode` is `ENUM('sandbox')` only |
| C6 | Added subscription `plan_id` + `status` and renewal/history model | sandbox receipts only today; no activation/lifecycle |
| C7 | Added `UNIQUE(discount_id, subscription_id)` on `discount_redemptions`; per-user limit is an option | usage currently counted by scanning all receipts |
| C8 | Added `storage_cleanup_jobs` for attachment deletion retries | storage delete is not transactional with DB |
| C9 | Token tables use split `user_id`/`staff_id` FKs + `CHECK`; OTP has `realm` | proper ownership / realm isolation |
| C10 | `admin_audit.role` widened (`VARCHAR(32)`) because the enum cannot hold ADMIN/STAFF | V1 `admin_audit.role ENUM('owner','developer')` |
| C11 | API serializes `BIGINT` IDs as **strings**; dates ISO-8601 | JS/Flutter safe; avoids 2^53 precision loss |
| C12 | Owner vs staff phone uniqueness is **per realm**; cross-realm policy is a decision | separate identity spaces |
| C13 | Confirmed `staff_members.password_hash` exists → no additive password column | V1 line 22 |
| C14 | Capital model matched to UI: shareholders carry `amount_paid`/`paid_at`; `capital_payments` optional | `CapitalPurchase`/`Shareholder` + UI |
| C15 | Confirmed **no standalone income/expense ledger** exists in code; it is new scope | grep across `src/app` |
| C16 | Confirmed localStorage keys/shapes and `kanaku_session` shape for compatibility | `db.ts`, `localData.ts`, `subscription.ts`, `crew.ts`, `documents.ts` |
| C17 | Razorpay/SMS/email providers are absent; `Supabase` is an unconfigured stub | grep + `supabase.ts` `YOUR_ANON_KEY_HERE` |

---

## 0.5 Revision 4 — final review findings (vs applied V1)

Read-only comparison of every proposed table/column/FK/index/constraint and each migration against
`backend/src/main/resources/db/migration/V1__initial_schema.sql` (383 lines, 22 tables, 29 FKs, 0 rows),
plus the frontend `src/app/lib/*.ts` and `src/app/components/*.tsx`. Severity: **H**igh / **M**edium / **L**ow.

| # | Sev | Finding | Correction applied in this doc |
|---|-----|---------|-------------------------------|
| F1 | H | `vessels.photo_media_id` and `vessel_documents.document_media_id` are **dangling**: no `media` table exists and they carry **no FK**. The Rev.3 attachment model did not cover a vessel photo target. | `attachments` gains `vessel_id` FK and is included in the "exactly one owner" CHECK; `photo_media_id`/`document_media_id` stay NULL legacy placeholders (never dropped). See §8.2, §9.1. |
| F2 | H | **Migration order is impossible as written.** Rev.3 deferred auth-critical alterations (`users.email` nullable, `users` UQ(phone), `staff_members.phone`+UQ, `staff_members.role` nullable, `admin_audit.role` widen) to `V7`, **after** the `V2` auth migration that depends on them. PII widening was also isolated from the encryption feature. | Corrections are re-grouped into the feature migration that needs them: auth → `V2`, PII → `V3`, payroll → `V4`, subscription → `V6`; only truly optional hardening remains `V7`. See §11. |
| F3 | M | `attachments` `ON DELETE CASCADE` from parents **bypasses** `storage_cleanup_jobs` (a DB cascade cannot enqueue a job), leaking storage objects. | Deletion is application-managed (enqueue job with copied `storage_key` → delete object → delete row); DB cascade is only a safety net; a periodic orphan reconciler scans storage. See §6, §8.2. |
| F4 | H | New entity tables (`machine_assets`, `maintenance_records`, `fishing_nets`, `capital_purchases`, `capital_shareholders`, `capital_payments`) lack `legacy_uuid`, but every existing V1 table has it and the frontend uses string IDs. Without it, idempotent import from localStorage cannot upsert safely. | Add `legacy_uuid VARCHAR(64) NULL UNIQUE` to each new entity table (transactions already has it). See §8.11. |
| F5 | M | Three referral-code concepts exist: `users.referral_code`, `subscription_accounts.referral_code`, and auto-generated referral `discounts` (`referral_owner_user_id`). Rev.3 ignored `subscription_accounts` entirely. | Authority = `subscription_accounts.referral_code` (matches `kanaku_subscription_v1:{owner}`); `users.referral_code` is legacy/optional mirror. New decision **D23**. See §8.11. |
| F6 | M | Today's "sandbox" confirmation records a full-year plan with a **fake total** and **no payment** (`subscription.ts` `confirmSandboxSubscription`). With Razorpay this must never create an `active` "paid" subscription without verified payment. | `payment_provider` split (`sandbox` vs `razorpay`); sandbox receipts never produce a paid `active` subscription in prod; explicit demo-mode gate. New decision **D24**. See §4.3. |
| F7 | H | No concurrency/idempotency invariant for payroll `transfers`/`transfer_allocations`: over-allocation or double payment is possible (settlement is computed client-side). | Enforce `SUM(allocations) ≤ transfer.amount` and `remaining() ≥ 0` at service + DB boundary; `POST /transfers` takes `Idempotency-Key`; add `updated_at`/status history to `transfers`. See §8.11, §17. |
| F8 | M | New ledger `transactions` can double-count engine payroll `transfers` (both are outflows) if auto-posted. | Ledger = owner-entered income/expense only; do **not** auto-post salaries/transfers (or add explicit `source`/`transfer_id` link if integration is chosen) — decision **D19**. See §8.6. |
| F9 | M | `salaries.frozen BOOLEAN` vs frontend `frozen?: number`. Adding `frozen_net` is correct, but the mapping was not stated. | `frozen` = boolean freeze flag; `frozen_net` = numeric snapshot; API maps both; payroll reads `frozen_net`. Add optional UQ(crew_member_id, month). See §8.11. |
| F10 | L | Scalar/enum mapping gaps: nets `condition` (DB lowercase vs UI `Good/Fair/Poor/Replaced`); `trip_number VARCHAR` vs `tripNumber: number`; doc notify defaults (V1 all TRUE vs UI notify7/day FALSE); `tripIds`/`betaTripIds` ↔ `salary_trips.kind`. | Documented explicitly in compatibility criteria §18. |
| F11 | M | JWT **signing-key lifecycle** was unspecified (PII keys were covered, signing keys were not); rate-limit storage was unspecified for multi-instance deployment. | Require `JWT_SIGNING_KEY` (+ `kid`, rotation), RS256 preferred; define rate-limit store per target topology. New decisions **D26/D27**. See §3.4, §17. |
| F12 | M | `payment_webhook_events.payload LONGTEXT` stores full webhook JSON (may contain PII). | Store minimized/redacted payload + hash; encrypt if retained; never log payloads. See §4.2, §8.7. |
| F13 | L | `auth_events.ip`/`user_agent` were listed non-null but anonymous events need NULL. | Both made `VARCHAR(45)/VARCHAR(255) NULL`. See §8.1. |
| F14 | L | Unit mixing: payment tables in **paise**; `subscriptions.subtotal/total/discount` in **rupees**. | Document conversion at the boundary; keep paise only inside the payment layer. See §8.7, §18. |
| F15 | M | `capital_shareholders.amount_paid` and optional `capital_payments` can diverge (double source of truth). | Pick one authority: cached `amount_paid = SUM(payments)` maintained transactionally, **or** disable payments and keep `amount_paid`. Decision **D25**. See §8.5. |
| F16 | M | Developer restrictions must mirror the current UI exactly, not only "revenue/PII". | Encode: boats read-only, revenue/referrals/subscriptions/team restricted, audit redacted, coupon editing time-boxed by `developer_grants`, system-health view. See §3.6, §17. |
| F17 | M | `subscriptions.mode ENUM('sandbox')` must not be altered in place. | Do not modify the enum; use the new `payment_provider ENUM('sandbox','razorpay')` column. See §8.8 (already the approach — reaffirmed). |
| F18 | L | `transfers`, `crew_members`, `vessel_documents`, `equipment_purchases` lack `updated_at`, so status/PII changes are untracked. | Add `updated_at` (prioritized for `transfers` and `crew_members`) — decision **D18**. See §8.11. |

---

## 0. Decisions already recorded

| # | Decision | Status |
|---|----------|--------|
| 1 | Schema spec before migration | ACTIVE |
| 2 | Relational roles/permissions tables | ACTIVE |
| 3 | Phone OTP, provider-agnostic + `TestOtpSender` now | ACTIVE |
| 4 | Staff = email+password **and** phone OTP | ACTIVE |
| 5 | Attachments = backend storage abstraction (local/S3), secured APIs | ACTIVE |
| 6 | PII = app-level AES-256-GCM, env keys, versioned | ACTIVE |
| 7 | DB alterations DRAFT only | ACTIVE |
| 8 | localStorage migration deferred | ACTIVE |
| 9 | Supabase dormant (optional future backup) | ACTIVE |

---

## 1. Verified project baseline

### 1.1 Backend (actual state)
- `backend/pom.xml`: Spring Boot **3.3.5**, Java **17**, `spring-boot-starter-{web,data-jpa,security,validation,actuator,test}`,
  `mariadb-java-client`, `flyway-core` + `flyway-mysql`. **No JWT, Lombok, MapStruct, OpenAPI, S3, Razorpay, or mail/SMS deps.**
- `application.yml`: MariaDB `kanakku_db`, `ddl-auto=none`, `sql.init.mode=never`, Flyway enabled
  (`classpath:db/migration`, `baseline-on-migrate=true`, `baseline-version=0`, `validate-on-migrate=true`), port 8080.
- `SecurityConfig`: `/api/health` permitAll, `anyRequest().denyAll()`, STATELESS, CSRF off, `httpBasic` on.
- Java tree: only `KanakuErpBackendApplication`, `config/SecurityConfig`, `health/{HealthController,DatabaseHealthService,HealthResponse}`.
  **No entities, repositories, services, DTOs, or business controllers yet.**

### 1.2 Frontend (actual state)
- Next.js **16.4.5**, React **19.3.1**, Payload **4.0.0-beta.3**, Tailwind v4; client-only SPA (`/`, `/staff/*`).
- Data is **100% localStorage**; `src/app/lib/db.ts` contains a **Supabase OTP/data path** but
  `src/app/lib/supabase.ts` has `SUPABASE_ANON_KEY = "YOUR_ANON_KEY_HERE"` → `isConfigured === false`, so the
  Supabase path is effectively dead; the demo path is used.
- **No** Razorpay/Stripe/PayPal, SMTP/mailer, Twilio/MSG91/Fast2SMS code anywhere (grep-verified).

### 1.3 Verified auth behavior (to preserve/replace deliberately)
| Flow | Current behavior | File |
|------|------------------|------|
| Owner OTP (demo) | phone `6383479548`, OTP `000123`, userId `demo-phone-6383479548` | `Onboarding.tsx:111-149` |
| Resend cooldown | 30 s | `Onboarding.tsx:128-134` |
| OTP UI | 6 digits, auto-advance | `Onboarding.tsx:74,89-96` |
| Staff demo | email only: `admin@kanaku.com`→`owner`, `developer@kanaku.com`→`developer`; **no password/OTP** | `admin.ts:2-10`, `Onboarding.tsx:100-110`, `AdminPanel.tsx:39,109` |
| Session | `kanaku_session = { access_token, refresh_token, user_id }` | `db.ts:6-18` |
| Supabase | unconfigured placeholder | `supabase.ts:3-13` |

### 1.4 Verified localStorage keys (must be preserved; never cleared)
`kanaku_session`; `kanaku_language`; `kanaku_active_workspace_v1`; `kanaku_workspace_v1:{user}:{vessel}`;
`kanaku_workspace_v1:{user}:recovery-{uuid}`; `kanaku_user_workspace_v1:{user}`;
`kanaku_payroll_v2:{user}:{vessel}` (`{crew,salaries,transfers,audit,payDate}`); `kanaku_payroll_v1:{user}:{vessel}` (legacy);
`kanaku_documents_v1:{user}:{vessel}`; `kanaku_subscription_v1:{owner}` (`{referralCode,receipts}`);
`kanaku_subscription_demo_offers_v1`; `kanaku_admin_audit_v1`; `kanaku_demo_developer_coupon_grant_v1`.

### 1.5 Verified domain data shapes (source of truth)
- `Vessel{id,name,displayName,category BOAT|VALLAM,regNumber,photo?}`
- `Trip{id,vesselId,tripNumber,startDate,endDate,days,workers,crewMembers?,diesel*,kerosine*,petrol*,ice*,rationTitle,rationItems[],manpowerAgent*,fishSoldAmount,harbourCommissionPct,harbourCommissionType?,harbourPaid,travelExpenditure,miscExpenses,ownerPct,workerPct,owners,vallam_*,fuelCost,iceCost,rationTotal,commissionAmount,netAfterDeductions,ownerShare,workersShare,perWorkerShare,perOwnerShare}`
- `VesselDocument{id,type licence|insurance|permit|other,label,docNumber,expiryDate,notify30/15/7/day}` (no file field; upload button unwired)
- `EquipmentPurchase{id,name,cost,date,frequency once|monthly|yearly,category}`
- `Crew{id,name,role,holder,bank,last4,ifsc,upi,verified}` (only `last4`, no full account number)
- `Salary{id,crewId,month,mode share|monthly|daily|hybrid,rate,days,percentage,tripIds[],extra,bonus,advance,deduction,demoTrip,salaryMultiplier?,betaAmount?,betaMultiplier?,betaMode?,betaTripIds?,frozen? (number),frozenBasic?,frozenTrip?,frozenSalaryTopUp?,frozenBeta?,frozenBetaDays?}`
- `Transfer{id,crewId,name,boat,month,date,method Bank|UPI,destination,amount,status Processing|Success|Failed|Pending,allocations[],outcome,breakdown[]}`
- `FishingNet{id,netType,customName,season,quantity,lengthMeters,purchaseDate,cost,condition Good|Fair|Poor|Replaced,notes}`
- `MachineRecord{id,name,model,installedDate,lastServiceDate,nextServiceDate,lastOilChangeDate,nextOilChangeDue,notes,history[]{date,type,notes,cost}}` (engine/generator/battery)
- `CapitalPurchase{id,name,totalCost,date,category Net|Engine|Gear|Maintenance|Other,notes,shareholders[]{id,name,shareAmount,amountPaid,paidDate}}`
- `Discount{code,kind percent|fixed,value,active?,expiresAt?,usageLimit?,referralOwner?}`; default `KANAKU10` 10%
- `SubscriptionReceipt{id,vesselId,vesselName,createdAt,startsAt,expiresAt,subtotal,discount,total,code?,mode "sandbox"}`; `ANNUAL_BOAT_PRICE=15000`
- `AuditEntry{id,at,role owner|developer,action,detail}`; StaffRole `owner|developer`; grant `kanaku_demo_developer_coupon_grant_v1` = epoch ms.

### 1.6 V1 tables (applied; immutable) — 0 rows each
`users, staff_members, developer_grants, vessels, crew_members, trips, trip_crew, ration_items,
equipment_purchases, vessel_documents, salaries, salary_trips, transfers, transfer_allocations,
transfer_breakdown, payroll_audit, subscription_accounts, discounts, subscriptions, discount_redemptions,
admin_audit, app_settings` (+ `flyway_schema_history`). All InnoDB / `utf8mb4_unicode_ci`, 29 FKs.

---

## 2. Conventions & constraints

- InnoDB, `utf8mb4` / `utf8mb4_unicode_ci`; `BIGINT UNSIGNED` IDs; `DATETIME(3)` UTC; `DATE` calendar.
- Money `DECIMAL(14,2)`; per-unit `DECIMAL(14,4)`; percentages `DECIMAL(7,4)`; Razorpay amounts in **paise**
  (`BIGINT UNSIGNED`).
- API **serializes all IDs as strings** (JS/Flutter safe); money as JSON number with 2 dp; dates ISO-8601 UTC.
- Default `ON DELETE RESTRICT` (V1 convention). Documented deviations:
  - `refresh_tokens`, `password_reset_tokens` → `CASCADE` (no orphan tokens).
  - `auth_events` → `SET NULL` (audit survives account deletion).
  - `attachments` owner FKs → `CASCADE` (metadata) + storage-cleanup job.
- Partial uniqueness via indexed `STORED` generated columns (MariaDB has no partial indexes).
- All schema changes only via Flyway `V2+`; `V1` untouched; `ddl-auto=none` unchanged.

---

## 3. Authentication, recovery & RBAC flow

### 3.1 Owner (app user) — phone OTP only
- `users.phone` unique (E.164, normalized, `+91XXXXXXXXXX`); `users.email` becomes nullable (phone-only accounts).
- `POST /api/v1/auth/otp/request {phone, purpose}` → rate-limit (per phone + IP), generate 6-digit OTP,
  store HMAC-SHA256(otp, per-row salt + env pepper) in `otp_challenges` (`realm="user"`), send via `SmsOtpSender`.
- `POST /api/v1/auth/otp/verify {challengeId, otp}` → constant-time compare, attempt cap, expiry; find-or-create
  `users` by phone; issue access+refresh (`typ="user"`). Consume challenge.
- Owners have **no password**; `users.password_hash` stays NULL.

### 3.2 Staff — email+password AND phone OTP
- `POST /auth/staff/login {email, password}` → BCrypt verify (`staff_members.password_hash`, exists),
  `active=true`; issue tokens `typ="staff"`.
- `POST /auth/staff/otp/request {phone}` + `/verify` → `realm="staff"`, requires existing `staff_members.phone`;
  **never** creates an owner account.
- Staff lockout: optional `failed_login_attempts`, `locked_until` (decision D12).

### 3.3 OTP controls
| Control | Default | Notes |
|---------|---------|-------|
| OTP length | 6 digits | matches current UI |
| TTL | 5 min | configurable |
| Resend cooldown | 30 s | matches current UI; server-enforced |
| Max verify attempts | 5 | then challenge invalid |
| Request rate limit | per phone + per IP | e.g. 5/10 min per phone |
| Cleanup | purge consumed/expired after retention | scheduled job; index on `expires_at` |
| Test sender | `@Profile({"dev","test"})` only | prod startup guard + unit test; no logs |

**`TestOtpSender` must fail in prod:** annotated dev/test-only; `OtpSenderConfiguration` throws on
`spring.profiles.active=prod` when `app.otp.provider=test` or no real provider is configured.

### 3.4 Tokens
- Access: JWT ~15 min; claims `sub` (string id), `typ` (`user`|`staff`), `roles`, `perms`; `RS256` preferred.
- Refresh: 256-bit random opaque; store **SHA-256 hex** in `refresh_tokens.token_hash`; `family_id` rotation;
  default 30 d; reuse of a rotated/revoked token revokes the family and logs `TOKEN_REUSE_DETECTED`.
- Logout revokes family. Revoked rows retained until expiry, then purged.
- **Never logged / never plaintext:** OTPs, tokens, passwords, keys; auth DTOs have no sensitive `toString`;
  request-body logging disabled for `/api/v1/auth/**`.

### 3.5 Password reset & recovery
- Staff: `password_reset_tokens` (single-use, hashed, expiring). Delivery channel is a decision (email vs
  staff phone OTP) — **D5**.
- Owner: recovery = phone OTP login (no password). No separate reset token needed.

### 3.6 RBAC & isolation
- Tables: `roles`, `permissions`, `role_permissions`, `user_roles`, `staff_roles`.
- Roles: `OWNER`, `ADMIN`, `STAFF`, `DEVELOPER`. Permissions catalog (initial):
  `vessel.read/write, trip.read/write, crew.read/write, payroll.read/write, transfer.execute,
  document.read/write, maintenance.read/write, net.read/write, capital.read/write, ledger.read/write,
  subscription.read/manage, coupon.manage, referral.read, staff.manage, audit.read, developer.tools,
  report.export, settings.manage, attachment.read/write`.
- Mapping: `users`→`OWNER`; `staff_members`→`ADMIN|STAFF|DEVELOPER`. Legacy enum retained; authority =
  join tables.
- **Re-grant safe:** `active_grant TINYINT GENERATED ALWAYS AS (CASE WHEN revoked_at IS NULL THEN 1 ELSE NULL END) STORED`;
  `UNIQUE(owner_id, role_id, active_grant)` → one active grant, unlimited revoked history, re-grant allowed.
- Owner isolation: every owner query filtered by `vessels.owner_user_id = token.sub`.
- Developer restrictions: `developer.tools` (coupon edit) requires active `developer_grants`; revenue/PII
  restricted unless granted (mirrors current `adminReports`/`boatAccounts` behavior).
- Staff visibility scope (all boats vs assigned) = **D9 NEEDS USER DECISION**.

---

## 4. Razorpay payment architecture (new; absent today)

> Today the app is sandbox-only (`subscriptions.mode ENUM('sandbox')`, `ANNUAL_BOAT_PRICE=15000`), and there is
> no payment provider. Razorpay integration is REQUIRED for production billing.

### 4.1 Flow
1. `POST /api/v1/billing/orders` (auth owner) `{vesselId, planCode, couponCode?}` + `Idempotency-Key` header.
   - Server validates plan/coupon (eligibility, expiry, usage limits), computes amount (paise), creates a
     Razorpay Order server-side with `RAZORPAY_KEY_SECRET`, stores `payment_orders`.
2. Client opens Razorpay Checkout with returned `provider_order_id` + public `RAZORPAY_KEY_ID`.
3. `POST /api/v1/billing/verify` `{orderId, paymentId, signature}` → verify HMAC signature server-side; **never**
   trust client success.
4. Webhook `POST /api/v1/billing/webhook` → verify `X-Razorpay-Signature` with `RAZORPAY_WEBHOOK_SECRET`;
   idempotent via `payment_webhook_events.provider_event_id` unique.
5. Activation only after verified payment: create/activate `subscriptions` (`status=active`, `starts_at`,
   `expires_at = start + duration_months`), record `subscription_payments`, record `discount_redemptions`
   atomically.
6. Renewal: new order → new period (model = **D6 NEEDS USER DECISION**: new row vs extend). Expiry handled by a
   scheduled job. Auto-charge requires Razorpay Subscriptions/mandates = **D7 NEEDS USER DECISION**.
7. Refunds: server-side Razorpay refund API + `refunds` row; refund feature availability = **D8**.

### 4.2 Security
- Secrets server-only: `RAZORPAY_KEY_ID` (public), `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`.
- Verify signature and webhook signature; reject amount/currency mismatch; never log secrets or full payloads.
- Idempotent orders/mutations via `Idempotency-Key`; webhooks idempotent via unique event id.
- Amounts in paise; no floats.

---

## 5. SMS provider abstraction
```java
public interface SmsOtpSender { void send(String e164Phone, String code, Purpose purpose); }
```
- Impls: `TestOtpSender` (dev/test only), and later `Msg91Sender` / `TwilioSender` / `Fast2SmsSender`.
- Selected by `app.otp.provider` (env); real credentials via env only; prod fails fast without a real provider.
- No OTP logging; rate limits/server-side cooldown enforced.

---

## 6. Storage abstraction & attachments
- `StorageService { store(InputStream,size,mime,keyHint)->storageKey; load(key)->InputStream; delete(key); exists(key); }`
- `LocalFilesystemStorage` (dev, `STORAGE_LOCAL_DIR`), `S3ObjectStorage` (prod; bucket/region/endpoint/keys via env).
- `app.storage.provider` (`local|s3`); prod requires `s3`.
- MariaDB stores metadata + key only; **all uploads/downloads via secured APIs**; no Payload media, no public URLs.
- Random server-generated keys (`{entity}/{yyyy}/{mm}/{uuid}`), no user paths (traversal-safe), no PII in keys.
- Upload: max size (default 15 MB), MIME allowlist (pdf/jpeg/png/webp), content sniffing, SHA-256 checksum.
- Download: authorization + owner scoping, streamed, `Content-Disposition: attachment`, `nosniff`.
- Deletion: `attachments` cascade + `storage_cleanup_jobs` retry queue (best-effort delete + retries).

---

## 7. PII encryption (application-level AES-256-GCM)
- Encrypt: `crew_members.ifsc`, `crew_members.upi`, `crew_members.last4`, `transfers.destination`.
- Not encrypted: `crew_members.bank` (bank name), `crew_members.holder` (name), phone (needed for OTP/unique),
  ordinary fields. (Full account-number storage = **D2**.)
- Cipher: 12-byte nonce + ciphertext + 16-byte tag; stored as `enc:v{n}:{base64url(...)}`; AAD binds
  `table.column:vN` against cross-field substitution.
- Keys: `PII_ACTIVE_KEY_VERSION`, `PII_KEY_V1..Vn` (base64 32-byte) from env/secret manager; never hardcoded,
  never in DB, never logged. Wrong length fails startup.
- Rotation: add new key version → bump active → new writes use new → old ciphertext decrypts by embedded
  version → background re-encrypt → retire old key only after verification.
- Column sizes (base64 of 12+len+16 + prefix), all `VARCHAR(1024) NULL`: IFSC/UPI/destination; `last4` →
  `VARCHAR(255) NULL`. Ciphertext columns are **never indexed**.
- Encrypted fields are not plaintext-searchable; API returns decrypted, role-masked values.

---

## 8. Database design

> Column lists, not executable DDL. IDs `BIGINT UNSIGNED AUTO_INCREMENT` unless stated.
> Labels: **[R]** required, **[O]** optional/deferrable, **[D]** needs user decision.

### 8.1 New tables — Auth/RBAC
**roles [R]** — `id`; `code VARCHAR(32)` UQ; `name`; `description`; `is_system BOOLEAN`; `created_at`.
**permissions [R]** — `id`; `code VARCHAR(64)` UQ; `description`; `created_at`.
**role_permissions [R]** — `role_id` FK→roles CASCADE; `permission_id` FK→permissions CASCADE; PK(role_id,permission_id); IDX(permission_id).
**user_roles [R]** — `id`; `user_id` FK→users RESTRICT; `role_id` FK→roles RESTRICT; `granted_by_staff_id` FK→staff_members RESTRICT NULL; `granted_at`; `revoked_at NULL`; `active_grant` STORED generated; UQ(user_id,role_id,active_grant); IDX(role_id).
**staff_roles [R]** — `id`; `staff_id` FK→staff_members RESTRICT; `role_id` FK→roles RESTRICT; `granted_by_staff_id` FK→staff_members RESTRICT NULL; `granted_at`; `revoked_at NULL`; `active_grant` STORED generated; UQ(staff_id,role_id,active_grant); IDX(role_id).
**otp_challenges [R]** — `id`; `phone_e164 VARCHAR(20)`; `realm ENUM('user','staff')`; `purpose ENUM('login','register','reset')`; `otp_hash CHAR(64)`; `otp_salt CHAR(32)`; `attempts INT DEFAULT 0`; `max_attempts INT DEFAULT 5`; `expires_at`; `consumed_at NULL`; `ip VARCHAR(45)`; `user_agent VARCHAR(255)`; `created_at`; IDX(phone_e164,realm); IDX(expires_at).
**refresh_tokens [R]** — `id`; `user_id` FK→users CASCADE NULL; `staff_id` FK→staff_members CASCADE NULL; `token_hash CHAR(64)` UQ; `family_id CHAR(36)`; `issued_at`; `expires_at`; `revoked_at NULL`; `replaced_by_id` FK→refresh_tokens SET NULL NULL; `reuse_detected_at NULL` [O]; `ip`; `user_agent`; `created_at`; CHECK exactly one of user_id/staff_id; IDX(family_id), IDX(expires_at), IDX(user_id), IDX(staff_id).
**password_reset_tokens [R]** — `id`; `user_id` FK→users CASCADE NULL; `staff_id` FK→staff_members CASCADE NULL; `token_hash CHAR(64)` UQ; `expires_at`; `used_at NULL`; `created_at`; CHECK exactly one; IDX(expires_at).
**auth_events [R]** — `id`; `user_id` FK→users SET NULL NULL; `staff_id` FK→staff_members SET NULL NULL; `realm ENUM('user','staff') NULL`; `phone_e164 VARCHAR(20) NULL`; `event VARCHAR(64)`; `ip VARCHAR(45) NULL`; `user_agent VARCHAR(255) NULL`; `at`; CHECK (user_id IS NULL OR staff_id IS NULL); IDX(event), IDX(at), IDX(user_id), IDX(staff_id). *(F13: ip/user_agent nullable for anonymous events.)*

### 8.2 New tables — Attachments
**attachments [R]** — `id`; `storage_provider ENUM('local','s3')`; `storage_key VARCHAR(512)`; `original_name VARCHAR(255)`; `mime_type VARCHAR(128)`; `size_bytes BIGINT UNSIGNED`; `checksum_sha256 CHAR(64)`; `vessel_id` FK→vessels CASCADE NULL; `transaction_id` FK→transactions CASCADE NULL; `maintenance_record_id` FK→maintenance_records CASCADE NULL; `vessel_document_id` FK→vessel_documents CASCADE NULL; `capital_purchase_id` FK→capital_purchases CASCADE NULL; `uploaded_by_user_id` FK→users SET NULL NULL; `uploaded_by_staff_id` FK→staff_members SET NULL NULL; `created_at`; UQ(storage_provider,storage_key); CHECK exactly one of (vessel_id, transaction_id, maintenance_record_id, vessel_document_id, capital_purchase_id); IDX each owner + uploader. *(F1: `vessel_id` added so vessel photos have a target; `vessels.photo_media_id`/`vessel_documents.document_media_id` are legacy NULL placeholders — never dropped. F3: deletion is application-managed via `storage_cleanup_jobs`, not DB cascade alone.)*
**storage_cleanup_jobs [R for prod / O]** — `id`; `attachment_id` FK→attachments SET NULL NULL; `storage_provider`; `storage_key`; `attempts INT DEFAULT 0`; `next_attempt_at`; `status ENUM('pending','done','failed')`; `last_error`; `created_at`; `updated_at`; IDX(status,next_attempt_at).

### 8.3 New tables — Maintenance
**machine_assets [R]** — `id`; `vessel_id` FK→vessels RESTRICT; `category ENUM('engine','generator','battery')`; `name`; `model`; `installed_at DATE`; `last_service_at DATE`; `next_service_at DATE`; `last_oil_change_at DATE`; `next_oil_change_at DATE`; `notes TEXT`; `created_at`; `updated_at`; IDX(vessel_id), IDX(category).
**maintenance_records [R]** — `id`; `asset_id` FK→machine_assets RESTRICT; `service_at DATE`; `type VARCHAR(64)`; `notes TEXT`; `cost DECIMAL(14,2)`; `created_at`; IDX(asset_id), IDX(service_at).

### 8.4 New tables — Nets
**fishing_nets [R]** — `id`; `vessel_id` FK→vessels RESTRICT; `net_type VARCHAR(128)`; `custom_name VARCHAR(128) NULL`; `season VARCHAR(64)`; `quantity INT`; `length_m DECIMAL(14,4)`; `purchase_at DATE`; `cost DECIMAL(14,2)`; `condition ENUM('good','fair','poor','replaced')`; `notes TEXT`; `created_at`; `updated_at`; IDX(vessel_id).

### 8.5 New tables — Capital
**capital_purchases [R]** — `id`; `vessel_id` FK→vessels RESTRICT; `name`; `category VARCHAR(64)`; `total_cost DECIMAL(14,2)`; `purchase_at DATE`; `notes TEXT`; `created_at`; `updated_at`; IDX(vessel_id).
**capital_shareholders [R]** — `id`; `capital_purchase_id` FK→capital_purchases RESTRICT; `name`; `share_amount DECIMAL(14,2)`; `amount_paid DECIMAL(14,2)`; `paid_at DATE NULL`; `created_at`; IDX(capital_purchase_id).
**capital_payments [O]** — `id`; `capital_purchase_id` FK→capital_purchases RESTRICT; `shareholder_id` FK→capital_shareholders RESTRICT NULL; `amount DECIMAL(14,2)`; `paid_at DATE`; `method`; `notes`; `created_at`; IDX both.

### 8.6 New tables — Ledger
**transaction_categories [R]** — `id`; `scope ENUM('income','expense')`; `name`; `is_system BOOLEAN`; `active BOOLEAN`; `created_at`; UQ(scope,name).
**transactions [R]** — `id`; `vessel_id` FK→vessels RESTRICT; `trip_id` FK→trips RESTRICT NULL; `type ENUM('income','expense')`; `category_id` FK→transaction_categories RESTRICT NULL; `amount DECIMAL(14,2)`; `txn_date DATE`; `payment_method VARCHAR(32)`; `description`; `reference`; `legacy_uuid VARCHAR(64) NULL` UQ; `created_at`; `updated_at`; IDX(vessel_id), IDX(trip_id), IDX(category_id), IDX(txn_date).

### 8.7 New tables — Subscription & Razorpay
**subscription_plans [R]** — `id`; `code VARCHAR(64)` UQ; `name`; `price DECIMAL(14,2)`; `duration_months INT`; `active`; `created_at`; `updated_at`. (Seed price = existing ₹15,000/yr; **D11** confirm catalog.)
**payment_orders [R]** — `id`; `owner_user_id` FK→users RESTRICT; `vessel_id` FK→vessels RESTRICT; `plan_id` FK→subscription_plans RESTRICT; `subscription_id` FK→subscriptions SET NULL NULL; `provider ENUM('razorpay')`; `provider_order_id VARCHAR(64)` UQ; `idempotency_key VARCHAR(64)` UQ NULL; `amount_paise BIGINT UNSIGNED`; `currency CHAR(3) DEFAULT 'INR'`; `status ENUM('created','attempted','paid','failed','cancelled','expired')`; `coupon_code VARCHAR(64) NULL`; `discount_paise BIGINT UNSIGNED DEFAULT 0`; `notes TEXT`; `created_at`; `updated_at`; IDX(owner_user_id), IDX(status).
**payments [R]** — `id`; `order_id` FK→payment_orders RESTRICT; `owner_user_id` FK→users RESTRICT; `provider_payment_id VARCHAR(64)` UQ; `amount_paise BIGINT UNSIGNED`; `currency CHAR(3)`; `status ENUM('created','authorized','captured','failed','refunded','partially_refunded')`; `method VARCHAR(32)`; `captured BOOLEAN`; `signature_verified BOOLEAN`; `created_at`; `updated_at`; IDX(order_id), IDX(status).
**refunds [O / D8]** — `id`; `payment_id` FK→payments RESTRICT; `provider_refund_id VARCHAR(64)` UQ; `amount_paise BIGINT UNSIGNED`; `status ENUM('pending','processed','failed')`; `reason`; `created_at`; `updated_at`.
**payment_webhook_events [R]** — `id`; `provider ENUM('razorpay')`; `provider_event_id VARCHAR(64)` UQ; `event_type VARCHAR(64)`; `payload_hash CHAR(64)`; `payload LONGTEXT NULL`; `status ENUM('received','processed','failed','ignored')`; `attempts INT DEFAULT 0`; `last_error`; `received_at`; `processed_at NULL`; IDX(status), IDX(event_type).
**subscription_payments [R]** — `id`; `subscription_id` FK→subscriptions RESTRICT; `payment_id` FK→payments RESTRICT; `plan_id` FK→subscription_plans RESTRICT; `period_start`; `period_end`; `amount_paise BIGINT UNSIGNED`; `status`; `created_at`; IDX(subscription_id), IDX(payment_id).

### 8.8 DRAFT alterations to existing tables (NOT APPROVED)
| Table | Change | Label | Reason |
|-------|--------|-------|--------|
| `users` | `email` → NULL allowed | [R] | phone-only owners |
| `users` | add `UNIQUE(phone)` | [R] | OTP identity |
| `staff_members` | `role` → NULL allowed | [R] | authority → `staff_roles` |
| `staff_members` | add `phone VARCHAR(32) NULL` + `UNIQUE(phone)` | [R] | staff OTP |
| `salaries` | add `frozen_net DECIMAL(14,2) NULL` | [R] | fix `frozen` boolean vs frontend number |
| `admin_audit` | `role` → `VARCHAR(32) NULL` (or add `role_code`) | [R] | ADMIN/STAFF roles |
| `subscriptions` | add `plan_id` FK NULL, `status ENUM('pending','active','expired','cancelled','failed') DEFAULT 'pending'` | [R] | lifecycle |
| `subscriptions` | add `cancelled_at`, `renewed_from_id` self-FK NULL | [O/D6] | renewal model |
| `crew_members` | `ifsc`,`upi` → `VARCHAR(1024)`; `last4` → `VARCHAR(255)` | [R] | AES-GCM ciphertext |
| `transfers` | `destination` → `VARCHAR(1024)` | [R] | AES-GCM ciphertext |
| `discount_redemptions` | add `UNIQUE(discount_id, subscription_id)` | [R] | no double redemption |
| `discounts` | add `usage_limit_per_user INT NULL` | [O/D10] | per-owner limits |
| `subscriptions` | (legacy `mode ENUM('sandbox')` kept) + add `payment_provider ENUM('sandbox','razorpay') DEFAULT 'sandbox'` | [R] | live billing w/o altering enum |
| `crew_members`,`equipment_purchases`,`vessel_documents`,`transfers` | add `updated_at` | [O] | optimistic locking |
| `staff_members` | add `failed_login_attempts INT DEFAULT 0`, `locked_until DATETIME NULL` | [O/D12] | staff lockout |

**No column dropped or renamed; no V1 seed data modified.**

### 8.9 Seeds (idempotent, after approval)
Roles (OWNER/ADMIN/STAFF/DEVELOPER), permission catalog, role→permission mapping, default `KANAKU10`
coupon, default annual plan (₹15,000/yr pending **D11**), and staff-role backfill from V1 enum
(`owner`→ADMIN? see **D13**; `developer`→DEVELOPER).

### 8.10 MariaDB 10.4 compatibility notes
- Generated columns (incl. indexed `STORED`) and enforced `CHECK` are supported in 10.4.
- `DATETIME(3)`, `CURRENT_TIMESTAMP(3)`, `ON DELETE CASCADE/SET NULL`, self-referential FKs supported.
- Multiple `NULL`s allowed in UNIQUE (used for nullable `phone`, `active_grant`).
- InnoDB index key limit 3072 bytes (DYNAMIC): never index ciphertext or large text; `VARCHAR(512)`/`CHAR(64)`
  indexes are safe. `VARCHAR(1024)` ciphertext remains unindexed.
- `JSON` is a `LONGTEXT` alias; store webhook `payload` as `LONGTEXT`, validate in app, do not index.
- No native AES-GCM in MariaDB 10.4 → encryption is **Java** `AES/GCM/NoPadding` only.
- API must stringify `BIGINT UNSIGNED` IDs.

### 8.11 Rev.4 schema corrections (additive; not executed)
- **F4 — import keys:** add `legacy_uuid VARCHAR(64) NULL UNIQUE` to `machine_assets`, `maintenance_records`,
  `fishing_nets`, `capital_purchases`, `capital_shareholders`, `capital_payments`. (`transactions` already has it.)
  Empirically every V1 entity table has `legacy_uuid`; these new tables must match for idempotent localStorage import.
- **F5 — referral authority:** `subscription_accounts.referral_code` is authoritative (one row per owner;
  it mirrors `kanaku_subscription_v1:{owner}.referralCode`). `users.referral_code` is a legacy/optional mirror.
  Referral `discounts` rows remain keyed by `referral_owner_user_id`. Do not auto-generate a second code per owner.
- **F7/F18 — payroll safety:** `transfers` adds `updated_at DATETIME(3)`; `POST /transfers` requires an
  `Idempotency-Key`; the service + DB must guarantee `SUM(transfer_allocations.amount) ≤ transfers.amount` and
  `remaining(salary) ≥ 0` before insert. Optional UQ `salaries(crew_member_id, month)` prevents duplicate
  monthly salary rows.
- **F8 — ledger scope:** `transactions` is owner-entered income/expense only. Payroll `transfers` are settlement
  records and are **not** auto-posted. If integration is later desired, add an explicit `source`/`transfer_id`
  link rather than duplicating amounts.
- **F15 — capital authority:** choose one source of truth (decision **D25**): either
  `capital_shareholders.amount_paid` is a cached value maintained transactionally as `SUM(capital_payments.amount)`,
  or `capital_payments` is omitted and `amount_paid` is authoritative. Never let both drift.
- **F14 — money units:** payment layer (`payment_orders`,`payments`,`subscription_payments`,`refunds`) uses
  **paise** (`BIGINT UNSIGNED`); `subscriptions.subtotal/discount/total` and `subscription_plans.price` use
  **rupees** (`DECIMAL(14,2)`). Convert exactly once at the service boundary.
- **F1/F12 — attachments/payments:** `attachments.vessel_id` added with one-owner CHECK; webhook payloads are
  minimized/redacted (hash retained), encrypted-at-rest if stored, and never logged.

---

## 9. Corrected ER diagram

```mermaid
erDiagram
    users ||--o{ user_roles : has
    staff_members ||--o{ staff_roles : has
    roles ||--o{ user_roles : assigned
    roles ||--o{ staff_roles : assigned
    roles ||--o{ role_permissions : grants
    permissions ||--o{ role_permissions : in
    users ||--o{ refresh_tokens : owns
    staff_members ||--o{ refresh_tokens : owns
    users ||--o{ password_reset_tokens : owns
    staff_members ||--o{ password_reset_tokens : owns
    users ||--o{ auth_events : actor
    staff_members ||--o{ auth_events : actor
    users ||--o{ vessels : owns
    users ||--o{ payment_orders : places
    users ||--o{ payments : pays
    vessels ||--o{ trips : has
    vessels ||--o{ crew_members : employs
    vessels ||--o{ equipment_purchases : has
    vessels ||--o{ vessel_documents : has
    vessels ||--o{ machine_assets : has
    vessels ||--o{ fishing_nets : has
    vessels ||--o{ capital_purchases : has
    vessels ||--o{ transactions : records
    vessels ||--o{ payment_orders : for
    machine_assets ||--o{ maintenance_records : serviced_by
    trips ||--o{ ration_items : contains
    trips ||--o{ trip_crew : attended
    crew_members ||--o{ trip_crew : attends
    crew_members ||--o{ salaries : earns
    salaries ||--o{ salary_trips : refs
    trips ||--o{ salary_trips : refs
    transfers ||--o{ transfer_allocations : allocates
    salaries ||--o{ transfer_allocations : settled
    transfers ||--o{ transfer_breakdown : breaks
    capital_purchases ||--o{ capital_shareholders : split
    capital_purchases ||--o{ capital_payments : paid
    capital_shareholders ||--o{ capital_payments : covers
    subscription_plans ||--o{ subscriptions : plan
    users ||--o{ subscriptions : buys
    payment_orders ||--o{ payments : settles
    payments ||--o{ refunds : refunded
    subscriptions ||--o{ subscription_payments : history
    payments ||--o{ subscription_payments : funds
    transactions ||--o{ attachments : has
    maintenance_records ||--o{ attachments : has
    vessel_documents ||--o{ attachments : has
    capital_purchases ||--o{ attachments : has
    payment_orders ||--o{ payment_webhook_events : notified
```

### 9.1 Rev.4 ERD addenda
```mermaid
erDiagram
    vessels ||--o{ attachments : photo_or_media
    users ||--o{ subscription_accounts : referral
    staff_members ||--o{ developer_grants : time_boxed
    staff_members ||--o{ developer_grants : granted_to
```
- `attachments.vessel_id` closes the dangling `vessels.photo_media_id` / `vessel_documents.document_media_id`
  gap (those legacy columns stay NULL).
- `subscription_accounts` (already in V1) is the authoritative referral-code store; `developer_grants` (already
  in V1) remains the time-boxed coupon grant used alongside the `DEVELOPER` RBAC role.

---

## 10. API contract (web now, Flutter later)

- Base `/api/v1`; `/api/health` unchanged. JSON envelope:
  `{ success, data, meta?:{page,size,total,sort}, error?:{code,message,fields?} }`.
- Errors: `VALIDATION_FAILED`(400), `UNAUTHORIZED`(401), `FORBIDDEN`(403), `NOT_FOUND`(404), `CONFLICT`(409),
  `PAYLOAD_TOO_LARGE`(413), `UNSUPPORTED_MEDIA_TYPE`(415), `RATE_LIMITED`(429), `INTERNAL`(500). No stack traces.
- IDs as **strings**; money as number (2 dp) for display, paise for payment APIs; dates ISO-8601.
- Auth: `Authorization: Bearer <access>`; refresh rotation; no cookies (Flutter-friendly).
- Mutations accept `Idempotency-Key`; pagination `?page&size&sort`; stable error codes; OpenAPI published.
- Endpoints: `auth/*`, `me`, `vessels`, `trips`, `crew`, `salaries`, `transfers`, `documents`,
  `attachments` (multipart upload, streamed download), `maintenance`, `nets`, `capital`, `ledger`,
  `subscriptions`, `billing/*` (orders/verify/webhook), `coupons`, `staff`, `audit`, `settings`.
- Web compatibility: keep `kanaku_session` shape (`access_token`,`refresh_token`,`user_id`) so the SPA can
  switch from the Supabase stub to the Spring API with minimal change.

---

## 11. Complete migration dependency order (after approval; not executed)

> **F2 correction:** alterations are grouped with the feature that needs them, not dumped into `V7`.
> Each migration is self-contained so backend work for that feature can start as soon as it is applied.
> All scripts are forward-only; `V1` is never edited (its Flyway checksum must stay identical).

**V2 — Auth & RBAC (prerequisite for all API auth)**
- New: `roles`, `permissions`, `role_permissions`, `user_roles`, `staff_roles`, `otp_challenges`,
  `refresh_tokens`, `password_reset_tokens`, `auth_events`.
- Alter: `users.email`→NULL allowed; `users` add `UNIQUE(phone)`; `staff_members.role`→NULL allowed;
  `staff_members` add `phone VARCHAR(32) NULL` + `UNIQUE(phone)`; `admin_audit.role` → `VARCHAR(32) NULL`.
- Seeds: roles (OWNER/ADMIN/STAFF/DEVELOPER), permission catalog, `role_permissions`, staff-role backfill
  (`owner`→ADMIN, `developer`→DEVELOPER — **D13**).
- Why first: owner OTP needs `users` phone uniqueness; staff OTP needs `staff_members.phone`; audit needs the
  widened role.

**V3 — PII encryption + attachments (must ship together)**
- New: `attachments` (incl. `vessel_id`, one-owner CHECK), `storage_cleanup_jobs`.
- Alter: `crew_members.ifsc`→`VARCHAR(1024)`, `upi`→`VARCHAR(1024)`, `last4`→`VARCHAR(255)`, add `updated_at`;
  `transfers.destination`→`VARCHAR(1024)`.
- Leave `vessels.photo_media_id` / `vessel_documents.document_media_id` NULL (legacy placeholders).
- Why together: ciphertext widths, encryption rollout, and storage metadata are one feature; mixing
  plaintext/ciphertext across migrations risks corrupt data.

**V4 — Payroll fix + maintenance + nets + capital**
- Alter: `salaries` add `frozen_net DECIMAL(14,2) NULL`; `transfers` add `updated_at`; optional
  `salaries` `UNIQUE(crew_member_id, month)` (**F9**).
- New: `machine_assets`, `maintenance_records`, `fishing_nets`, `capital_purchases`, `capital_shareholders`,
  `capital_payments` [O]; each new entity table carries `legacy_uuid VARCHAR(64) NULL UNIQUE` (**F4**).
- Why: `frozen_net` must exist before any payroll API reads/writes it.

**V5 — Ledger**
- New: `transaction_categories`, `transactions` (+`legacy_uuid UQ`); seed default categories.
- Scope per **D19** (manual income/expense only; no auto-post from payroll — **F8**).

**V6 — Subscription lifecycle + Razorpay**
- New: `subscription_plans`, `payment_orders`, `payments`, `refunds`[O], `payment_webhook_events`,
  `subscription_payments`.
- Alter: `subscriptions` add `plan_id` FK, `status`, `payment_provider` (+`cancelled_at`,`renewed_from_id`[O]
  per **D6**); `discount_redemptions` add `UNIQUE(discount_id, subscription_id)`; `discounts` add
  `usage_limit_per_user`[O] per **D10**.
- Seeds: default plan (₹15,000/yr — **D11**), default `KANAKU10`.
- Reconciled authority for referral codes = `subscription_accounts` (**D23**); no `subscriptions.mode` enum
  alteration (**F17**).

**V7 — Optional hardening (non-blocking; only if approved)**
- Add `updated_at` to remaining mutable tables (**D18**); staff lockout columns (`failed_login_attempts`,
  `locked_until` — **D12**); optional archive for legacy `kanaku_payroll_v1` (**D20**); any decision-dependent
  columns (`D2` full account number, `D25` capital payments authority).

**After each migration (verification; see §16):** `SHOW TABLES`; FK/index counts; `flyway_schema_history`;
`/api/health` `tableCount`; Flyway `validate`; boot app without prod secrets and hit `/api/health`; confirm the
`V1` checksum is unchanged.

> **MariaDB 10.4 DDL is non-transactional** (each DDL statement implicitly commits). A failure mid-script
> can leave partial objects. Keep each migration focused and ordered, and document a manual reverse per step;
> use `flyway repair` only after manually resolving a failed version. See §12/§19.

---

## 12. Rollback & recovery
- Forward-only Flyway; every migration has a documented manual reverse (drop **new** tables/columns only).
- Pre-migration `mysqldump` backup; never auto-drop; destructive reverse requires explicit confirmation.
- LocalStorage is the safety net: never mutated by migrations; browser data remains authoritative until an
  approved import.
- Key rotation: old PII keys retained until re-encryption verified; never delete a key early.
- Payment data: webhook/order rows are append-only audit; never hard-delete payment history.
- Storage cleanup jobs are retryable; reconciliation job compares DB rows vs storage objects.

---

## 13. Decision register

> `[R]` required, `[O]` optional, `[D]` needs user decision. "DB?" = affects schema.

| ID | Decision | Recommended default | Simple explanation | Label | DB? |
|----|----------|---------------------|--------------------|-------|-----|
| D1 | Boat visibility for staff | ADMIN = all boats; STAFF = assigned only | who staff can see | [D] | no (query scope) |
| D2 | Full bank account number | **Do not store** (keep `last4` only) | current app never stores full number | [D] | yes if added |
| D3 | Encrypt `holder` (name) | No (financial fields only) | avoid over-encrypting | [D] | no |
| D4 | Key custody | Env vars now, secret manager in prod | where keys live | [R] | no |
| D5 | Staff password-reset delivery | Staff phone OTP (reuse OTP infra) | avoids email provider | [D] | no (uses tokens) |
| D6 | Renewal model | One subscription row per paid period, `renewed_from_id` | keeps history | [D] | yes |
| D7 | Auto-renew | Manual renewal first | avoids mandates complexity | [D] | no |
| D8 | Refunds support | Support via `refunds` table | needed if refunds offered | [D] | yes |
| D9 | Staff data scope | see D1 | same as D1 | [D] | no |
| D10 | Per-user coupon limit | Global limit first; per-user optional | simpler | [O] | yes if enabled |
| D11 | Plan catalog/pricing | Single ₹15,000/yr plan (current) | confirm business price | [D] | seed |
| D12 | Staff lockout | 5 attempts → 15 min lock | brute-force defense | [O] | yes if enabled |
| D13 | Legacy staff `owner` mapping | V1 `owner`→ADMIN; `developer`→DEVELOPER | avoid clashing with boat-owner role | [D] | seed |
| D14 | Attachment limits/retention/virus scan | 15 MB; no scan v1 | operational policy | [D] | no |
| D15 | Same phone in owner + staff realms | Allow (per-realm uniqueness) | same person, two realms | [D] | no |
| D16 | OTP TTL / cooldown / attempts | 5 min / 30 s / 5 | matches current UI | [R] | no |
| D17 | Token TTLs | access 15 min, refresh 30 d | standard | [R] | no |
| D18 | `updated_at` optimistic locking | Add in V7 for mutable tables | safe concurrent edits | [O] | yes |
| D19 | Standalone ledger scope | Implement (new scope) | not present today | [D] | yes |
| D20 | Legacy `kanaku_payroll_v1` | Preserve separately (archive table) | do not merge | [D] | yes |
| D21 | Audit generalization | Widen `admin_audit.role`; add `auth_events` (done) | role enum too narrow | [R] | yes |
| D22 | Migration trigger (future) | Explicit user-invoked, dry-run first | safety | [D] | no |

### 13.1 Risk if not decided (D1–D22)

| ID | Risk if not decided |
|----|---------------------|
| D1 | Staff query scope undefined → one owner's staff can read another owner's boats (cross-tenant leak). |
| D2 | Storing full bank numbers without a decision risks over-collecting PII, or missing payout data. |
| D3 | Holder names left plaintext → privacy/compliance exposure on account-holder identities. |
| D4 | Keys hardcoded/in-repo → total PII compromise; no rotation path. |
| D5 | Staff password reset undefined → staff locked out or an insecure manual workaround. |
| D6 | Ad-hoc renewal rows → overlapping/double-charged subscriptions with no history. |
| D7 | Auto-renew without a decision risks charging customers without explicit consent. |
| D8 | No refund path → money disputes handled by manual DB edits (unauditable). |
| D9 | Same as D1 (staff data scope). |
| D10 | No per-user coupon cap → repeated abuse of a code → revenue loss. |
| D11 | Wrong plan price seeded → every invoice charges the wrong amount. |
| D12 | No lockout → online brute-force of staff passwords. |
| D13 | Wrong legacy-role mapping → privilege escalation (e.g., `owner`→OWNER). |
| D14 | Unbounded/malicious uploads → disk exhaustion, malware distribution, DoS. |
| D15 | Same phone in two realms with unclear policy → identity collisions/wrong-account login. |
| D16 | Loose OTP policy → brute-force/replay of codes. |
| D17 | Long-lived tokens → larger blast radius on theft. |
| D18 | No `updated_at` → lost-update overwrites on concurrent financial edits. |
| D19 | Unclear ledger scope → double counting or missing income/expense records. |
| D20 | Mishandling legacy `kanaku_payroll_v1` → historical payroll data loss/corruption. |
| D21 | Narrow audit role enum → ADMIN/STAFF actions cannot be recorded faithfully. |
| D22 | Ad-hoc/partial migrations → inconsistent schema and failed Flyway validation. |

### 13.2 New decisions discovered in Rev.4 (D23–D28)

| ID | Decision | Recommended default | Label | DB? | Risk if not decided |
|----|----------|---------------------|-------|-----|---------------------|
| D23 | Referral-code authority (`subscription_accounts` vs `users.referral_code`) | `subscription_accounts.referral_code` authoritative; `users.referral_code` legacy mirror | [D] | seed/backfill | Duplicate codes; referrals attributed to the wrong owner |
| D24 | Sandbox demo subscriptions in production | Sandbox disabled in prod; only verified Razorpay creates `active`; demo only dev/test | [D] | no (uses `payment_provider`) | Free "paid" plans; revenue loss; false activation |
| D25 | Capital paid amount authority | `capital_shareholders.amount_paid` authoritative; `capital_payments` optional later | [D] | yes | Divergent paid totals / accounting mismatch |
| D26 | JWT signing-key management | RS256; `JWT_SIGNING_KEY` (+`kid`) from env; document rotation | [R] | no | Forged tokens / mass session compromise |
| D27 | Rate-limit storage for target topology | Single-instance in-memory now; shared store before multi-instance | [D] | no | OTP/SMS brute-force/abuse if instances bypass limits |
| D28 | Attachment deletion + orphan reconciliation | App-managed delete + scheduled orphan reconciler (never rely on DB cascade alone) | [R] | no | Orphaned files / storage leaks / accidental data loss |

---

## 14. Complete proposed objects

### 14.1 New tables (25; [O] optional)
Auth/RBAC: `roles`, `permissions`, `role_permissions`, `user_roles`, `staff_roles`, `otp_challenges`,
`refresh_tokens`, `password_reset_tokens`, `auth_events`.
Attachments: `attachments`, `storage_cleanup_jobs` [O].
Maintenance: `machine_assets`, `maintenance_records`.
Nets: `fishing_nets`.
Capital: `capital_purchases`, `capital_shareholders`, `capital_payments` [O].
Ledger: `transaction_categories`, `transactions`.
Subscriptions/payments: `subscription_plans`, `payment_orders`, `payments`, `refunds` [O], `payment_webhook_events`, `subscription_payments`.

### 14.2 DRAFT alterations (unapproved)
`users.email` nullable; `users` UQ(phone); `staff_members.role` nullable; `staff_members.phone` + UQ;
`salaries.frozen_net`; `admin_audit.role`→VARCHAR(32); `subscriptions.plan_id`+`status`
(+`cancelled_at`/`renewed_from_id` [O], `payment_provider`); `crew_members.ifsc/upi/last4` widen;
`transfers.destination` widen; `discount_redemptions` UQ(discount_id,subscription_id);
`discounts.usage_limit_per_user` [O]; optional `updated_at` on mutable tables; optional staff lockout columns.

### 14.3 Seeds
Roles, permissions, role-permission map, default plan, default `KANAKU10`, staff-role backfill.

### 14.4 No change needed
`staff_members.password_hash` already exists.

---

## 15. Key risks
- Generated-column/`CHECK` behavior must be verified on the actual 10.4 build before relying on it.
- `salaries.frozen` runtime/DB mismatch will corrupt payroll unless `frozen_net` is added before payroll APIs.
- Razorpay requires live secrets + webhooks; cannot be validated in this spec phase.
- PII column widening + encryption must ship together; mixing plaintext/ciphertext needs a migration window
  (0 rows today simplifies this).
- Payment webhooks/refunds need idempotency + signature verification; otherwise double-charge/double-activate risk.
- Deferred localStorage import means web keeps local data until an approved, dry-run migration.
- **F2:** migration order must put auth alterations in `V2` (not `V7`) or auth cannot be built.
- **F3/F7:** DB cascade alone leaks attachment objects; client-computed payroll settlement needs server invariants.

---

## 16. Verification commands — MariaDB 10.4 (run only after approval)

MySQL client path on this machine: `C:\xampp\mysql\bin\mysql.exe`. All commands below are **read-only**.

```sql
-- version + database
SELECT VERSION();
SELECT DATABASE();

-- tables (expect 22 app tables + flyway_history before V2)
SHOW TABLES;

-- Flyway history (V1 checksum must not change; each applied version success=1)
SELECT installed_rank, version, description, success, checksum
FROM flyway_schema_history ORDER BY installed_rank;

-- engine/collation check
SELECT table_name, engine, table_collation
FROM information_schema.tables WHERE table_schema = 'kanakku_db' ORDER BY table_name;

-- foreign-key count (was 29 at V1)
SELECT COUNT(*) AS fk_count
FROM information_schema.referential_constraints WHERE constraint_schema = 'kanakku_db';

-- indexes per table
SELECT table_name, index_name, column_name, seq_in_index
FROM information_schema.statistics WHERE table_schema = 'kanakku_db'
ORDER BY table_name, index_name, seq_in_index;

-- MariaDB 10.4 feature probe (generated column + enforced CHECK acceptance)
SELECT 1; -- confirm app starts and Flyway validates; probe generated cols on a scratch table only if the DBA agrees
```

```powershell
# health endpoint
Invoke-RestMethod http://localhost:8080/api/health
```

- Flyway validation is enforced on boot (`validate-on-migrate=true`); a boot without prod secrets plus
  `/api/health` = `tableCount` is the primary gate. (`flyway-maven-plugin` is **not** configured in `pom.xml`.)
- After each migration confirm the **V1 checksum** in `flyway_schema_history` is unchanged.

---

## 17. Security acceptance criteria (must pass before "done")

1. **Secrets:** only server-side env; none in git/`NEXT_PUBLIC_*`; PII keys are base64 32-byte; startup fails on
   missing/wrong-length active key. JWT signing key from env with rotation (`kid`) — **D26**.
2. **OTP:** 6 digits; TTL 5 min; resend cooldown 30 s **server-enforced**; max 5 attempts; HMAC-SHA256(otp,
   per-row salt + env pepper); constant-time compare; generic responses (no account enumeration); OTPs, tokens,
   passwords, keys never logged or returned.
3. **Tokens:** access ~15 min; refresh 30 d opaque, stored SHA-256; rotation with `family_id`; reuse revokes the
   family and logs `TOKEN_REUSE_DETECTED`; logout revokes family. Bearer header (Flutter-friendly, no cookies).
4. **Passwords:** BCrypt for staff; login rejected when `password_hash` is NULL unless using phone OTP.
5. **RBAC:** enforced on every endpoint server-side; owner isolation `vessel.owner_user_id = token.sub`;
   developer = boats read-only, revenue/referrals/subscriptions/team restricted, audit redacted, coupon editing
   time-boxed by an active `developer_grants` row, system-health view (**F16**).
6. **PII:** AES-256-GCM, 12-byte nonce + tag, AAD `table.column:vN`; wrong AAD fails; ciphertext never indexed;
   API returns decrypted+masked; rotation re-encrypts and retires old keys only after verification.
7. **Uploads:** ≤15 MB; MIME allowlist pdf/jpeg/png/webp; content sniffing; SHA-256 checksum; randomized server
   keys (traversal-safe, no PII in key); download requires authz+owner scope, streams with
   `Content-Disposition: attachment`, `X-Content-Type-Options: nosniff`, `Cache-Control: private, no-store`;
   S3 SSE; deletion app-managed + cleanup job + orphan reconciler; no public/Payload media URLs.
8. **Payments:** verify Razorpay payment signature **and** webhook `X-Razorpay-Signature`; idempotent orders
   (`Idempotency-Key`) and webhooks (unique `provider_event_id`); reject amount/currency mismatch; activation only
   after verified payment; server-only secrets; webhook payload minimized/redacted (**F12**); sandbox disabled in
   prod (**F6/D24**).
9. **Rate limiting:** per phone + IP; designed for the deployed topology (**D27**).
10. **Audit:** `admin_audit`/`auth_events`/`payroll_audit` append-only; no secrets/PII in `detail`.
11. **Errors:** stable error codes, no stack traces; request-body logging disabled for `/api/v1/auth/**`.
12. **Demo removal:** hardcoded demo OTP (`000123`) and demo staff emails (`admin@`/`developer@kanaku.com`) must
    not exist in prod; `TestOtpSender` is `@Profile({"dev","test"})` with a prod fail-fast guard.

---

## 18. Backend & frontend compatibility criteria (web now, Flutter later)

**Wire format**
- All IDs serialized as **strings**; money as JSON number with 2 dp (display) — **paise integer** only inside
  payment APIs; dates ISO-8601 UTC; enums documented per field.
- Envelope `{ success, data, meta?:{page,size,total,sort}, error?:{code,message,fields?} }`; stable error codes.
- Auth: `Authorization: Bearer <access>`; refresh endpoint; no cookie dependency.
- Mutations accept `Idempotency-Key`; list endpoints accept `?page&size&sort`.

**Session/SPA compatibility**
- Keep `kanaku_session = { access_token, refresh_token, user_id }` (add optional `expires_in`) so the Next.js SPA
  can switch from the Supabase stub to the Spring API with minimal change.
- The SPA remains **localStorage-authoritative** until an explicitly approved, dry-run import (**D22/D8**); no
  cutover or data deletion in Phase 3B.

**Field/enum mappings (must be implemented explicitly)**
- Nets: DB `good|fair|poor|replaced` ⇄ UI `Good|Fair|Poor|Replaced` (display mapping).
- `trip_number VARCHAR` ⇄ `Trip.tripNumber: number` (parse/format at boundary).
- Docs: V1 notify defaults TRUE vs UI `notify7/notifyDay` FALSE — persist exactly what UI sends.
- Payroll: `tripIds` ↔ `salary_trips(kind='earning')`; `betaTripIds` ↔ `salary_trips(kind='beta')`;
  `Salary.frozen(number)` ↔ `salaries.frozen_net` + `frozen(bool)`.
- `Transfer.allocations[]` ↔ `transfer_allocations`; `breakdown[]` ↔ `transfer_breakdown`; `outcome` ↔ `transfers.outcome`.
- Subscription receipts ↔ `subscriptions` (`legacy_uuid`=`DEMO-<uuid>`, `subtotal/discount/total/code`, dates);
  coupons ↔ `discounts`; referrals ↔ `subscription_accounts`.
- Attachments cover documents/photos/receipts because `vessel_documents`/`VesselDocument` has no file field.

**Endpoint coverage** must exist for every current module: vessels, trips, ration, equipment, crew, salaries,
transfers, documents+attachments, maintenance (machines+history), nets, capital (purchases+shareholders+payments),
ledger, subscriptions/billing/coupons/referrals, staff/roles, audit, settings.

**Flutter specifics:** multipart upload + streamed download, refresh flow, pagination, idempotency, and the same
error envelope/enum casing as web.

---

## 19. Testing & recovery strategy

**Schema**
- Boot on empty DB and on V1-present DB; Flyway `validate`; V1 checksum unchanged; per-migration SHOW TABLES/FK/index.
- MariaDB 10.4 probes: generated `STORED` column + indexed UNIQUE (re-grant), enforced `CHECK`, self-FK,
  multiple-NULL UNIQUE, `DATETIME(3)`.

**Auth/RBAC**
- OTP: happy path, expiry, wrong code, attempt cap, cooldown, realm isolation (`user` vs `staff`), no enumeration.
- Staff password login (incl. NULL `password_hash` rejection), lockout if **D12** enabled.
- Token: rotation, reuse detection revokes family, logout revokes family.
- Cross-tenant: owner A cannot read owner B vessels/trips/attachments; developer restriction matrix enforced.

**PII**: encrypt/decrypt round-trip; wrong-AAD failure; rotation re-encrypt; masked API output; no plaintext logs.

**Attachments**: size/MIME rejection; authz on download; app-managed delete + cleanup job; orphan reconciler.

**Payments**: valid/invalid signature; duplicate webhook idempotency; amount/currency mismatch reject; activation
only on verified payment; sandbox disabled in prod.

**Payroll/ledger financial invariants**: `remaining() ≥ 0`; no over-allocation; `frozen_net` correct; idempotent
transfer; ledger does not double-count transfers (unless explicit link chosen).

**Recovery**
- `mysqldump` backup before each migration; MariaDB DDL is non-transactional → small ordered scripts + manual
  reverse per step; `flyway repair` only after manual resolution.
- PII keys retained until re-encryption verified; payment history append-only; storage cleanup retryable.
- localStorage never mutated; browser data stays authoritative until an approved import.

---

**Status: DRAFT — AWAITING USER APPROVAL. No migration, code, database, or data changes have been made.
Awaiting explicit approval of Rev. 4 before any implementation.**
