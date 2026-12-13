# KANAKU ERP — Fishing Business Management System

KANAKU ERP is a full-stack management platform for small and medium fishing
businesses. It helps vessel owners run day-to-day operations — vessels, trips,
crew, payroll, maintenance, inventory, ledgers, documents, reporting and
subscription billing — from a single system.

This repository contains three applications:

| Application | Location | Stack |
| --- | --- | --- |
| Backend REST API | `backend/` | Java 17, Spring Boot 3.3.5, MariaDB, Flyway |
| Web frontend | `src/` (project root) | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Payload CMS |
| Mobile app | `mobile/` | Flutter / Dart |

> Two separate `src` folders exist by design and are intentionally kept apart:
> the web frontend uses the root `src/` and the backend uses `backend/src/`.

---

## Project objectives

- Give fishing-business owners a single, role-aware system for vessels, trips,
  crew, payroll, inventory and finances.
- Provide clear portals for each type of user (owner, staff, employee, customer,
  super-admin, developer).
- Replace ad-hoc spreadsheets and paper records with validated, auditable data.
- Offer PDF and Excel reporting for operations and accounting.
- Support subscription billing for the platform itself.

---

## Technology stack

### Backend (`backend/`)

- Java 17 and Spring Boot 3.3.5
- Spring Web, Spring Security, Spring Data JPA, Spring Mail, Spring Actuator
- MariaDB with Flyway database migrations (`V1`–`V8` in
  `backend/src/main/resources/db/migration`)
- JWT authentication (RS256) via `jjwt` 0.12.6
- Apache POI (Excel export) and OpenPDF (PDF export)
- Testcontainers and JUnit for integration testing

### Web frontend (project root `src/`)

- Next.js 16 (App Router) and React 19
- TypeScript
- Tailwind CSS v4 with Radix UI components
- Payload CMS 4 (admin panel at `/admin`, media and content management)
- Client-side routing for the role portals (`react-router`)
- Recharts (charts) and lucide-react (icons)

### Mobile (`mobile/`)

- Flutter (Dart SDK `>=3.3.0 <4.0.0`)
- `http`, `flutter_secure_storage`, `provider`, `intl`

### Tooling

- Node.js 24 and pnpm 10 (pinned in `.mise.toml`)
- Maven wrapper (`backend/mvnw`, `backend/mvnw.cmd`)

---

## Modules and features

### Implemented

- **Authentication & access control** — email OTP send/verify, owner registration
  and login, staff login, JWT access/refresh tokens, logout, password reset, and
  role/permission-based access.
- **Vessels** — vessel records and details.
- **Trips** — trip creation and trip calculations.
- **Crew** — crew members and staffing.
- **Payroll** — payroll calculation, salary multipliers and per-vessel payroll.
- **Maintenance** — maintenance records and machines.
- **Inventory** — inventory items and stock movements.
- **Ledger & capital** — transactions, categories, capital payments and
  shareholder tracking.
- **Documents & attachments** — uploads, storage and document handling.
- **Notifications** — user notifications.
- **Reports** — operational and accounting reports with PDF and Excel export.
- **Subscriptions & billing** — subscription plans and accounts, with a sandboxed
  Razorpay integration.
- **Admin** — staff administration and legacy data import.
- **Health** — database and application health endpoints.
- **Role portals (web)** — `/owner`, `/staff/:section`, `/employee`,
  `/customer`, `/super-admin`, `/developer`, plus a portal gateway at `/`.

### Planned / in progress

- Migration of browser-local data to the Payload-managed cloud data model (see
  `MIGRATION.md`). The current focus is the Spring Boot backend as the source of
  truth; the Payload schema, access policies and record import are still in
  progress.
- Production Razorpay billing (the sandbox integration is the current
  implementation).
- Verified production OTP/SMS delivery hardening for all environments.

---

## User portals and roles

The web app exposes role-specific portals that share one backend:

| Portal | Route | Intended user |
| --- | --- | --- |
| Gateway | `/` | Entry point / login |
| Owner | `/owner` | Business owner |
| Staff | `/staff/:section` | Staff members (section-based) |
| Employee | `/employee` | Employee self-service |
| Customer | `/customer` | Customer |
| Super Admin | `/super-admin` | Platform super administrator |
| Developer | `/developer` | Developer access |

Payload CMS administration is served separately at `/admin`.

---

## Repository structure

```
kanakku/
├── backend/                 # Spring Boot REST API
│   ├── src/main/java/com/kanaku/erp/
│   │   ├── auth/            # login, OTP, JWT
│   │   ├── admin/           # staff admin, legacy import
│   │   ├── vessel/ trip/ crew/ payroll/
│   │   ├── maintenance/ ledger/ document/ notification/
│   │   ├── subscription/ report/ health/
│   │   ├── config/ security/ entity/ repository/ dto/ exception/ util/
│   │   └── KanakuErpBackendApplication.java
│   ├── src/main/resources/
│   │   ├── application.yml, application-prod.yml
│   │   └── db/migration/V1__…V8__*.sql   # Flyway migrations
│   ├── src/test/            # JUnit + Testcontainers tests
│   ├── .env.example
│   ├── pom.xml, mvnw, mvnw.cmd, .mvn/
├── src/                     # Next.js web frontend
│   ├── app/
│   │   ├── (frontend)/      # user-facing pages and portals
│   │   ├── (payload)/       # Payload admin & API routes (managed)
│   │   ├── components/      # React components (incl. ui/)
│   │   └── lib/             # API client, helpers, business logic
│   ├── assets/ collections/ lib/ styles/
│   └── payload.config.ts, payload-types.ts
├── mobile/                  # Flutter Android app
├── public/                  # static web assets (brand)
├── docs/                    # design and deployment documentation
├── tests/                   # frontend unit tests (node:test)
├── .env.example
├── package.json, next.config.ts, tsconfig.json
└── README.md
```

---

## Prerequisites

- **Java 17** (JDK)
- **MariaDB 10.x/11.x** (local server or Docker)
- **Node.js 24** and **pnpm 10**
- **Flutter SDK** (only for the mobile app)
- Git

The Maven and pnpm versions are pinned in the project (`mvnw`, `.mise.toml`).

---

## Environment variables

Never commit real secrets. Copy the example files and fill in local values.

### Frontend (project root)

```bash
cp .env.example .env.local
```

Key variable:

- `NEXT_PUBLIC_API_BASE_URL` — base URL of the backend API
  (default `http://localhost:8080/api/v1`).
- `NEXT_PUBLIC_SITE_URL` — public site URL (default `http://localhost:3000`).

> The Payload admin panel (`/admin`) relies on platform-provided environment
> variables and is normally run inside the Figma Make environment. The
> user-facing portals work locally with only `NEXT_PUBLIC_API_BASE_URL` set.

### Backend (`backend/`)

```bash
cp backend/.env.example backend/.env
```

The backend reads its configuration from environment variables defined in
`backend/src/main/resources/application.yml`. Groups include:

- **Database** — `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `DB_NAME`
- **Server / CORS** — `SERVER_PORT`, `APP_CORS_ORIGINS`
- **JWT** — `JWT_ISSUER`, `JWT_ACCESS_TTL_SECONDS`, `JWT_REFRESH_TTL_DAYS`,
  `JWT_PRIVATE_KEY_PEM`, `JWT_PUBLIC_KEY_PEM`, `JWT_KEY_ID`
- **OTP** — `APP_OTP_PROVIDER`, `OTP_PEPPER`, `OTP_TTL_SECONDS`,
  `OTP_COOLDOWN_SECONDS`, `OTP_MAX_ATTEMPTS`, `OTP_RATE_LIMIT`,
  `OTP_RATE_WINDOW_SECONDS`
- **Email (Gmail SMTP)** — `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`,
  `MAIL_PASSWORD`, `MAIL_FROM`, `APP_EMAIL_OTP_PROVIDER`
- **SMS** — `SMS_PROVIDER_URL`, `SMS_PROVIDER_API_KEY`, `SMS_SENDER_ID`
- **Security** — `STAFF_MAX_FAILED_ATTEMPTS`, `STAFF_LOCKOUT_MINUTES`,
  `DEMO_AUTH_ENABLED`
- **PII encryption** — `PII_ACTIVE_KEY_VERSION`, `PII_KEY_V1`
- **Storage** — `APP_STORAGE_PROVIDER`, `STORAGE_LOCAL_DIR`, `STORAGE_MAX_BYTES`
- **Billing (Razorpay)** — `BILLING_SANDBOX_ENABLED`, `RAZORPAY_KEY_ID`,
  `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `RAZORPAY_BASE_URL`

See `backend/.env.example` for a full, placeholder-only template.

---

## Running the backend

```bash
cd backend
# create the database first (Flyway will apply migrations on startup)
# e.g. CREATE DATABASE kanakku_db CHARACTER SET utf8mb4;

./mvnw spring-boot:run          # macOS/Linux
# or
.\mvnw.cmd spring-boot:run      # Windows PowerShell
```

- API base: `http://localhost:8080/api/v1`
- Health check: `http://localhost:8080/api/health`

Flyway applies `V1`–`V8` automatically. Do **not** edit or reorder existing
migrations.

---

## Running the web frontend

```bash
pnpm install
pnpm dev
```

- Frontend: `http://localhost:3000`
- Portals: `/owner`, `/staff`, `/employee`, `/customer`, `/super-admin`,
  `/developer`
- Payload admin: `http://localhost:3000/admin` (requires Payload/Figma
  environment configuration)

Make sure the backend is running and `NEXT_PUBLIC_API_BASE_URL` points to it.

---

## Running the mobile app

```bash
cd mobile
flutter pub get
flutter run      # with an Android device/emulator connected
```

Configure the API endpoint inside the app's client code for your environment.

---

## Testing

### Backend

```bash
cd backend
.\mvnw.cmd test      # Windows
./mvnw test          # macOS/Linux
```

Some integration tests use Testcontainers and require a running Docker daemon.
Unit tests can run without a database.

### Frontend

The frontend uses Node's built-in test runner:

```bash
node --test tests/*.test.cjs
```

### Type checking and production build (frontend)

```bash
npx tsc --noEmit
npx next build
```

---

## Local development URLs

| Service | URL |
| --- | --- |
| Web frontend | http://localhost:3000 |
| Backend API | http://localhost:8080/api/v1 |
| Health check | http://localhost:8080/api/health |
| Payload admin | http://localhost:3000/admin |

---

## Database overview

- **Engine:** MariaDB
- **Migrations:** Flyway, applied from
  `backend/src/main/resources/db/migration` (`V1`–`V8`).
- **Main domains:** users/roles/permissions, vessels, trips, crew, payroll,
  salaries, maintenance, inventory, ledger/transactions, capital, documents and
  attachments, notifications, subscriptions and billing, OTP challenges, and
  legacy import batches.
- Schema is managed exclusively through Flyway; Hibernate `ddl-auto` is `none`.

---

## Security notes

- `.env` files are excluded from version control. Only `.env.example` templates
  are committed, and they contain placeholders only.
- Secrets used by the app include database credentials, Gmail SMTP credentials,
  OTP pepper, JWT RSA key pair, PII encryption keys, and Razorpay keys. Keep
  them out of source, logs and client bundles.
- Only variables prefixed with `NEXT_PUBLIC_` are exposed to browser code; never
  place secrets behind a public prefix.
- PII is encrypted at rest (versioned key configuration).
- Do not disable CSRF/security defaults for production; run with the `prod`
  profile (`application-prod.yml`) for production deployments.
- Do not drop, reset or recreate production databases; migrations are additive
  and forward-only.

---

## Contributing

1. Create a feature branch.
2. Keep migrations forward-only (`V9+` for new changes); never edit `V1`–`V8`.
3. Do not commit secrets or generated build output.
4. Run the backend tests, frontend type check and production build before
   opening a pull request.

---

## License

No license has been declared for this project yet. Add one before public
distribution if required.
