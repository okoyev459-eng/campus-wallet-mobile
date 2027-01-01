/**
 * Campus Wallet shared API contracts.
 *
 * These types are the agreed request and response shapes between the mobile app and the
 * backend API. They contain types only, never credentials or secrets.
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

export const API_ERROR_CODES = [
  'VALIDATION_ERROR',
  'NOT_FOUND',
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'ACCOUNT_EXISTS',
  'INVALID_CREDENTIALS',
  'INVALID_OTP',
  'INVALID_PIN',
  'INVALID_PASSWORD',
  'PIN_REQUIRED',
  'OTP_EXPIRED',
  'TOO_MANY_ATTEMPTS',
  'TOO_MANY_REQUESTS',
  'REGISTRATION_NOT_FOUND',
  'BIOMETRIC_DISABLED',
  'IDEMPOTENCY_CONFLICT',
  'INSUFFICIENT_FUNDS',
  'INSUFFICIENT_VAULT',
  'ALREADY_PAID',
  'METER_NOT_FOUND',
  'CUSTOMER_NOT_FOUND',
  'QR_NOT_FOUND',
  'QR_EXPIRED',
  'OWN_QR_CODE',
  'QR_NOT_ACTIVE',
  'CURRENT_DEVICE',
  'LIVENESS_REQUIRED',
  'INTERNAL_ERROR',
] as const;

export type ApiErrorCode = (typeof API_ERROR_CODES)[number];

/** Field-level validation error row inside ErrorResponse.details.errors. */
export interface FieldError {
  field: string;
  message: string;
}

/** Health check response. */
export interface HealthResponse {
  status: 'ok';
  db: 'ok';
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

export interface KycRequest {
  nin: string;
  livenessCheck: boolean;
}

export interface KycResult {
  status: 'success' | 'pending' | 'failed';
  message: string;
  user: User;
}

/* ---------- Wallet and transactions ---------- */

export type TransactionStatus = 'completed' | 'pending' | 'failed';
export type TransactionDirection = 'in' | 'out';
export type TransactionType =
  | 'transfer'
  | 'qr_receive'
  | 'qr_send'
  | 'vault_move'
  | 'deposit'
  | 'airtime'
  | 'data'
  | 'electricity'
  | 'tv'
  | 'internet'
  | 'collection';

export interface TransactionDetailRow {
  label: string;
  value: string;
}

export interface Transaction {
  id: string;
  reference: string;
  type: TransactionType;
  direction: TransactionDirection;
  title: string;
  status: TransactionStatus;
  statusNote?: string;
  /** Always positive. `direction` shows if money came in or went out. */
  amountKobo: number;
  feeKobo: number;
  createdAt: string;
  wallet: 'main' | 'vault';
  counterpartyName?: string;
  counterpartyBank?: string;
  counterpartyAccount?: string;
  remark?: string;
  details?: TransactionDetailRow[];
  simulated?: boolean;
}

export interface Wallet {
  accountNumber: string;
  accountName: string;
  bankName: string;
  currency: 'NGN';
  mainKobo: number;
  vaultKobo: number;
  updatedAt: string;
}

export interface Bank {
  code: string;
  name: string;
}

export interface AccountLookupRequest {
  bankCode: string;
  accountNumber: string;
}

export interface AccountLookupResponse extends AccountLookupRequest {
  accountName: string;
}

export interface TransferRequest {
  bankCode: string;
  accountNumber: string;
  accountName?: string;
  amountKobo: number;
  remark?: string;
  pin?: string;
  authMethod: 'pin' | 'biometric_test';
  idempotencyKey: string;
}

export interface VaultMoveRequest {
  amountKobo: number;
  pin: string;
}

export interface FundWalletRequest {
  amountKobo: number;
}

export interface FundWalletResponse {
  wallet: Wallet;
  transaction: Transaction;
}

/* ---------- Offline QR ---------- */

export type QrStatus = 'active' | 'scanned' | 'expired' | 'cancelled';

export interface QrVoucher {
  id: string;
  code: string;
  payload: string;
  amountKobo: number;
  note?: string;
  status: QrStatus;
  createdAt: string;
  expiresAt: string;
  wallet: 'vault';
  simulated?: boolean;
}

export interface CreateQrRequest {
  amountKobo: number;
  note?: string;
  pin: string;
}

export interface QrPreview {
  code: string;
  amountKobo: number;
  note?: string;
  senderName: string;
  expiresAt: string;
  simulated?: boolean;
}

export interface ReceiveQrRequest {
  code: string;
}

/* ---------- Bill payments ---------- */

export type NetworkId = 'MTN' | 'AIRTEL' | 'GLO' | '9MOBILE';
export type MeterType = 'PREPAID' | 'POSTPAID';

export interface AirtimeRequest {
  network: NetworkId;
  phone: string;
  amountKobo: number;
  pin: string;
}

export interface DataRequest {
  network: NetworkId;
  phone: string;
  bundleId: string;
  pin: string;
}

export interface ValidateMeterRequest {
  discoId: string;
  meterNumber: string;
  meterType: MeterType;
}

export interface ValidateMeterResponse {
  customerName: string;
  discoId: string;
  meterNumber: string;
}

export interface ElectricityRequest extends ValidateMeterRequest {
  amountKobo: number;
  phone?: string;
  pin: string;
  customerName?: string;
}

export interface ValidateTvRequest {
  providerId: string;
  smartCardNumber: string;
}

export interface ValidateInternetRequest {
  providerId: string;
  customerId: string;
}

export interface CustomerValidationResponse {
  customerName: string;
  reference: string;
}

export interface TvRequest {
  providerId: string;
  smartCardNumber: string;
  planId: string;
  pin: string;
  customerName?: string;
}

export interface InternetRequest {
  providerId: string;
  customerId: string;
  planId: string;
  pin: string;
  customerName?: string;
}

/* ---------- Campus collections ---------- */

export interface Collection {
  id: string;
  title: string;
  description: string;
  category: string;
  amountKobo: number;
  dueDate: string;
  session: string;
  status: 'unpaid' | 'paid';
  paidAt?: string;
  simulated?: boolean;
}

export interface CollectionPaymentRequest {
  collectionId: string;
  pin: string;
}

/* ---------- Profile, settings, notifications ---------- */

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
  kind: 'transaction' | 'security' | 'dues' | 'system';
  transactionId?: string;
  simulated?: boolean;
}

export interface UserSettings {
  biometricLogin: boolean;
  biometricTransfers: boolean;
  notifyTransactions: boolean;
  notifyDues: boolean;
  notifyReminders: boolean;
}

export interface DeviceSession {
  id: string;
  name: string;
  platform: 'mobile' | 'web';
  location: string;
  lastActive: string;
  current: boolean;
  simulated?: boolean;
}

export interface ChangePinRequest {
  currentPin: string;
  newPin: string;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}
