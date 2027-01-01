# Campus Wallet Mobile

React Native (Expo, TypeScript, Expo Router) frontend for **Campus Wallet**, a wallet app
for Nigerian university students. Built from the purple/white Campus Wallet mockups.

The current build is a **test-mode development build**. It uses an in-memory mock backend
and clearly labelled test data. No real money moves.

## Start

```bash
npm install
npx expo start        # press a (Android), i (iOS) or w (web)
```

Test credentials (test mode): `chinedu.okafor@unilag.edu.ng` / `Test1234!`, OTP `123456`,
PIN `1234`.

## Checks

```bash
npm run typecheck
npm run lint
npm test
npx expo-doctor
```

## Configure the backend

Copy `.env.example` to `.env` and set:

- `EXPO_PUBLIC_API_BASE_URL` — REST API base URL
- `EXPO_PUBLIC_USE_MOCK_API` — `true` (mock backend) or `false` (real API)

## Docs

- [`docs/frontend-handoff.md`](docs/frontend-handoff.md) — screens, structure, starting the
  app, mock rules, verification, review items for Ayo, Theophilus and Moses.
- [`docs/api/mobile-frontend-contract.md`](docs/api/mobile-frontend-contract.md) — expected
  endpoints, request/response shapes, auth, statuses and open questions.

Screens were implemented from the mockups in `../campus-wallet-mockup` (unchanged).
