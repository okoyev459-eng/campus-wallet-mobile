import { createHash } from 'node:crypto';
import type { Db } from '../../db/db.js';
import { AppError } from '../../utils/errors.js';

/**
 * Idempotency for money POST requests.
 *
 * The client sends an `Idempotency-Key` header (mobile v1 also sends `idempotencyKey` in
 * the transfer body). The key is stored per user with a hash of the request. A repeated
 * key with the same request returns the stored response and moves no money again. A
 * repeated key with a different request returns 409 IDEMPOTENCY_CONFLICT.
 */

export function requestHash(value: unknown): string {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex');
}

function isUniqueViolation(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { code?: string }).code === '23505';
}

interface StoredRow {
  request_hash: string;
  response_body: unknown;
}

/**
 * Runs a money operation inside one database transaction, guarded by an optional
 * idempotency key. `fn` gets the transaction handle and must not open its own transaction.
 */
export async function runIdempotent<T>(
  db: Db,
  userId: string,
  key: string | undefined,
  hash: string,
  fn: (tx: Db) => Promise<T>,
): Promise<T> {
  const cleanKey = key?.trim() || undefined;
  if (cleanKey && cleanKey.length > 80) {
    throw new AppError(422, 'VALIDATION_ERROR', 'The request key is too long.');
  }

  try {
    return await db.transaction(async (tx) => {
      if (cleanKey) {
        const existing = await tx.query<StoredRow>(
          'SELECT request_hash, response_body FROM idempotency_keys WHERE user_id = $1 AND key = $2',
          [userId, cleanKey],
        );
        const row = existing.rows[0];
        if (row) {
          if (row.request_hash !== hash) {
            throw new AppError(409, 'IDEMPOTENCY_CONFLICT', 'This request was already made with different details.');
          }
          return row.response_body as T;
        }
      }

      const result = await fn(tx);

      if (cleanKey) {
        await tx.query(
          `INSERT INTO idempotency_keys (user_id, key, request_hash, status_code, response_body)
           VALUES ($1, $2, $3, 200, $4::jsonb)`,
          [userId, cleanKey, hash, JSON.stringify(result)],
        );
      }
      return result;
    });
  } catch (error) {
    // Two identical requests at the same time: the second one reads the stored result.
    if (cleanKey && isUniqueViolation(error)) {
      const existing = await db.query<StoredRow>(
        'SELECT request_hash, response_body FROM idempotency_keys WHERE user_id = $1 AND key = $2',
        [userId, cleanKey],
      );
      const row = existing.rows[0];
      if (row) {
        if (row.request_hash !== hash) {
          throw new AppError(409, 'IDEMPOTENCY_CONFLICT', 'This request was already made with different details.');
        }
        return row.response_body as T;
      }
    }
    throw error;
  }
}
