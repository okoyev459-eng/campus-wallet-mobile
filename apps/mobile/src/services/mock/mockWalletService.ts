import { ApiError } from '@/api/client';
import { MOCK_ACCOUNT_DIRECTORY, bankName } from '@/constants/banks';
import { MIN_AMOUNT_KOBO } from '@/constants/services';
import type {
  AccountLookupRequest,
  AccountLookupResponse,
  FundWalletRequest,
  FundWalletResponse,
  Transaction,
  TransferRequest,
  VaultMoveRequest,
  Wallet,
} from '@/types/api';
import { formatKobo } from '@/utils/format';
import { isTenDigits } from '@/utils/validation';
import {
  addMockNotification,
  assertMockPin,
  mockDb,
  mockDelay,
  newId,
  newReference,
  nowIso,
} from './mockDb';
import type { WalletService } from '../types';

function transactionNotFound(): ApiError {
  return new ApiError('Transaction not found.', 404, 'NOT_FOUND');
}

function displayRemark(remark?: string): string | undefined {
  const clean = remark?.replace(/\[(pending|failed)\]/gi, '').trim();
  return clean || undefined;
}

export const mockWalletService: WalletService = {
  async getWallet(): Promise<Wallet> {
    await mockDelay(250);
    return { ...mockDb.wallet };
  },

  async getTransactions(): Promise<Transaction[]> {
    await mockDelay(250);
    return [...mockDb.transactions]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .map((t) => ({ ...t }));
  },

  async getTransaction(id: string): Promise<Transaction> {
    await mockDelay(150);
    const tx = mockDb.transactions.find((t) => t.id === id);
    if (!tx) throw transactionNotFound();
    return { ...tx };
  },

  async resolveAccount(request: AccountLookupRequest): Promise<AccountLookupResponse> {
    await mockDelay();
    if (!request.bankCode) throw new ApiError('Select the recipient bank.', 422, 'VALIDATION_ERROR');
    if (!isTenDigits(request.accountNumber)) {
      throw new ApiError('Account number must be 10 digits.', 422, 'VALIDATION_ERROR');
    }
    const key = `${request.bankCode}:${request.accountNumber}`;
    return {
      bankCode: request.bankCode,
      accountNumber: request.accountNumber,
      // Unknown numbers resolve to a clearly labelled test name.
      accountName: MOCK_ACCOUNT_DIRECTORY[key] ?? 'Test Student',
    };
  },

  async transfer(request: TransferRequest): Promise<Transaction> {
    await mockDelay(700);
    if (request.authMethod === 'biometric_test') {
      if (!mockDb.settings.biometricTransfers) {
        throw new ApiError('Biometric confirmation is turned off. Use your PIN.', 403, 'BIOMETRIC_DISABLED');
      }
    } else {
      assertMockPin(request.pin);
    }
    if (!request.bankCode) throw new ApiError('Select the recipient bank.', 422, 'VALIDATION_ERROR');
    if (!isTenDigits(request.accountNumber)) {
      throw new ApiError('Account number must be 10 digits.', 422, 'VALIDATION_ERROR');
    }
    if (!Number.isInteger(request.amountKobo) || request.amountKobo < MIN_AMOUNT_KOBO) {
      throw new ApiError('Minimum transfer amount is ₦100.', 422, 'VALIDATION_ERROR');
    }
    if (request.amountKobo > mockDb.wallet.mainKobo) {
      throw new ApiError('Insufficient wallet balance.', 422, 'INSUFFICIENT_FUNDS');
    }

    const name = request.accountName || MOCK_ACCOUNT_DIRECTORY[`${request.bankCode}:${request.accountNumber}`] || 'Test Student';
    const rawRemark = request.remark ?? '';
    const status: Transaction['status'] = /\[pending\]/i.test(rawRemark)
      ? 'pending'
      : /\[failed\]/i.test(rawRemark)
        ? 'failed'
        : 'completed';
    const createdAt = nowIso();

    const tx: Transaction = {
      id: newId('txn'),
      reference: newReference(),
      type: 'transfer',
      direction: 'out',
      title: `Transfer to ${name}`,
      status,
      statusNote:
        status === 'pending'
          ? 'Waiting for the bank to confirm'
          : status === 'failed'
            ? 'The bank declined this test transfer'
            : 'Completed',
      amountKobo: request.amountKobo,
      feeKobo: 0,
      createdAt,
      wallet: 'main',
      counterpartyName: name,
      counterpartyBank: bankName(request.bankCode),
      counterpartyAccount: request.accountNumber,
      remark: displayRemark(rawRemark),
      simulated: true,
    };

    if (status === 'completed') {
      mockDb.wallet = {
        ...mockDb.wallet,
        mainKobo: mockDb.wallet.mainKobo - tx.amountKobo,
        updatedAt: createdAt,
      };
      addMockNotification({
        title: 'Transfer successful',
        body: `${formatKobo(tx.amountKobo)} sent to ${name}.`,
        kind: 'transaction',
        transactionId: tx.id,
      });
    } else if (status === 'pending') {
      addMockNotification({
        title: 'Transfer pending',
        body: `${formatKobo(tx.amountKobo)} to ${name} is waiting for confirmation.`,
        kind: 'transaction',
        transactionId: tx.id,
      });
    } else {
      addMockNotification({
        title: 'Transfer failed',
        body: `${formatKobo(tx.amountKobo)} to ${name} was not sent.`,
        kind: 'transaction',
        transactionId: tx.id,
      });
    }

    mockDb.transactions.unshift(tx);
    return { ...tx };
  },

  async moveToVault(request: VaultMoveRequest): Promise<Transaction> {
    await mockDelay(650);
    assertMockPin(request.pin);
    if (!Number.isInteger(request.amountKobo) || request.amountKobo < MIN_AMOUNT_KOBO) {
      throw new ApiError('Minimum amount to move is ₦100.', 422, 'VALIDATION_ERROR');
    }
    if (request.amountKobo > mockDb.wallet.mainKobo) {
      throw new ApiError('Insufficient wallet balance.', 422, 'INSUFFICIENT_FUNDS');
    }
    const createdAt = nowIso();
    mockDb.wallet = {
      ...mockDb.wallet,
      mainKobo: mockDb.wallet.mainKobo - request.amountKobo,
      vaultKobo: mockDb.wallet.vaultKobo + request.amountKobo,
      updatedAt: createdAt,
    };
    const tx: Transaction = {
      id: newId('txn'),
      reference: newReference(),
      type: 'vault_move',
      direction: 'out',
      title: 'Moved to Offline Vault',
      status: 'completed',
      statusNote: 'Completed',
      amountKobo: request.amountKobo,
      feeKobo: 0,
      createdAt,
      wallet: 'main',
      remark: 'Main Wallet to Offline Vault',
      simulated: true,
    };
    mockDb.transactions.unshift(tx);
    return { ...tx };
  },

  async fundWallet(request: FundWalletRequest): Promise<FundWalletResponse> {
    await mockDelay(600);
    if (!Number.isInteger(request.amountKobo) || request.amountKobo < MIN_AMOUNT_KOBO) {
      throw new ApiError('Minimum test deposit is ₦100.', 422, 'VALIDATION_ERROR');
    }
    const createdAt = nowIso();
    const tx: Transaction = {
      id: newId('txn'),
      reference: newReference(),
      type: 'deposit',
      direction: 'in',
      title: 'Test deposit',
      status: 'completed',
      statusNote: 'Simulated test credit',
      amountKobo: request.amountKobo,
      feeKobo: 0,
      createdAt,
      wallet: 'main',
      remark: 'Test credit. No real money moved.',
      details: [{ label: 'Channel', value: 'Mock funding (test)' }],
      simulated: true,
    };
    mockDb.wallet = {
      ...mockDb.wallet,
      mainKobo: mockDb.wallet.mainKobo + request.amountKobo,
      updatedAt: createdAt,
    };
    mockDb.transactions.unshift(tx);
    addMockNotification({
      title: 'Test deposit added',
      body: `${formatKobo(tx.amountKobo)} was added to your Main Wallet in test mode.`,
      kind: 'transaction',
      transactionId: tx.id,
    });
    return { wallet: { ...mockDb.wallet }, transaction: { ...tx } };
  },
};
