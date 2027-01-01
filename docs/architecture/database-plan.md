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
2. Primary keys are `uuid` with `gen_random_uuid()` (collection ids are readable text ids).
3. Times are `timestamptz` in UTC. The API returns ISO 8601 UTC strings.
4. **Money is integer kobo** (`bigint` with positive CHECK constraints). Never floats,
   never `numeric` with decimals.
5. Enum-like values use `text` plus a CHECK constraint. A change needs a new migration.
6. Mutable tables have `updated_at`; event tables keep `created_at`.
7. Successful financial records are never deleted. Reversals use new compensating entries.
8. Foreign keys and unique constraints are named so violations can be handled by name.
9. Secrets are never stored in plain text. Passwords, PINs, OTP codes and session tokens
   are stored as hashes.

---

## 3. Migration approach

- Files live in `/database/migrations` and are named `NNNN_description.sql`
  (`0001_identity.sql`, `0002_finance.sql`).
- Migrations are **forward-only**. An applied migration must never be edited. The runner
  stores a SHA-256 checksum in `schema_migrations` and refuses to run when an old file
  changed. Fix a mistake with a new migration.
- The runner is `apps/api/src/db/migrate.ts`. Run it with `npm run api:migrate`.
- Each migration runs inside one transaction together with its `schema_migrations` insert.
- The API does **not** migrate itself on startup. Deployment order: backup → migrate →
  deploy the new API.
- One reviewed change per migration. A migration and the code that needs it go in the
  same pull request, or the code handles both the old and the new schema.
- Database changes are reviewed by Theophilus (data model) and Moses (permissions,
  sensitive columns) before merge.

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
  30 second idle timeout.
- All queries use parameters (`$1`, `$2`, ...). No input is joined into SQL text.
- Every money or multi-row state change runs in one transaction through
  `db.transaction(async (tx) => ...)`. If any step fails, everything rolls back.
- Row locks (`SELECT ... FOR UPDATE`) are used for OTP challenges, QR vouchers,
  collections and session rows where two requests could change the same row. Unique
  constraints back up the locks (`collection_payments_once`, `idempotency_keys` primary
  key, `otp_challenges.registration_id` consumed flag).
- **When Paga is added, no external provider call may sit inside a database transaction.**
  Pattern: write `pending` record → commit → call provider → write result in a new
  transaction. The current mock provider is synchronous and runs inside the transaction.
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

## 5. Implemented schema

### `0001_identity.sql` — identity, OTP and sessions

- **`users`**: id, full_name, email (lower-case, unique), phone (E.164 `+234...`, unique),
  password_hash, pin_hash (scrypt strings), account_number (10 digits, unique), university
  (default `''`), matric_number, kyc_status, kyc_tier, created_at, updated_at.
  Wallet balances are **not** stored here; balances come from the ledger.
- **`otp_challenges`**: registration_id, full_name, email, phone, password_hash, pin_hash,
  otp_hash (HMAC-SHA256), otp_expires_at, attempts, resend_count, consumed_at, created_at.
- **`sessions`**: id, user_id, token_hash (SHA-256, unique), device_name, platform
  (`mobile` / `web`), location, expires_at, revoked_at, created_at, last_used_at.

### `0002_finance.sql` — ledger, wallet, QR, payments, collections, notifications

| Table | Purpose |
| --- | --- |
| `banks` | NIP bank list for `GET /banks` (7 banks seeded) |
| `collections` | Campus dues and levies (5 samples seeded, ids `col_*`) |
| `collection_payments` | One payment row per student per collection (unique constraint) |
| `ledger_accounts` | Chart of accounts. User wallets (`main`, `vault`) + system clearing accounts (`system:deposits`, `system:provider_settlement`, `system:collections`, `system:qr_clearing`) |
| `ledger_transactions` | One row per user-visible transaction: reference (unique), type, direction, title, status (`pending`/`completed`/`failed`), status_note, amount_kobo, fee_kobo, wallet, counterparty fields, remark, details (jsonb), simulated, created_at, completed_at |
| `ledger_entries` | Double-entry lines: transaction_id, account_id, direction (`debit`/`credit`), amount_kobo, created_at. The application enforces that debits = credits per transaction on every posting |
| `idempotency_keys` | PK (user_id, key), request_hash, status_code, response_body (jsonb), created_at |
| `qr_vouchers` | Sender, code (unique), payload, amount_kobo, note, status (`active`/`scanned`/`expired`/`cancelled`), transaction_id (pending `qr_send`), scanned_by_user_id, scanned_at, created_at, expires_at |
| `notifications` | user_id, title, body, kind, transaction_id, read, created_at |
| `user_settings` | One row per user with the five boolean settings |

How balances work: user wallet balance = sum(credits) − sum(debits) on that account.
Pending QR vouchers reserve vault money through a pending `qr_send` transaction, so
available vault = vault balance − pending `qr_send` amounts. Test deposits debit
`system:deposits`, payments and completed transfers credit `system:provider_settlement`,
collections credit `system:collections`, and QR receive moves money through
`system:qr_clearing` (sender journal + receiver journal, both balanced).

Ledger design questions for Theophilus before Paga goes live:

1. Holds for pending transfers: reserve (hold) or debit only on completion? Current mock
   does not debit pending transfers.
2. Transfer and bill fees: fee_kobo exists on transactions but the mock uses 0. Which
   system account receives fees?
3. Tier limits and daily limits per KYC tier.
4. Reversal/refund journals: which accounts and status notes for Paga reversals?
5. QR clearing model: is the two-journal clearing approach approved, or should pending
   vouchers sit in a separate hold table?
6. Whether `ledger_transactions` stays one table for all user-visible transaction types.

### Retention (open with Moses)

- Expired or consumed `otp_challenges` rows: propose deleting after 24 hours by a
  scheduled job.
- Expired or revoked `sessions`: propose deleting after 30 days.
- Idempotency keys: propose keeping 7 days (or the life of the transaction plus a margin).
- Notifications: retention to be agreed.
- Audit logs: retention period to be decided before they are added.
- NIN and KYC data: not stored (only kyc_status and kyc_tier on users). Needs NDPR review
  before real KYC data is stored.

---

## 6. Not built yet

| Area | Purpose | Lead | Open questions first |
| --- | --- | --- | --- |
| `provider_transactions` | Paga or biller requests: reference, provider reference, status, restricted raw response | Ayo | Provider status mapping, webhook storage |
| `payment_requests` | Covered by `idempotency_keys` for now; may split later | Ayo | TTL and archive policy |
| `merchants` and collection admin tables | Who creates collections, school accounts and payouts | Ayo + Theophilus | Partial payments, fees, school settlement |
| `qr_vouchers` offline fields | Signed payload, device binding, sync status when offline protocol agreed | Theophilus + Moses | Protocol format and keys |
| `push_tokens` / `devices` | Push notification tokens and delivery | Ayo | Push provider |
| `audit_logs` | Who did what and when for sensitive actions | Ayo + Moses | Events, retention, access |
| `kyc_submissions` | Real NIN/liveness result storage (encrypted/tokenised) | Ayo + Moses | Provider choice, NDPR rules |
| `users` profile fields | Profile update (name, phone, email) with OTP re-verification | Ayo | Endpoint design |
| Biller catalogue tables | Move `GET /billers` data from code to database | Ayo | When prices must change without a deploy |

---

## 7. Verification done

- `0001_identity.sql` and `0002_finance.sql` applied through the real migration runner on
  PGlite (`npm run api:migrate`); a second run applies nothing and checks the checksums.
- API integration tests run every migration in a fresh in-memory database (63 tests pass).
  Each money test group checks double-entry integrity: every completed journal balances
  and pending/failed journals post no entries.
- A live flow was run against a running API process with a file-based PGlite database:
  two users → deposit → vault move → QR create/resolve/receive → transfer (and idempotent
  repeat) → airtime → collection payment → settings, devices, KYC, notifications. Balances
  matched the ledger.

Not yet done: a run against a real PostgreSQL server (needs PostgreSQL installed or a
staging instance), role permissions, backup and restore tests, and concurrency tests on
real PostgreSQL.
