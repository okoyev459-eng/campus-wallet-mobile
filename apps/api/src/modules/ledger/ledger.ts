import type { Db } from '../../db/db.js';
import { AppError } from '../../utils/errors.js';
import { toKobo } from '../../utils/money.js';

/**
 * Double-entry ledger core.
 *
 * User wallet balances are the sum of ledger entries on the user's accounts:
 * balance = credits - debits. System accounts hold clearing money for external flows
 * (deposits, provider settlement, collections, QR in flight). Every posted journal must
 * balance: total debits = total credits.
 */

export const SYSTEM_ACCOUNTS = {
  deposits: 'system:deposits',
  providerSettlement: 'system:provider_settlement',
  collections: 'system:collections',
  qrClearing: 'system:qr_clearing',
} as const;

export type SystemAccountCode = (typeof SYSTEM_ACCOUNTS)[keyof typeof SYSTEM_ACCOUNTS];

export type LedgerPosting = {
  accountId: string;
  direction: 'debit' | 'credit';
  amountKobo: number;
};

export interface WalletAccounts {
  main: { id: string };
  vault: { id: string };
}

interface AccountRow {
  id: string;
  wallet: 'main' | 'vault' | null;
}

/**
 * Creates the main and vault ledger accounts for a user if they do not exist yet.
 * Safe to call inside any transaction. Returns account ids.
 */
export async function ensureWalletAccounts(db: Db, userId: string): Promise<WalletAccounts> {
  await db.query(
    `INSERT INTO ledger_accounts (user_id, wallet, code, kind)
     VALUES ($1, 'main', $2, 'user_wallet'), ($1, 'vault', $3, 'user_wallet')
     ON CONFLICT DO NOTHING`,
    [userId, `user:${userId}:main`, `user:${userId}:vault`],
  );
  const result = await db.query<AccountRow>(
    "SELECT id, wallet FROM ledger_accounts WHERE user_id = $1 AND kind = 'user_wallet'",
    [userId],
  );
  const main = result.rows.find((row) => row.wallet === 'main');
  const vault = result.rows.find((row) => row.wallet === 'vault');
  if (!main || !vault) throw new Error('Wallet accounts could not be created.');
  return { main: { id: main.id }, vault: { id: vault.id } };
}

export async function getSystemAccountId(db: Db, code: SystemAccountCode): Promise<string> {
  const result = await db.query<{ id: string }>("SELECT id FROM ledger_accounts WHERE code = $1 AND kind = 'system'", [
    code,
  ]);
  const row = result.rows[0];
  if (!row) throw new Error(`System ledger account ${code} is missing. Run migrations.`);
  return row.id;
}

export interface WalletBalance {
  mainKobo: number;
  vaultKobo: number;
  /** Vault money reserved by active (pending) QR vouchers. */
  vaultHeldKobo: number;
  updatedAt: Date;
}

/** Reads a user's wallet balances. Creates the wallet accounts if this is the first read. */
export async function getWalletBalance(db: Db, userId: string): Promise<WalletBalance> {
  await ensureWalletAccounts(db, userId);

  const balances = await db.query<{ wallet: 'main' | 'vault'; balance: string; last_entry_at: Date | null }>(
    `SELECT la.wallet,
            COALESCE(SUM(CASE WHEN le.direction = 'credit' THEN le.amount_kobo ELSE -le.amount_kobo END), 0)::bigint AS balance,
            MAX(le.created_at) AS last_entry_at
     FROM ledger_accounts la
     LEFT JOIN ledger_entries le ON le.account_id = la.id
     WHERE la.user_id = $1 AND la.kind = 'user_wallet'
     GROUP BY la.wallet`,
    [userId],
  );

  const holds = await db.query<{ held: string }>(
    `SELECT COALESCE(SUM(amount_kobo), 0)::bigint AS held
     FROM ledger_transactions
     WHERE user_id = $1 AND wallet = 'vault' AND type = 'qr_send' AND direction = 'out' AND status = 'pending'`,
    [userId],
  );

  const user = await db.query<{ created_at: Date }>('SELECT created_at FROM users WHERE id = $1', [userId]);

  let mainKobo = 0;
  let vaultKobo = 0;
  let latest: Date | null = null;
  for (const row of balances.rows) {
    const value = toKobo(row.balance);
    if (row.wallet === 'main') mainKobo = value;
    if (row.wallet === 'vault') vaultKobo = value;
    if (row.last_entry_at && (!latest || new Date(row.last_entry_at) > latest)) latest = new Date(row.last_entry_at);
  }

  return {
    mainKobo,
    vaultKobo,
    vaultHeldKobo: toKobo(holds.rows[0]?.held),
    updatedAt: latest ?? new Date(user.rows[0]?.created_at ?? Date.now()),
  };
}

/**
 * Inserts balanced double-entry lines for one ledger transaction.
 * Throws when the journal does not balance or an amount is not a positive integer.
 */
export async function postEntries(db: Db, transactionId: string, postings: LedgerPosting[]): Promise<void> {
  if (postings.length === 0) throw new Error('A ledger journal needs at least two entries.');
  let debitTotal = 0;
  let creditTotal = 0;
  for (const posting of postings) {
    if (!Number.isInteger(posting.amountKobo) || posting.amountKobo <= 0) {
      throw new Error('Ledger entry amount must be a positive integer in kobo.');
    }
    if (posting.direction === 'debit') debitTotal += posting.amountKobo;
    else creditTotal += posting.amountKobo;
  }
  if (debitTotal !== creditTotal) {
    throw new Error(`Ledger journal does not balance: debits ${debitTotal} != credits ${creditTotal}.`);
  }
  for (const posting of postings) {
    await db.query(
      'INSERT INTO ledger_entries (transaction_id, account_id, direction, amount_kobo) VALUES ($1, $2, $3, $4)',
      [transactionId, posting.accountId, posting.direction, posting.amountKobo],
    );
  }
}

/** Throws a plain-English error when the user's main wallet cannot cover an amount. */
export function assertMainBalance(balanceKobo: number, amountKobo: number): void {
  if (amountKobo > balanceKobo) {
    throw new AppError(422, 'INSUFFICIENT_FUNDS', 'Insufficient wallet balance.');
  }
}
