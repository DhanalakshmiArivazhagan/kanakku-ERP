# KANAKU ERP – Production Deployment, API & Google Play Store Guide

## 1. Environment Variables (Backend Production)

Set these environment variables before starting the Spring Boot backend with `--spring.profiles.active=prod`:

| Variable | Description | Example / Notes |
|---|---|---|
| `DB_URL` | MariaDB JDBC URL | `jdbc:mariadb://127.0.0.1:3306/kanakku_db` |
| `DB_USERNAME` | MariaDB user | `kanaku_app` |
| `DB_PASSWORD` | MariaDB password | Strong secret |
| `APP_CORS_ORIGINS` | Allowed web origins | `https://app.kanakuerp.com` |
| `JWT_PRIVATE_KEY_PEM` | RS256 Private Key (PKCS#8 PEM) | Required in prod |
| `JWT_PUBLIC_KEY_PEM` | RS256 Public Key (X.509 PEM) | Required in prod |
| `OTP_PEPPER` | 32+ char secret pepper for OTP hashing | Random 64-hex string |
| `APP_OTP_PROVIDER` | `disabled` or `webhook` | Never `test` in prod |
| `SMS_PROVIDER_URL` | SMS gateway webhook URL | Provider endpoint |
| `SMS_PROVIDER_API_KEY` | SMS gateway API key | Provider secret |
| `PII_ACTIVE_KEY_VERSION` | Active encryption key version | `1` |
| `PII_KEY_V1` | Base64-encoded 32-byte AES-256 key | `openssl rand -base64 32` |
| `DEMO_AUTH_ENABLED` | Disable demo auth in production | `false` |
| `BILLING_SANDBOX_ENABLED` | Disable sandbox confirm in prod | `false` |
| `RAZORPAY_KEY_ID` | Razorpay Key ID | `rzp_live_...` |
| `RAZORPAY_KEY_SECRET` | Razorpay Key Secret | Secret |
| `RAZORPAY_WEBHOOK_SECRET` | Razorpay Webhook HMAC Secret | Secret |
| `STORAGE_LOCAL_DIR` | Attachment storage directory | `/var/lib/kanaku/uploads` |

## 2. Database Backup & Restore (MariaDB)

### Backup
```bash
mysqldump -u root -p --single-transaction --routines --triggers kanakku_db > kanakku_backup_$(date +%F).sql
```

### Restore
```bash
mysql -u root -p kanakku_db < kanakku_backup_YYYY-MM-DD.sql
```

Flyway migrations (`V1` through `V6`) run automatically on startup with `clean-disabled: true` and `validate-on-migrate: true`.

## 3. HTTPS Reverse Proxy (Nginx Example)

```nginx
server {
    listen 443 ssl http2;
    server_name api.kanakuerp.com;

    ssl_certificate /etc/letsencrypt/live/api.kanakuerp.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/api.kanakuerp.com/privkey.pem;

    client_max_body_size 20M;

    location / {
        proxy_pass http://127.0.0.1:8080;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

## 4. Local Startup Commands

1. **Start MariaDB** (`mysql` service on port 3306 with `kanakku_db` and `kanakku_test_db`).
2. **Start Spring Boot Backend**:
   ```powershell
   cd D:\kanakku\backend
   .\mvnw.cmd spring-boot:run
   ```
3. **Start Next.js Frontend**:
   ```powershell
   cd D:\kanakku
   $env:NEXT_PUBLIC_API_BASE_URL = "http://localhost:8080/api/v1"
   npx next dev --port 3000
   ```

## 5. Flutter Android SDK Setup & Release AAB Build

1. Install **Flutter SDK** (>= 3.3.0) and **Android SDK** (compileSdk 34, minSdk 24) and add `flutter\bin` to `PATH`.
2. Copy `mobile/android/key.properties.example` to `mobile/android/key.properties` and generate a release keystore:
   ```powershell
   keytool -genkey -v -keystore D:\kanakku\mobile\android\app\release-keystore.jks -keyalg RSA -keysize 2048 -validity 10000 -alias kanaku
   ```
3. Verify and build the signed Release AAB:
   ```powershell
   cd D:\kanakku\mobile
   flutter pub get
   flutter analyze
   flutter test
   flutter build appbundle --release --dart-define=KANAKU_API_BASE_URL=https://api.kanakuerp.com/api/v1
   ```
   Output AAB: `mobile/build/app/outputs/bundle/release/app-release.aab`

## 6. Google Play Store Release Checklist & Assets

- **App Icon**: 512×512 px PNG (32-bit, no alpha transparency).
- **Feature Graphic**: 1024×500 px PNG/JPEG.
- **Screenshots**: Minimum 2 phone screenshots (1080×1920 or 16:9 / 9:16), plus 7-inch/10-inch tablet screenshots if targeting tablets.
- **Data Safety Form**:
  - Personal info: Name, Phone number, Email address (account authentication & crew payroll).
  - Financial info: Payment history & masked crew bank/UPI details (encrypted at rest via AES-256-GCM).
  - Data encrypted in transit (HTTPS/TLS) and users can request account/data deletion.
- **Privacy Policy Draft**:
  - KANAKU ERP collects owner phone/email, vessel registration, trip accounting, and crew payroll/bank details solely to operate fishing business accounting and payroll. PII (IFSC, UPI, bank details) is encrypted at rest and masked in API responses. Data is never sold to third parties.

## 7. Core REST API Endpoints (`/api/v1`)

- **Auth & Profile**: `POST /auth/otp/send`, `POST /auth/otp/verify`, `POST /auth/owner/register`, `POST /auth/owner/login`, `POST /auth/staff/login`, `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me`, `PUT /auth/me`
- **Vessels**: `GET /vessels`, `GET /vessels/{id}`, `POST /vessels`, `PUT /vessels/{id}`
- **Trips & Attendance**: `GET /vessels/{vesselId}/trips`, `POST /vessels/{vesselId}/trips`, `GET /trips/{tripId}`, `PUT /trips/{tripId}`, `DELETE /trips/{tripId}`, `GET /trips/{tripId}/attendance`, `PUT /trips/{tripId}/attendance`
- **Crew & Payroll**: `GET /vessels/{vesselId}/crew`, `POST /vessels/{vesselId}/crew`, `PUT /crew/{crewId}`, `DELETE /crew/{crewId}`, `GET /vessels/{vesselId}/payroll/salaries`, `PUT /vessels/{vesselId}/payroll/salaries`, `POST /vessels/{vesselId}/payroll/salaries/{salaryId}/approve`, `GET /vessels/{vesselId}/payroll/transfers`, `POST /vessels/{vesselId}/payroll/transfers`, `GET /vessels/{vesselId}/payroll/audit`
- **Maintenance, Nets, Capital, Inventory**: `/vessels/{vesselId}/equipment`, `/vessels/{vesselId}/machines`, `/machines/{assetId}/records`, `/vessels/{vesselId}/nets`, `/vessels/{vesselId}/capital`, `/capital/{capitalId}/payments`, `/vessels/{vesselId}/inventory`, `/inventory/{itemId}/movements`
- **Ledger, Documents, Notifications, Reports**: `/ledger/categories`, `/vessels/{vesselId}/transactions`, `/vessels/{vesselId}/documents`, `/documents/expiring`, `/documents/{docId}/attachments`, `/notifications`, `/reports/vessels/{vesselId}/summary`, `/reports/vessels/{vesselId}/monthly`, `/reports/vessels/{vesselId}/yearly`, `/reports/vessels/{vesselId}/trips.{csv|xlsx|pdf}`
- **Subscriptions & Razorpay**: `GET /subscriptions/plans`, `GET /subscriptions/account`, `POST /subscriptions/coupons/validate`, `POST /subscriptions/orders`, `POST /subscriptions/verify`, `GET /subscriptions/payments`, `GET /subscriptions/payments/{paymentId}/receipt`, `POST /subscriptions/payments/{paymentId}/refund`, `POST /webhooks/razorpay`
- **Staff, Audit & Legacy Import**: `GET /staff`, `POST /staff`, `POST /staff/{staffId}/vessels`, `GET /audit`, `POST /import/legacy`
