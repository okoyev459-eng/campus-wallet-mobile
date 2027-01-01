import { apiRequest } from '@/api/client';
import type {
  AirtimeRequest,
  AuthSession,
  Collection,
  CollectionPaymentRequest,
  CreateQrRequest,
  CustomerValidationResponse,
  DataRequest,
  ElectricityRequest,
  FundWalletRequest,
  FundWalletResponse,
  InternetRequest,
  KycRequest,
  KycResult,
  LoginRequest,
  QrPreview,
  QrVoucher,
  ReceiveQrRequest,
  RegisterRequest,
  RegisterResponse,
  ResendOtpResponse,
  Transaction,
  TransferRequest,
  TvRequest,
  UnlockRequest,
  UnlockResponse,
  User,
  UserSettings,
  ValidateInternetRequest,
  ValidateMeterRequest,
  ValidateMeterResponse,
  ValidateTvRequest,
  VaultMoveRequest,
  VerifyOtpRequest,
  Wallet,
  AccountLookupRequest,
  AccountLookupResponse,
  AppNotification,
  ChangePinRequest,
  ChangePasswordRequest,
  DeviceSession,
} from '@/types/api';
import type {
  AuthService,
  CollectionsService,
  PaymentService,
  ProfileService,
  QrService,
  Services,
  WalletService,
} from '../types';

/**
 * Real REST implementation. Endpoint paths follow
 * docs/api/mobile-frontend-contract.md and must stay in sync with the backend.
 */

const get = <T>(path: string, query?: Record<string, string | number | boolean | undefined>) =>
  apiRequest<T>(path, { method: 'GET', query });

const post = <T>(path: string, body?: unknown, auth = true) =>
  apiRequest<T>(path, { method: 'POST', body, auth });

const patch = <T>(path: string, body?: unknown) => apiRequest<T>(path, { method: 'PATCH', body });

const del = <T>(path: string) => apiRequest<T>(path, { method: 'DELETE' });

const enc = encodeURIComponent;

export const httpAuthService: AuthService = {
  register: (request: RegisterRequest) => post<RegisterResponse>('/auth/register', request, false),
  verifyOtp: (request: VerifyOtpRequest) => post<AuthSession>('/auth/verify-otp', request, false),
  resendOtp: (registrationId: string) => post<ResendOtpResponse>('/auth/resend-otp', { registrationId }, false),
  login: (request: LoginRequest) => post<AuthSession>('/auth/login', request, false),
  unlock: (request: UnlockRequest) => post<UnlockResponse>('/auth/unlock', request),
  submitKyc: (request: KycRequest) => post<KycResult>('/kyc/submissions', request),
  logout: () => post<void>('/auth/logout'),
  me: () => get<User>('/auth/me'),
};

export const httpWalletService: WalletService = {
  getWallet: () => get<Wallet>('/wallet'),
  getTransactions: () => get<Transaction[]>('/transactions'),
  getTransaction: (id: string) => get<Transaction>(`/transactions/${enc(id)}`),
  resolveAccount: (request: AccountLookupRequest) =>
    get<AccountLookupResponse>('/accounts/resolve', {
      bankCode: request.bankCode,
      accountNumber: request.accountNumber,
    }),
  transfer: (request: TransferRequest) => post<Transaction>('/transfers', request),
  moveToVault: (request: VaultMoveRequest) => post<Transaction>('/wallet/vault-moves', request),
  fundWallet: (request: FundWalletRequest) => post<FundWalletResponse>('/wallet/deposits/test', request),
};

export const httpQrService: QrService = {
  createVoucher: (request: CreateQrRequest) => post<QrVoucher>('/qr/vouchers', request),
  getVoucher: (id: string) => get<QrVoucher>(`/qr/vouchers/${enc(id)}`),
  cancelVoucher: (id: string) => post<QrVoucher>(`/qr/vouchers/${enc(id)}/cancel`),
  resolveIncoming: (code: string) => post<QrPreview>('/qr/resolve', { code }),
  receive: (request: ReceiveQrRequest) => post<Transaction>('/qr/receive', request),
};

export const httpPaymentService: PaymentService = {
  buyAirtime: (request: AirtimeRequest) => post<Transaction>('/payments/airtime', request),
  buyData: (request: DataRequest) => post<Transaction>('/payments/data', request),
  validateMeter: (request: ValidateMeterRequest) =>
    post<ValidateMeterResponse>('/bills/electricity/validate', request),
  payElectricity: (request: ElectricityRequest) => post<Transaction>('/payments/electricity', request),
  validateTvCustomer: (request: ValidateTvRequest) =>
    post<CustomerValidationResponse>('/bills/tv/validate', request),
  payTv: (request: TvRequest) => post<Transaction>('/payments/tv', request),
  validateInternetCustomer: (request: ValidateInternetRequest) =>
    post<CustomerValidationResponse>('/bills/internet/validate', request),
  payInternet: (request: InternetRequest) => post<Transaction>('/payments/internet', request),
};

export const httpCollectionsService: CollectionsService = {
  list: () => get<Collection[]>('/collections'),
  get: (id: string) => get<Collection>(`/collections/${enc(id)}`),
  pay: (request: CollectionPaymentRequest) =>
    post<Transaction>(`/collections/${enc(request.collectionId)}/payments`, { pin: request.pin }),
};

export const httpProfileService: ProfileService = {
  getNotifications: () => get<AppNotification[]>('/notifications'),
  markNotificationRead: (id: string) => post<void>(`/notifications/${enc(id)}/read`),
  markAllNotificationsRead: () => post<void>('/notifications/read-all'),
  getSettings: () => get<UserSettings>('/me/settings'),
  updateSettings: (patchBody: Partial<UserSettings>) => patch<UserSettings>('/me/settings', patchBody),
  getDevices: () => get<DeviceSession[]>('/me/devices'),
  removeDevice: (id: string) => del<void>(`/me/devices/${enc(id)}`),
  changePin: (request: ChangePinRequest) => post<void>('/me/change-pin', request),
  changePassword: (request: ChangePasswordRequest) => post<void>('/me/change-password', request),
};

export const httpServices: Services = {
  auth: httpAuthService,
  wallet: httpWalletService,
  qr: httpQrService,
  payments: httpPaymentService,
  collections: httpCollectionsService,
  profile: httpProfileService,
};
