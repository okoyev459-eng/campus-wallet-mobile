import type {
  AccountLookupResponse,
  FundWalletResponse,
  Transaction,
  TransactionStatus,
  TransferRequest,
  VaultMoveRequest,
  Wallet,
} from '@campus-wallet/contracts';
import type { AppConfig } from '../../config/env.js';
import type { Db } from '../../db/db.js';
import { AppError } from '../../utils/errors.js';
import { formatKobo, MIN_AMOUNT_KOBO } from '../../utils/money.js';
import { findUserById, type UserRow } from '../auth/auth.repository.js';
import { authoriseMoneyAction } from '../auth/pin.js';
import { runIdempotent, requestHash } from '../ledger/idempotency.js';
import {
  assertMainBalance,
  ensureWalletAccounts,
  getSystemAccountId,
  getWalletBalance,
  postEntries,
  SYSTEM_ACCOUNTS,
} from '../ledger/ledger.js';
import {
  createTransaction,
  getTransactionForUser,
  listTransactionsForUser,
  toTransaction,
} from '../ledger/transactions.js';
import { addNotification } from '../notifications/notifications.js';
import { findBankName, TEST_ACCOUNT_DIRECTORY } from './wallet.repository.js';

export interface WalletServiceDeps {
  db: Db;
  config: AppConfig;
}

async function requireUser(db: Db, userId: string): Promise<UserRow> {
  const user = await findUserById(db, userId);
  if (!user) throw new AppError(401, 'UNAUTHENTICATED', 'Your session has ended. Log in again.');
  return user;
}

async function buildWallet(db: Db, user: UserRow): Promise<Wallet> {
  const balance = await getWalletBalance(db, user.id);
  return {
    accountNumber: user.account_number,
    accountName: user.full_name,
    bankName: 'Campus Wallet',
    currency: 'NGN',
    mainKobo: balance.mainKobo,
    vaultKobo: balance.vaultKobo,
    updatedAt: balance.updatedAt.toISOString(),
  };
}

function displayRemark(remark?: string): string | undefined {
  const clean = remark?.replace(/\[(pending|failed)\]/gi, '').trim();
  return clean || undefined;
}

export function createWalletService({ db, config }: WalletServiceDeps) {
  const simulated = config.paymentsProvider === 'mock';

  return {
    async getWallet(userId: string): Promise<Wallet> {
      const user = await requireUser(db, userId);
      return buildWallet(db, user);
    },

    async getTransactions(userId: string): Promise<Transaction[]> {
      return listTransactionsForUser(db, userId);
    },

    async getTransaction(userId: string, id: string): Promise<Transaction> {
      return getTransactionForUser(db, userId, id);
    },

    async resolveAccount(input: { bankCode: string; accountNumber: string }): Promise<AccountLookupResponse> {
      const bankName = await findBankName(db, input.bankCode);
      if (!bankName) throw new AppError(422, 'VALIDATION_ERROR', 'Select the recipient bank.');
      return {
        bankCode: input.bankCode,
        accountNumber: input.accountNumber,
        // Unknown numbers resolve to a clearly labelled test name while no real provider is connected.
        accountName: TEST_ACCOUNT_DIRECTORY[`${input.bankCode}:${input.accountNumber}`] ?? 'Test Student',
      };
    },

    async transfer(input: TransferRequest, userId: string, headerKey?: string): Promise<Transaction> {
      const key = input.idempotencyKey?.trim() || headerKey;
      if (!key) throw new AppError(422, 'VALIDATION_ERROR', 'Missing request key.');
      const hash = requestHash({
        bankCode: input.bankCode,
        accountNumber: input.accountNumber,
        accountName: input.accountName,
        amountKobo: input.amountKobo,
        remark: input.remark,
        authMethod: input.authMethod,
      });

      return runIdempotent(db, userId, key, hash, async (tx) => {
        await authoriseMoneyAction(tx, userId, {
          pin: input.pin,
          authMethod: input.authMethod,
          allowTestBiometric: config.allowTestBiometric,
        });

        const bankName = await findBankName(tx, input.bankCode);
        if (!bankName) throw new AppError(422, 'VALIDATION_ERROR', 'Select the recipient bank.');
        if (!Number.isInteger(input.amountKobo) || input.amountKobo < MIN_AMOUNT_KOBO) {
          throw new AppError(422, 'VALIDATION_ERROR', 'Minimum transfer amount is ₦100.');
        }

        const accounts = await ensureWalletAccounts(tx, userId);
        const balance = await getWalletBalance(tx, userId);
        assertMainBalance(balance.mainKobo, input.amountKobo);

        const name =
          input.accountName?.trim() ||
          TEST_ACCOUNT_DIRECTORY[`${input.bankCode}:${input.accountNumber}`] ||
          'Test Student';
        const rawRemark = input.remark ?? '';

        // Test rules for QA (mock provider only): [pending] and [failed] in the remark.
        let status: TransactionStatus = 'completed';
        if (simulated) {
          if (/\[pending\]/i.test(rawRemark)) status = 'pending';
          else if (/\[failed\]/i.test(rawRemark)) status = 'failed';
        }
        const statusNote =
          status === 'pending'
            ? 'Waiting for the bank to confirm'
            : status === 'failed'
              ? 'The bank declined this transfer'
              : 'Completed';

        const row = await createTransaction(tx, {
          userId,
          type: 'transfer',
          direction: 'out',
          title: `Transfer to ${name}`,
          status,
          statusNote,
          amountKobo: input.amountKobo,
          wallet: 'main',
          counterpartyName: name,
          counterpartyBank: bankName,
          counterpartyAccount: input.accountNumber,
          remark: displayRemark(rawRemark),
          simulated,
        });

        if (status === 'completed') {
          const settlement = await getSystemAccountId(tx, SYSTEM_ACCOUNTS.providerSettlement);
          await postEntries(tx, row.id, [
            { accountId: accounts.main.id, direction: 'debit', amountKobo: input.amountKobo },
            { accountId: settlement, direction: 'credit', amountKobo: input.amountKobo },
          ]);
          await addNotification(tx, {
            userId,
            title: 'Transfer successful',
            body: `${formatKobo(input.amountKobo)} sent to ${name}.`,
            kind: 'transaction',
            transactionId: row.id,
          });
        } else if (status === 'pending') {
          await addNotification(tx, {
            userId,
            title: 'Transfer pending',
            body: `${formatKobo(input.amountKobo)} to ${name} is waiting for confirmation.`,
            kind: 'transaction',
            transactionId: row.id,
          });
        } else {
          await addNotification(tx, {
            userId,
            title: 'Transfer failed',
            body: `${formatKobo(input.amountKobo)} to ${name} was not sent.`,
            kind: 'transaction',
            transactionId: row.id,
          });
        }

        return toTransaction(row);
      });
    },

    async moveToVault(input: VaultMoveRequest, userId: string, headerKey?: string): Promise<Transaction> {
      const hash = requestHash({ amountKobo: input.amountKobo });
      return runIdempotent(db, userId, headerKey, hash, async (tx) => {
        await authoriseMoneyAction(tx, userId, { pin: input.pin, authMethod: 'pin', allowTestBiometric: false });
        if (!Number.isInteger(input.amountKobo) || input.amountKobo < MIN_AMOUNT_KOBO) {
          throw new AppError(422, 'VALIDATION_ERROR', 'Minimum amount to move is ₦100.');
        }
        const accounts = await ensureWalletAccounts(tx, userId);
        const balance = await getWalletBalance(tx, userId);
        assertMainBalance(balance.mainKobo, input.amountKobo);

        const row = await createTransaction(tx, {
          userId,
          type: 'vault_move',
          direction: 'out',
          title: 'Moved to Offline Vault',
          status: 'completed',
          statusNote: 'Completed',
          amountKobo: input.amountKobo,
          wallet: 'main',
          remark: 'Main Wallet to Offline Vault',
          simulated,
        });
        await postEntries(tx, row.id, [
          { accountId: accounts.main.id, direction: 'debit', amountKobo: input.amountKobo },
          { accountId: accounts.vault.id, direction: 'credit', amountKobo: input.amountKobo },
        ]);
        return toTransaction(row);
      });
    },

    /** Test-only deposit. Not available in production (real deposits are an open item). */
    async fundWalletTest(input: { amountKobo: number }, userId: string): Promise<FundWalletResponse> {
      if (config.nodeEnv === 'production') {
        throw new AppError(404, 'NOT_FOUND', 'Endpoint not found.');
      }
      const user = await requireUser(db, userId);
      if (!Number.isInteger(input.amountKobo) || input.amountKobo < MIN_AMOUNT_KOBO) {
        throw new AppError(422, 'VALIDATION_ERROR', 'Minimum test deposit is ₦100.');
      }

      return db.transaction(async (tx) => {
        const accounts = await ensureWalletAccounts(tx, userId);
        const deposits = await getSystemAccountId(tx, SYSTEM_ACCOUNTS.deposits);
        const row = await createTransaction(tx, {
          userId,
          type: 'deposit',
          direction: 'in',
          title: 'Test deposit',
          status: 'completed',
          statusNote: 'Simulated test credit',
          amountKobo: input.amountKobo,
          wallet: 'main',
          remark: 'Test credit. No real money moved.',
          details: [{ label: 'Channel', value: 'Mock funding (test)' }],
          simulated: true,
        });
        await postEntries(tx, row.id, [
          { accountId: deposits, direction: 'debit', amountKobo: input.amountKobo },
          { accountId: accounts.main.id, direction: 'credit', amountKobo: input.amountKobo },
        ]);
        await addNotification(tx, {
          userId,
          title: 'Test deposit added',
          body: `${formatKobo(input.amountKobo)} was added to your Main Wallet in test mode.`,
          kind: 'transaction',
          transactionId: row.id,
        });
        const wallet: Wallet = {
          accountNumber: user.account_number,
          accountName: user.full_name,
          bankName: 'Campus Wallet',
          currency: 'NGN',
          mainKobo: (await getWalletBalance(tx, userId)).mainKobo,
          vaultKobo: (await getWalletBalance(tx, userId)).vaultKobo,
          updatedAt: new Date().toISOString(),
        };
        return { wallet, transaction: toTransaction(row) };
      });
    },
  };
}

export type WalletService = ReturnType<typeof createWalletService>;
