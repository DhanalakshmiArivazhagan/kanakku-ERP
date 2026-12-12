# KANAKU ERP — Phase 2 Database Design & Inventory Report

> **Status:** Read-only analysis complete. No schema, data, source, or dependency changes were made.
> **Date:** 2026-12-10
> **Scope:** Inventory the existing MariaDB database, the current Next.js/Payload frontend modules, and all browser `localStorage` persistence; then propose the relational ERP schema and a safe migration path to the existing Spring Boot + MariaDB backend.

---

## 0. Executive Summary

- The MariaDB server is running (`10.4.32-MariaDB`). The application database `kanakku_db` **exists but is completely empty** (0 tables, 0 views, 0 routines, 0 triggers, 0 events).
- All durable business data currently lives **only in the browser** (`localStorage`) across ~10 namespaced keys, plus optional Payload CMS content (`admins`, `media`, `folders`, `tags`). None of the accounting, payroll, subscription, or admin data is in MariaDB yet.
- The Spring Boot backend currently exposes only `/api/health` and denies every other request. There are **no JPA entities, repositories, or REST endpoints** for business data yet.
- This report proposes a normalized relational model (≈22 tables) that mirrors the existing frontend domain exactly, maps every `localStorage` record to target tables, and defines security, backup/rollback, and an incremental implementation order.
- **Nothing will be built until this report is approved (Phase 3).**

---

## 1. Existing Database Inventory

### 1.1 Server & connection
| Item | Observed value |
|------|----------------|
| Server version | `10.4.32-MariaDB` |
| Host / port | `localhost` / `3306` |
| Server default charset | `utf8mb4` |
| Server default collation | `utf8mb4_general_ci` |
| Client binary | `C:\xampp\mysql\bin\mysql.exe` |
| Server binary | `C:\xampp\mysql\bin\mysqld.exe` |
| Config file | `C:\xampp\mysql\bin\my.ini` |
| Data dir | `C:/xampp/mysql/data` |

Backend connection config (`backend/src/main/resources/application.yml`):
```
spring.datasource.url:      ${DB_URL:jdbc:mariadb://localhost:3306/kanakku_db}
spring.datasource.username: ${DB_USERNAME:root}
spring.datasource.password: ${DB_PASSWORD:}          # empty default
spring.jpa.hibernate.ddl-auto: none
spring.sql.init.mode: never
server.port: 8080
driver: org.mariadb.jdbc.Driver
```
Because `ddl-auto=none` and `sql.init.mode=never`, the app never auto-creates or seeds schema. Schema will be introduced deliberately in Phase 3.

### 1.2 Databases present (names only — non-`kanakku_db` untouched)
`drawingdb`, `information_schema`, `kanakku_db`, `mysql`, `performance_schema`, `phpmyadmin`, `supplychain_db`, `test`

### 1.3 `kanakku_db` contents
| Object | Count |
|--------|-------|
| Tables | **0** |
| Views | **0** |
| Stored routines (procedures/functions) | **0** |
| Triggers | **0** |
| Events | **0** |
| Default charset / collation | `utf8mb4` / `utf8mb4_general_ci` |

**Conclusion:** `kanakku_db` is a greenfield (empty) database. There is no legacy schema to preserve inside MariaDB and therefore no in-place destructive migration risk for existing DB rows. The only "existing data" to preserve lives in browser `localStorage` and in Payload CMS.

### 1.4 Backend / Payload notes
- `backend` is a Spring Boot (Java) service with only `KanakuErpBackendApplication`, `config/SecurityConfig`, and a `health` package (`HealthController`, `DatabaseHealthService`, `HealthResponse`).
- `SecurityConfig`: `/api/health` `permitAll()`; everything else `denyAll()`; `STATELESS` session; CSRF disabled; HTTP Basic enabled; form login disabled.
- Payload CMS (`src/payload.config.ts`) uses `buildFigmaConfig()` with collections `Admins`, `Media`, `Folders`, `Tags` and the MCP plugin. It is the CMS/auth layer for admins, **not** the ERP accounting store.

---

## 2. Frontend Module Inventory

The frontend is a Next.js App Router app with a React SPA mounted client-side (`ssr:false`) and a React Router config.

### 2.1 Routing
| Path | File | Notes |
|------|------|-------|
| `/` | `src/app/(frontend)/page.tsx` → `kanaku-client.tsx` → `App.tsx` | Customer app (dynamic, client-only). |
| `/staff/:section?` | `src/app/(frontend)/staff/[[...section]]/page.tsx` → `AdminPanel` | Static params: `[]`, `boats`, `subscriptions`, `coupons`, `referrals`, `team`, `audit`, `reports`, `system`. |
| `*` | `routes.ts` | Falls back to `CustomerApp`. |

Root layout (`layout.tsx`) is standard Next.js metadata/custom-code; no business logic.

### 2.2 Functional modules

| Module | Component(s) | Primary data touched |
|--------|--------------|----------------------|
| Customer onboarding / vessel setup | `Onboarding.tsx` | `Vessel`, workspace creation |
| Trip capture & calculations | `NewTripModal.tsx`, `TripList.tsx`, `Reports.tsx`, `Dashboard.tsx` | `Trip`, `RationItem`, fuel/ice/ration/harbour math, owner/worker/vallam shares |
| Maintenance / equipment / documents | `MaintenanceScreen.tsx` | `EquipmentPurchase`, `VesselDocument` |
| Profile / workspace switching | `Profile.tsx` | session, workspace pointers |
| Payroll (v2) | `PayrollModule.tsx`, `SalaryMultipliers.tsx`, `SavedCrewSearch.tsx` | `Crew`, `Salary`, `Transfer`, payroll audit |
| Payroll (legacy v1) | `Payroll.tsx` | `Entry`/`Payment` (`kanaku_payroll_v1:*`) |
| Subscription / billing (sandbox) | `Subscription.tsx` | `Discount`, `SubscriptionReceipt`, referral code |
| Admin / staff | `AdminPanel.tsx`, `AdminReports.tsx`, `DeveloperAccess.tsx`, `BoatAccountView.tsx` | `AdminRole`, `AuditEntry`, `BoatRecord`, `DeveloperGrant` |
| PDF / Excel export | `lib/reportPdf.ts`, `lib/adminReportExcel.ts`, `lib/pdfAssets.ts` | Derived read-only output |
| Branding / i18n | `lib/brand.ts`, `lib/language.ts` | Static assets; `en`/`ta`/`ml` labels |

### 2.3 Domain constants
| Constant | Value | Source |
|----------|-------|--------|
| `BETA_DAILY_RATE` | `500` (INR/day/employee) | `lib/tripBeta.ts` |
| `ANNUAL_BOAT_PRICE` | `15000` (INR/year) | `lib/subscription.ts` |
| Demo staff roles | `admin@kanaku.com`→`owner`, `developer@kanaku.com`→`developer` | `lib/admin.ts` |
| Supabase stub | URL `https://rfzwiaedjtmmnbxgwbwa.supabase.co`, anon key `YOUR_ANON_KEY_HERE` (unset) | `lib/supabase.ts` |

> Note: the Supabase client is a placeholder only; real auth/persistence is not configured. Do not treat it as a live backend.

---

## 3. `localStorage` Inventory

All persistence is browser-local, synchronous, JSON-stringified. Key shapes below are authoritative for migration.

| Key pattern | Shape / type | Written by | Notes |
|-------------|--------------|-----------|-------|
| `kanaku_session` | `{ user_id, email?, ... }` | `lib/db.ts` | Current signed-in session; `user_id` often `demo`/`local` in sandbox. |
| `kanaku_language` | `"en" \| "ta" \| "ml"` | `lib/language.ts` | UI language. |
| `kanaku_active_workspace_v1` | workspace key string | `lib/localData.ts` | Pointer to active workspace. |
| `kanaku_workspace_v1:{userId}:{vesselId}` | `{ vessel, trips[], equipment[], tab }` | `lib/localData.ts` | **Primary accounting store per vessel.** |
| `kanaku_user_workspace_v1:{userId}` | workspace key string | `lib/localData.ts` | Pointer to user's preferred workspace. |
| `kanaku_workspace_v1:demo:*` | same workspace shape | `App.tsx`/onboarding | Anonymous demo records; can be claimed on login. |
| `kanaku_workspace_v1:{userId}:recovery-{uuid}` | workspace snapshot | `lib/localData.ts` | Conflict-preservation copy (never auto-deleted). |
| `kanaku_payroll_v2:{userId}:{vesselId}` | `PayrollStore` = `{ crew[], salaries[], transfers[], audit[], payDate, sampleCrewVersion? }` | `lib/crew.ts` | **Primary payroll store.** |
| `kanaku_payroll_v1:{userId}:{vesselId}` | `Entry[]` = `{ id,name,mode,tripId,period,gross,advance,payments[] }` | `components/Payroll.tsx` | Legacy ledger, displayed separately (not merged). |
| `kanaku_documents_v1:{userId}:{vesselId}` | `VesselDocument[]` | `lib/documents.ts` | Licence/insurance/permit + notification flags. |
| `kanaku_subscription_v1:{ownerId}` | `{ referralCode, receipts[] }` | `lib/subscription.ts` | Sandbox subscription receipts + referral code. |
| `kanaku_subscription_demo_offers_v1` | `Discount[]` | `lib/subscription.ts`, `lib/admin.ts` | Coupons incl. default `KANAKU10` (10%). |
| `kanaku_admin_audit_v1` | `AuditEntry[]` = `{ id, at, role, action, detail }` | `lib/admin.ts` | Staff action trail. |
| `kanaku_demo_developer_coupon_grant_v1` | `number` (epoch ms expiry) or removed | `lib/admin.ts` | Temporary developer coupon-editing grant. |

### 3.1 Embedded record shapes (for schema design)

- **`Vessel`** (`types.ts`): `id, name, displayName, category("BOAT"|"VALLAM"), regNumber, photo?`
- **`RationItem`**: `id, label, amount`
- **`Trip`** (`types.ts`): `id, vesselId, tripNumber, startDate, endDate, days, workers, crewMembers?[{id,name,role}], dieselLitres?, dieselPricePerLitre?, kerosineCans?, kerosinePricePerCan?, petrolLitres?, petrolPricePerLitre?, iceBlocks?, icePricePerBlock?, rationTitle, rationItems[], manpowerAgentName?, manpowerAgentFee?, fishSoldAmount, harbourCommissionPct, harbourCommissionType?("fixed"|"percentage"), harbourPaid, travelExpenditure, miscExpenses, ownerPct, workerPct, owners, vallam_engineShares?, vallam_vallamShares?, vallam_ownerExtraShares?, vallam_perShare?, fuelCost, iceCost, rationTotal, commissionAmount, netAfterDeductions, ownerShare, workersShare, perWorkerShare, perOwnerShare`
- **`EquipmentPurchase`**: `id, name, cost, date, frequency("once"|"monthly"|"yearly"), category`
- **`VesselDocument`**: `id, type("licence"|"insurance"|"permit"|"other"), label, docNumber, expiryDate, notify30, notify15, notify7, notifyDay`
- **`Crew`** (`payroll.ts`): `id, name, role, holder, bank, last4, ifsc, upi, verified`
- **`Salary`**: `id, crewId, month, mode("share"|"monthly"|"daily"|"hybrid"), rate, days, percentage, tripIds[], extra, bonus, advance, deduction, demoTrip, salaryMultiplier?(1|2), betaAmount?, betaMultiplier?(1|2), betaMode?("per-day"|"manual"), betaTripIds[], frozen?, frozenBasic?, frozenTrip?, frozenSalaryTopUp?, frozenBeta?, frozenBetaDays?`
- **`Transfer`**: `id, crewId, name, boat, month, date, method("Bank"|"UPI"), destination, amount, status("Processing"|"Success"|"Failed"|"Pending"), allocations[{salaryId,amount}], outcome, breakdown[{label,amount}]`
- **`Discount`**: `code, kind("percent"|"fixed"), value, active?, expiresAt?, usageLimit?, referralOwner?`
- **`SubscriptionReceipt`**: `id, vesselId, vesselName, createdAt, startsAt, expiresAt, subtotal, discount, total, code?, mode("sandbox")`
- **`AuditEntry`** (admin): `id, at, role("owner"|"developer"), action, detail`
- **`BoatRecord`** (derived): `id, account, name, registration, category, trips, workspaceKey?`

---

## 4. Proposed Relational Schema

Design principles:
- MySQL 8 / MariaDB 10.4 compatible, `InnoDB`, `utf8mb4`, `utf8mb4_unicode_ci` for new tables (recommended over `_general_ci`; see §9).
- Surrogate `BIGINT UNSIGNED` PKs + a `legacy_uuid CHAR(36)` unique column per migrated table so `localStorage` IDs map idempotently (frontend IDs are UUID strings, not numeric).
- Money `DECIMAL(14,2)`; per-share/per-unit `DECIMAL(14,4)`; percentages `DECIMAL(7,4)`; dates `DATE`; instants `DATETIME(3)` UTC.
- Multi-tenant isolation by `owner_user_id` / `vessel_id`; strict `FOREIGN KEY`s with `ON DELETE RESTRICT`.
- Calculated trip totals are **stored** (frontend already computes & stores them) to keep historical figures stable; recomputation is a business-layer concern.
- Auth identities live in `users` (app) and `staff_members` (owner/developer) **separately** from Payload `Admins`.

### 4.1 Table catalogue

#### Identity & staff
| Table | Key columns | Notes |
|-------|-------------|-------|
| `users` | `id PK`, `email UQ`, `phone`, `display_name`, `password_hash`, `referral_code UQ`, `created_at` | App customers (boat owners). |
| `staff_members` | `id PK`, `email UQ`, `role ENUM('owner','developer')`, `password_hash`, `active`, `created_at` | ERP staff; distinct from Payload Admins. |
| `developer_grants` | `id PK`, `staff_id FK`, `granted_by FK staff`, `expires_at DATETIME(3)`, `created_at`, `revoked_at NULL` | Time-limited developer coupon editing. |

#### Vessels & trips
| Table | Key columns | Notes |
|-------|-------------|-------|
| `vessels` | `id PK`, `owner_user_id FK users`, `legacy_uuid UQ`, `name`, `display_name`, `category ENUM('BOAT','VALLAM')`, `reg_number`, `photo_media_id` (nullable), `created_at` | Payload media referenced by id/url, not URL string. |
| `trips` | `id PK`, `vessel_id FK`, `legacy_uuid UQ`, `trip_number`, `start_date`, `end_date`, `days`, `workers`, `ration_title`, `manpower_agent_name`, `manpower_agent_fee`, `diesel_litres`, `diesel_price_per_litre`, `kerosine_cans`, `kerosine_price_per_can`, `petrol_litres`, `petrol_price_per_litre`, `ice_blocks`, `ice_price_per_block`, `fish_sold_amount`, `harbour_commission_pct`, `harbour_commission_type`, `harbour_paid`, `travel_expenditure`, `misc_expenses`, `owner_pct`, `worker_pct`, `owners_count`, `vallam_engine_shares`, `vallam_vallam_shares`, `vallam_owner_extra_shares`, `vallam_per_share`, `fuel_cost`, `ice_cost`, `ration_total`, `commission_amount`, `net_after_deductions`, `owner_share`, `workers_share`, `per_worker_share`, `per_owner_share`, `created_at`, `updated_at` | UQ(`vessel_id`,`trip_number`). |
| `ration_items` | `id PK`, `trip_id FK`, `legacy_uuid UQ`, `label`, `amount DECIMAL(14,2)` | Child of trip. |
| `trip_crew` | `id PK`, `trip_id FK`, `crew_member_id FK NULL`, `name_snapshot`, `role_snapshot` | Attendance; snapshot name/role to survive crew edits. |

#### Equipment & documents
| Table | Key columns | Notes |
|-------|-------------|-------|
| `equipment_purchases` | `id PK`, `vessel_id FK`, `legacy_uuid UQ`, `name`, `cost DECIMAL(14,2)`, `purchase_date DATE`, `frequency ENUM('once','monthly','yearly')`, `category` | |
| `vessel_documents` | `id PK`, `vessel_id FK`, `legacy_uuid UQ`, `type ENUM('licence','insurance','permit','other')`, `label`, `doc_number`, `expiry_date DATE`, `notify_30/15/7/day BOOLEAN`, `document_media_id NULL` | Notification flags preserved. |

#### Payroll
| Table | Key columns | Notes |
|-------|-------------|-------|
| `crew_members` | `id PK`, `vessel_id FK`, `legacy_uuid UQ`, `name`, `role`, `holder`, `bank`, `last4`, `ifsc`, `upi`, `verified BOOLEAN`, `created_at` | Sensitive bank/UPI fields (see §7). |
| `salaries` | `id PK`, `crew_member_id FK`, `vessel_id FK`, `legacy_uuid UQ`, `month CHAR(7)`, `mode ENUM('share','monthly','daily','hybrid')`, `rate DECIMAL(14,2)`, `days INT`, `percentage DECIMAL(7,4)`, `demo_trip DECIMAL(14,2)`, `extra`, `bonus`, `advance`, `deduction`, `salary_multiplier TINYINT`, `beta_amount`, `beta_multiplier TINYINT`, `beta_mode ENUM('per-day','manual')`, `frozen`, `frozen_basic`, `frozen_trip`, `frozen_salary_top_up`, `frozen_beta`, `frozen_beta_days`, `created_at` | UQ(`crew_member_id`,`month`) optional. |
| `salary_trips` | `id PK`, `salary_id FK`, `trip_id FK`, `kind ENUM('earning','beta')` | Junction replacing `tripIds[]` / `betaTripIds[]`. |
| `transfers` | `id PK`, `vessel_id FK`, `crew_member_id FK`, `legacy_uuid UQ`, `name_snapshot`, `boat_snapshot`, `month CHAR(7)`, `transferred_at DATE`, `method ENUM('Bank','UPI')`, `destination`, `amount DECIMAL(14,2)`, `status ENUM('Processing','Success','Failed','Pending')`, `outcome`, `created_at` | Sandbox only. |
| `transfer_allocations` | `id PK`, `transfer_id FK`, `salary_id FK`, `amount DECIMAL(14,2)` | |
| `transfer_breakdown` | `id PK`, `transfer_id FK`, `label`, `amount DECIMAL(14,2)` | Ordered by `id`. |
| `payroll_audit` | `id PK`, `vessel_id FK`, `legacy_uuid UQ`, `at DATETIME(3)`, `action TEXT` | |

#### Subscriptions & coupons
| Table | Key columns | Notes |
|-------|-------------|-------|
| `subscriptions` | `id PK`, `owner_user_id FK`, `vessel_id FK`, `legacy_uuid UQ`, `vessel_name_snapshot`, `created_at`, `starts_at`, `expires_at`, `subtotal DECIMAL(14,2)`, `discount`, `total`, `code`, `mode ENUM('sandbox')` | Receipt records. |
| `subscription_accounts` | `id PK`, `owner_user_id FK UQ`, `referral_code UQ`, `created_at` | Replaces `referralCode` blob. |
| `discounts` | `id PK`, `code UQ`, `kind ENUM('percent','fixed')`, `value DECIMAL(10,2)`, `active BOOLEAN`, `expires_at DATETIME`, `usage_limit INT NULL`, `referral_owner_user_id FK NULL`, `created_at`, `created_by_staff_id NULL` | Coupons + referral codes. |
| `discount_redemptions` | `id PK`, `discount_id FK`, `subscription_id FK`, `owner_user_id FK`, `redeemed_at` | Enables reliable usage-limit counting (currently O(n) scan). |

#### Admin audit
| Table | Key columns | Notes |
|-------|-------------|-------|
| `admin_audit` | `id PK`, `legacy_uuid UQ`, `staff_id FK NULL`, `role ENUM('owner','developer')`, `action`, `detail TEXT`, `at DATETIME(3)` | |

#### Configuration (recommended)
| Table | Key columns | Notes |
|-------|-------------|-------|
| `app_settings` | `setting_key PK`, `setting_value`, `updated_at` | Move `BETA_DAILY_RATE=500`, `ANNUAL_BOAT_PRICE=15000` server-side for auditability. |

### 4.2 Relationship summary
- `users 1—* vessels 1—* trips 1—* ration_items`, `trips 1—* trip_crew`
- `vessels 1—* equipment_purchases`, `vessels 1—* vessel_documents`
- `vessels 1—* crew_members 1—* salaries *—* trips (via salary_trips)`
- `crew_members 1—* transfers 1—* transfer_allocations`, `transfers 1—* transfer_breakdown`
- `users 1—* subscriptions`, `users 1—1 subscription_accounts`, `subscriptions *—1 discounts` (+ `discount_redemptions`)
- `staff_members 1—* developer_grants`, `staff_members 1—* admin_audit`

---

## 5. Entity-Relationship Diagram (Mermaid)

```mermaid
erDiagram
    users ||--o{ vessels : owns
    users ||--o{ subscriptions : buys
    users ||--|| subscription_accounts : has
    vessels ||--o{ trips : has
    vessels ||--o{ equipment_purchases : has
    vessels ||--o{ vessel_documents : has
    vessels ||--o{ crew_members : employs
    vessels ||--o{ salaries : pays
    vessels ||--o{ transfers : records
    vessels ||--o{ payroll_audit : logs
    trips ||--o{ ration_items : contains
    trips ||--o{ trip_crew : attended_by
    crew_members ||--o{ trip_crew : attends
    crew_members ||--o{ salaries : earns
    crew_members ||--o{ transfers : receives
    salaries ||--o{ salary_trips : references
    trips ||--o{ salary_trips : referenced_by
    transfers ||--o{ transfer_allocations : allocates
    salaries ||--o{ transfer_allocations : settled_by
    transfers ||--o{ transfer_breakdown : breaks_down
    discounts ||--o{ subscriptions : applies_to
    discounts ||--o{ discount_redemptions : redeemed
    subscriptions ||--o{ discount_redemptions : records
    staff_members ||--o{ developer_grants : granted
    staff_members ||--o{ admin_audit : performs
    app_settings }o--|| app_settings : "key/value"
```

---

## 6. Data Migration Mapping (`localStorage` → tables)

Migration is **browser-initiated**, idempotent, and additive. It reads each key, validates shape (as the app already does defensively), and POSTs to authenticated migration endpoints. `legacy_uuid` = the original frontend `id`/receipt `id` so re-runs upsert instead of duplicate.

| Source key | Target table(s) | Field mapping notes |
|------------|-----------------|---------------------|
| `kanaku_session` | `users` (match/create) | `user_id` → `legacy_uuid`/external id; sandbox ids (`demo`,`local`) create/attach a demo user. |
| `kanaku_workspace_v1:{u}:{v}` → `vessel` | `vessels` | `id`→`legacy_uuid`, `vesselId`/`id`→`id`, `owner_user_id` from session; `photo` → media reference only if a Payload media exists, else keep string in an import note. |
| `…workspace.trips[]` | `trips` + `ration_items` | All scalar fields 1:1; `rationItems[]` → `ration_items`; `crewMembers[]` → `trip_crew` (snapshot). `vesselId` → FK. |
| `…workspace.equipment[]` | `equipment_purchases` | `date`→`purchase_date`, `frequency`,`category` 1:1. |
| `…workspace.tab` | (not persisted) | UI-only. |
| `kanaku_payroll_v2:{u}:{v}.crew[]` | `crew_members` | Bank fields (bank/holder/last4/ifsc/upi) preserved; `verified` sandbox flag kept with `source='sandbox'` note. |
| `…payroll.salaries[]` | `salaries` + `salary_trips` | Scalar 1:1; `tripIds[]`→`salary_trips(kind='earning')`, `betaTripIds[]`→`salary_trips(kind='beta')`; `frozen*` fields 1:1. |
| `…payroll.transfers[]` | `transfers` + `transfer_allocations` + `transfer_breakdown` | `allocations[]`→rows; `breakdown[]`→rows; `boat`→`boat_snapshot`. |
| `…payroll.audit[]` | `payroll_audit` | `date`→`at`, `action` 1:1. |
| `…payroll.payDate` | `app_settings` per vessel (optional) | Or add `vessels.pay_date`. |
| `kanaku_payroll_v1:{u}:{v}` | `transfers`-like legacy OR `legacy_payroll_entries` | Preserve **separately** (never merged) to match current UI behavior; either a dedicated `legacy_payroll_entries` table or read-only archive. **Decision needed (§9).** |
| `kanaku_documents_v1:{u}:{v}[]` | `vessel_documents` | `type/label/docNumber/expiryDate/notify*` 1:1; optional media reference. |
| `kanaku_subscription_v1:{o}.referralCode` | `subscription_accounts.referral_code` | 1:1 per owner. |
| `kanaku_subscription_v1:{o}.receipts[]` | `subscriptions` (+`discount_redemptions`) | `createdAt/startsAt/expiresAt/subtotal/discount/total/code/mode` 1:1; link discount by code. |
| `kanaku_subscription_demo_offers_v1[]` | `discounts` | `code` unique; `referralOwner`→`referral_owner_user_id`; ensure default `KANAKU10` seeded. |
| `kanaku_admin_audit_v1[]` | `admin_audit` | `at/role/action/detail` 1:1. |
| `kanaku_demo_developer_coupon_grant_v1` | `developer_grants.expires_at` | Epoch ms → `DATETIME(3)`; attach to developer staff. |
| `kanaku_language` | (client preference; optional `users.locale`) | Not business-critical. |

**Safety rules for migration**
1. **Read-only source.** Never delete or mutate `localStorage` during migration; keep keys intact until a verified round-trip (DB → UI) is confirmed.
2. **Recovery copies.** Honor `kanaku_workspace_v1:{u}:recovery-*` by importing them as archived vessels, never overwriting live rows.
3. **Idempotent upsert** keyed by `legacy_uuid`; re-runs are safe.
4. **Dry-run first.** Provide a validation endpoint that reports counts/errors per key before writing.
5. **Per-user scoping.** Migration runs under the authenticated `user_id`; anonymous `demo:*` data only imported on explicit claim, mirroring `activateUserWorkspace`.
6. **Money precision.** Parse currency strings to `DECIMAL(14,2)` server-side; never trust client floats.

---

## 7. Security Plan

Current posture: backend denies all but health; all business data is unauthenticated browser storage; staff roles are demo hard-coded emails. Production requires the following.

1. **Authentication (app users)**
   - Real credential/OAuth auth via the recommended `payload-auth` framework (or vetted server-side OIDC), bridged to `users`. No hand-rolled password/session code. Provider secrets server-side only.
   - Replace `kanaku_session` trust with signed, httpOnly session/JWT; client sends token to Spring Boot.

2. **Authorization**
   - Spring Boot enforces per-request auth (currently `denyAll`). Enable method/route security for `/api/**` except `/api/health`.
   - Row-level scoping: every query filtered by authenticated `owner_user_id` (users) or staff role (`owner`/`developer`). Developers restricted from revenue/PII (mirror `adminReports.ts` restrictions) unless an active `developer_grants` row exists.
   - Validate grant expiry server-side (client clock is untrusted).

3. **Input validation & integrity**
   - Allowlist/validate every submitted field on the server (mirror the frontend validators in `subscription.ts`, `payroll.ts`, `documents.ts`).
   - Enforce durable invariants at the DB/collection boundary: unique `trip_number` per vessel, unique coupon `code`, one active subscription year per boat, salary `month` format, non-negative money.
   - Use `DECIMAL`, never floats, for money.

4. **Sensitive data**
   - Bank account numbers, IFSC, UPI are PII/financial: encrypt at rest (column encryption or app-level with KMS), mask in all read models (frontend already masks UPI/last4). Restrict developer access.
   - No secrets in code/docs/`localStorage`. `DB_PASSWORD`/JWT secrets via environment only.

5. **Transport & headers**
   - HTTPS only; secure cookies; HSTS; CORS restricted to the site origin; CSRF protection enabled for cookie-based flows (currently disabled because stateless — revisit if cookies are introduced).

6. **Audit & logging**
   - Persist `admin_audit` and `payroll_audit` server-side (append-only, immutable). Do not log secrets/PII.
   - All destructive admin actions recorded with actor, role, target, timestamp.

7. **Payload separation**
   - Payload `Admins` remain CMS-only; ERP staff in `staff_members`; app customers in `users`. Never grant Payload Admin via app auth.

8. **Least privilege DB user**
   - Application DB account limited to needed DML on `kanakku_db`; migrations run under a separate privileged account.

---

## 8. Backup & Rollback Plan

Because `kanakku_db` is empty, Phase 3 starts from a clean baseline; still, protect browser data and enable reversibility.

1. **Pre-migration baseline**
   - `mysqldump --no-data kanakku_db > schema_baseline.sql` (empty now) and full `mysqldump kanakku_db` before any Phase 3 write.
   - Export all `localStorage`: instruct user to keep browser data; provide an in-app "Export my data (JSON)" that serializes every `kanaku_*` key before migration. Store a copy off-device.

2. **Schema versioning**
   - Use Flyway/Liquibase (or ordered SQL scripts) with checksums; `ddl-auto=none` stays. Every migration forward-only + a documented down-script where feasible.

3. **Backups**
   - Daily logical `mysqldump` + binary log retention; weekly full + retention policy; test restores quarterly.
   - Snapshot before each destructive DDL (drops/renames/type changes).

4. **Rollback strategy**
   - **Code rollback ≠ data rollback.** Keep app versions tagged; rollback DB via pre-change dump or down-migration.
   - Browser `localStorage` is the safety net during transition: since migration never deletes source keys, the client can keep running on local data if the API is reverted.
   - Import is additive/idempotent (`legacy_uuid`), so a failed run can be safely retried or the partially imported set cleaned by `import_batch_id`.

5. **Cutover gating**
   - Do not switch the UI to server reads until: counts match (trips, salaries, receipts), totals reconcile to the rupee, and a sample read renders identically. Keep a per-`import_batch_id` ledger to purge a bad batch without touching manual data.

6. **Destructive-change protocol**
   - Any drop/rename/type-change/`NOT NULL`/`UNIQUE` addition requires: existing-data scan → preview → explicit user confirmation → backup → apply.

---

## 9. Risks & Unresolved Questions

**Risks**
- **Data lives only in browsers.** Different devices/browsers hold different data; there is no single source of truth. Migration must run per browser/account.
- **Sandbox semantics.** Payroll transfers, subscriptions, "verified" flags, and invoices are explicitly demo/simulated. They must remain labeled as such after migration (don't imply real payments).
- **ID type.** Frontend uses UUID strings; DB uses BIGINT + `legacy_uuid`. Any endpoint returning IDs must be consistent and never assume numeric-only (AGENTS rule).
- **Legacy payroll v1 vs v2.** Two formats; v1 must be preserved separately, not merged (current UI keeps them apart).
- **Concurrency.** `localStorage` is single-writer per browser; server introduces concurrent edits (need optimistic locking / `updated_at`).
- **Decimal/rounding.** Frontend rounds to 2 dp; ensure server rounding matches to avoid 1-paisa drift in shares.
- **Collation change.** New tables should use `utf8mb4_unicode_ci`; mixing with DB default `_general_ci` can cause comparison surprises—decide a single collation.
- **Timezone.** Dates are calendar dates (no TZ); receipts use ISO instants. Store dates as `DATE`, instants as UTC `DATETIME(3)`.
- **Orphaned tablespace log** (`supplychainoptisys.supplier`) is unrelated; do not "fix" it here.

**Unresolved questions (need product decision before Phase 3)**
1. Migration trigger: automatic on login vs explicit "Import my browser data" button? (Recommend explicit, with dry-run.)
2. Legacy `kanaku_payroll_v1`: archive read-only, or map into new `transfers`? (Recommend preserve separately.)
3. Collation: adopt `utf8mb4_unicode_ci` for all new tables? (Recommend yes.)
4. `vessels.photo` / document files: migrate as Payload `media` relationships only, or keep string paths until uploaded? (Recommend media relationship; no `/media/[id]` proxy.)
5. Should `BETA_DAILY_RATE` / `ANNUAL_BOAT_PRICE` be server-configurable (`app_settings`) or stay code constants?
6. App auth provider choice (`payload-auth` vs OIDC) and whether public visitors sign in at all in Phase 3, or staff-only first?
7. Multi-vessel per owner is supported in data; confirm UX/permissions for cross-vessel admin.

---

## 10. Recommended Implementation Order (Phase 3+)

1. **Schema foundation** — create `users`, `staff_members`, `vessels`, `trips`, `ration_items`, `trip_crew`, `equipment_purchases`, `vessel_documents` (Flyway script; `ddl-auto=none` unchanged).
2. **Backend read/write API** for vessels & trips with auth + row scoping; add validation + reconciliation tests against sample data.
3. **Migrate accounting data** (workspace keys) with dry-run import + `import_batch_id` ledger; verify totals.
4. **Payroll schema + API** (`crew_members`, `salaries`, `salary_trips`, `transfers`, allocations/breakdown, `payroll_audit`); migrate v2, archive v1.
5. **Subscriptions & coupons** (`discounts`, `subscription_accounts`, `subscriptions`, `discount_redemptions`, `developer_grants`); migrate offers/receipts.
6. **Admin audit + reports** on server data; enforce developer restrictions server-side.
7. **Auth** (app users + staff), switch frontend from `localStorage` reads to API (keep local export/fallback during transition).
8. **Hardening** — PII encryption, backups, monitoring, cutover checks; then retire client-only persistence.

> Each step: preview change → backup → apply → verify route/data → only then continue. Stop for confirmation on any destructive schema change.

---

## Appendix A — Files Inspected

**Backend**
- `backend/src/main/java/com/kanaku/erp/KanakuErpBackendApplication.java`
- `backend/src/main/java/com/kanaku/erp/config/SecurityConfig.java`
- `backend/src/main/java/com/kanaku/erp/health/HealthController.java`
- `backend/src/main/java/com/kanaku/erp/health/DatabaseHealthService.java`
- `backend/src/main/java/com/kanaku/erp/health/HealthResponse.java`
- `backend/pom.xml`
- `backend/src/main/resources/application.yml`
- `backend/.env.example`

**Frontend — lib**
- `src/app/lib/db.ts`
- `src/app/lib/localData.ts`
- `src/app/lib/crew.ts`
- `src/app/lib/crewSamples.ts`
- `src/app/lib/payroll.ts`
- `src/app/lib/tripBeta.ts`
- `src/app/lib/boatAccounts.ts`
- `src/app/lib/subscription.ts`
- `src/app/lib/documents.ts`
- `src/app/lib/admin.ts`
- `src/app/lib/adminReports.ts`
- `src/app/lib/adminReportExcel.ts`
- `src/app/lib/reportPdf.ts`
- `src/app/lib/pdfAssets.ts`
- `src/app/lib/brand.ts`
- `src/app/lib/language.ts`
- `src/app/lib/dates.ts`
- `src/app/lib/supabase.ts`

**Frontend — app/components**
- `src/app/App.tsx`
- `src/app/routes.ts`
- `src/app/(frontend)/page.tsx`
- `src/app/(frontend)/layout.tsx`
- `src/app/(frontend)/kanaku-client.tsx`
- `src/app/(frontend)/staff/[[...section]]/page.tsx`
- `src/app/components/types.ts`
- `src/app/components/Onboarding.tsx`
- `src/app/components/NewTripModal.tsx`
- `src/app/components/Profile.tsx`
- `src/app/components/PayrollModule.tsx`
- `src/app/components/Payroll.tsx`
- `src/app/components/SalaryMultipliers.tsx`
- `src/app/components/SavedCrewSearch.tsx`
- `src/app/components/DeveloperAccess.tsx`
- `src/app/components/MaintenanceScreen.tsx`
- `src/app/components/Subscription.tsx`
- `src/app/components/AdminPanel.tsx`
- `src/app/components/AdminReports.tsx`
- `src/app/components/BoatAccountView.tsx`
- `src/app/components/Dashboard.tsx`
- `src/app/components/Reports.tsx`
- `src/app/components/TripList.tsx`

**Config**
- `src/payload.config.ts`
- `AGENTS.md` (project instructions)

## Appendix B — Commands / Queries Executed (read-only unless noted)

| Command | Purpose | Data impact |
|---------|---------|-------------|
| Directory enumeration of `D:\kanakku`, `D:\kanakku\backend`, `src` trees | Structure discovery | None |
| `Start-Process mysqld.exe --defaults-file=... --console` | **Start the DB server** (it was not running) | Service runtime start only; **no data/schema writes** |
| Process/port checks (`mysqld`, port 3306) | Confirm server up | None |
| `mysql -uroot -N -e "SELECT VERSION();"` | Server version | None (read) |
| `SHOW DATABASES;` | List DB names only | None (read) |
| `SELECT ... FROM information_schema.tables/views/routines/triggers/events WHERE schema='kanakku_db'` | Object counts (all 0) | None (read) |
| `SELECT DEFAULT_CHARACTER_SET_NAME, DEFAULT_COLLATION_NAME FROM information_schema.SCHEMATA WHERE SCHEMA_NAME='kanakku_db'` | Charset/collation | None (read) |

> No `CREATE`/`ALTER`/`DROP`/`TRUNCATE`/`INSERT`/`UPDATE`/`DELETE` was executed on any database. No non-`kanakku_db` database was opened for data access.

## Appendix C — Modification Statement

- **Created (only):** `D:\kanakku\PHASE2_DATABASE_DESIGN_REPORT.md` (this report).
- **Database:** no schema or data changes; `kanakku_db` remains empty (0/0/0/0/0). The MariaDB **server process was started** to read metadata; no writes occurred.
- **Source code:** no frontend or backend files modified. No dependencies added.
- **Browser data:** no `localStorage` read/written/cleared by tooling.
- **Other databases:** only listed by name; untouched.

---

**Awaiting approval to begin Phase 3 (implementation).** No schema or code will change until you confirm.
