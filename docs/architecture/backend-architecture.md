# Campus Wallet — Backend Architecture

Status: **draft for review** (Theophilus for wallet/financial, Moses for security).
Owner: Ayo (backend and API developer).
Last updated: 1 January 2027.
Scope: all mobile-contract modules are implemented against a **mock payments provider**.
No real money, no Paga calls and no live customer data are used in this build.

---

## 1. What this delivery contains

| Item | Status |
| --- | --- |
| Team monorepo folders (`apps/mobile`, `apps/api`, `packages/contracts`, `database/migrations`, `docs/...`) | Done |
| Shared API contracts (`@campus-wallet/contracts`), all modules | Done, types only |
| Node.js + TypeScript backend (Express 5, strict TypeScript, Zod, pino, helmet) | Done |
| PostgreSQL migrations `0001_identity`, `0002_finance` + forward-only runner | Done |
| Auth: register, resend OTP, verify OTP, login, unlock (app lock), logout, `/auth/me` | Done, tested |
| Wallet with double-entry ledger: wallet, transactions, banks, account lookup, transfers, vault moves, test deposits | Done, mock provider, tested |
| Offline QR vouchers: create, get, cancel, resolve, receive (reserved funds, single use, expiry) | Done, server-side voucher rules, tested |
| Payments: airtime, data, electricity, TV, internet + customer validation + catalogue endpoint | Done, mock provider, tested |
| Campus collections: list, get, pay once | Done, seeded collections, tested |
| Profile: notifications, settings, devices, change PIN, change password | Done, tested |
| KYC submission (simulation) | Done, tested |
| Paga Sandbox integration | Plan only (`paga-sandbox-plan.md`) |
| SMS OTP delivery, real deposits/virtual accounts, admin tools, push notifications, profile update, token refresh | Not started (open items) |

---

## 2. Repository layout

```
campus-wallet/
  apps/
    mobile/                  React Native + Expo app (frontend lead)
    api/                     Node.js + TypeScript backend (Ayo)
  packages/
    contracts/               Agreed API request/response types. No secrets.
  database/
    migrations/              0001_identity.sql, 0002_finance.sql
  docs/
    api/                     backend-api.md
    architecture/            backend-architecture.md, database-plan.md, paga-sandbox-plan.md
    security/                Moses's documents (not yet added)
    financial-design/        Theophilus's documents (not yet added)
  package.json               Workspaces for apps/api and packages/contracts
  .env.example               Backend environment variables (no real values)
  README.md
```

Branches: `main` (stable), `develop` (integration, pull requests go here),
`feature/mobile`, `feature/wallet`, `feature/security`, `feature/backend`.

---

## 3. Backend modules (`apps/api/src/modules`)

| Module | Folder | Status |
| --- | --- | --- |
| Authentication | `auth/` | Done |
| KYC | `kyc/` | Done (simulation) |
| Ledger core | `ledger/` | Done (accounts, balances, balanced postings, idempotency, transactions) |
| Wallet and transfers | `wallet/` | Done (mock provider) |
| Offline QR vouchers | `qr/` | Done (server-side voucher rules; offline protocol still open with Theophilus + Moses) |
| Payments and bills | `payments/` | Done (mock provider, static catalogues) |
| Campus collections | `collections/` | Done (seeded; admin creation open) |
| Profile, settings, notifications, devices | `profile/` | Done |
| Paga integration | — | Plan only |
| Audit and admin | — | Not started |

### Layer rules

1. **Routes** validate the request, call one service method and send the response.
2. **Services** own business rules. They call the ledger and repositories through a `Db`
   or transaction handle.
3. **Repositories** own SQL. Parameterised queries only.
4. **Ledger** is the only place that writes ledger accounts, transactions and entries.
   Money modules post balanced journals through `ledger.ts`.
5. The frontend never calculates balances or declares a payment successful.

### Request lifecycle

`helmet` → CORS → request id + structured log (secrets redacted) → JSON body limit 100 KB →
auth rate limit → Zod validation → authenticate → service → PostgreSQL transaction →
response.

Every error returns `{ message, code, details? }`. Validation errors add
`details.errors`. Unknown errors are logged and return `500 INTERNAL_ERROR`.

---

## 4. Money and ledger rules implemented

- Amounts are integer kobo (`bigint` in SQL, safe integer in TypeScript). Never floats.
- **Double-entry ledger**: `ledger_accounts`, `ledger_entries` (debit/credit) and
  `ledger_transactions` (one row per user-visible transaction). Every completed journal
  balances (debits = credits); `postEntries` rejects an unbalanced journal and tests check
  the whole ledger after each flow.
- Balance = credits − debits on the user's account. User wallets: `main` and `vault`.
- System clearing accounts: `system:deposits`, `system:provider_settlement`,
  `system:collections`, `system:qr_clearing`.
- The API is the only authority for balances and statuses. The phone reloads `/wallet`
  and `/transactions` after every action.
- Successful records are never deleted. Pending or failed records stay in history with no
  ledger entries. Reversal/refund flows use compensating entries when Paga is added.
- Every transaction has a unique reference `CW-YYYYMMDD-XXXXXX`.
- Money `POST` requests accept an `Idempotency-Key` header. `POST /transfers` also accepts
  `idempotencyKey` in the body (mobile v1) and requires one. The same key with the same
  request returns the original response and moves no money again; the same key with
  different details returns `409 IDEMPOTENCY_CONFLICT`.
- A button press never counts as success. The stored status decides what the app shows.

### Module rules

| Action | Effect | Ledger entries |
| --- | --- | --- |
| Test deposit (`POST /wallet/deposits/test`, non-production only) | Main Wallet +amount | debit `system:deposits`, credit user main |
| Vault move (Main → Vault only) | Main −amount, Vault +amount | debit user main, credit user vault |
| Transfer completed | Main −amount | debit user main, credit `system:provider_settlement` |
| Transfer pending / failed (test remark `[pending]` / `[failed]`, mock only) | No balance change | none |
| Airtime, data, electricity, TV, internet | Main −amount | debit user main, credit `system:provider_settlement` |
| Collection payment | Main −amount, collection paid once | debit user main, credit `system:collections` |
| QR create | Vault balance unchanged; amount **reserved** by a pending `qr_send` transaction | none yet |
| QR receive | Sender Vault −amount, receiver Vault +amount, voucher marked `scanned` | sender journal: debit sender vault, credit `system:qr_clearing`; receiver journal: debit clearing, credit receiver vault |
| QR cancel / expiry | Reservation released; pending `qr_send` becomes `failed` | none |

Vault rule from the product brief: QR money received always enters the Offline Vault.
Main → Vault is the only way to add to the vault. There is no Vault → Main endpoint.

`pending` transfers do **not** hold funds yet (same as the mobile mock). When Paga is
connected, a provider call must not sit inside a database transaction: write pending →
commit → call provider → write result. The current mock provider is synchronous and runs
inside the transaction. **Theophilus to confirm hold rules for real pending transfers.**

QR note: the server issues a test payload `campuswallet://test-qr/<code>?amount=<kobo>`.
The offline cryptographic protocol (signing, device binding, offline verification, replay
protection, sync) is **not designed yet**. The server-side rules (reserved funds, single
use, expiry, ownership check, clearing account) are in place. Needs Theophilus + Moses
sign-off before any offline real-money use.

---

## 5. Decisions made in this delivery

| Topic | Decision | Notes |
| --- | --- | --- |
| Payments provider | `PAYMENTS_PROVIDER=mock` (dev/test) or `paga` (production only) | Paga is not implemented yet. Production config requires `paga`, and startup refuses until the provider exists. No mock money in production |
| `simulated` flag | On while the provider is mock | Mobile shows TEST MODE labels |
| Test rules | Same as the mobile mock: transfer remark `[pending]`/`[failed]`; NIN starting `0000` fails, ending `00` pending; meters/smart cards/customer IDs ending `0000` fail; account `058:0123456789` resolves to Amina Bello; KYC and test deposits | Mock provider only; tags ignored with a real provider |
| Minimum amounts | ₦100 for transfers, vault moves, QR, deposits and most bills; ₦50 for airtime | Same messages as the app |
| Banks | `GET /banks` from the `banks` table (7 NIP banks seeded) | Account lookup uses the test directory until Paga |
| Biller catalogues | `GET /billers` returns networks, bundles, discos, TV and internet plans from code | Move to database tables when prices must change without a deploy |
| Collections | 5 sample collections seeded in migration `0002`; one payment per student per collection (unique constraint) | Admin creation, partial payment, fees and school payout are open with Theophilus |
| Notifications | Created by the server on money actions, PIN/password changes | Push delivery (Expo push or other) is not built |
| Devices | Login sessions (`sessions` table). Current device cannot be removed; removing another device revokes its session and token | Location is empty/Unknown until a geo source is agreed |
| KYC | Simulation only. Test rules decide success/pending/failed. The NIN is **never stored or logged** | Real provider, liveness capture and NDPR review open with Moses |
| OTP | `test` channel only in development; production requires `sms`, which is not implemented yet (server refuses to start) | SMS provider decision needed |
| Idempotency | `Idempotency-Key` header for all money POSTs; body `idempotencyKey` still required for `/transfers` (mobile v1) | Stored per user as request hash + response |
| Session | 24h bearer token, hash stored; no refresh endpoint yet | Open with Moses |
| Rate limits | Auth routes only (20 per 15 min per IP default) | In-memory; shared store needed for more than one API instance |

---

## 6. Security controls (for Moses's review)

Implemented:

- scrypt hashes for passwords and PINs; HMAC-SHA256 with `OTP_PEPPER` for OTP codes;
  SHA-256 hash for session tokens. No plain-text secrets stored.
- No secrets in responses or in the mobile app.
- Zod validation on every body/query. Unknown fields are dropped.
- Parameterised SQL everywhere. Transactions with row locks (`FOR UPDATE`) for OTP
  challenges, QR vouchers and collections. Unique constraints stop double payment and
  duplicate OTP use. Balanced-journal check in the ledger helper.
- Per-user authorisation on every resource (wallet, transactions, vouchers, notifications,
  devices, collections status). Cross-student access returns 404/validation errors.
- `helmet`, CORS off by default (allow list via `CORS_ORIGINS`), request logs redact
  `Authorization`, cookies, passwords, PINs, OTP and NIN.
- Rate limiting and OTP attempt/resend limits.
- Login uses one message for wrong password and unknown account and does the same hash
  work.
- Production config checks: no test OTP channel, no mock payments provider, no wildcard
  CORS, long `OTP_PEPPER`.

Open with Moses:

1. Per-account lockout for wrong PIN/password (currently per-IP rate limit only).
2. Shared rate-limit store (Redis or equivalent) for multiple instances.
3. Refresh tokens / session rotation; session cleanup jobs; OTP challenge retention.
4. Real biometric assertion design (currently a labelled `biometric_test` simulation).
5. KYC provider, NIN handling and NDPR retention rules.
6. HTTPS termination, secret manager, least-privilege database roles, backups and restore
   tests.
7. Offline QR protocol sign-off (with Theophilus).
8. Payload size limits per route and audit log module.

---

## 7. Configuration

Copy `.env.example` at the repo root to `.env` (or `apps/api/.env`). Values are validated
at startup; the server does not start with bad config.

| Variable | Default | Purpose |
| --- | --- | --- |
| `NODE_ENV` | `development` | `development`, `test` or `production` |
| `HOST` / `PORT` | `127.0.0.1` / `4000` | Listen address. Mobile device testing needs a reachable host |
| `DATABASE_URL` | `pglite://memory` | `postgres://...` for PostgreSQL, or `pglite://...` for local quick start |
| `OTP_CHANNEL` | `test` | `test` (development only) or `sms` (not implemented yet) |
| `OTP_TTL_MINUTES` | `10` | OTP lifetime |
| `OTP_PEPPER` | dev value | HMAC pepper for OTP codes. Required in production (32+ characters) |
| `SESSION_TTL_HOURS` | `24` | Login session lifetime |
| `CORS_ORIGINS` | empty | Comma-separated browser origins |
| `PAYMENTS_PROVIDER` | `mock` | `mock` (dev/test) or `paga` (production only; not implemented yet) |
| `LOG_LEVEL` | `info` | pino log level |
| `TRUST_PROXY` | `false` | Set only behind a trusted reverse proxy |
| `AUTH_RATE_LIMIT_WINDOW_MINUTES` / `AUTH_RATE_LIMIT_MAX` | `15` / `20` | Auth rate limit |

**Never commit real values.** Production secrets go in the secret manager Moses approves.

---

## 8. Run and test locally

```bash
# from the repo root
npm install
cp .env.example .env
npm run api:migrate      # applies 0001_identity and 0002_finance
npm run api:dev          # http://127.0.0.1:4000
curl http://127.0.0.1:4000/health
```

PGlite quick start has no PostgreSQL install and loses data on restart
(`pglite://memory`) or keeps it in an ignored folder (`pglite://./.data/dev`). Staging and
production must use real PostgreSQL (`postgres://...`).

Checks:

```bash
npm run api:typecheck    # tsc --noEmit (strict)
npm run api:test         # 63 tests, Vitest + Supertest, PGlite in memory
npm run api:build        # compiles to apps/api/dist
```

### Test coverage

- Env validation, health check.
- Auth: register, OTP verify/lock/expiry/resend, login, me, logout, unlock, rate limit.
- Wallet: zero start, test deposits, transactions list/get, isolation between students.
- Banks list and account resolution.
- Vault moves, transfers (completed/pending/failed), idempotency (repeat and conflict).
- QR create/reserve, resolve, receive, reuse block, cancel, expiry, wrong PIN.
- Airtime, data, electricity, TV, internet, validations, low balance.
- Collections list/get/pay once/block second payment.
- Notifications read/read-all, settings patch, biometric switch, devices removal,
  change PIN/password, KYC.
- Ledger balance check (`assertLedgerBalanced`) in every money test group.

### Not tested yet

- Real PostgreSQL server (tests use PGlite; a staging run is still needed).
- SMS OTP delivery and Paga sandbox (not implemented).
- Load, concurrency beyond the OTP lock test, and security penetration tests.
- Mobile app against this API (`EXPO_PUBLIC_USE_MOCK_API=false`). Expected to work from
  the contract, but no end-to-end run was done.

---

## 9. Next steps

1. **Review this delivery with the team.** Theophilus: ledger, holds, fees, limits,
   collections and QR design. Moses: auth, hashing, rate limits, logging, KYC storage.
2. **Paga Sandbox** per `paga-sandbox-plan.md`: provider boundary, status mapping,
   webhooks, reconciliation, prepaid tokens, virtual accounts.
3. **SMS provider** so `OTP_CHANNEL=sms` works for production.
4. **Production hardening:** shared rate-limit store, account lockout, refresh tokens,
   audit log, admin tools to create collections and manage providers.
5. Optional next features: profile update endpoint, forgot password/PIN, push token
   registration, biller catalogue tables, move catalogues out of code.
