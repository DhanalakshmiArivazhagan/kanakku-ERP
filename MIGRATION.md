# KANAKU backend transition status

The pre-transition app is preserved at `b8104b2`. Its frontend, assets,
browser-storage keys, reports, and tests have been ported into the Next.js
template. `/staff` replaces the old application `/admin` path; Payload owns
`/admin`. The browser-only legacy router is isolated behind a client boundary.

This is a frontend transition, **not a completed cloud-data or auth migration**.
No browser records were uploaded, overwritten, or deleted. The existing
unconfigured Supabase adapter remains disabled; it is not the connected Payload
backend. Signing in by demo phone number is not verified OTP authentication.
Browser-local role checks and audit entries are not production security.

## Durable-data inventory and next migration stage

- Workspaces, vessels, trips, expenses, equipment, maintenance and expiry
  documents: operational, owner-scoped Payload records.
- Employees, attendance, monthly payroll, bank details and sandbox payment
  records: private owner-scoped records; keep bank details out of staff exports.
- Subscriptions, coupon rules, developer grants and audit events: server-owned
  records; enforce permissions and grant expiry on the server.
- App users: separate auth-enabled Users collection, not Payload Admins.
  Real phone authentication requires an OTP provider and verified identity before
  binding any imported record to a user.
- Navigation, translations, calculation constants and brand artwork: remain
  source-controlled presentation/application logic.
- Fictional crew/bank fixtures: demo-only; never seed them into real accounts.

Preserve browser data until verified import and read-back succeed. Do not infer
ownership from a phone string or expose anonymous cloud reads. Do not silently
merge workspaces with matching vessel IDs. Use authenticated, explicit import
with idempotent source IDs and preserve ambiguous records for review.

Schema, access policies, provider setup, record import and switching reads/writes
to Payload remain pending. The connected backend alone does not make existing
device records available on another device or preview origin. Payments remain
the existing sandbox implementation.
