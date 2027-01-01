# Campus Wallet — PostgreSQL Integration Plan and Migration Approach

Status: **draft for review** (Theophilus: financial data model, Moses: security and permissions).
Owner: Ayo (backend).
Last updated: 1 January 2027.

---

## 1. Database technology

| Item | Decision |
| --- | --- |
| Database | PostgreSQL |
| Language | SQL through parameterised queries from TypeScript (`pg`) |
| Production hosting | Not signed off yet. Must meet Nigerian data-location, security, backup and recovery requirements (Layer3Cloud under consideration) |
| Local development | Real PostgreSQL if installed, or PGlite (`pglite://`) for a quick start without an install. PGlite is PostgreSQL compiled to WebAssembly and runs the same migrations |
| Tests | PGlite in memory. `database/migrations` are applied in every test run |

No ORM. SQL stays explicit and reviewable. TypeScript types are mapped by hand in each
module's repository file.

---

## 2. Schema conventions

1. Table and column names are `snake_case`. Tables are plural (`users`, `sessions`).
2. Primary keys are `uuid` with `gen_random_uuid()`.
3. Times are `timestamptz` in UTC. The API returns ISO 8601 UTC strings.
4. **Money is integer kobo** (`bigint` or `integer` with a positive CHECK). Never floats,
   never `numeric` with decimals for wallet amounts.
5. Enum-like values use `text` plus a CHECK constraint for v1. This keeps migrations
   simple and easy to review. A type change needs a new migration.
6. Every table has `created_at timestamptz NOT NULL DEFAULT now()`. Mutable tables add
   `updated_at`.
7. Successful financial records are never deleted. Reversals use new compensating rows.
8. All foreign keys are named with constraints so violations can be handled by name.
9. Secrets are never stored in plain text. Passwords, PINs, OTP codes and session tokens
   are stored as hashes.

---

## 3. Migration approach

- Files live in `/database/migrations` and are named `NNNN_description.sql`
  (for example `0001_identity.sql`).
- Migrations are **forward-only**. An applied migration must never be edited. The runner
  stores a SHA-256 checksum in `schema_migrations` and refuses to run when an old file
  changed. Fix a mistake with a new migration.
- The runner is `apps/api/src/db/migrate.ts`. Run it with `npm run api:migrate`.
- Each migration runs inside one transaction together with its `schema_migrations` insert.
- The API does **not** migrate itself on startup. Migrations are a deliberate step in
  deployment: backup → migrate → deploy the new API.
- One reviewed change per migration. A migration and the code that needs it go in the
  same pull request, or the code handles both the old and the new schema.
- Database changes are reviewed by Theophilus (data model) and Moses (permissions,
  sensitive columns) before merge.
- **Do not create financial tables without Theophilus's agreed design.** Migration `0001`
  contains identity tables only.

### `schema_migrations` table

```sql
CREATE TABLE IF NOT EXISTS schema_migrations (
  version text PRIMARY KEY,
  name text NOT NULL,
  checksum text NOT NULL,
  applied_at timestamptz NOT NULL DEFAULT now()
);
```

---

## 4. Connection and transaction plan

- One shared `pg.Pool` per API process, `max: 10` connections, 5 second connect timeout,
  30 second idle timeout. Values come from config so staging can be tuned.
- All queries use parameters (`$1`, `$2`, ...). No input is joined into SQL text.
- Every money or multi-row state change runs in one transaction through
  `db.transaction(async (tx) => ...)`. If any step fails, everything rolls back.
- Row locks (`SELECT ... FOR UPDATE`) are used where two requests could change the same
  row (for example an OTP challenge, a wallet account balance or an idempotency key).
- Transactions are short. No external provider call (Paga, SMS) inside a database
  transaction. Pattern: write a `pending` record → commit → call the provider → write the
  result in a new transaction.
- In production the connection must use TLS (`sslmode=require` or stricter) and a
  least-privilege database role.

### Database roles (proposal for Moses)

| Role | Rights | Used by |
| --- | --- | --- |
| `cw_migrator` | Owns schema, can run DDL migrations | Deployment pipeline only |
| `cw_app` | Read/write on app tables (no DDL, no table owner rights) | API process |
| `cw_readonly` | Read-only views for reporting, if needed | Future admin/reporting tools |

Separate roles, different passwords, no superuser for the API. Backups, point-in-time
recovery and restore tests are Moses's deliverable before production.

---

## 5. Implemented schema — migration `0001_identity.sql`

Scope: identity, OTP challenges and login sessions. Owner: Ayo. No financial tables.

### `users`

| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid PK | |
| `full_name` | text | 3–120 characters |
| `email` | text | lower-case, unique |
| `phone` | text | E.164 `+234XXXXXXXXXX`, unique, CHECK pattern |
| `password_hash` | text | scrypt hash string |
| `pin_hash` | text | scrypt hash string (transaction PIN) |
| `account_number` | text | 10 digits, unique. Wallet account number shown in the app |
| `university` | text | default `''` (registration does not collect it yet) |
| `matric_number` | text, null | for the student profile later |
| `kyc_status` | text | `unverified` / `pending` / `verified` / `failed` |
| `kyc_tier` | smallint | 0, 1 or 2 |
| `created_at`, `updated_at` | timestamptz | |

Wallet balances are **not** stored here. Once the wallet module exists, balances will come
from the ledger (Theophilus's design), not from a mutable column on `users`.

### `otp_challenges`

Pending registrations waiting for OTP verification.

| Column | Notes |
| --- | --- |
| `registration_id` | uuid PK, returned to the app as `registrationId` |
| `full_name`, `email`, `phone` | proposed account data |
| `password_hash`, `pin_hash` | already hashed before insert |
| `otp_hash` | HMAC-SHA256 of the code (never the code itself) |
| `otp_expires_at` | expiry time |
| `attempts` | wrong tries so far, max 5 before a new code is needed |
| `resend_count` | resends so far, max 5 |
| `consumed_at` | set when the OTP succeeds; consumed rows cannot be reused |
| `created_at` | for a future cleanup job |

### `sessions`

One row per login. Also the base for the device list endpoint later.

| Column | Notes |
| --- | --- |
| `id` | uuid PK |
| `user_id` | FK to `users`, cascade delete |
| `token_hash` | SHA-256 of the bearer token, unique |
| `device_name`, `platform` (`mobile`/`web`), `location` | device info |
| `expires_at`, `revoked_at` | lifetime and logout/removal |
| `created_at`, `last_used_at` | audit fields |

### Retention (open with Moses)

- Expired or consumed `otp_challenges` rows: propose deleting after 24 hours by a
  scheduled job.
- Expired or revoked `sessions`: propose deleting after 30 days.
- Audit logs: retention period to be decided before they are added.
- NIN and KYC data: not stored yet. Needs NDPR review before the KYC module is built.

---

## 6. Planned schema areas (not created yet)

These areas come from the handover (section 4). They need Theophilus's financial design
and Moses's review before any migration is written. **No table below exists yet.**

| Area | Purpose | Lead | Open questions to settle first |
| --- | --- | --- | --- |
| `wallet_accounts` | One main wallet and one offline vault per student. Account number, status | Theophilus | Ledger-derived balance or cached balance? Vault is a second account or a sub-account? |
| `ledger_transactions` | One row per financial event: id, reference (unique), type, status, amount kobo, fee kobo, created_at | Theophilus | What is the transaction reference format? Does a pending transfer hold funds? |
| `ledger_entries` | Double-entry lines linked to a ledger transaction: account, direction, amount kobo | Theophilus | Chart of accounts: customer funds, provider clearing, fees, reversals |
| `holds` / reserved funds | Money reserved for pending transfers and QR vouchers | Theophilus | Hold, or debit only on completion? Expiry and release rules |
| `payment_requests` | Idempotency records for money POST requests (user + key + request hash + response) | Ayo + Theophilus | TTL and conflict behaviour for a reused key with a different body |
| `provider_transactions` | Paga or biller requests: reference, provider reference, status, raw response (restricted columns) | Ayo | Which provider covers which service |
| `qr_vouchers` | Offline QR vouchers: code, signed payload, amount, status, expiry, funding account | Theophilus + Moses | Payload format, signing keys, replay protection, sync rules |
| `merchants` and `collections` | Campus merchants, dues and levies, payment records | Ayo + Theophilus | Who creates collections? Can students pay part? School payout |
| `notifications`, `user_settings`, `devices`/push tokens | Profile settings and notification delivery | Ayo | Push provider, settings defaults |
| `audit_logs` | Who did what and when for sensitive actions | Ayo + Moses | Events to log, retention, who can read |
| `kyc_submissions` | NIN and liveness results (sensitive, encrypted or tokenised) | Ayo + Moses | Provider choice, what may be stored, NDPR rules |

---

## 7. Verification done

- `0001_identity.sql` applied on PGlite through the real migration runner (twice: second
  run applies nothing and keeps the checksum record).
- API integration tests run every migration in a fresh in-memory database (26 tests pass).
- Register → verify OTP → `/auth/me` → login flow run against a running API process with
  a file-based PGlite database.

Not yet done: a run against a real PostgreSQL server (needs PostgreSQL installed or a
staging instance), role permissions, backup and restore tests.
