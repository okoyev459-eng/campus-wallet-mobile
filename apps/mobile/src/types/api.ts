/**
 * Shared API contracts for the Campus Wallet mobile frontend.
 * These types describe what the screens expect from the backend.
 * See docs/api/mobile-frontend-contract.md for the endpoint details.
 */
import type { MeterType, NetworkId } from '@/constants/services';

/* ---------- Users and authentication ---------- */

export type KycStatus = 'unverified' | 'pending' | 'verified' | 'failed';

export interface User {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  accountNumber: string;
  university: string;
  matricNumber?: string;
  kycStatus: KycStatus;
  kycTier: 0 | 1 | 2;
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
  /** `test` means no SMS was sent. The code is returned for development only. */
  channel: 'test' | 'sms';
  testOtp?: string;
}

export interface VerifyOtpRequest {
  registrationId: string;
  otp: string;
}

export interface ResendOtpResponse {
  sent: boolean;
  channel: 'test' | 'sms';
  testOtp?: string;
}

export interface LoginRequest {
  identifier: string;
  password: string;
}

export interface AuthSession {
  accessToken: string;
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
  /** True when the record comes from the mock backend. */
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
  /** Opaque test payload. The real offline format is owned by backend/security. */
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
