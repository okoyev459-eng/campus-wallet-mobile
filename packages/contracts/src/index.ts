/**
 * Campus Wallet shared API contracts.
 *
 * These types are the agreed request and response shapes between the mobile app and the
 * backend API. They contain types only, never credentials or secrets.
 *
 * Phase 1 covers conventions and the identity/auth module. Wallet, ledger, QR, payment
 * and collection types are added after review with Theophilus (wallet/financial) and
 * Moses (security). See docs/api/backend-api.md.
 */

/* ---------- Conventions ---------- */

/** Standard error body for every non-2xx API response. */
export interface ErrorResponse {
  /** Short, plain-English message that the mobile app can show to the student. */
  message: string;
  /** Stable machine-readable code used by app logic. */
  code: ApiErrorCode | (string & {});
  /** Optional extra details, for example field errors for VALIDATION_ERROR. */
  details?: unknown;
}

/** Error codes agreed with the mobile app. More codes are added as modules are built. */
export const API_ERROR_CODES = [
  'VALIDATION_ERROR',
  'NOT_FOUND',
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'ACCOUNT_EXISTS',
  'INVALID_CREDENTIALS',
  'INVALID_OTP',
  'INVALID_PIN',
  'OTP_EXPIRED',
  'TOO_MANY_ATTEMPTS',
  'TOO_MANY_REQUESTS',
  'REGISTRATION_NOT_FOUND',
  'BIOMETRIC_DISABLED',
  'INTERNAL_ERROR',
] as const;

export type ApiErrorCode = (typeof API_ERROR_CODES)[number];

/** Field-level validation error row inside ErrorResponse.details.errors. */
export interface FieldError {
  field: string;
  message: string;
}

/* ---------- Users and authentication ---------- */

export type KycStatus = 'unverified' | 'pending' | 'verified' | 'failed';
export type KycTier = 0 | 1 | 2;

export interface User {
  id: string;
  fullName: string;
  email: string;
  /** Canonical E.164 Nigerian phone number, for example +2348034518920. */
  phone: string;
  accountNumber: string;
  university: string;
  matricNumber?: string;
  kycStatus: KycStatus;
  kycTier: KycTier;
  createdAt: string;
}

export interface RegisterRequest {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  transactionPin: string;
}

export interface RegisterResponse {
  registrationId: string;
  phone: string;
  /** `test` means no SMS was sent. `testOtp` exists only outside production. */
  channel: 'test' | 'sms';
  testOtp?: string;
}

export interface ResendOtpRequest {
  registrationId: string;
}

export interface ResendOtpResponse {
  sent: boolean;
  channel: 'test' | 'sms';
  testOtp?: string;
}

export interface VerifyOtpRequest {
  registrationId: string;
  otp: string;
}

export interface LoginRequest {
  identifier: string;
  password: string;
}

export interface AuthSession {
  accessToken: string;
  /** ISO 8601 UTC time when the access token stops working. */
  expiresAt: string;
  user: User;
}

export interface UnlockRequest {
  method: 'pin' | 'biometric_test';
  pin?: string;
}

export interface UnlockResponse {
  unlocked: boolean;
}

/** Health check response. */
export interface HealthResponse {
  status: 'ok';
  db: 'ok';
}
