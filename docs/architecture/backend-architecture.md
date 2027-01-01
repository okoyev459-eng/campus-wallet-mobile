# Campus Wallet — Backend Architecture

Status: **draft for review** (Theophilus for wallet/financial, Moses for security).
Owner: Ayo (backend and API developer).
Last updated: 1 January 2027.
Scope: Phase 1 foundation. Identity/auth module is implemented. Financial modules wait for
the agreed wallet and ledger design.

---

## 1. What this delivery contains

This is Ayo's first deliverable (handover section 12) plus the Phase 1 auth work.

| Item | Status |
| --- | --- |
| Team monorepo folders (`apps/mobile`, `apps/api`, `packages/contracts`, `database/migrations`, `docs/...`) | Done |
| Shared API contracts package (types only, no secrets) | Done, identity types |
| Node.js + TypeScript backend foundation (Express 5, strict TypeScript) | Done |
| REST API architecture and conventions | Done, this document + `docs/api/backend-api.md` |
| PostgreSQL integration and migration approach | Done, `docs/architecture/database-plan.md` + migration `0001` |
| Initial API documentation | Done, `docs/api/backend-api.md` |
| Paga Sandbox integration plan | Done, `docs/architecture/paga-sandbox-plan.md` |
| Registration, OTP verification, resend OTP, login, unlock, logout, `/auth/me` | Done, tested |
| Wallet, ledger, transfers, QR, bills, collections, notifications | Not started. Needs team sign-off first |

No real money, no Paga calls and no live customer data are used in this build.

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
    migrations/              Forward-only SQL migrations (0001_identity.sql)
  docs/
    api/                     backend-api.md, mobile contract link
    architecture/            backend-architecture.md, database-plan.md, paga-sandbox-plan.md
    security/                Moses's documents (not yet added)
    financial-design/        Theophilus's documents (not yet added)
  package.json               Workspaces for apps/api and packages/contracts
  .env.example               Backend environment variables (no real values)
  README.md
```

The mobile app stays its own npm project inside `apps/mobile` (own `package.json`,
`node_modules`, Expo config). Only `apps/api` and `packages/contracts` are npm workspaces,
so backend tooling does not touch the mobile build.

### Branches (handover section 9)

- `main` — stable production-ready code.
- `develop` — integrated development. Pull requests go here.
- `feature/mobile`, `feature/wallet`, `feature/security`, `feature/backend` — task branches.

`feature/backend` holds this work.

---

## 3. Backend modules

The handover asks for one modular backend, not many microservices. Each module has its own
folder under `apps/api/src/modules/<module>/`.

| # | Module | Status | Owner |
| --- | --- | --- | --- |
| 1 | Authentication | **Implemented (Phase 1)** | Ayo, reviewed by Moses |
| 2 | Student accounts | Partial: user row, account number, KYC status fields. KYC submission endpoint is open (provider decision) | Ayo |
| 3 | Wallet and ledger | Not started. Waits for Theophilus | Theophilus + Ayo |
| 4 | Transactions | Not started. Waits for Theophilus | Theophilus + Ayo |
| 5 | Transfers and payments | Not started | Ayo |
| 6 | Paga integration | Plan only (see `paga-sandbox-plan.md`) | Ayo |
| 7 | Airtime and data | Not started | Ayo |
| 8 | Bill payments | Not started | Ayo |
| 9 | Offline QR payments | Not started. Waits for protocol design | Theophilus + Moses |
| 10 | Campus collections | Not started | Ayo |
| 11 | Notifications | Not started (sessions table has device fields ready) | Ayo |
| 12 | Audit and admin operations | Not started | Ayo + Moses |

---

## 4. API folder structure (`apps/api`)

```
apps/api/
  src/
    app.ts                 Builds the Express app (middleware, routes, error handler)
    server.ts              Loads config, connects DB, starts HTTP server, graceful shutdown
    config/env.ts          Zod-validated environment configuration
    db/
      db.ts                Database interface + pg driver (PostgreSQL) + PGlite driver (local/tests)
      migrate.ts           Forward-only migration runner
    middlewares/
      authenticate.ts      Bearer token check against the sessions table
      validate.ts          Zod body validation, agreed error shape
      errorHandler.ts      404 and central error handler
      rateLimit.ts         Auth rate limiter
    modules/
      auth/
        auth.routes.ts       Routes only (thin)
        auth.schemas.ts      Request validation
        auth.service.ts      Business rules
        auth.repository.ts   SQL only
        otp.ts               OTP delivery boundary (test channel only for now)
    types/express.d.ts     Adds req.auth type
    utils/                 crypto (scrypt, HMAC, tokens), phone, errors
  tests/                   Vitest + Supertest tests (PGlite in memory)
```

### Layer rules

1. **Routes** only validate the request, call one service method and send the response.
2. **Services** own business rules (balance rules later, PIN checks, OTP rules). They call
   repositories through a `Db` or transaction handle.
3. **Repositories** own SQL. Parameterised queries only. No string concatenation with input.
4. **No ledger or balance writes outside the wallet module** once it exists. Other modules
   call the wallet service inside the same database transaction.
5. The frontend never calculates money results and never changes balances. The API returns
   the record from the database.

### Request lifecycle

`helmet` → CORS → request id + structured log (secrets redacted) → JSON body limit 100 KB →
rate limit on `/api/v1/auth` → route validation (Zod) → authenticate (protected routes) →
service → PostgreSQL transaction where money or state changes → response.

Every error returns the agreed shape:

```json
{ "message": "Incorrect PIN. Try again.", "code": "INVALID_PIN" }
```

Validation errors add `details.errors` (`[{ field, message }]`). Unknown errors are logged
on the server and return `500 INTERNAL_ERROR` with no internal detail.

---

## 5. Decisions made in this delivery

These answer some **OPEN** items from the mobile contract.

| Topic | Decision | Notes |
| --- | --- | --- |
| Idempotency key | `Idempotency-Key` request header is the standard for all money `POST` requests. `POST /transfers` also accepts body `idempotencyKey` for mobile v1 | Backend keeps a per-user idempotency record and returns the first result for a repeated key. Implementation comes with the wallet module |
| `testOtp` | Returned only when `OTP_CHANNEL=test` and `NODE_ENV` is not `production`. Production refuses to start with `OTP_CHANNEL=test` | Production must use SMS |
| OTP delivery in production | `OTP_CHANNEL=sms` is **not implemented yet**. The server refuses to start with it until an SMS provider is chosen | Needs team decision (Termii, Africa's Talking, Paga, etc.) |
| OTP rules | 6-digit code, 10 minute expiry, 5 wrong tries per code, 5 resends per registration. A resend issues a new code and resets the attempts | Code stored as HMAC-SHA256 with `OTP_PEPPER` |
| OTP expiry error | `410 OTP_EXPIRED` ("The code has expired. Request a new code.") and the app can resend | Added to error codes |
| Password and PIN storage | scrypt hash with random salt for each. PIN never stored or checked on the phone | Parameters: N=16384, r=8, p=1. Moses to review |
| Session | Random 256-bit token in `Authorization: Bearer <token>`. Only SHA-256 hash stored in `sessions`. Default lifetime 24 hours | No refresh token endpoint yet (OPEN with Moses). Expired or revoked → `401 UNAUTHENTICATED` |
| Logout | Revokes the current session row | Device removal later does the same |
| App lock biometrics | `biometric_test` works only outside production. Production returns `403 BIOMETRIC_DISABLED` | Real device-key assertion is Moses's design |
| Phone format | Stored as E.164 `+234XXXXXXXXXX`. Login accepts `0803...`, `+234803...`, `234803...` | Matches mobile validation |
| Email format | Trimmed and stored lower-case | |
| Registration user defaults | New user starts `kycStatus: "unverified"`, `kycTier: 0`. `university` is `""` because registration does not collect it | Profile/faculty data needs an agreed endpoint |
| Rate limits | Auth routes: 20 requests per 15 minutes per IP (configurable) | In-memory store. A shared store is needed for more than one API instance (Moses review) |
| `GET /banks`, biller catalogues | Planned. To be added with the wallet and payments modules | Catalogues must come from the backend, not the app |

---

## 6. Security controls (for Moses's review)

Implemented now:

- Passwords and transaction PINs hashed with scrypt + random salt. OTP hashed with HMAC and
  a server-side pepper. Session tokens stored as hashes only.
- No secrets in responses. No secret keys in the mobile app.
- Zod validation on every body. Unknown fields are dropped.
- Parameterised SQL everywhere.
- `helmet` security headers. CORS off by default; explicit allow list via `CORS_ORIGINS`.
- Request logs redact `Authorization`, cookies, passwords, PINs and OTPs.
- Auth rate limiting. OTP attempt limit and resend limit.
- Login uses one message for a wrong password and an unknown account, and runs the same
  hash work, so responses do not show which emails exist.
- Verification row is locked (`FOR UPDATE`) inside a transaction, so two verifies with the
  same OTP cannot both create a user.
- Production config validation: no test OTP channel, no wildcard CORS, pepper required.

Open (needs Moses):

1. Account lockout after repeated wrong PIN or password attempts (per account, not only per IP).
2. Refresh token or sliding session expiry, and session limits per user.
3. Shared rate-limit store (Redis or equivalent) when there is more than one API instance.
4. Real biometric assertion design for app lock and money confirmation.
5. KYC provider, NIN handling, NDPR data-retention rules for `otp_challenges` and sessions.
6. HTTPS/TLS termination, secret manager choice, database roles and backups.
7. Vulnerability test plan for Phase 6.
8. Production SMS provider and OTP message content.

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
| `CORS_ORIGINS` | empty | Comma-separated browser origins. Empty blocks browser cross-origin calls |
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
npm run api:migrate      # creates the tables in database/migrations
npm run api:dev          # starts the API on http://127.0.0.1:4000
curl http://127.0.0.1:4000/health
```

- `DATABASE_URL=pglite://memory` needs no PostgreSQL install. Data is lost on restart.
- `DATABASE_URL=pglite://./.data/dev` keeps local data in a folder (gitignored).
- Real PostgreSQL: install PostgreSQL (or Docker) and use
  `DATABASE_URL=postgres://campus_wallet:password@localhost:5432/campus_wallet`.
  Staging and production must use real PostgreSQL.

Checks:

```bash
npm run api:typecheck    # tsc --noEmit (strict)
npm run api:test         # 26 tests, Vitest + Supertest, PGlite in memory
npm run api:build        # compiles to apps/api/dist
```

### What the tests cover

- Health check and database connectivity.
- Environment validation (production rules, pepper length, CORS).
- Register validation messages, duplicate email/phone, hashed storage.
- OTP verify: success, wrong code, reuse, unknown/malformed id, lock after 5 wrong tries,
  resend, expiry.
- Login by email and phone formats, same error for wrong password and unknown account.
- `/auth/me`, logout revocation, hashed session tokens, unlock with PIN, biometric test
  rules.
- 404 shape, invalid JSON, rate limiting.

### Not tested yet

- Real PostgreSQL server (tests use PGlite; SQL also runs on PostgreSQL but a staging run
  is still needed).
- SMS OTP delivery (not implemented).
- Wallet and money flows (not implemented).
- Load, concurrency beyond the OTP lock test, and security penetration tests.

---

## 9. Next steps

1. **Review this delivery with the team.** Theophilus: data model and money rules. Moses:
   auth, hashing, rate limits, logging.
2. **Agree the schema for wallet/ledger** (Theophilus leads). Then add migration `0002`
   and the wallet module with the double-entry ledger and idempotency.
3. **Agree the SMS provider** so `OTP_CHANNEL=sms` can be implemented for production.
4. **Decide Paga onboarding items** (`paga-sandbox-plan.md`) and get sandbox credentials.
5. Build modules in this order: wallet + ledger → transfers + banks list → Paga client +
   airtime/data → bills → collections → offline QR (after protocol design) → notifications.
6. Add `GET /banks`, `GET /billers/...`, KYC submission, device list, settings, push token
   registration and token refresh after review.
