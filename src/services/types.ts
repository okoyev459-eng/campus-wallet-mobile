import type {
  AccountLookupRequest,
  AccountLookupResponse,
  AirtimeRequest,
  AppNotification,
  AuthSession,
  ChangePasswordRequest,
  ChangePinRequest,
  Collection,
  CollectionPaymentRequest,
  CreateQrRequest,
  CustomerValidationResponse,
  DataRequest,
  DeviceSession,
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
} from '@/types/api';

export interface AuthService {
  register(request: RegisterRequest): Promise<RegisterResponse>;
  verifyOtp(request: VerifyOtpRequest): Promise<AuthSession>;
  resendOtp(registrationId: string): Promise<ResendOtpResponse>;
  login(request: LoginRequest): Promise<AuthSession>;
  unlock(request: UnlockRequest): Promise<UnlockResponse>;
  submitKyc(request: KycRequest): Promise<KycResult>;
  logout(): Promise<void>;
  me(): Promise<User>;
}

export interface WalletService {
  getWallet(): Promise<Wallet>;
  getTransactions(): Promise<Transaction[]>;
  getTransaction(id: string): Promise<Transaction>;
  resolveAccount(request: AccountLookupRequest): Promise<AccountLookupResponse>;
  transfer(request: TransferRequest): Promise<Transaction>;
  moveToVault(request: VaultMoveRequest): Promise<Transaction>;
  fundWallet(request: FundWalletRequest): Promise<FundWalletResponse>;
}

export interface QrService {
  createVoucher(request: CreateQrRequest): Promise<QrVoucher>;
  getVoucher(id: string): Promise<QrVoucher>;
  cancelVoucher(id: string): Promise<QrVoucher>;
  resolveIncoming(code: string): Promise<QrPreview>;
  receive(request: ReceiveQrRequest): Promise<Transaction>;
}

export interface PaymentService {
  buyAirtime(request: AirtimeRequest): Promise<Transaction>;
  buyData(request: DataRequest): Promise<Transaction>;
  validateMeter(request: ValidateMeterRequest): Promise<ValidateMeterResponse>;
  payElectricity(request: ElectricityRequest): Promise<Transaction>;
  validateTvCustomer(request: ValidateTvRequest): Promise<CustomerValidationResponse>;
  payTv(request: TvRequest): Promise<Transaction>;
  validateInternetCustomer(request: ValidateInternetRequest): Promise<CustomerValidationResponse>;
  payInternet(request: InternetRequest): Promise<Transaction>;
}

export interface CollectionsService {
  list(): Promise<Collection[]>;
  get(id: string): Promise<Collection>;
  pay(request: CollectionPaymentRequest): Promise<Transaction>;
}

export interface ProfileService {
  getNotifications(): Promise<AppNotification[]>;
  markNotificationRead(id: string): Promise<void>;
  markAllNotificationsRead(): Promise<void>;
  getSettings(): Promise<UserSettings>;
  updateSettings(patch: Partial<UserSettings>): Promise<UserSettings>;
  getDevices(): Promise<DeviceSession[]>;
  removeDevice(id: string): Promise<void>;
  changePin(request: ChangePinRequest): Promise<void>;
  changePassword(request: ChangePasswordRequest): Promise<void>;
}

export interface Services {
  auth: AuthService;
  wallet: WalletService;
  qr: QrService;
  payments: PaymentService;
  collections: CollectionsService;
  profile: ProfileService;
}
