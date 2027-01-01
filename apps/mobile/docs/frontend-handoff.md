# Campus Wallet Mobile — Frontend Handoff

Updated: 20 December 2026
Branch: `feature/mobile-frontend`
Project folder: `campus-wallet-mobile/`

## 1. What was built

A React Native + Expo (TypeScript, Expo Router) mobile app built from the purple/white
Campus Wallet mockups (`../campus-wallet-mockup/_src/*.html`). It is a working app, not a
set of static screens: navigation, forms, validation, loading, error, empty, pending,
failed and success states all work against a mock backend.

There was **no existing mobile repository** on this machine when work started (only the
HTML mockup folder and unrelated projects). So a new Expo project was created here.
Connect it to the shared GitHub repository before opening the pull request (see §10).

## 2. Screens completed

| Group | Screen (route) | Mockup / basis |
| --- | --- | --- |
| Auth | Splash (`/`) | 1. Splash screen |
| Auth | Onboarding, 3 slides (`/onboarding`) | 2a, 2b, 2c |
| Auth | Create account (`/register`) | 3. Registration |
| Auth | Verify phone / OTP (`/otp`) | New (required by brief) |
| Auth | Identity verification / KYC (`/kyc`) | 5. Identity verification |
| Auth | KYC result: success, pending, failed (`/kyc-result?status=`) | 6a, 6b, 6c |
| Auth | Log in (`/login`) | 4. Log in |
| Auth | App lock: PIN keypad + biometric (`/app-lock`) | 4b. App lock |
| Tabs | Home dashboard (`/home`) | 7. Main dashboard |
| Tabs | Send money (`/send`) | 9. Send money (online bank transfer) |
| Tabs | Transaction history (`/history`) | 12. Transaction history |
| Tabs | Profile & security (`/profile`) | 13. Profile & security |
| Transfers | Confirm transfer with PIN / biometric (`/transfer/confirm`) | 10. Confirm transfer |
| Transfers | Transfer result: success, pending, failed, processing spinner (`/transfer/result`) | 11. Transfer successful + new states |
| Receipts | Transaction details / receipt (`/receipt/[id]`) | 11. Receipt + new |
| QR | Offline transfer hub (`/offline`) | 8. Offline payment |
| QR | Generate QR code (`/offline/generate`) | 8a. Generate QR code |
| QR | QR code ready, countdown, share, cancel (`/offline/qr-ready`) | 8b. QR code ready |
| QR | Move Main Wallet → Offline Vault (`/offline/move-to-vault`) | 8c. Move to vault |
| QR | Scan QR code (`/offline/scan`) | New (required by brief) |
| QR | Confirm QR payment (`/offline/confirm`) | New |
| Bills | Buy airtime (`/payments/airtime`) | New (required by brief) |
| Bills | Buy data (`/payments/data`) | New |
| Bills | Bills hub (`/payments/bills`) | New |
| Bills | Electricity (`/payments/electricity`) | New |
| Bills | TV subscription (`/payments/tv`) | New |
| Bills | Internet (`/payments/internet`) | New |
| Bills | Payment result (`/payments/result`) | New |
| Collections | Campus collections list (`/collections`) | New (required by brief) |
| Collections | Collection details + pay (`/collections/[id]`) | New |
| Collections | Payment history (`/collections/history`) | New |
| Wallet | Add money / funding (`/wallet/fund`) | New |
| Profile | Personal information (`/profile/personal`) | New |
| Profile | Security settings, change PIN, change password, devices (`/profile/security`) | Extends 13 |
| Profile | Notification settings (`/profile/notifications`) | New |
| Profile | Help and support (`/profile/help`) | New |
| Misc | Notifications list (`/notifications`) | New |

Extra screens beyond the 21 mockups (airtime, data, bills, collections, funding, help,
notification settings, personal info) follow the same purple/white visual language and use
the same components. The old rule "no airtime or pay bills" in the mockups was replaced by
the new master brief, which asks for these features.

## 3. Where the code lives

```
campus-wallet-mobile/
  app.json                 Expo config (name, scheme, permissions, plugins)
  .env.example             API base URL + mock switch
  docs/                    This file and docs/api/mobile-frontend-contract.md
  src/
    app/                   Expo Router routes
      _layout.tsx          Fonts, providers, root Stack
      index.tsx            Splash
      (auth)/              Onboarding, register, otp, kyc, kyc-result, login, app-lock
      (app)/               Protected routes
        _layout.tsx        Redirects to /login when there is no session
        (tabs)/            home, send, history, profile
        transfer/          confirm, result
        receipt/[id].tsx
        offline/           index, generate, qr-ready, move-to-vault, scan, confirm
        payments/          airtime, data, bills, electricity, tv, internet, result
        collections/       index, [id], history
        profile/           personal, security, notifications, help
        notifications.tsx
        wallet/fund.tsx
    components/            TransactionRow + components/ui (Screen, AppButton, Card, TextField,
                           SelectField, PinInput, PaymentConfirmSheet, ConfirmDialog, Badge,
                           StatusView, TestModeBanner, SwitchRow, ListRow, EmptyState, ...)
    constants/             theme (colours, fonts, spacing), config, banks, services catalogues
    features/auth/         AuthProvider (session, sign in/out, user)
    features/wallet/       WalletProvider (wallet, transactions, notifications)
    hooks/                 useConfirmPayment (form → PIN sheet → result), useCountdown
    services/
      types.ts             Service interfaces (AuthService, WalletService, QrService, ...)
      mock/                In-memory mock backend + seed data
      http/                Real REST implementations using apiRequest
      index.ts             Selects mock or HTTP services from config
    api/client.ts          fetch wrapper, bearer token, timeout, ApiError
    types/api.ts           Shared request/response types
    utils/                 format (money/dates), validation, errors, storage
    __tests__/             Jest tests
```

### Design system (from the mockups)

- Primary `#6D28D9`, dark `#5B21B6`, light `#8B5CF6`; lavender accent `#D8C7FF`;
  surfaces `#F5F0FF`, `#EDE9FE`, `#F7F5FC`; text `#1E1233`; muted `#6B6380`.
- Hero gradient `#2E1065 → #4C1D95 → #6D28D9`; dark screens `#1B0B3B → #2E1065 → #5B21B6`.
- Fonts: Hanken Grotesk (display/headlines), Manrope (body/labels), system monospace
  (account numbers, references). Icons: Material Community Icons.
- Tokens live in `src/constants/theme.ts`.

## 4. How to start the app

```bash
cd campus-wallet-mobile
npm install
npx expo start            # then press a (Android), i (iOS) or w (web)
# or
npm run android | npm run ios | npm run web
```

Checks:

```bash
npm run typecheck         # tsc --noEmit
npm run lint              # expo lint (ESLint 9 + eslint-config-expo)
npm test                  # Jest (jest-expo + @testing-library/react-native)
npx expo-doctor           # Expo project validation
npx expo export --platform web   # bundle check
```

## 5. Mock services (test mode)

- `EXPO_PUBLIC_USE_MOCK_API=true` (default) makes `src/services/index.ts` export the mock
  implementation. No network is used.
- Mock data lives in `src/services/mock/mockDb.ts`: student **Chinedu Okafor**, Main Wallet
  **₦24,500.00**, Offline Vault **₦4,800.00**, account `0123 4567 89`, 4 seeded
  transactions, 3 notifications, 5 campus collections, 2 devices, 2 sample incoming QR codes.
- All mock records have `simulated: true`. Screens show a "TEST MODE" banner and receipts say
  "Simulated test transaction. No real money moved."
- The mock backend owns the test ledger. Screens never edit balances; they call a service,
  then reload `GET /wallet` and `GET /transactions` (mock versions).

### Test credentials and rules (shown in the UI where relevant)

| Item | Value |
| --- | --- |
| Login email / phone | `chinedu.okafor@unilag.edu.ng` / `08034518920` |
| Password | `Test1234!` |
| Test OTP (register) | `123456` (no SMS is sent; the screen labels this) |
| Transaction PIN / app lock PIN | `1234` |
| Incoming QR codes to scan | `QR-7K3P-8492` (Ngozi Eze, ₦1,200) and `QR-TEST-4500` (Campus Kitchen, ₦450) |
| Pending transfer | Add `[pending]` to the remark on the send form |
| Failed transfer | Add `[failed]` to the remark on the send form |
| KYC success | Any 11-digit NIN, e.g. `70482910384` |
| KYC pending | NIN ending in `00`, e.g. `70482910300` |
| KYC failed | NIN starting with `0000`, e.g. `00002910384` |
| Meter / smart card / customer ID not found | value ending in `0000` |

`resetMockDb()` (used by tests) restores the seed data. In the running app, reload the app
to reset test data.

## 6. Switching to the real API

1. Copy `.env.example` to `.env`.
2. Set `EXPO_PUBLIC_API_BASE_URL=https://<backend-host>/api/v1`.
3. Set `EXPO_PUBLIC_USE_MOCK_API=false`.
4. Restart Expo with cache clear: `npx expo start -c`.

No screen changes are needed. Screens import `services` from `@/services`; the HTTP
implementations in `src/services/http/httpServices.ts` use the same interfaces and endpoint
paths as the contract document.

## 7. Backend endpoints expected

Full request/response details are in `docs/api/mobile-frontend-contract.md`.

- Auth: `POST /auth/register`, `/auth/verify-otp`, `/auth/resend-otp`, `/auth/login`,
  `/auth/unlock`, `/auth/logout`; `GET /auth/me`; `POST /kyc/submissions`
- Wallet: `GET /wallet`, `GET /transactions`, `GET /transactions/:id`,
  `GET /accounts/resolve`, `POST /transfers`, `POST /wallet/vault-moves`,
  `POST /wallet/deposits/test` (mock only — real deposit endpoint is OPEN)
- QR: `POST /qr/vouchers`, `GET /qr/vouchers/:id`, `POST /qr/vouchers/:id/cancel`,
  `POST /qr/resolve`, `POST /qr/receive`
- Payments: `POST /payments/airtime`, `/payments/data`, `/payments/electricity`,
  `/payments/tv`, `/payments/internet`; `POST /bills/electricity/validate`,
  `/bills/tv/validate`, `/bills/internet/validate`
- Collections: `GET /collections`, `GET /collections/:id`, `POST /collections/:id/payments`
- Profile: `GET /notifications`, `POST /notifications/:id/read`, `POST /notifications/read-all`,
  `GET/PATCH /me/settings`, `GET /me/devices`, `DELETE /me/devices/:id`,
  `POST /me/change-pin`, `POST /me/change-password`

## 8. What each teammate needs to review

### Ayo (Node.js / TypeScript backend)

- Review `docs/api/mobile-frontend-contract.md` and confirm or change endpoint paths, request
  and response shapes, and error codes. The app uses `src/types/api.ts` as its contract.
- Decide `idempotencyKey` placement (body or header) and add idempotency to all money
  endpoints.
- Provide: bank list (`GET /banks`), data/biller catalogues, deposit/virtual account
  endpoint, push token registration, profile update, forgot password/PIN, token refresh.
- Confirm OTP response for production has **no** `testOtp`.

### Theophilus (wallet and financial architecture)

- Confirm how `pending` transfers affect the balance (hold or no debit).
- Confirm fees, limits, vault rules (QR money → vault; main → vault only) and offline sync
  reconciliation.
- Decide the offline QR protocol together with Moses. The app implements the UI flow only.
- Review mock service business rules in `src/services/mock/` and tell me where they differ
  from the real ledger rules.
- Confirm the campus collections model (creator, fees, partial payments, school payout).

### Moses (cybersecurity)

- Review the auth/unlock flow, PIN handling (the app never stores the PIN; it is sent to
  `/auth/unlock` and to money endpoints), session storage (`expo-secure-store` on device),
  and rate limiting needs.
- Review biometric design: `biometric_test` is a labelled simulation; define the real
  device-key/assertion flow and whether biometric confirmation should be an assertion sent to
  the backend instead of a PIN.
- Review offline QR threats: replay, double scan, forged codes, expiry, device binding.
  Note: the app has **no** cryptographic verification (by instruction) and shows a test
  payload only.
- Review KYC data flow (NIN and liveness), NDPR requirements, and camera permission text.
- Check that no secrets are in the app (`src/constants/config.ts` has test credentials only,
  which are development data; make sure these are stripped or blocked in production builds).

## 9. Verification status

Checked on 21 December 2026 (local machine, Node 24):

| Check | Command | Result |
| --- | --- | --- |
| TypeScript | `npx tsc --noEmit` | Pass, 0 errors |
| Lint | `npx expo lint` | Pass, 0 errors, 0 warnings |
| Tests | `npm test` | Pass, 5 suites, 68 tests |
| Expo project checks | `npx expo-doctor` | Pass, 20/20 checks |
| Web bundle | `npx expo export --platform web` | Pass |

Jest covers formatting, validation, the API client, mock services (auth, wallet, transfers,
QR, payments, collections, profile, settings) and three UI components.

Web preview (exported build, headless Chromium, 390 × 844 viewport): this flow was run
with **no console errors**:

1. Onboarding screen loads.
2. Log in with "Fill test account".
3. App lock: enter PIN `1234`.
4. Home dashboard shows Main Wallet ₦24,500.00 and Offline Vault ₦4,800.00.
5. Send money: account lookup shows Amina Bello, confirm with PIN, transfer success result.
6. Offline transfer hub, generate QR code (PIN sheet), QR ready screen with QR image and
   countdown.
7. Buy airtime with PIN, payment success result.

Screens viewed as images: onboarding, login, app lock, home, send, confirm transfer,
transfer result, offline hub and QR ready. The bottom tab bar covered the last part of
scrollable tab screens; a bottom tab spacer was added to `Screen` and checked again.

**Not checked in a browser:** register, OTP, KYC, electricity, TV, internet, collections,
notifications, profile, security, settings and help screens; pending/failed result states;
QR scanning (needs a camera); keyboard behaviour; small and large screen sizes; screen
reader output. The logic behind them is covered by the service tests.

**Not tested on a physical Android/iOS device or emulator** (no emulator/device available
here). Camera scanning, secure storage, fonts, safe-area insets and the biometric simulation
need a device test in Expo Go or a development build. No native release build (EAS) was
made. No store submission.

## 10. Git and pull request

- Local repo: `campus-wallet-mobile/` on branch `feature/mobile-frontend`, one commit.
- **No Git remote exists on this machine** for the shared Campus Wallet repository, so the
  branch is not pushed and no pull request was created. To do this when the remote is
  available:

  ```bash
  cd campus-wallet-mobile
  git remote add origin <shared-campus-wallet-repo-url>
  git fetch origin
  # If the team repo already has a mobile app, move this folder under apps/mobile/ and
  # open a PR; do not force-push or overwrite other work.
  git push -u origin feature/mobile-frontend
  # Then open a pull request into the agreed development branch (not main).
  ```

## 11. Incomplete items and blockers

1. **Shared repo / GitHub access** — missing remote and authentication; branch is local only.
2. **Device and emulator testing** — not done; only web is checked. Android/iOS builds are
   unverified.
3. **Offline QR protocol** — frontend flow and mock only; real payload, signing and sync
   depend on Theophilus and Moses.
4. **Biometrics** — simulated (`biometric_test`); real Face ID / fingerprint and backend
   assertion are open.
5. **KYC liveness** — simulated; no camera capture or provider SDK integration.
6. **Push notifications** — settings are mocked; no delivery provider.
7. **Forgot password / forgot PIN** — no backend endpoints; the app shows a test-mode note.
8. **Profile editing** — read-only; update endpoint is open.
9. **Deposits** — test funding only; real deposit contract is open.
10. **Biller/data catalogues** — sample constants in the app; should come from the backend.
11. **App icons and splash image** — still the default Expo template images; the colours are
    set to purple. Design should provide final brand assets.
12. **Legacy mockup files** (`../campus-wallet-mockup`) are unchanged.

## 12. Dependencies added (and why)

| Package | Why |
| --- | --- |
| `expo-linear-gradient` | Purple hero gradients and primary buttons |
| `expo-camera` | QR scanner screen |
| `expo-secure-store` | Store the session token on device |
| `expo-clipboard` | Copy account number / reference / share fallback |
| `react-native-svg` + `react-native-qrcode-svg` | Render the QR code on the QR-ready screen |
| `@expo/vector-icons` | Material Community Icons (matches Material Symbols in mockups) |
| `@expo-google-fonts/manrope`, `@expo-google-fonts/hanken-grotesk` | Fonts from the mockups |
| Dev: `jest-expo`, `jest`, `@types/jest`, `@testing-library/react-native` | Tests |
| Dev: `eslint`, `eslint-config-expo` | Linting |

Base dependencies come from the Expo SDK 58 default template (`expo-router`, `react-native`,
etc.). Template example files, tabs and reset script were removed.
