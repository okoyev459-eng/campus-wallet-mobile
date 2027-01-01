# Campus Wallet — Paga Sandbox Integration Plan

Status: **draft for review** (Ayo + Theophilus + Moses).
Owner: Ayo (backend).
Last updated: 1 January 2027.
No Paga integration code exists yet. This is the plan for the first integration.

---

## 1. Goal

Connect the backend to the **Paga Sandbox** so the app can test transfers, airtime, data
and bill payments with test money. Development and staging use the sandbox only. No live
customer funds are used in development.

**All Paga credentials and calls stay on the backend.** The mobile app never sees a Paga
key and never calls Paga directly. The app only calls Campus Wallet `/api/v1/...`
endpoints.

---

## 2. What to confirm with Paga during onboarding

Do not assume these. List them in the kickoff with Paga and record the answers here.

1. Sandbox access steps for our business account: credentials (client key/secret or
   whatever Paga currently issues), allowed callers (IP allow list?), test environment
   base URL.
2. Which services the sandbox provides: account resolution, transfers to other banks,
   airtime, data, electricity, TV, internet, virtual account creation, deposits.
3. Sandbox test data: test bank accounts, test customer phone numbers, biller and plan
   codes, meter numbers, prepaid tokens.
4. Authentication method and token lifetime for the API (OAuth or keys), and how requests
   are signed.
5. Request and response payloads, status values, and error codes. Confirm the current
   official Paga developer documentation at onboarding time.
6. Callback/webhook format, how signatures or authenticity are verified, retries, timeout
   expectations, and whether IP allow listing is needed for our webhook receiver.
7. Transaction charges, rebates, settlement arrangement, funding/prefunding of our Paga
   account, refund and reversal process and timelines.
8. KYC tiers and transaction limits that apply before real-money services can be enabled.
9. Go-live requirements: production API access, security review, hosting/data-location
   requirements, certificate or compliance documents.
10. Reference rules: length/format of our unique transaction reference and whether Paga
    accepts a client reference for status checks.

If Paga cannot cover a service (for example some billers), do not invent a provider. Add
a second provider behind the same provider interface after a team decision.

---

## 3. Architecture

### Provider boundary

Payments code never calls Paga directly. It calls a provider interface. This keeps Paga
isolated, testable and replaceable.

```
payments / transfers modules
        │  (business rules, ledger, idempotency)
        ▼
PaymentProvider interface  (apps/api/src/modules/paga or modules/payments/providers)
        ├── MockProvider      → local development and tests, deterministic test results
        └── PagaProvider      → Paga Sandbox (then production) over HTTPS
```

Initial `PaymentProvider` methods (names can change on review):

| Method | Used by | Notes |
| --- | --- | --- |
| `resolveBankAccount(bankCode, accountNumber)` | Transfer form | Returns account name or a not-found error |
| `listBanks()` | Transfer form | Or a cached bank list in our database |
| `transfer(input)` | Bank transfer | Sends our unique reference |
| `checkTransferStatus(reference)` | Pending check and reconciliation | Used before any retry |
| `buyAirtime(input)` | Airtime | |
| `buyData(input)` | Data | |
| `validateCustomer(service, customerId, ...)` | Bills | Electricity meter, TV smart card, internet ID |
| `payBill(service, input)` | Electricity, TV, internet | Returns provider result, including a prepaid token if the provider gives one |
| `createVirtualAccount(input)` | Deposits (if Paga supports it) | Open question with Theophilus |

The mock provider stays in the code base so developers and tests never need sandbox
credentials. It must clearly mark results as simulated and is disabled in production by
config.

### Configuration (backend only)

Add these variables to `.env.example` (real values in the secret manager, never in git):

| Variable | Example | Notes |
| --- | --- | --- |
| `PAYMENTS_PROVIDER` | `mock` (dev/test) or `paga` | Production must be `paga` |
| `PAGA_ENV` | `sandbox` | `sandbox` or `production` |
| `PAGA_BASE_URL` | from Paga onboarding | No default in code |
| `PAGA_CLIENT_ID` / `PAGA_CLIENT_SECRET` | from Paga onboarding | Secret |
| `PAGA_WEBHOOK_SECRET` | random, shared with Paga if supported | Signature check |
| `PAGA_TIMEOUT_MS` | `15000` | Provider request timeout |

The API must refuse to start in production if `PAYMENTS_PROVIDER=mock` or Paga secrets
are missing. Secrets are never logged and never sent to the mobile app.

### Module placement

- `modules/paga/` (or `modules/payments/providers/paga/`): HTTP client, request/response
  mapping, error mapping, signature check for webhooks.
- `modules/payments/`: airtime, data, bills endpoints and orchestration with the wallet.
- `modules/transfers/`: bank list, account resolve, transfers.
- `modules/wallet/`: ledger and holds (Theophilus). Payments modules call wallet services
  inside the same database transaction for the customer side.

---

## 4. Money flow rules

These follow handover section 4 and the mobile contract.

1. The backend controls balances. The phone never changes a balance.
2. Every transaction has a unique `reference` (proposed format `CW-YYYYMMDD-XXXXXX`).
   The reference is sent to Paga as our client reference.
3. Every money `POST` requires an `Idempotency-Key` header (mobile v1 may send
   `idempotencyKey` in the transfer body). A repeated key returns the original result.
4. Transaction status is `pending`, `completed` or `failed`. A button press is never
   success. Only the stored transaction record decides what the app shows.
5. Pattern (no provider call inside a database transaction):
   1. Validate request, PIN and limits.
   2. In one transaction: check idempotency key, check reserved/available balance, write
      `ledger_transactions` row as `pending` (with hold if Theophilus decides so), write
      provider request row, commit.
   3. Call Paga with the reference (timeout 15 seconds).
   4. In a new transaction: store provider result, update transaction to `completed` or
      `failed` (or keep `pending`), post ledger entries, release or keep the hold, add a
      notification.
6. Timeout or network error: keep the transaction `pending`. **Before any retry**, call
   `checkTransferStatus(reference)` with the original reference. Never send a new transfer
   request with a new reference for the same payment.
7. Webhooks/callbacks:
   - Verify the signature or source first. Reject unverified callbacks.
   - Store the raw callback with its provider id and a unique constraint so a repeated
     callback does nothing twice.
   - A callback only updates a `pending` transaction with a matching reference. It never
     creates a new payment.
   - Return 2xx quickly and do slow work in a background job.
8. Failed transactions keep their record. Reversals and refunds use new compensating ledger
   entries and their own references. Successful records are never deleted.
9. Customer money is separated from fees and operating revenue in the ledger accounts.
10. Errors shown to the student are plain English. Provider raw errors stay in restricted
    `provider_transactions` columns and logs.

---

## 5. Status mapping

Exact Paga status strings must come from the official docs given at onboarding. The
mapping table is filled and tested then. Rule:

| Paga meaning | Campus Wallet status |
| --- | --- |
| Accepted, processed, success | `completed` (after ledger posting) |
| Received, processing, pending, insufficient info yet | `pending` |
| Declined, failed, invalid account, provider error | `failed` |

Unknown provider status = `pending`, logged and flagged for review. Never `completed`.

---

## 6. Sandbox test plan

Tests run against the mock provider in CI. Sandbox scenarios are run manually (and in a
separate sandbox suite if Paga provides stable test data).

| Scenario | Expected result |
| --- | --- |
| Successful transfer | `completed`, ledger entries balance to zero, receipt shows provider result |
| Transfer to invalid account | Validation or `failed`, no debit |
| Insufficient balance | `422 INSUFFICIENT_FUNDS`, no transaction sent to Paga |
| Provider timeout | Transaction stays `pending`, no duplicate on retry, status check with same reference resolves it |
| Duplicate request (same idempotency key) | One transaction, same response returned twice |
| Duplicate webhook | No second posting, no balance change |
| Webhook with bad signature | Rejected with 4xx, transaction unchanged |
| Webhook for unknown reference | Ignored and logged, no payment created |
| Provider failure | `failed`, hold released, receipt shows failed |
| Reversal/refund | New compensating entries, original record kept |
| Airtime/data success and failure | Same rules; receipt shows network and phone |
| Electricity prepaid token | Token from provider stored in `Transaction.details`, shown on receipt |
| Bill customer not found | `CUSTOMER_NOT_FOUND`/`METER_NOT_FOUND`, nothing debited |
| Concurrent duplicate requests | Row lock or idempotency key ensures one transaction only |

Security tests (with Moses): forged callback, replay of a valid callback, request without
a valid session, use of another student's transaction id, tampering with amount in the
request, secrets in logs.

---

## 7. Sandbox to production checklist

- [ ] Paga onboarding complete; production credentials issued
- [ ] Production base URL, IP allow list and webhook URL confirmed over HTTPS
- [ ] Charges, settlement, prefunding and limits confirmed in writing
- [ ] KYC requirements for real payment services confirmed and implemented
- [ ] Provider error and status mapping checked against production docs
- [ ] Secrets in the secret manager, no secrets in git, `.env` ignored
- [ ] `PAYMENTS_PROVIDER=paga`, `PAGA_ENV=production`, sandbox disabled
- [ ] Webhook signature check tested with production settings
- [ ] Reconciliation job and alerts running
- [ ] Theophilus sign-off on ledger and holds
- [ ] Moses security sign-off
- [ ] Project lead approval before any live customer funds

---

## 8. First implementation steps (after review)

1. Add config variables and provider interface + mock provider.
2. Add migration for `payment_requests`, `provider_transactions` (with Theophilus).
3. Implement transfer status check and mapping using Paga sandbox docs.
4. Build one service end to end (proposed: airtime) with mock first, then sandbox.
5. Then transfers, data, bills, deposits/virtual accounts.
6. Record every confirmed Paga detail in this document.
