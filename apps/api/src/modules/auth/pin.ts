import type { Db } from '../../db/db.js';
import { AppError } from '../../utils/errors.js';
import { verifySecret } from '../../utils/crypto.js';
import { findUserById, type UserRow } from './auth.repository.js';

/**
 * Verifies the transaction PIN (or the labelled test biometric method) for money actions.
 * The PIN is never checked on the phone. Must be called inside the money transaction.
 */
export async function authoriseMoneyAction(
  db: Db,
  userId: string,
  input: { pin?: string; authMethod?: 'pin' | 'biometric_test'; allowTestBiometric: boolean },
): Promise<UserRow> {
  const user = await findUserById(db, userId);
  if (!user) throw new AppError(401, 'UNAUTHENTICATED', 'Your session has ended. Log in again.');

  if (input.authMethod === 'biometric_test') {
    if (!input.allowTestBiometric) {
      throw new AppError(403, 'BIOMETRIC_DISABLED', 'Biometric confirmation is turned off. Use your PIN.');
    }
    const settings = await db.query<{ biometric_transfers: boolean }>(
      'SELECT biometric_transfers FROM user_settings WHERE user_id = $1',
      [userId],
    );
    // Settings row is created on first read; default is enabled.
    if (settings.rows[0] && settings.rows[0].biometric_transfers === false) {
      throw new AppError(403, 'BIOMETRIC_DISABLED', 'Biometric confirmation is turned off. Use your PIN.');
    }
    return user;
  }

  if (!input.pin) throw new AppError(422, 'PIN_REQUIRED', 'Enter your transaction PIN.');
  const pinOk = await verifySecret(input.pin, user.pin_hash);
  if (!pinOk) throw new AppError(401, 'INVALID_PIN', 'Incorrect transaction PIN. Try again.');
  return user;
}
