# Campus Wallet — Backend API Documentation (v1, initial)

Status: **initial**, covers what is implemented (Phase 1: auth) and the agreed decisions.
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
| API prefix | `/api/v1` (for example `http://127.0.0.1:4000/api/v1/auth/login`) |
| Mobile base URL setting | `EXPO_PUBLIC_API_BASE_URL=http://<host>:4000/api/v1` |
| Format | JSON, UTF-8 |
| Money | Integer kobo, never floats (used by later modules) |
| Dates | ISO 8601 UTC strings, for example `2027-01-01T10:15:43.577Z` |
| Auth header | `Authorization: Bearer <accessToken>` |
| Health check | `GET /health` (no `/api/v1` prefix, no auth) |

### Error shape

Every non-2xx response has this shape:

```json
{ "message": "Incorrect PIN. Try again.", "code": "INVALID_PIN" }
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
app logic.

### Error codes

| Code | HTTP | Meaning |
| --- | --- | --- |
| `VALIDATION_ERROR` | 400 / 413 / 422 | Body is invalid, too large, or a field is invalid |
| `NOT_FOUND` | 404 | Endpoint does not exist |
| `UNAUTHENTICATED` | 401 | Missing, invalid, expired or revoked session token |
| `FORBIDDEN` | 403 | Action not allowed |
| `ACCOUNT_EXISTS` | 409 | Email or phone already has an account |
| `INVALID_CREDENTIALS` | 401 | Wrong email/phone or password (one message for both) |
| `INVALID_OTP` | 422 | Wrong OTP code |
| `INVALID_PIN` | 401 | Wrong transaction PIN or app-lock PIN |
| `OTP_EXPIRED` | 410 | Code expired. Resend a new code |
| `TOO_MANY_ATTEMPTS` | 429 | Too many wrong OTP codes. Resend a new code |
| `TOO_MANY_REQUESTS` | 429 | Rate limit or resend limit reached |
| `REGISTRATION_NOT_FOUND` | 404 | Unknown or already used `registrationId` |
| `BIOMETRIC_DISABLED` | 403 | Test biometric method is off (always off in production) |
| `INTERNAL_ERROR` | 500 | Server error. Details are not exposed |

Codes used by later modules (from the mobile contract) are added when those modules are
built: `INSUFFICIENT_FUNDS`, `INSUFFICIENT_VAULT`, `ALREADY_PAID`, `METER_NOT_FOUND`,
`CUSTOMER_NOT_FOUND`, `QR_NOT_FOUND`, `QR_EXPIRED`, `OWN_QR_CODE`, `QR_NOT_ACTIVE`,
`CURRENT_DEVICE`, `PIN_REQUIRED`, `OTP_LOCKED` is replaced by `TOO_MANY_ATTEMPTS`.

### Rate limits

Auth routes (`/api/v1/auth/*`): 20 requests per 15 minutes per IP by default
(`AUTH_RATE_LIMIT_MAX`, `AUTH_RATE_LIMIT_WINDOW_MINUTES`). Over the limit returns
`429 TOO_MANY_REQUESTS`.

---

## 2. Implemented endpoints (Phase 1)

### `GET /health`

No auth. Returns `200 { "status": "ok", "db": "ok" }`. Checks the database with `SELECT 1`.

### `POST /api/v1/auth/register`

No auth. Creates a pending registration and issues an OTP. No user row is created until
the OTP is verified.

Request:

```json
{
  "fullName": "Chinedu Okafor",
  "email": "chinedu.okafor@unilag.edu.ng",
  "phone": "08034518920",
  "password": "Test1234!",
  "transactionPin": "1234"
}
```

Validation: full name has at least two words, valid email, Nigerian mobile number,
password 8+ characters, PIN exactly 4 digits. Extra fields are ignored.

Response `201`:

```json
{
  "registrationId": "dac0450b-8ef0-4cdc-9715-7fed5289d1ed",
  "phone": "+2348031234567",
  "channel": "test",
  "testOtp": "656744"
}
```

- `phone` is the canonical E.164 form.
- `channel: "test"` and `testOtp` exist only when `OTP_CHANNEL=test` and not in production.
  The OTP is valid for 10 minutes by default.
- Errors: `422 VALIDATION_ERROR`, `409 ACCOUNT_EXISTS`, `429 TOO_MANY_REQUESTS`.

### `POST /api/v1/auth/resend-otp`

No auth. Request `{ "registrationId": "..." }`.

Response `200`:

```json
{ "sent": true, "channel": "test", "testOtp": "123456" }
```

Issues a new code, resets the wrong-try counter and extends the expiry. Maximum 5 resends
per registration (`429 TOO_MANY_REQUESTS` after that). Errors: `404 REGISTRATION_NOT_FOUND`.

### `POST /api/v1/auth/verify-otp`

No auth. Verifies the code and creates the account and session.

Request `{ "registrationId": "...", "otp": "123456" }`.

Response `200`:

```json
{
  "accessToken": "xcUkWo3Dq2z7CjT7BMrXypB67GifS1W_3TiJkjJLaiw",
  "expiresAt": "2027-01-02T10:15:43.593Z",
  "user": {
    "id": "e217a2b9-212d-43d2-94e9-44f10db72cdb",
    "fullName": "Ayo Balogun",
    "email": "ayo.test@unilag.edu.ng",
    "phone": "+2348031234567",
    "accountNumber": "0681820052",
    "university": "",
    "kycStatus": "unverified",
    "kycTier": 0,
    "createdAt": "2027-01-01T10:15:43.577Z"
  }
}
```

- A new user starts `unverified`, tier 0, with a random 10-digit account number.
- The code is single-use. Verifying again returns `404 REGISTRATION_NOT_FOUND`.
- Errors: `422 INVALID_OTP`, `410 OTP_EXPIRED`, `429 TOO_MANY_ATTEMPTS` (after 5 wrong
  codes; request a new code), `404 REGISTRATION_NOT_FOUND`, `409 ACCOUNT_EXISTS`.

### `POST /api/v1/auth/login`

No auth. Request `{ "identifier": "email or phone", "password": "..." }`.

Response `200`: same `AuthSession` shape as verify-otp.

- `identifier` accepts the email (any case) or the phone in `0803...`, `+234803...`,
  `234803...` format.
- Errors: `401 INVALID_CREDENTIALS` with the same message for a wrong password and an
  unknown account.

### `POST /api/v1/auth/unlock`

Auth required. App-lock check. The phone never verifies the PIN itself.

Request `{ "method": "pin", "pin": "1234" }` → `200 { "unlocked": true }`.
Wrong PIN → `401 INVALID_PIN`. Missing or bad format → `422 VALIDATION_ERROR`.

Request `{ "method": "biometric_test" }` → `200 { "unlocked": true }` outside production
only (development simulation). Production: `403 BIOMETRIC_DISABLED`.

### `POST /api/v1/auth/logout`

Auth required. Revokes the current session. Response `204` with no body. Using the same
token again returns `401 UNAUTHENTICATED`.

### `GET /api/v1/auth/me`

Auth required. Returns the `User` object.

Errors on every protected route: `401 UNAUTHENTICATED` ("Your session has ended. Log in
again.") for a missing, malformed, revoked or expired token.

---

## 3. Planned endpoints (not implemented yet)

Endpoint paths follow the mobile contract. They are added module by module after team
review. Nothing in this table is available yet.

| Area | Endpoints | Depends on |
| --- | --- | --- |
| Wallet | `GET /wallet`, `GET /transactions`, `GET /transactions/:id`, `GET /banks`, `GET /accounts/resolve`, `POST /transfers`, `POST /wallet/vault-moves`, deposits | Theophilus schema + Paga sandbox |
| Offline QR | `POST /qr/vouchers`, `GET /qr/vouchers/:id`, `POST /qr/vouchers/:id/cancel`, `POST /qr/resolve`, `POST /qr/receive` | Theophilus + Moses protocol design |
| Payments | `POST /payments/airtime`, `/payments/data`, `/payments/electricity`, `/payments/tv`, `/payments/internet`; `POST /bills/*/validate`; catalogue endpoints `GET /billers/...` | Paga sandbox + Theophilus fees/limits |
| Collections | `GET /collections`, `GET /collections/:id`, `POST /collections/:id/payments` | Theophilus collection rules |
| KYC | `POST /kyc/submissions` | KYC provider choice, Moses review |
| Profile and settings | `GET /notifications`, `POST /notifications/:id/read`, `POST /notifications/read-all`, `GET/PATCH /me/settings`, `GET /me/devices`, `DELETE /me/devices/:id`, `POST /me/change-pin`, `POST /me/change-password`, `POST /me/update` (profile, new) | Team review |
| Auth extras | `POST /auth/refresh`, `POST /auth/forgot-password`, `POST /auth/forgot-pin`, push token registration | Moses + push provider |

### Decisions for planned endpoints

1. **Idempotency:** every money `POST` accepts an `Idempotency-Key` header (UUID or random
   string, max 80 characters). `POST /transfers` also accepts `idempotencyKey` in the body
   for mobile v1. A repeat with the same user and key returns the original response and
   does not move money again. A reused key with a different request body returns
   `409 IDEMPOTENCY_CONFLICT`.
2. **Bank list:** `GET /banks` returns `[{ code, name }]`. The app's local bank list is a
   placeholder until this endpoint exists.
3. **Deposits:** real deposit/virtual account endpoint is open (Ayo + Theophilus). The
   mobile `POST /wallet/deposits/test` stays mock-only and will not exist in production.
4. **Prepaid electricity token:** generated only by the provider and returned in
   `Transaction.details`. The backend never makes one up.
5. **Bill/data catalogues:** prices come from the backend so they can change without an
   app release.
6. **Token refresh:** not decided. For now sessions last 24 hours and the student logs in
   again. Moses to review refresh-token design.
7. **Profile update:** mobile personal info screen is read-only. An update endpoint with
   OTP re-verification is proposed but not agreed.

---

## 4. Quick test with curl

```bash
curl http://127.0.0.1:4000/health

curl -X POST http://127.0.0.1:4000/api/v1/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"fullName":"Chinedu Okafor","email":"chinedu.okafor@unilag.edu.ng","phone":"08034518920","password":"Test1234!","transactionPin":"1234"}'

# use the registrationId and testOtp from the response
curl -X POST http://127.0.0.1:4000/api/v1/auth/verify-otp \
  -H 'Content-Type: application/json' \
  -d '{"registrationId":"<id>","otp":"<code>"}'

curl http://127.0.0.1:4000/api/v1/auth/me -H 'Authorization: Bearer <accessToken>'
```

---

## 5. Contract source of truth

- Shared types live in `packages/contracts/src/index.ts` (`@campus-wallet/contracts`).
- The mobile app still keeps its own copy in `apps/mobile/src/types/api.ts`. Moving the
  mobile app to import the shared package needs a small Expo/Metro change and is planned
  with the frontend lead.
- When this backend and the mobile contract differ, raise it in the pull request. Do not
  silently change field names.
