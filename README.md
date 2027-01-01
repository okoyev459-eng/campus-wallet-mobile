# Campus Wallet

Campus Wallet is a campus-focused fintech app for Nigerian university students. This
repository holds the shared code for the mobile app and the backend API.

- **Mobile app:** React Native + Expo + TypeScript (`apps/mobile`)
- **Backend API:** Node.js + TypeScript + PostgreSQL (`apps/api`)
- **Shared API types:** `packages/contracts`
- **Database migrations:** `database/migrations`
- **Team documents:** `docs/`

The current build is a **development build**. No real money moves. Paga is not connected
yet; payments use a mock provider.

## Repository layout

```
apps/
  mobile/        React Native + Expo app
  api/           Node.js + TypeScript backend API
packages/
  contracts/     Shared API request/response types (no secrets)
database/
  migrations/    Forward-only SQL migrations (0001_identity, 0002_finance)
docs/
  api/           Backend API doc (mobile contract lives in apps/mobile/docs/api)
  architecture/  Backend architecture, database plan, Paga sandbox plan
  security/      Security documents (Moses)
  financial-design/  Wallet and ledger design (Theophilus)
```

## Branches

- `main` — stable production-ready code. No unfinished work.
- `develop` — integration branch. Pull requests go here.
- `feature/mobile`, `feature/wallet`, `feature/security`, `feature/backend` — task work.

Every significant change goes through a pull request and review. Never commit secrets.

## Backend API (Ayo)

```bash
npm install                    # installs apps/api and packages/contracts
cp .env.example .env           # defaults use PGlite; no PostgreSQL install needed
npm run api:migrate            # apply database/migrations
npm run api:dev                # http://127.0.0.1:4000
curl http://127.0.0.1:4000/health
```

Checks:

```bash
npm run api:typecheck
npm run api:test               # Vitest + Supertest, PGlite in memory
npm run api:build
```

Implemented endpoints (all against the mock payments provider):

- Health: `GET /health`
- Auth: `POST /auth/register`, `/auth/resend-otp`, `/auth/verify-otp`, `/auth/login`,
  `/auth/unlock`, `/auth/logout`; `GET /auth/me`
- Wallet: `GET /wallet`, `GET /transactions`, `GET /transactions/:id`, `GET /banks`,
  `GET /accounts/resolve`, `POST /transfers`, `POST /wallet/vault-moves`,
  `POST /wallet/deposits/test` (development only)
- Offline QR: `POST /qr/vouchers`, `GET /qr/vouchers/:id`,
  `POST /qr/vouchers/:id/cancel`, `POST /qr/resolve`, `POST /qr/receive`
- Payments: `POST /payments/airtime`, `/payments/data`, `/payments/electricity`,
  `/payments/tv`, `/payments/internet`; `POST /bills/*/validate`; `GET /billers`
- Collections: `GET /collections`, `GET /collections/:id`,
  `POST /collections/:id/payments`
- Profile: `GET /notifications`, `POST /notifications/:id/read`,
  `POST /notifications/read-all`, `GET/PATCH /me/settings`, `GET /me/devices`,
  `DELETE /me/devices/:id`, `POST /me/change-pin`, `POST /me/change-password`
- KYC: `POST /kyc/submissions` (simulation)

See [`docs/api/backend-api.md`](docs/api/backend-api.md) for details and test rules.

Read next:

- [`docs/architecture/backend-architecture.md`](docs/architecture/backend-architecture.md)
- [`docs/architecture/database-plan.md`](docs/architecture/database-plan.md)
- [`docs/architecture/paga-sandbox-plan.md`](docs/architecture/paga-sandbox-plan.md)

Not built yet: Paga Sandbox integration (plan only), SMS OTP delivery for production,
real deposits/virtual accounts, admin tools, push notifications, profile update and token
refresh. Production config refuses to start until SMS and Paga exist, so mock money cannot
run in production.

## Mobile app (frontend lead)

```bash
cd apps/mobile
npm install
npx expo start                 # press a (Android), i (iOS) or w (web)
```

Test credentials (test mode): `chinedu.okafor@unilag.edu.ng` / `Test1234!`, OTP `123456`,
PIN `1234`.

To use the real API instead of the app's in-memory mock, copy `apps/mobile/.env.example`
to `apps/mobile/.env` and set `EXPO_PUBLIC_API_BASE_URL=http://<host>:4000/api/v1` and
`EXPO_PUBLIC_USE_MOCK_API=false`. This has not been run end to end yet.

Mobile docs:

- [`apps/mobile/docs/frontend-handoff.md`](apps/mobile/docs/frontend-handoff.md)
- [`apps/mobile/docs/api/mobile-frontend-contract.md`](apps/mobile/docs/api/mobile-frontend-contract.md)

## Team

| Role | Person |
| --- | --- |
| Founder, project manager, frontend lead | Project founder |
| Wallet and financial systems lead | Theophilus |
| Cybersecurity and application security lead | Moses |
| Backend and API developer | Ayo |
