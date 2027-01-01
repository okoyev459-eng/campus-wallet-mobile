import type { Collection, Transaction } from '@campus-wallet/contracts';
import type { AppConfig } from '../../config/env.js';
import type { Db } from '../../db/db.js';
import { AppError } from '../../utils/errors.js';
import { formatKobo, toKobo } from '../../utils/money.js';
import { authoriseMoneyAction } from '../auth/pin.js';
import { requestHash, runIdempotent } from '../ledger/idempotency.js';
import {
  assertMainBalance,
  ensureWalletAccounts,
  getSystemAccountId,
  getWalletBalance,
  postEntries,
  SYSTEM_ACCOUNTS,
} from '../ledger/ledger.js';
import { createTransaction, toTransaction } from '../ledger/transactions.js';
import { addNotification } from '../notifications/notifications.js';

interface CollectionRow {
  id: string;
  title: string;
  description: string;
  category: string;
  amount_kobo: string | number | bigint;
  due_date: Date;
  session: string;
  payee_name: string;
  paid_at: Date | null;
}

export function createCollectionsService({ db, config }: { db: Db; config: AppConfig }) {
  const simulated = config.paymentsProvider === 'mock';

  function toCollection(row: CollectionRow): Collection {
    const paid = row.paid_at !== null;
    return {
      id: row.id,
      title: row.title,
      description: row.description,
      category: row.category,
      amountKobo: toKobo(row.amount_kobo),
      dueDate: new Date(row.due_date).toISOString(),
      session: row.session,
      status: paid ? 'paid' : 'unpaid',
      ...(paid && row.paid_at ? { paidAt: new Date(row.paid_at).toISOString() } : {}),
      ...(simulated ? { simulated: true } : {}),
    };
  }

  async function findForUser(dbOrTx: Db, userId: string, id: string): Promise<CollectionRow | undefined> {
    const result = await dbOrTx.query<CollectionRow>(
      `SELECT c.*, cp.paid_at
       FROM collections c
       LEFT JOIN collection_payments cp ON cp.collection_id = c.id AND cp.user_id = $1
       WHERE c.id = $2`,
      [userId, id],
    );
    return result.rows[0];
  }

  return {
    async list(userId: string): Promise<Collection[]> {
      const result = await db.query<CollectionRow>(
        `SELECT c.*, cp.paid_at
         FROM collections c
         LEFT JOIN collection_payments cp ON cp.collection_id = c.id AND cp.user_id = $1
         ORDER BY c.due_date ASC`,
        [userId],
      );
      return result.rows.map(toCollection);
    },

    async get(userId: string, id: string): Promise<Collection> {
      const row = await findForUser(db, userId, id);
      if (!row) throw new AppError(404, 'NOT_FOUND', 'Collection not found.');
      return toCollection(row);
    },

    async pay(userId: string, collectionId: string, pin: string, headerKey?: string): Promise<Transaction> {
      const hash = requestHash({ collectionId });
      return runIdempotent(db, userId, headerKey, hash, async (tx) => {
        const user = await authoriseMoneyAction(tx, userId, { pin, authMethod: 'pin', allowTestBiometric: false });

        const locked = await tx.query<CollectionRow>('SELECT * FROM collections WHERE id = $1 FOR UPDATE', [
          collectionId,
        ]);
        const collection = locked.rows[0];
        if (!collection) throw new AppError(404, 'NOT_FOUND', 'Collection not found.');

        const paid = await tx.query<{ id: string }>(
          'SELECT id FROM collection_payments WHERE collection_id = $1 AND user_id = $2',
          [collectionId, userId],
        );
        if (paid.rows.length > 0) {
          throw new AppError(409, 'ALREADY_PAID', 'You have already paid this collection.');
        }

        const amountKobo = toKobo(collection.amount_kobo);
        const accounts = await ensureWalletAccounts(tx, userId);
        const balance = await getWalletBalance(tx, userId);
        assertMainBalance(balance.mainKobo, amountKobo);
        const collectionsAccount = await getSystemAccountId(tx, SYSTEM_ACCOUNTS.collections);

        const row = await createTransaction(tx, {
          userId,
          type: 'collection',
          direction: 'out',
          title: collection.title,
          status: 'completed',
          statusNote: 'Paid',
          amountKobo,
          wallet: 'main',
          counterpartyName: collection.payee_name,
          details: [
            { label: 'Collection', value: collection.title },
            { label: 'Category', value: collection.category },
            { label: 'Session', value: collection.session },
            { label: 'Payer', value: user.full_name },
          ],
          simulated,
        });
        await postEntries(tx, row.id, [
          { accountId: accounts.main.id, direction: 'debit', amountKobo },
          { accountId: collectionsAccount, direction: 'credit', amountKobo },
        ]);
        await tx.query(
          'INSERT INTO collection_payments (collection_id, user_id, transaction_id) VALUES ($1, $2, $3)',
          [collectionId, userId, row.id],
        );
        await addNotification(tx, {
          userId,
          title: 'Campus dues paid',
          body: `${formatKobo(amountKobo)} paid for ${collection.title}.`,
          kind: 'transaction',
          transactionId: row.id,
        });
        return toTransaction(row);
      });
    },
  };
}

export type CollectionsService = ReturnType<typeof createCollectionsService>;
