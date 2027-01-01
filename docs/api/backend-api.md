# Campus Wallet — Backend API Documentation (v1)

Status: **implemented against the mock payments provider**. No real money moves.
Owner: Ayo (backend).
Last updated: 1 January 2027.

The mobile app's expected contract is in
[`apps/mobile/docs/api/mobile-frontend-contract.md`](../../apps/mobile/docs/api/mobile-frontend-contract.md).
This document records what the backend implements and the decisions taken on that contract.

---

## 1. Conventions

| Item | Value |
| --- | --- |
| Base URL (local) | `http://127.0.0.1:4000` |
| API prefix | `/api/v1` (for example `http://127.0.0.1:4000/api/v1/wallet`) |
| Mobile base URL setting | `EXPO_PUBLIC_API_BASE_URL=http://<host>:4000/api/v1` |
| Format | JSON, UTF-8 |
| Money | Integer kobo, never floats (`amountKobo`, `feeKobo`, `priceKobo`) |
| Dates | ISO 8601 UTC strings, for example `2027-01-01T10:15:43.577Z` |
| Auth header | `Authorization: Bearer <accessToken>` |
| Health check | `GET /health` (no `/api/v1` prefix, no auth) |
| Idempotency | `Idempotency-Key` header on money POSTs. `POST /transfers` also requires body `idempotencyKey` (mobile v1) |

### Error shape

Every non-2xx response has this shape:

```json
{ "message": "Incorrect transaction PIN. Try again.", "code": "INVALID_PIN" }
```

Validation errors add field details:

```json
{
  "message": "Transaction PIN must be 4 digits.",
  "code": "VALIDATION_ERROR",
  "details": {
    "errors": [{ "field": "transactionPin", "message": "Transaction PIN must be 4 digits." }]
  }
}
```

`message` is plain English because the mobile app shows it to the student. Use `code` for
app logic. `details.errors` has `{ field, message }` rows.

### Error codes

| Code | HTTP | Meaning |
| --- | --- | --- |
| `VALIDATION_ERROR` | 400 / 413 / 422 | Body is invalid, too large, or a field is invalid |
| `NOT_FOUND` | 404 | Endpoint, transaction, collection, QR voucher or device does not exist |
| `UNAUTHENTICATED` | 401 | Missing, invalid, expired or revoked session token |
| `FORBIDDEN` | 403 | Action not allowed |
| `ACCOUNT_EXISTS` | 409 | Email or phone already has an account |
| `INVALID_CREDENTIALS` | 401 | Wrong email/phone or password (one message for both) |
| `INVALID_OTP` | 422 | Wrong OTP code |
| `INVALID_PIN` | 401 | Wrong transaction PIN or app-lock PIN |
| `INVALID_PASSWORD` | 401 | Wrong current password on change-password |
| `PIN_REQUIRED` | 422 | Transaction PIN missing |
| `OTP_EXPIRED` | 410 | Code expired. Resend a new code |
| `TOO_MANY_ATTEMPTS` | 429 | Too many wrong OTP codes. Resend a new code |
| `TOO_MANY_REQUESTS` | 429 | Rate limit or resend limit reached |
| `REGISTRATION_NOT_FOUND` | 404 | Unknown or already used `registrationId` |
| `BIOMETRIC_DISABLED` | 403 | Test biometric method is off (always off in production) or switched off in settings |
| `IDEMPOTENCY_CONFLICT` | 409 | Same idempotency key used with different request details |
| `INSUFFICIENT_FUNDS` | 422 | Main Wallet cannot cover the amount |
| `INSUFFICIENT_VAULT` | 422 | Offline Vault (`vaultKobo` minus reserved) cannot cover the QR amount, or sender vault no longer covers the voucher |
| `ALREADY_PAID` | 409 | Collection already paid by this student |
| `METER_NOT_FOUND` | 422 | Meter number not found for the provider |
| `CUSTOMER_NOT_FOUND` | 422 | TV smart card or internet customer ID not found |
| `QR_NOT_FOUND` | 422 | QR code unknown or already used |
| `QR_EXPIRED` | 422 | QR code expired |
| `OWN_QR_CODE` | 422 | Student scanned their own QR code |
| `QR_NOT_ACTIVE` | 409 | QR voucher cancelled or no longer active |
| `CURRENT_DEVICE` | 422 | Cannot remove the device used now |
| `LIVENESS_REQUIRED` | 422 | KYC liveness check not done |
| `INTERNAL_ERROR` | 500 | Server error. Details are not exposed |

### Rate limits

Auth routes (`/api/v1/auth/*`): 20 requests per 15 minutes per IP by default
(`AUTH_RATE_LIMIT_MAX`, `AUTH_RATE_LIMIT_WINDOW_MINUTES`). Over the limit returns
`429 TOO_MANY_REQUESTS`. Other routes are protected by a valid session.

### Test-mode behaviour (mock payments provider)

While `PAYMENTS_PROVIDER=mock`, responses carry `simulated: true` where the type allows
it. Test rules for QA:

| Rule | Effect |
| --- | --- |
| Transfer remark contains `[pending]` | Transaction stays `pending`, no debit |
| Transfer remark contains `[failed]` | Transaction is `failed`, no debit |
| Account `058:0123456789` | Resolves to Amina Bello (`033:0011223344` Tunde Ade, `044:0099887766` Ngozi Eze). Other 10-digit numbers resolve to `Test Student` |
| KYC NIN starts with `0000` | `failed`, tier 0 |
| KYC NIN ends with `00` | `pending`, tier 1 |
| KYC any other 11-digit NIN | `success` (verified), tier 2 |
| Meter / smart card / customer ID ends with `0000` | Not found (`METER_NOT_FOUND` / `CUSTOMER_NOT_FOUND`) |

Tags `[pending]` and `[failed]` are stripped from the stored remark.

---

## 2. Authentication (`/api/v1/auth`)

| Method + path | Auth | Request | Response |
| --- | --- | --- | --- |
| `POST /auth/register` | no | `RegisterRequest` | `201 RegisterResponse` |
| `POST /auth/resend-otp` | no | `{ registrationId }` | `ResendOtpResponse` |
| `POST /auth/verify-otp` | no | `{ registrationId, otp }` | `AuthSession` |
| `POST /auth/login` | no | `{ identifier, password }` | `AuthSession` |
| `POST /auth/unlock` | yes | `{ method: "pin", pin }` or `{ method: "biometric_test" }` | `{ unlocked: true }` |
| `POST /auth/logout` | yes | — | `204` |
| `GET /auth/me` | yes | — | `User` |
| `GET /health` | no | — | `{ status: "ok", db: "ok" }` |

Rules:

- Registration validates full name (two words), email, Nigerian mobile number, password
  (8+), PIN (4 digits). It returns `registrationId`, canonical phone `+234...`, `channel`
  and `testOtp` (test channel only, never in production).
- OTP: 6 digits, 10-minute expiry, 5 wrong tries per code, 5 resends. Resend issues a new
  code and resets attempts. Errors: `INVALID_OTP`, `OTP_EXPIRED`, `TOO_MANY_ATTEMPTS`,
  `REGISTRATION_NOT_FOUND`, `ACCOUNT_EXISTS`.
- Verify creates the account and session. New users start `kycStatus: "unverified"`,
  `kycTier: 0`, random 10-digit account number, empty university.
- Login accepts email (any case) or phone (`0803...`, `+234803...`, `234803...`).
  Wrong password and unknown account both return `401 INVALID_CREDENTIALS`.
- Unlock is the app-lock check. `biometric_test` works outside production only.
- Sessions last 24 hours (`SESSION_TTL_HOURS`). Logout revokes the current session.

---

## 3. Wallet, banks and transfers

All routes need a session. `User`, `Wallet`, `Transaction` shapes follow the mobile
contract (see `apps/mobile/docs/api/mobile-frontend-contract.md` and
`packages/contracts/src/index.ts`).

| Method + path | Request | Response |
| --- | --- | --- |
| `GET /banks` | — | `Bank[]` (`{ code, name }`) |
| `GET /wallet` | — | `Wallet` |
| `GET /transactions` | — | `Transaction[]` newest first |
| `GET /transactions/:id` | — | `Transaction` |
| `GET /accounts/resolve?bankCode=058&accountNumber=0123456789` | — | `AccountLookupResponse` |
| `POST /transfers` | `TransferRequest` | `Transaction` |
| `POST /wallet/vault-moves` | `{ amountKobo, pin }` | `Transaction` (`type: "vault_move"`) |
| `POST /wallet/deposits/test` | `{ amountKobo }` | `{ wallet, transaction }` (development only) |

`Wallet`: `{ accountNumber, accountName, bankName: "Campus Wallet", currency: "NGN",
mainKobo, vaultKobo, updatedAt }`.

Notes:

- `vaultKobo` is the full Offline Vault balance. Money reserved by active QR vouchers is
  not available to withdraw again: available vault = `vaultKobo` minus pending `qr_send`
  amounts. `GET /wallet` reports the full `vaultKobo`, like the app expects. The reservation
  shows as a `pending` `qr_send` transaction.
- `POST /transfers` needs `authMethod: "pin" | "biometric_test"`, a PIN for `pin` (or
  biometric enabled in settings for `biometric_test`), and an idempotency key in the body
  (`idempotencyKey`) or `Idempotency-Key` header. Minimum ₦100. Errors: `INVALID_PIN`,
  `BIOMETRIC_DISABLED`, `INSUFFICIENT_FUNDS`, `VALIDATION_ERROR`, `IDEMPOTENCY_CONFLICT`.
- `POST /wallet/vault-moves`: Main Wallet → Offline Vault only. Minimum ₦100. A wrong PIN
  is `401 INVALID_PIN`; too little balance `422 INSUFFICIENT_FUNDS`.
- `POST /wallet/deposits/test`: **only outside production**. Minimum ₦100. Creates a
  completed `deposit` transaction and adds to the Main Wallet. Real deposits/virtual
  accounts are still open (Ayo + Theophilus).
- A repeat with the same idempotency key and the same request returns the original
  response and moves no money again. The same key with different details returns
  `409 IDEMPOTENCY_CONFLICT`.

---

## 4. Offline QR (`/api/v1/qr`)

| Method + path | Request | Response |
| --- | --- | --- |
| `POST /qr/vouchers` | `{ amountKobo, note?, pin }` | `QrVoucher` |
| `GET /qr/vouchers/:id` | — | `QrVoucher` (status can become `expired`) |
| `POST /qr/vouchers/:id/cancel` | — | `QrVoucher` (`status: "cancelled"`) |
| `POST /qr/resolve` | `{ code }` | `QrPreview` |
| `POST /qr/receive` | `{ code }` | `Transaction` (`type: "qr_receive"`, `wallet: "vault"`) |

`QrVoucher`: `{ id, code, payload, amountKobo, note?, status: "active" | "scanned" |
"expired" | "cancelled", createdAt, expiresAt, wallet: "vault", simulated? }`.
`QrPreview`: `{ code, amountKobo, note?, senderName, expiresAt, simulated? }`.

Rules implemented on the server:

- Creating a voucher needs the PIN and enough **available** Offline Vault balance
  (`vaultKobo` minus reserved amounts). Minimum ₦100. The amount is reserved by a pending
  `qr_send` transaction. Valid for 5 minutes.
- Code format `QR-XXXX-XXXX` (no confusing characters). Case-insensitive on resolve.
- The sender cannot resolve or receive their own code (`422 OWN_QR_CODE`).
- `POST /qr/resolve` returns the preview (sender name, amount, note). It does not move
  money.
- `POST /qr/receive` moves the reserved money from the sender's Offline Vault to the
  receiver's Offline Vault. The receiver's transaction is `qr_receive`, direction `in`,
  status `completed`, status note "Added to Offline Vault". The voucher becomes `scanned`
  and cannot be used again (`422 QR_NOT_FOUND`, "This QR code has already been used.").
- Cancel or expiry marks the voucher and fails the pending `qr_send` transaction. No money
  moved, and the reservation is released.
- Errors: `QR_NOT_FOUND`, `QR_EXPIRED`, `QR_NOT_ACTIVE`, `OWN_QR_CODE`,
  `INSUFFICIENT_VAULT`, `INVALID_PIN`.

**Open:** the offline payload format, signing, device binding, offline verification and
sync protocol must be designed by Theophilus and Moses. The current payload
`campuswallet://test-qr/<code>?amount=<kobo>` is a test value. The server enforces the
voucher rules above, not an offline cryptographic scheme.

---

## 5. Payments and bills

| Method + path | Request | Response |
| --- | --- | --- |
| `GET /billers` | — | `{ networks, dataBundles, discos, tvProviders, internetProviders }` |
| `POST /payments/airtime` | `{ network, phone, amountKobo, pin }` | `Transaction` |
| `POST /payments/data` | `{ network, phone, bundleId, pin }` | `Transaction` |
| `POST /bills/electricity/validate` | `{ discoId, meterNumber, meterType }` | `ValidateMeterResponse` |
| `POST /payments/electricity` | `{ discoId, meterNumber, meterType, amountKobo, phone?, pin, customerName? }` | `Transaction` |
| `POST /bills/tv/validate` | `{ providerId, smartCardNumber }` | `CustomerValidationResponse` |
| `POST /payments/tv` | `{ providerId, smartCardNumber, planId, pin, customerName? }` | `Transaction` |
| `POST /bills/internet/validate` | `{ providerId, customerId }` | `CustomerValidationResponse` |
| `POST /payments/internet` | `{ providerId, customerId, planId, pin, customerName? }` | `Transaction` |

Rules:

- `network` values: `MTN`, `AIRTEL`, `GLO`, `9MOBILE`. `meterType`: `PREPAID`, `POSTPAID`.
- Airtime minimum ₦50. Other bills and electricity minimum ₦100 (`The amount is too
  small.`). Data, TV and internet use the plan/bundle price from the catalogue, not a
  client amount.
- Electricity: meter number 10–13 digits. TV smart card 10–12 digits. Internet customer ID
  6–20 letters/numbers (stored upper-case). Numbers ending in `0000` are "not found".
- Customer name in validation and receipts comes from the provider (mock: `<NAME> (TEST)`).
- Every successful payment debits the Main Wallet, posts balanced ledger entries and adds
  a `Payment successful` notification with the transaction id.
- `POST /payments/electricity` returns `details` rows (provider, meter number, meter type,
  customer). A prepaid token is **not** produced by the mock; when the provider returns a
  token it will be added to `details` (label `Token`) from the backend only.
- `GET /billers` is an extra endpoint (not in the original mobile list) so catalogues can
  come from the backend. The mobile app still has sample constants until switched.
- Idempotency: optional `Idempotency-Key` header on all payment POSTs.

---

## 6. Campus collections

| Method + path | Request | Response |
| --- | --- | --- |
| `GET /collections` | — | `Collection[]` sorted by due date |
| `GET /collections/:id` | — | `Collection` |
| `POST /collections/:id/payments` | `{ pin }` | `Transaction` (`type: "collection"`) |

- Five sample collections are seeded in migration `0002`: `col_faculty_dues`,
  `col_hostel_levy`, `col_sug_dues`, `col_dept_fee`, `col_library_levy`.
- Status (`paid` / `unpaid`, `paidAt`) is per student. Paying is full amount only.
- A second payment returns `409 ALREADY_PAID` ("You have already paid this collection.").
- Unknown id `404 NOT_FOUND`. Wrong PIN `401 INVALID_PIN`. Low balance
  `422 INSUFFICIENT_FUNDS`.
- The transaction has `counterpartyName: "University of Lagos"` and `details` rows for
  collection, category, session and payer. A `Campus dues paid` notification is added.
- **Open with Theophilus:** who creates collections (school admin), partial payments, fees,
  school payout and receipts for the school. Admin endpoints do not exist yet.

---

## 7. Profile, settings, notifications and devices

| Method + path | Request | Response |
| --- | --- | --- |
| `GET /notifications` | — | `AppNotification[]` newest first |
| `POST /notifications/:id/read` | — | `204` |
| `POST /notifications/read-all` | — | `204` |
| `GET /me/settings` | — | `UserSettings` |
| `PATCH /me/settings` | partial `UserSettings` (booleans only) | `UserSettings` |
| `GET /me/devices` | — | `DeviceSession[]` |
| `DELETE /me/devices/:id` | — | `204` |
| `POST /me/change-pin` | `{ currentPin, newPin }` | `204` |
| `POST /me/change-password` | `{ currentPassword, newPassword }` | `204` |

Rules:

- Notifications are created by the backend on money actions and PIN/password changes.
  `kind` is `transaction`, `security`, `dues` or `system`.
- Settings defaults: `biometricLogin: true`, `biometricTransfers: true`,
  `notifyTransactions: true`, `notifyDues: true`, `notifyReminders: false`. Unknown keys
  are rejected (`422 VALIDATION_ERROR`). `biometricTransfers: false` blocks
  `authMethod: "biometric_test"` transfers with `403 BIOMETRIC_DISABLED`.
- Devices are active login sessions. The current device shows as `"This device"` and cannot
  be removed (`422 CURRENT_DEVICE`). Removing another device revokes its session, so its
  token stops working immediately. `location` is `"Unknown"` until a geo source is agreed.
- Change PIN: wrong current PIN `401 INVALID_PIN`; same PIN
  `422 VALIDATION_ERROR` ("New PIN must be different from the current PIN."). The new PIN
  is required for money actions immediately.
- Change password: wrong current password `401 INVALID_PASSWORD`; new password 8+
  characters and different from the current one. Login uses the new password immediately.
- Both changes add a `security` notification.

---

## 8. KYC

`POST /kyc/submissions` (auth) — request `{ nin, livenessCheck: true }`, response
`KycResult = { status: "success" | "pending" | "failed", message, user }`.

- NIN must be 11 digits (`Enter your 11-digit NIN.`). `livenessCheck: false` returns
  `422 LIVENESS_REQUIRED`.
- Test rules: NIN starts `0000` → `failed`, tier 0; ends `00` → `pending`, tier 1; other →
  `success` (verified), tier 2.
- The NIN is **not stored or logged**. Only the resulting `kycStatus` and `kycTier` are
  saved on the user and returned in `user`.
- This is a simulation. The provider, liveness capture and NDPR handling are open with Ayo
  and Moses.

---

## 9. Not implemented yet (planned)

| Item | Status / owner |
| --- | --- |
| Paga Sandbox provider, webhooks, reconciliation, prepaid tokens, real account lookup, virtual accounts / real deposits | Plan in `docs/architecture/paga-sandbox-plan.md` |
| SMS OTP delivery for production | Provider decision needed |
| Token refresh, forgot password, forgot PIN | Ayo + Moses |
| Profile update endpoint (name, phone, email with OTP) | Proposed, not agreed |
| Push notification token registration and delivery | Provider decision needed |
| Collections admin (create collections, school payouts, partial payments) | Ayo + Theophilus |
| Audit log module, admin endpoints | Ayo + Moses |
| Biller and bank catalogue tables (now seeded or in code) | Later; move when prices must change without a deploy |
| Real PostgreSQL staging run, load tests, security tests | Before production |

---

## 10. Quick test with curl

```bash
curl http://127.0.0.1:4000/health

curl -X POST http://127.0.0.1:4000/api/v1/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"fullName":"Chinedu Okafor","email":"chinedu.okafor@unilag.edu.ng","phone":"08034518920","password":"Test1234!","transactionPin":"1234"}'

# use registrationId and testOtp from the response
curl -X POST http://127.0.0.1:4000/api/v1/auth/verify-otp \
  -H 'Content-Type: application/json' \
  -d '{"registrationId":"<id>","otp":"<code>"}'

# use accessToken as TOKEN below
TOKEN=<accessToken>
curl http://127.0.0.1:4000/api/v1/wallet -H "Authorization: Bearer $TOKEN"
curl -X POST http://127.0.0.1:4000/api/v1/wallet/deposits/test \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"amountKobo":500000}'
curl -X POST http://127.0.0.1:4000/api/v1/wallet/vault-moves \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"amountKobo":100000,"pin":"1234"}'
curl http://127.0.0.1:4000/api/v1/banks -H "Authorization: Bearer $TOKEN"
```

---

## 11. Contract source of truth

- Shared types live in `packages/contracts/src/index.ts` (`@campus-wallet/contracts`).
- The mobile app still keeps its own copy in `apps/mobile/src/types/api.ts`. Moving the
  mobile app to import the shared package needs a small Expo/Metro change and is planned
  with the frontend lead.
- When this backend and the mobile contract differ, raise it in the pull request. Do not
  silently change field names.
