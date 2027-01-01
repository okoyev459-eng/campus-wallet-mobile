import { ApiError } from '@/api/client';
import { MIN_AMOUNT_KOBO } from '@/constants/services';
import type {
  CreateQrRequest,
  QrPreview,
  QrVoucher,
  ReceiveQrRequest,
  Transaction,
} from '@/types/api';
import { formatKobo } from '@/utils/format';
import { addMockNotification, assertMockPin, mockDb, mockDelay, newId, newReference, nowIso } from './mockDb';
import type { QrService } from '../types';

const QR_LIFETIME_MS = 5 * 60 * 1000;
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomBlock(length: number): string {
  let out = '';
  for (let i = 0; i < length; i += 1) out += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  return out;
}

function makeCode(): string {
  return `QR-${randomBlock(4)}-${randomBlock(4)}`;
}

function findIncoming(code: string) {
  return mockDb.incomingVouchers.find((v) => v.code === code);
}

function resolveIncomingSync(code: string): QrPreview {
  const normalised = code.trim().toUpperCase();
  if (!normalised) throw new ApiError('Enter a QR code.', 422, 'VALIDATION_ERROR');

  const own = mockDb.vouchers.find((v) => v.code === normalised);
  if (own) throw new ApiError('You cannot scan your own QR code.', 422, 'OWN_QR_CODE');

  const incoming = findIncoming(normalised);
  if (!incoming) throw new ApiError('This QR code is not valid. Ask the other person to show it again.', 422, 'QR_NOT_FOUND');
  if (new Date(incoming.expiresAt).getTime() <= Date.now()) {
    throw new ApiError('This QR code has expired. Ask the other person to generate a new code.', 422, 'QR_EXPIRED');
  }
  return {
    code: incoming.code,
    amountKobo: incoming.amountKobo,
    note: incoming.note,
    senderName: incoming.senderName,
    expiresAt: incoming.expiresAt,
    simulated: true,
  };
}

function refreshVoucherStatus(voucher: QrVoucher): QrVoucher {
  if (voucher.status === 'active' && new Date(voucher.expiresAt).getTime() <= Date.now()) {
    voucher.status = 'expired';
  }
  return voucher;
}

export const mockQrService: QrService = {
  async createVoucher(request: CreateQrRequest): Promise<QrVoucher> {
    await mockDelay(650);
    assertMockPin(request.pin);
    if (!Number.isInteger(request.amountKobo) || request.amountKobo < MIN_AMOUNT_KOBO) {
      throw new ApiError('Minimum QR amount is ₦100.', 422, 'VALIDATION_ERROR');
    }
    if (request.amountKobo > mockDb.wallet.vaultKobo) {
      throw new ApiError('Amount is more than your Offline Vault balance.', 422, 'INSUFFICIENT_VAULT');
    }
    const createdAt = new Date();
    const code = makeCode();
    const voucher: QrVoucher = {
      id: newId('qr'),
      code,
      // Test payload only. The real offline QR format must come from backend and security.
      payload: `campuswallet://test-qr/${code}?amount=${request.amountKobo}`,
      amountKobo: request.amountKobo,
      note: request.note?.trim() || undefined,
      status: 'active',
      createdAt: createdAt.toISOString(),
      expiresAt: new Date(createdAt.getTime() + QR_LIFETIME_MS).toISOString(),
      wallet: 'vault',
      simulated: true,
    };
    mockDb.vouchers.unshift(voucher);
    return { ...voucher };
  },

  async getVoucher(id: string): Promise<QrVoucher> {
    await mockDelay(150);
    const voucher = mockDb.vouchers.find((v) => v.id === id);
    if (!voucher) throw new ApiError('QR code not found.', 404, 'NOT_FOUND');
    return { ...refreshVoucherStatus(voucher) };
  },

  async cancelVoucher(id: string): Promise<QrVoucher> {
    await mockDelay(300);
    const voucher = mockDb.vouchers.find((v) => v.id === id);
    if (!voucher) throw new ApiError('QR code not found.', 404, 'NOT_FOUND');
    refreshVoucherStatus(voucher);
    if (voucher.status !== 'active') {
      throw new ApiError('This QR code is no longer active.', 409, 'QR_NOT_ACTIVE');
    }
    voucher.status = 'cancelled';
    return { ...voucher };
  },

  async resolveIncoming(code: string): Promise<QrPreview> {
    await mockDelay(450);
    return resolveIncomingSync(code);
  },

  async receive(request: ReceiveQrRequest): Promise<Transaction> {
    await mockDelay(650);
    const preview = resolveIncomingSync(request.code);
    const createdAt = nowIso();

    // The QR owner (sender) pays from their Offline Vault. The money enters our Offline Vault.
    mockDb.incomingVouchers = mockDb.incomingVouchers.filter((v) => v.code !== preview.code);
    mockDb.wallet = {
      ...mockDb.wallet,
      vaultKobo: mockDb.wallet.vaultKobo + preview.amountKobo,
      updatedAt: createdAt,
    };

    const tx: Transaction = {
      id: newId('txn'),
      reference: newReference(),
      type: 'qr_receive',
      direction: 'in',
      title: `Received via QR · ${preview.senderName}`,
      status: 'completed',
      statusNote: 'Added to Offline Vault',
      amountKobo: preview.amountKobo,
      feeKobo: 0,
      createdAt,
      wallet: 'vault',
      counterpartyName: preview.senderName,
      remark: preview.note,
      details: [{ label: 'QR code', value: preview.code }],
      simulated: true,
    };
    mockDb.transactions.unshift(tx);
    addMockNotification({
      title: 'Money added to Offline Vault',
      body: `${formatKobo(tx.amountKobo)} received via QR from ${preview.senderName}.`,
      kind: 'transaction',
      transactionId: tx.id,
    });
    return { ...tx };
  },
};
