import { ApiError } from '@/api/client';
import { testCredentials } from '@/constants/config';
import type {
  AppNotification,
  Collection,
  DeviceSession,
  KycResult,
  QrVoucher,
  Transaction,
  User,
  UserSettings,
  Wallet,
} from '@/types/api';

/**
 * In-memory mock backend for the development build.
 * It stands in for the real API so the screens can work without a server.
 * All records are marked as simulated. Nothing here moves real money.
 */

export interface PendingRegistration {
  registrationId: string;
  fullName: string;
  email: string;
  phone: string;
  password: string;
  transactionPin: string;
  testOtp: string;
}

export interface IncomingVoucher {
  code: string;
  senderName: string;
  amountKobo: number;
  note?: string;
  expiresAt: string;
}

export interface MockDb {
  user: User;
  wallet: Wallet;
  password: string;
  pin: string;
  transactions: Transaction[];
  notifications: AppNotification[];
  pendingRegistration: PendingRegistration | null;
  vouchers: QrVoucher[];
  incomingVouchers: IncomingVoucher[];
  collections: Collection[];
  settings: UserSettings;
  devices: DeviceSession[];
  kycResult: { status: KycResult['status']; message: string } | null;
}

const seedTransactions: Transaction[] = [
  {
    id: 'txn_seed_001',
    reference: 'CW-20261212-8842',
    type: 'transfer',
    direction: 'out',
    title: 'Transfer to Amina Bello',
    status: 'completed',
    statusNote: 'Completed',
    amountKobo: 250000,
    feeKobo: 0,
    createdAt: '2026-12-12T15:10:00.000Z',
    wallet: 'main',
    counterpartyName: 'Amina Bello',
    counterpartyBank: 'GTBank',
    counterpartyAccount: '0123456789',
    remark: 'Rent share',
    simulated: true,
  },
  {
    id: 'txn_seed_002',
    reference: 'CW-20261212-7710',
    type: 'transfer',
    direction: 'out',
    title: 'Transfer to Tunde Ade',
    status: 'completed',
    statusNote: 'Completed',
    amountKobo: 120000,
    feeKobo: 0,
    createdAt: '2026-12-12T13:05:00.000Z',
    wallet: 'main',
    counterpartyName: 'Tunde Ade',
    counterpartyBank: 'United Bank for Africa (UBA)',
    counterpartyAccount: '0011223344',
    simulated: true,
  },
  {
    id: 'txn_seed_003',
    reference: 'CW-20261211-7201',
    type: 'qr_receive',
    direction: 'in',
    title: 'Received via QR · Ngozi Eze',
    status: 'completed',
    statusNote: 'Added to Offline Vault',
    amountKobo: 120000,
    feeKobo: 0,
    createdAt: '2026-12-11T12:15:00.000Z',
    wallet: 'vault',
    counterpartyName: 'Ngozi Eze',
    simulated: true,
  },
  {
    id: 'txn_seed_004',
    reference: 'CW-20261210-6114',
    type: 'vault_move',
    direction: 'out',
    title: 'Moved to Offline Vault',
    status: 'completed',
    statusNote: 'Completed',
    amountKobo: 480000,
    feeKobo: 0,
    createdAt: '2026-12-10T08:00:00.000Z',
    wallet: 'main',
    simulated: true,
  },
];

function seed(): MockDb {
  const now = new Date();
  const expires = new Date(now.getTime() + 15 * 60 * 1000).toISOString();
  return {
    user: {
      id: 'usr_test_001',
      fullName: 'Chinedu Okafor',
      email: testCredentials.email,
      phone: '+234 803 451 8920',
      accountNumber: '0123456789',
      university: 'University of Lagos',
      matricNumber: '200104028',
      kycStatus: 'verified',
      kycTier: 2,
      createdAt: '2026-09-01T09:00:00.000Z',
    },
    wallet: {
      accountNumber: '0123456789',
      accountName: 'Chinedu Okafor',
      bankName: 'Campus Wallet',
      currency: 'NGN',
      mainKobo: 2450000,
      vaultKobo: 480000,
      updatedAt: now.toISOString(),
    },
    password: testCredentials.password,
    pin: testCredentials.pin,
    transactions: seedTransactions.map((t) => ({ ...t })),
    notifications: [
      {
        id: 'ntf_seed_001',
        title: 'Transfer successful',
        body: '₦2,500.00 sent to Amina Bello.',
        createdAt: '2026-12-12T15:10:30.000Z',
        read: false,
        kind: 'transaction',
        transactionId: 'txn_seed_001',
        simulated: true,
      },
      {
        id: 'ntf_seed_002',
        title: 'Money added to Offline Vault',
        body: '₦1,200.00 received via QR from Ngozi Eze.',
        createdAt: '2026-12-11T12:15:30.000Z',
        read: false,
        kind: 'transaction',
        transactionId: 'txn_seed_003',
        simulated: true,
      },
      {
        id: 'ntf_seed_003',
        title: 'Campus dues reminder',
        body: 'Faculty of Science Dues 2026/27 is due on 31 Jan 2027.',
        createdAt: '2026-12-09T09:00:00.000Z',
        read: true,
        kind: 'dues',
        simulated: true,
      },
    ],
    pendingRegistration: null,
    vouchers: [],
    incomingVouchers: [
      {
        code: testCredentials.incomingQr,
        senderName: 'Ngozi Eze',
        amountKobo: 120000,
        note: 'Hostel upkeep',
        expiresAt: expires,
      },
      {
        code: 'QR-TEST-4500',
        senderName: 'Campus Kitchen (Test Merchant)',
        amountKobo: 45000,
        note: 'Canteen food',
        expiresAt: expires,
      },
    ],
    collections: [
      {
        id: 'col_faculty_dues',
        title: 'Faculty of Science Dues 2026/27',
        description:
          'Annual faculty dues for the 2026/2027 academic session. It covers faculty events, journal access and lab consumables.',
        category: 'Faculty dues',
        amountKobo: 250000,
        dueDate: '2027-01-31T23:59:00.000Z',
        session: '2026/2027',
        status: 'unpaid',
        simulated: true,
      },
      {
        id: 'col_hostel_levy',
        title: 'Hostel Maintenance Levy',
        description: 'Levy for hostel repairs, water supply and common room maintenance this session.',
        category: 'Hostel',
        amountKobo: 150000,
        dueDate: '2027-01-15T23:59:00.000Z',
        session: '2026/2027',
        status: 'unpaid',
        simulated: true,
      },
      {
        id: 'col_sug_dues',
        title: 'Student Union Government Dues',
        description: 'Student Union Government dues for the 2026/2027 session.',
        category: 'Union dues',
        amountKobo: 100000,
        dueDate: '2027-02-28T23:59:00.000Z',
        session: '2026/2027',
        status: 'unpaid',
        simulated: true,
      },
      {
        id: 'col_dept_fee',
        title: 'Departmental Association Fee',
        description: 'Departmental association fee for seminars, sports and end-of-session activities.',
        category: 'Department',
        amountKobo: 120000,
        dueDate: '2027-01-20T23:59:00.000Z',
        session: '2026/2027',
        status: 'unpaid',
        simulated: true,
      },
      {
        id: 'col_library_levy',
        title: 'Library & ICT Levy',
        description: 'Library and ICT levy for the first semester.',
        category: 'University levy',
        amountKobo: 80000,
        dueDate: '2026-11-30T23:59:00.000Z',
        session: '2026/2027',
        status: 'paid',
        paidAt: '2026-11-20T10:00:00.000Z',
        simulated: true,
      },
    ],
    settings: {
      biometricLogin: true,
      biometricTransfers: true,
      notifyTransactions: true,
      notifyDues: true,
      notifyReminders: false,
    },
    devices: [
      {
        id: 'dev_current',
        name: 'This device',
        platform: 'mobile',
        location: 'Lagos',
        lastActive: now.toISOString(),
        current: true,
        simulated: true,
      },
      {
        id: 'dev_web_1',
        name: 'Chrome on MacBook Air',
        platform: 'web',
        location: 'Lagos',
        lastActive: '2026-12-10T18:30:00.000Z',
        current: false,
        simulated: true,
      },
    ],
    kycResult: null,
  };
}

export const mockDb: MockDb = seed();

/** Restores the original test data. Used by tests and manual QA. */
export function resetMockDb(): void {
  Object.assign(mockDb, seed());
}

let latencyMs: number = 450;

export function setMockLatency(ms: number): void {
  latencyMs = ms;
}

export function mockDelay(ms: number = latencyMs): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function newId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

export function newReference(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const rand = String(Math.floor(1000 + Math.random() * 9000));
  return `CW-${y}${m}${day}-${rand}`;
}

function localTen(phone: string): string {
  let digits = phone.replace(/\D/g, '');
  if (digits.startsWith('234')) digits = digits.slice(3);
  if (digits.startsWith('0')) digits = digits.slice(1);
  return digits.slice(-10);
}

/** True when the typed identifier is the given phone number (any common format). */
export function identifierMatchesPhone(identifier: string, phone: string): boolean {
  const digits = identifier.replace(/\D/g, '');
  if (digits.length < 10) return false;
  return localTen(digits) === localTen(phone);
}

export function assertMockPin(pin: string | undefined): void {
  if (!pin) throw new ApiError('Enter your transaction PIN.', 422, 'PIN_REQUIRED');
  if (pin !== mockDb.pin) throw new ApiError('Incorrect transaction PIN. Try again.', 401, 'INVALID_PIN');
}

export function addMockNotification(input: {
  title: string;
  body: string;
  kind: AppNotification['kind'];
  transactionId?: string;
}): void {
  mockDb.notifications.unshift({
    id: newId('ntf'),
    title: input.title,
    body: input.body,
    createdAt: nowIso(),
    read: false,
    kind: input.kind,
    transactionId: input.transactionId,
    simulated: true,
  });
}
