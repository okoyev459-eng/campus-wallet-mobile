import { randomInt } from 'node:crypto';
import type { QrPreview, QrStatus, QrVoucher, Transaction } from '@campus-wallet/contracts';
import type { AppConfig } from '../../config/env.js';
import type { Db } from '../../db/db.js';
import { isUuid } from '../../utils/crypto.js';
import { AppError } from '../../utils/errors.js';
import { formatKobo, MIN_AMOUNT_KOBO, toKobo } from '../../utils/money.js';
import { authoriseMoneyAction } from '../auth/pin.js';
import { requestHash, runIdempotent } from '../ledger/idempotency.js';
import {
  ensureWalletAccounts,
  getSystemAccountId,
  getWalletBalance,
  postEntries,
  SYSTEM_ACCOUNTS,
} from '../ledger/ledger.js';
import { createTransaction, markTransactionStatus, toTransaction } from '../ledger/transactions.js';
import { addNotification } from '../notifications/notifications.js';

/**
 * Offline QR vouchers.
 *
 * Sender: creating a voucher reserves the amount in the sender's Offline Vault through a
 * pending `qr_send` transaction (available vault = vault balance - pending qr_send).
 * Receiver: scanning the code moves the reserved amount from the sender's vault to the
 * receiver's Offline Vault through a system clearing account, then the voucher is marked
 * scanned so it cannot be used twice.
 *
 * NOTE: The offline payload format, signing and sync rules are still to be agreed by
 * Theophilus and Moses. This module implements the server-side voucher rules and a test
 * payload only. It does not claim to be an offline cryptographic protocol.
 */

const QR_LIFETIME_MS = 5 * 60 * 1000;
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

interface VoucherRow {
  id: string;
  sender_user_id: string;
  code: string;
  payload: string;
  amount_kobo: string | number | bigint;
  note: string | null;
  status: QrStatus;
  transaction_id: string | null;
  scanned_by_user_id: string | null;
  scanned_at: Date | null;
  created_at: Date;
  expires_at: Date;
}

interface VoucherWithSenderRow extends VoucherRow {
  sender_name: string;
}

function randomBlock(length: number): string {
  let out = '';
  for (let i = 0; i < length; i += 1) out += CODE_CHARS[randomInt(0, CODE_CHARS.length)];
  return out;
}

function makeCode(): string {
  return `QR-${randomBlock(4)}-${randomBlock(4)}`;
}

function normaliseCode(code: string): string {
  return code.trim().toUpperCase();
}

export function createQrService(config: AppConfig, db: Db) {
  const simulated = config.paymentsProvider === 'mock';

  function toVoucher(row: VoucherRow): QrVoucher {
    return {
      id: row.id,
      code: row.code,
      payload: row.payload,
      amountKobo: toKobo(row.amount_kobo),
      ...(row.note ? { note: row.note } : {}),
      status: row.status,
      createdAt: new Date(row.created_at).toISOString(),
      expiresAt: new Date(row.expires_at).toISOString(),
      wallet: 'vault',
      ...(simulated ? { simulated: true } : {}),
    };
  }

  /** Marks an active voucher expired when its time is over and releases the reservation. */
  async function expireIfNeeded(tx: Db, voucher: VoucherRow): Promise<VoucherRow> {
    if (voucher.status === 'active' && new Date(voucher.expires_at).getTime() <= Date.now()) {
      await tx.query("UPDATE qr_vouchers SET status = 'expired' WHERE id = $1 AND status = 'active'", [voucher.id]);
      if (voucher.transaction_id) {
        await markTransactionStatus(tx, voucher.transaction_id, 'failed', 'QR code expired — no money left your vault');
      }
      return { ...voucher, status: 'expired' };
    }
    return voucher;
  }

  function previewOf(voucher: VoucherWithSenderRow): QrPreview {
    return {
      code: voucher.code,
      amountKobo: toKobo(voucher.amount_kobo),
      ...(voucher.note ? { note: voucher.note } : {}),
      senderName: voucher.sender_name,
      expiresAt: new Date(voucher.expires_at).toISOString(),
      ...(simulated ? { simulated: true } : {}),
    };
  }

  return {
    async createVoucher(
      input: { amountKobo: number; note?: string; pin: string },
      userId: string,
      headerKey?: string,
    ): Promise<QrVoucher> {
      const hash = requestHash({ amountKobo: input.amountKobo, note: input.note ?? null });
      return runIdempotent(db, userId, headerKey, hash, async (tx) => {
        await authoriseMoneyAction(tx, userId, { pin: input.pin, authMethod: 'pin', allowTestBiometric: false });
        if (!Number.isInteger(input.amountKobo) || input.amountKobo < MIN_AMOUNT_KOBO) {
          throw new AppError(422, 'VALIDATION_ERROR', 'Minimum QR amount is ₦100.');
        }
        await ensureWalletAccounts(tx, userId);
        const balance = await getWalletBalance(tx, userId);
        const available = balance.vaultKobo - balance.vaultHeldKobo;
        if (input.amountKobo > available) {
          throw new AppError(422, 'INSUFFICIENT_VAULT', 'Amount is more than your Offline Vault balance.');
        }

        const note = input.note?.trim() || undefined;
        const createdAt = new Date();
        const expiresAt = new Date(createdAt.getTime() + QR_LIFETIME_MS);

        const transaction = await createTransaction(tx, {
          userId,
          type: 'qr_send',
          direction: 'out',
          title: note ? `QR payment · ${note}` : 'QR payment code',
          status: 'pending',
          statusNote: 'Waiting for the other person to scan',
          amountKobo: input.amountKobo,
          wallet: 'vault',
          remark: note,
          simulated,
        });

        // Generate a code that is not in use yet.
        let code = '';
        for (let attempt = 0; attempt < 10; attempt += 1) {
          const candidate = makeCode();
          const taken = await tx.query<{ id: string }>('SELECT id FROM qr_vouchers WHERE code = $1', [candidate]);
          if (taken.rows.length === 0) {
            code = candidate;
            break;
          }
        }
        if (!code) throw new Error('Could not create a unique QR code.');

        const payload = `campuswallet://test-qr/${code}?amount=${input.amountKobo}`;
        const result = await tx.query<VoucherRow>(
          `INSERT INTO qr_vouchers (sender_user_id, code, payload, amount_kobo, note, status, transaction_id, created_at, expires_at)
           VALUES ($1, $2, $3, $4, $5, 'active', $6, $7, $8)
           RETURNING *`,
          [userId, code, payload, input.amountKobo, note ?? null, transaction.id, createdAt, expiresAt],
        );
        const voucher = result.rows[0];
        if (!voucher) throw new Error('QR voucher insert returned no row.');
        return toVoucher(voucher);
      });
    },

    async getVoucher(userId: string, id: string): Promise<QrVoucher> {
      if (!isUuid(id)) throw new AppError(404, 'NOT_FOUND', 'QR code not found.');
      return db.transaction(async (tx) => {
        const result = await tx.query<VoucherRow>(
          'SELECT * FROM qr_vouchers WHERE id = $1 AND sender_user_id = $2 FOR UPDATE',
          [id, userId],
        );
        const row = result.rows[0];
        if (!row) throw new AppError(404, 'NOT_FOUND', 'QR code not found.');
        return toVoucher(await expireIfNeeded(tx, row));
      });
    },

    async cancelVoucher(userId: string, id: string): Promise<QrVoucher> {
      if (!isUuid(id)) throw new AppError(404, 'NOT_FOUND', 'QR code not found.');
      return db.transaction(async (tx) => {
        const result = await tx.query<VoucherRow>(
          'SELECT * FROM qr_vouchers WHERE id = $1 AND sender_user_id = $2 FOR UPDATE',
          [id, userId],
        );
        const found = result.rows[0];
        if (!found) throw new AppError(404, 'NOT_FOUND', 'QR code not found.');
        const row = await expireIfNeeded(tx, found);
        if (row.status !== 'active') {
          throw new AppError(409, 'QR_NOT_ACTIVE', 'This QR code is no longer active.');
        }
        const updated = await tx.query<VoucherRow>(
          "UPDATE qr_vouchers SET status = 'cancelled' WHERE id = $1 RETURNING *",
          [id],
        );
        if (row.transaction_id) {
          await markTransactionStatus(tx, row.transaction_id, 'failed', 'QR code cancelled — no money left your vault');
        }
        const cancelled = updated.rows[0];
        if (!cancelled) throw new Error('QR voucher update returned no row.');
        return toVoucher(cancelled);
      });
    },

    async resolveIncoming(userId: string, rawCode: string): Promise<QrPreview> {
      const code = normaliseCode(rawCode);
      if (!code) throw new AppError(422, 'VALIDATION_ERROR', 'Enter a QR code.');
      return db.transaction(async (tx) => {
        const result = await tx.query<VoucherWithSenderRow>(
          `SELECT v.*, u.full_name AS sender_name
           FROM qr_vouchers v
           JOIN users u ON u.id = v.sender_user_id
           WHERE v.code = $1
           FOR UPDATE OF v`,
          [code],
        );
        const found = result.rows[0];
        if (!found) {
          throw new AppError(422, 'QR_NOT_FOUND', 'This QR code is not valid. Ask the other person to show it again.');
        }
        if (found.sender_user_id === userId) {
          throw new AppError(422, 'OWN_QR_CODE', 'You cannot scan your own QR code.');
        }
        const voucher = { ...found, ...(await expireIfNeeded(tx, found)) };
        if (voucher.status === 'scanned') {
          throw new AppError(422, 'QR_NOT_FOUND', 'This QR code has already been used.');
        }
        if (voucher.status === 'cancelled') {
          throw new AppError(409, 'QR_NOT_ACTIVE', 'This QR code is no longer active.');
        }
        if (voucher.status === 'expired') {
          throw new AppError(422, 'QR_EXPIRED', 'This QR code has expired. Ask the other person to generate a new code.');
        }
        return previewOf(voucher);
      });
    },

    async receive(userId: string, rawCode: string): Promise<Transaction> {
      const code = normaliseCode(rawCode);
      if (!code) throw new AppError(422, 'VALIDATION_ERROR', 'Enter a QR code.');
      return db.transaction(async (tx) => {
        const result = await tx.query<VoucherWithSenderRow>(
          `SELECT v.*, u.full_name AS sender_name
           FROM qr_vouchers v
           JOIN users u ON u.id = v.sender_user_id
           WHERE v.code = $1
           FOR UPDATE OF v`,
          [code],
        );
        const found = result.rows[0];
        if (!found) {
          throw new AppError(422, 'QR_NOT_FOUND', 'This QR code is not valid. Ask the other person to show it again.');
        }
        if (found.sender_user_id === userId) {
          throw new AppError(422, 'OWN_QR_CODE', 'You cannot scan your own QR code.');
        }
        const voucher = { ...found, ...(await expireIfNeeded(tx, found)) };
        if (voucher.status === 'scanned') {
          throw new AppError(422, 'QR_NOT_FOUND', 'This QR code has already been used.');
        }
        if (voucher.status === 'cancelled') {
          throw new AppError(409, 'QR_NOT_ACTIVE', 'This QR code is no longer active.');
        }
        if (voucher.status === 'expired') {
          throw new AppError(422, 'QR_EXPIRED', 'This QR code has expired. Ask the other person to generate a new code.');
        }

        const amountKobo = toKobo(voucher.amount_kobo);
        const senderAccounts = await ensureWalletAccounts(tx, voucher.sender_user_id);
        const receiverAccounts = await ensureWalletAccounts(tx, userId);
        const senderBalance = await getWalletBalance(tx, voucher.sender_user_id);
        if (senderBalance.vaultKobo < amountKobo) {
          throw new AppError(422, 'INSUFFICIENT_VAULT', 'This QR code can no longer be paid.');
        }

        const clearing = await getSystemAccountId(tx, SYSTEM_ACCOUNTS.qrClearing);

        // Sender's reserved payment completes: sender vault -> QR clearing.
        if (voucher.transaction_id) {
          await postEntries(tx, voucher.transaction_id, [
            { accountId: senderAccounts.vault.id, direction: 'debit', amountKobo },
            { accountId: clearing, direction: 'credit', amountKobo },
          ]);
          await markTransactionStatus(tx, voucher.transaction_id, 'completed', 'Completed');
        }

        // Receiver gets the money in their Offline Vault: QR clearing -> receiver vault.
        const receiverRow = await createTransaction(tx, {
          userId,
          type: 'qr_receive',
          direction: 'in',
          title: `Received via QR · ${voucher.sender_name}`,
          status: 'completed',
          statusNote: 'Added to Offline Vault',
          amountKobo,
          wallet: 'vault',
          counterpartyName: voucher.sender_name,
          remark: voucher.note ?? undefined,
          details: [{ label: 'QR code', value: voucher.code }],
          simulated,
        });
        await postEntries(tx, receiverRow.id, [
          { accountId: clearing, direction: 'debit', amountKobo },
          { accountId: receiverAccounts.vault.id, direction: 'credit', amountKobo },
        ]);

        await tx.query(
          "UPDATE qr_vouchers SET status = 'scanned', scanned_by_user_id = $2, scanned_at = now() WHERE id = $1",
          [voucher.id, userId],
        );

        await addNotification(tx, {
          userId,
          title: 'Money added to Offline Vault',
          body: `${formatKobo(amountKobo)} received via QR from ${voucher.sender_name}.`,
          kind: 'transaction',
          transactionId: receiverRow.id,
        });

        return toTransaction(receiverRow);
      });
    },
  };
}

export type QrService = ReturnType<typeof createQrService>;
