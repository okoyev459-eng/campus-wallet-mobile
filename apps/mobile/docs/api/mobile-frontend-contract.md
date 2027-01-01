# Campus Wallet — Mobile Frontend API Contract (Draft for Review)

Status: **draft** for Ayo (backend), Theophilus (wallet/financial architecture) and Moses (security).
Owner of this document: mobile frontend.
Last updated: 20 December 2026.

The mobile app calls the backend only through `src/services`. In test mode it uses an
in-memory mock backend (`src/services/mock`). When `EXPO_PUBLIC_USE_MOCK_API=false`, the
app calls the REST endpoints below (`src/services/http/httpServices.ts`).

Nothing here is agreed yet. Items marked **OPEN** need a decision from the team.

---

## 1. Conventions

| Item | Value |
| --- | --- |
| Base URL | `EXPO_PUBLIC_API_BASE_URL` (default `http://localhost:4000/api/v1`) |
| Format | JSON, UTF-8 |
| Money | Integer **kobo** (₦1 = 100 kobo). Never floats. |
| Dates | ISO 8601 UTC strings, for example `2026-12-12T15:10:00.000Z` |
| Auth | `Authorization: Bearer <accessToken>` on every endpoint except register, verify OTP, resend OTP and login |
| Request timeout | 15 seconds on the client |
| TypeScript types | `src/types/api.ts` (shared source of truth for the frontend) |

### Error shape

Non-2xx responses must return:

```json
{ "message": "Insufficient wallet balance.", "code": "INSUFFICIENT_FUNDS" }
```

The app shows `message` to the student. Messages must be short, plain English.
Error codes used by the UI logic: `INVALID_PIN`, `INVALID_OTP`, `INVALID_CREDENTIALS`,
`INSUFFICIENT_FUNDS`, `INSUFFICIENT_VAULT`, `VALIDATION_ERROR`, `ALREADY_PAID`,
`METER_NOT_FOUND`, `CUSTOMER_NOT_FOUND`, `QR_NOT_FOUND`, `QR_EXPIRED`, `OWN_QR_CODE`,
`QR_NOT_ACTIVE`, `CURRENT_DEVICE`, `BIOMETRIC_DISABLED`, `NETWORK_ERROR`, `TIMEOUT`.

### Transaction status

`TransactionStatus = "completed" | "pending" | "failed"`

- The **backend** is the only authority for balances and statuses. The app never changes a
  balance by itself. After every money action the app reloads `GET /wallet` and
  `GET /transactions` and shows what the backend returns.
- A button press never counts as payment success. The app shows the result from the
  transaction record returned by the backend.
- `pending` means the provider or bank has not confirmed yet. The receipt screen shows the
  current status from the backend each time it is opened.
- **OPEN (Theophilus):** what happens to the balance while a transfer is `pending`?
  Hold/reserve, or debit only on `completed`? The mock keeps the balance unchanged until
  `completed`.

All test-mode records from the mock carry `simulated: true` and the UI shows a
"TEST MODE" label and "Simulated test transaction. No real money moved." No secret keys
(Paga, biller, KYC provider) may live in the mobile app.

---

## 2. Authentication and onboarding

### `POST /auth/register` (no auth)

Request:

```json
{ "fullName": "Chinedu Okafor", "email": "chinedu.okafor@unilag.edu.ng", "phone": "08034518920", "password": "...", "transactionPin": "1234" }
```

Response `201`:

```json
{ "registrationId": "reg_123", "phone": "08034518920", "channel": "test", "testOtp": "123456" }
```

- `channel: "test"` + `testOtp` exist **only** in the development build. The OTP screen shows
  the code in a "TEST MODE — No SMS is sent" banner.
- **OPEN (Ayo / Moses):** production must remove `testOtp` and send a real SMS. Confirm that
  a production build cannot use a fixed OTP.
- **OPEN (Moses):** how are `password` and `transactionPin` hashed? The PIN must never be
  stored or verified on the phone.

### `POST /auth/resend-otp` (no auth)

Request `{ "registrationId": "reg_123" }` → Response `{ "sent": true, "channel": "test", "testOtp": "123456" }`.

### `POST /auth/verify-otp` (no auth)

Request `{ "registrationId": "reg_123", "otp": "123456" }` → Response `AuthSession`:

```json
{ "accessToken": "...", "expiresAt": "2026-12-21T15:10:00.000Z", "user": { "...": "User" } }
```

### `POST /auth/login` (no auth)

Request `{ "identifier": "email or phone", "password": "..." }` → Response `AuthSession`.
After login the app opens the **app lock** screen (PIN or biometrics) before the dashboard.

### `POST /auth/unlock` (auth)

Request `{ "method": "pin", "pin": "1234" }` or `{ "method": "biometric_test" }` →
Response `{ "unlocked": true }`.

- The app does **not** verify the PIN locally. It sends it over TLS and the backend answers.
- **OPEN (Moses):** biometric assertion format for production (device key + server nonce).
  The current `biometric_test` method is a labelled simulation only.
- **OPEN (Moses):** rate limiting and lockout after repeated wrong PIN or OTP attempts.

### `POST /auth/logout` (auth) → `204`

### `GET /auth/me` (auth) → `User`

### `POST /kyc/submissions` (auth)

Request `{ "nin": "70482910384", "livenessCheck": true }`

Response `{ "status": "success" | "pending" | "failed", "message": "...", "user": { "...": "User" } }`

- The liveness check is a **simulation** in this build (no camera capture is stored).
- **OPEN (Ayo / Moses):** which KYC provider is used, how does the backend submit NIN and
  liveness, and is there a callback/webhook for `pending` → `verified`? How is NIN data
  protected (NDPR)? Should the NIN ever be sent from the phone, or captured by the provider SDK?

---

## 3. Wallet

`User`: `{ id, fullName, email, phone, accountNumber, university, matricNumber?, kycStatus: "unverified"|"pending"|"verified"|"failed", kycTier: 0|1|2, createdAt }`

`Wallet`: `{ accountNumber, accountName, bankName, currency: "NGN", mainKobo, vaultKobo, updatedAt }`

`Transaction`:

```json
{
  "id": "txn_123", "reference": "CW-20261212-8842", "type": "transfer", "direction": "out",
  "title": "Transfer to Amina Bello", "status": "completed", "statusNote": "Completed",
  "amountKobo": 250000, "feeKobo": 0, "createdAt": "2026-12-12T15:10:00.000Z",
  "wallet": "main", "counterpartyName": "Amina Bello", "counterpartyBank": "GTBank",
  "counterpartyAccount": "0123456789", "remark": "Rent share",
  "details": [{ "label": "Meter number", "value": "12345678901" }]
}
```

`type`: `transfer | qr_receive | qr_send | vault_move | deposit | airtime | data | electricity | tv | internet | collection`.
`direction`: `in | out`. `amountKobo` is always positive; `direction` shows the sign.

| Method + path | Request | Response |
| --- | --- | --- |
| `GET /wallet` | — | `Wallet` |
| `GET /transactions` | — | `Transaction[]` (newest first) |
| `GET /transactions/:id` | — | `Transaction` |
| `GET /accounts/resolve?bankCode=058&accountNumber=0123456789` | — | `{ bankCode, accountNumber, accountName }` |
| `POST /transfers` | `TransferRequest` | `Transaction` |
| `POST /wallet/vault-moves` | `{ amountKobo, pin }` | `Transaction` (`type: "vault_move"`) |
| `POST /wallet/deposits/test` | `{ amountKobo }` | `{ wallet, transaction }` — **mock only** |

`TransferRequest`:

```json
{ "bankCode": "058", "accountNumber": "0123456789", "accountName": "Amina Bello", "amountKobo": 250000, "remark": "Rent share", "pin": "1234", "authMethod": "pin", "idempotencyKey": "cw-..." }
```

- `authMethod` is `pin` or `biometric_test`.
- **OPEN (Ayo):** is `idempotencyKey` in the body OK, or should it be an `Idempotency-Key`
  header? Duplicate protection matters when the student retries.
- **OPEN (Theophilus):** transfer fee (the mock uses ₦0), minimum/maximum amount, Tier 1/2/3
  limits, and whether a failed/pending transfer creates a record that must appear in history
  (the mock stores it and does not debit).
- **OPEN (Ayo):** bank list and NIP bank codes should come from `GET /banks`; the app
  currently uses `src/constants/banks.ts`.

### Funding / deposits — **OPEN (Ayo + Theophilus)**

The app has a funding screen (`/wallet/fund`). It shows a clearly labelled test account and
a test-deposit button that calls the mock service only. The real deposit endpoint is not
agreed. Questions:

1. Does the backend expose a permanent virtual account or a one-time account per deposit?
2. Which endpoint returns it, and how does the app learn that a deposit `completed` (webhook + `GET /wallet`, or polling)?
3. Minimum deposit and fees?

### Vault rules (product rules from the founder)

- QR money received always enters the **Offline Vault**.
- Main Wallet → Offline Vault (`POST /wallet/vault-moves`) is the **only** way to add money
  to the vault.
- Moving from the vault to the main wallet is **not** offered. **OPEN (Theophilus):** confirm
  this rule and how vault funds are reconciled when the offline transfer syncs.

---

## 4. Offline QR

| Method + path | Request | Response |
| --- | --- | --- |
| `POST /qr/vouchers` | `{ amountKobo, note?, pin }` | `QrVoucher` |
| `GET /qr/vouchers/:id` | — | `QrVoucher` (status may become `expired`) |
| `POST /qr/vouchers/:id/cancel` | — | `QrVoucher` (`status: "cancelled"`) |
| `POST /qr/resolve` | `{ code }` | `QrPreview` |
| `POST /qr/receive` | `{ code }` | `Transaction` (`type: "qr_receive"`, `wallet: "vault"`) |

`QrVoucher`: `{ id, code, payload, amountKobo, note?, status: "active"|"scanned"|"expired"|"cancelled", createdAt, expiresAt, wallet: "vault", simulated? }`
`QrPreview`: `{ code, amountKobo, note?, senderName, expiresAt, simulated? }`

Product flow implemented in the app:

1. **Send:** student creates a QR code from the Offline Vault (5 minute lifetime,
   pre-authorised with PIN). Money leaves the vault when the other person scans it.
2. **Receive:** student scans another person's QR code. The money enters the student's
   Offline Vault. Rescanning the same code is rejected.

**OPEN (Theophilus + Moses) — offline QR protocol is not designed by the mobile team.**
The app only implements the interface and expected interaction flow. The mock uses
`campuswallet://test-qr/<code>?amount=<kobo>` as an opaque test payload. Decisions needed:

1. QR payload format, signing, replay protection, device binding and expiry.
2. How the receiver's phone can trust an offline QR without network.
3. How queued offline transfers sync when network returns, and what the UI should show if a
   synced QR transfer fails (reverse entry? hold?).
4. Anti-double-spend: a voucher should only be received once.
5. The mock marks a received QR as `completed` immediately. The real sync may produce
   `pending` first; the receipt and result screens already handle `pending`.

---

## 5. Payments (airtime, data, bills)

| Method + path | Request | Response |
| --- | --- | --- |
| `POST /payments/airtime` | `{ network: "MTN"\|"AIRTEL"\|"GLO"\|"9MOBILE", phone, amountKobo, pin }` | `Transaction` |
| `POST /payments/data` | `{ network, phone, bundleId, pin }` | `Transaction` |
| `POST /bills/electricity/validate` | `{ discoId, meterNumber, meterType: "PREPAID"\|"POSTPAID" }` | `{ customerName, discoId, meterNumber }` |
| `POST /payments/electricity` | `{ discoId, meterNumber, meterType, amountKobo, phone?, pin, customerName? }` | `Transaction` |
| `POST /bills/tv/validate` | `{ providerId, smartCardNumber }` | `{ customerName, reference }` |
| `POST /payments/tv` | `{ providerId, smartCardNumber, planId, pin, customerName? }` | `Transaction` |
| `POST /bills/internet/validate` | `{ providerId, customerId }` | `{ customerName, reference }` |
| `POST /payments/internet` | `{ providerId, customerId, planId, pin, customerName? }` | `Transaction` |

**OPEN (Ayo + Theophilus + Moses):**

1. Which provider (Paga or another) handles each service? All provider calls must stay
   server-side. No Paga credentials or biller keys in the app.
2. Where do catalogues come from? Data bundles, electricity discos, TV and internet plans
   are currently sample constants in `src/constants/services.ts`. Prefer `GET /billers/...`
   endpoints so prices can change without an app release.
3. Prepaid electricity token: the app must **not** generate a token. If the provider returns a
   token, add it to `Transaction.details` from the backend. The receipt already renders
   `details` rows.
4. Customer validation response shape and timeout. What should the app show when a meter
   belongs to another customer?
5. Duplicate protection for bill payments (idempotency key did not exist in the mock request
   types for payments — should it be added to every money request?).
6. `network` and `providerId` values — confirm the exact enum strings.

---

## 6. Campus collections

| Method + path | Request | Response |
| --- | --- | --- |
| `GET /collections` | — | `Collection[]` |
| `GET /collections/:id` | — | `Collection` |
| `POST /collections/:id/payments` | `{ pin }` | `Transaction` (`type: "collection"`) |

`Collection`: `{ id, title, description, category, amountKobo, dueDate, session, status: "unpaid"|"paid", paidAt? }`

**OPEN (Ayo + Theophilus):** who creates collections (school admin?), can a student pay part
of a collection, are there fees, how do schools receive the money, how do receipts work for
the school, and must the backend prevent double payment (the mock does).

---

## 7. Profile, settings, notifications

| Method + path | Request | Response |
| --- | --- | --- |
| `GET /notifications` | — | `AppNotification[]` |
| `POST /notifications/:id/read` | — | `204` |
| `POST /notifications/read-all` | — | `204` |
| `GET /me/settings` | — | `UserSettings` |
| `PATCH /me/settings` | partial `UserSettings` | `UserSettings` |
| `GET /me/devices` | — | `DeviceSession[]` |
| `DELETE /me/devices/:id` | — | `204` |
| `POST /me/change-pin` | `{ currentPin, newPin }` | `204` |
| `POST /me/change-password` | `{ currentPassword, newPassword }` | `204` |

`UserSettings`: `{ biometricLogin, biometricTransfers, notifyTransactions, notifyDues, notifyReminders }`
`AppNotification`: `{ id, title, body, createdAt, read, kind: "transaction"|"security"|"dues"|"system", transactionId? }`
`DeviceSession`: `{ id, name, platform: "mobile"|"web", location, lastActive, current }`

**OPEN (Ayo + Moses):**

1. Profile editing (name, phone, email) is **not** implemented in the app. The personal
   information screen is read-only with a "contact support" note. Is there an update endpoint
   with OTP re-verification?
2. Push notifications: which provider/expo push service? The app needs an endpoint to
   register and update the device push token.
3. `forgot password` and `forgot transaction PIN` flows have no endpoints yet. The login
   screen shows a "not in the test build" message.
4. Removing a device should invalidate its refresh token on the backend.

---

## 8. Open questions summary

| # | Question | Owner |
| --- | --- | --- |
| 1 | Pending transfer balance treatment (hold or not) and tier limits | Theophilus |
| 2 | Transfer/bill fees and limits | Theophilus |
| 3 | Vault → main wallet not allowed: confirm and reconcile offline sync | Theophilus |
| 4 | Offline QR payload format, signing, replay protection, sync and double-spend rules | Theophilus + Moses |
| 5 | Virtual account / deposit endpoint and completion mechanism | Ayo + Theophilus |
| 6 | Production OTP delivery, removal of `testOtp`, OTP rate limits | Ayo + Moses |
| 7 | PIN/password hashing, biometric assertion, app lock rate limiting | Moses |
| 8 | KYC provider, NIN flow, data protection, pending → verified update | Ayo + Moses |
| 9 | Biller/data catalogues, provider (Paga) integration, prepaid token, idempotency for bills | Ayo + Theophilus |
| 10 | Campus collections admin, fees, partial payment rules | Ayo + Theophilus |
| 11 | Push token registration, profile update, password/PIN reset endpoints | Ayo |
| 12 | `idempotencyKey` in body or header? Should payments also send one? | Ayo |
| 13 | Bank list endpoint (`GET /banks`) | Ayo |
| 14 | Auth token refresh endpoint and expiry duration | Ayo + Moses |
