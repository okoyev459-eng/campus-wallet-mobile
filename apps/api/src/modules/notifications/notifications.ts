import type { AppNotification } from '@campus-wallet/contracts';
import type { Db } from '../../db/db.js';

/** Creates an in-app notification inside the current transaction. */
export async function addNotification(
  tx: Db,
  input: {
    userId: string;
    title: string;
    body: string;
    kind: AppNotification['kind'];
    transactionId?: string;
  },
): Promise<void> {
  await tx.query(
    'INSERT INTO notifications (user_id, title, body, kind, transaction_id) VALUES ($1, $2, $3, $4, $5)',
    [input.userId, input.title, input.body, input.kind, input.transactionId ?? null],
  );
}
