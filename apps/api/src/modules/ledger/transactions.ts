import { randomInt } from 'node:crypto';
import type {
  Transaction,
  TransactionDetailRow,
  TransactionDirection,
  TransactionStatus,
  TransactionType,
} from '@campus-wallet/contracts';
import type { Db } from '../../db/db.js';
import { AppError } from '../../utils/errors.js';
import { isUuid } from '../../utils/crypto.js';
import { toKobo } from '../../utils/money.js';

/** Transaction record helpers shared by Wallet, QR, Payments and Collections. */

export interface TransactionRow {
  id: string;
  user_id: string;
  reference: string;
  type: TransactionType;
  direction: TransactionDirection;
  title: string;
  status: TransactionStatus;
  status_note: string | null;
  amount_kobo: string | number | bigint;
  fee_kobo: string | number | bigint;
  wallet: 'main' | 'vault';
  counterparty_name: string | null;
  counterparty_bank: string | null;
  counterparty_account: string | null;
  remark: string | null;
  details: TransactionDetailRow[] | null;
  simulated: boolean;
  created_at: Date;
  completed_at: Date | null;
}

export interface NewTransactionInput {
  userId: string;
  reference?: string;
  type: TransactionType;
  direction: TransactionDirection;
  title: string;
  status: TransactionStatus;
  statusNote?: string;
  amountKobo: number;
  feeKobo?: number;
  wallet: 'main' | 'vault';
  counterpartyName?: string;
  counterpartyBank?: string;
  counterpartyAccount?: string;
  remark?: string;
  details?: TransactionDetailRow[];
  simulated: boolean;
}

export function newReference(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  const rand = String(randomInt(0, 1_000_000)).padStart(6, '0');
  return `CW-${y}${m}${d}-${rand}`;
}

function isUniqueViolation(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { code?: string }).code === '23505';
}

export function toTransaction(row: TransactionRow): Transaction {
  return {
    id: row.id,
    reference: row.reference,
    type: row.type,
    direction: row.direction,
    title: row.title,
    status: row.status,
    ...(row.status_note ? { statusNote: row.status_note } : {}),
    amountKobo: toKobo(row.amount_kobo),
    feeKobo: toKobo(row.fee_kobo),
    createdAt: new Date(row.created_at).toISOString(),
    wallet: row.wallet,
    ...(row.counterparty_name ? { counterpartyName: row.counterparty_name } : {}),
    ...(row.counterparty_bank ? { counterpartyBank: row.counterparty_bank } : {}),
    ...(row.counterparty_account ? { counterpartyAccount: row.counterparty_account } : {}),
    ...(row.remark ? { remark: row.remark } : {}),
    ...(row.details && row.details.length > 0 ? { details: row.details } : {}),
    ...(row.simulated ? { simulated: true } : {}),
  };
}

/** Inserts a transaction row, retrying a random reference collision. Must run in a transaction. */
export async function createTransaction(tx: Db, input: NewTransactionInput): Promise<TransactionRow> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const reference = input.reference ?? newReference();
    try {
      const result = await tx.query<TransactionRow>(
        `INSERT INTO ledger_transactions
           (user_id, reference, type, direction, title, status, status_note, amount_kobo, fee_kobo,
            wallet, counterparty_name, counterparty_bank, counterparty_account, remark, details, simulated, completed_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15::jsonb, $16,
                 CASE WHEN $6 = 'completed' THEN now() ELSE NULL END)
         RETURNING *`,
        [
          input.userId,
          reference,
          input.type,
          input.direction,
          input.title,
          input.status,
          input.statusNote ?? null,
          input.amountKobo,
          input.feeKobo ?? 0,
          input.wallet,
          input.counterpartyName ?? null,
          input.counterpartyBank ?? null,
          input.counterpartyAccount ?? null,
          input.remark ?? null,
          input.details && input.details.length > 0 ? JSON.stringify(input.details) : null,
          input.simulated,
        ],
      );
      const row = result.rows[0];
      if (!row) throw new Error('Transaction insert returned no row.');
      return row;
    } catch (error) {
      lastError = error;
      if (!isUniqueViolation(error)) throw error;
      // A collision is safe to retry only when it is on the reference.
      const message = error instanceof Error ? error.message : '';
      if (!message.includes('reference')) throw error;
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Could not create a unique transaction reference.');
}

export async function markTransactionStatus(
  tx: Db,
  transactionId: string,
  status: TransactionStatus,
  statusNote: string,
): Promise<void> {
  await tx.query(
    `UPDATE ledger_transactions
     SET status = $2, status_note = $3,
         completed_at = CASE WHEN $2 = 'completed' THEN now() ELSE completed_at END
     WHERE id = $1`,
    [transactionId, status, statusNote],
  );
}

export async function listTransactionsForUser(db: Db, userId: string): Promise<Transaction[]> {
  const result = await db.query<TransactionRow>(
    'SELECT * FROM ledger_transactions WHERE user_id = $1 ORDER BY created_at DESC, reference DESC',
    [userId],
  );
  return result.rows.map(toTransaction);
}

export async function getTransactionForUser(db: Db, userId: string, id: string): Promise<Transaction> {
  if (!isUuid(id)) throw new AppError(404, 'NOT_FOUND', 'Transaction not found.');
  const result = await db.query<TransactionRow>('SELECT * FROM ledger_transactions WHERE id = $1 AND user_id = $2', [
    id,
    userId,
  ]);
  const row = result.rows[0];
  if (!row) throw new AppError(404, 'NOT_FOUND', 'Transaction not found.');
  return toTransaction(row);
}
