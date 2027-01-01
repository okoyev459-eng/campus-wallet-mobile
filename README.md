# Campus Wallet

Campus Wallet is a campus-focused fintech app for Nigerian university students. This
repository holds the shared code for the mobile app and the backend API.

- **Mobile app:** React Native + Expo + TypeScript (`apps/mobile`)
- **Backend API:** Node.js + TypeScript + PostgreSQL (`apps/api`)
- **Shared API types:** `packages/contracts`
- **Database migrations:** `database/migrations`
- **Team documents:** `docs/`

The current build is a **development build**. No real money moves. Paga is not connected
yet.

## Repository layout

```
apps/
  mobile/        React Native + Expo app
  api/           Node.js + TypeScript backend API
packages/
  contracts/     Shared API request/response types (no secrets)
database/
  migrations/    Forward-only SQL migrations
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

Implemented so far (Phase 1): health check and auth endpoints — register, resend OTP,
verify OTP, login, unlock (app lock), logout, `/auth/me`. See
[`docs/api/backend-api.md`](docs/api/backend-api.md).

Read next:

- [`docs/architecture/backend-architecture.md`](docs/architecture/backend-architecture.md)
- [`docs/architecture/database-plan.md`](docs/architecture/database-plan.md)
- [`docs/architecture/paga-sandbox-plan.md`](docs/architecture/paga-sandbox-plan.md)

Wallet, ledger, payments, offline QR and collections are not built yet. They wait for
Theophilus (wallet/ledger and QR design) and Moses (security) sign-off.

## Mobile app (frontend lead)

```bash
cd apps/mobile
npm install
npx expo start                 # press a (Android), i (iOS) or w (web)
```

Test credentials (test mode): `chinedu.okafor@unilag.edu.ng` / `Test1234!`, OTP `123456`,
PIN `1234`.

To use the real API instead of the in-memory mock, copy `apps/mobile/.env.example` to
`apps/mobile/.env` and set `EXPO_PUBLIC_API_BASE_URL=http://<host>:4000/api/v1` and
`EXPO_PUBLIC_USE_MOCK_API=false`. Only the auth endpoints exist on the backend so far.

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
