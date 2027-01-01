import { Router } from 'express';
import type { KycResult } from '@campus-wallet/contracts';
import type { Db } from '../../db/db.js';
import { authenticate } from '../../middleware/authenticate.js';
import { validateBody } from '../../middleware/validate.js';
import { AppError } from '../../utils/errors.js';
import { findUserById } from '../auth/auth.repository.js';
import { toUser } from '../auth/auth.service.js';
import { kycSchema } from '../wallet/wallet.schemas.js';

/**
 * KYC submission (simulation).
 *
 * The NIN is checked against the same test rules the mobile mock uses and is never stored
 * or logged. The real provider, liveness capture and NDPR data handling are open with Ayo
 * and Moses (see docs/architecture/backend-architecture.md).
 */
export function createKycRouter({ db }: { db: Db }): Router {
  const router = Router();
  const requireAuth = authenticate(db);

  router.post('/kyc/submissions', requireAuth, validateBody(kycSchema), async (req, res) => {
    if (!req.auth) throw new Error('Auth context missing.');
    const { nin, livenessCheck } = req.body as { nin: string; livenessCheck: boolean };
    if (!livenessCheck) throw new AppError(422, 'LIVENESS_REQUIRED', 'Complete the liveness check first.');

    let status: KycResult['status'] = 'success';
    let message = 'Your identity is verified. Tier 2 limits are now active.';
    let kycStatus: 'verified' | 'pending' | 'failed' = 'verified';
    let tier: 0 | 1 | 2 = 2;

    if (nin.startsWith('0000')) {
      status = 'failed';
      message = 'We could not match your NIN. Check the number and try again. (Test rule: NIN starts with 0000.)';
      kycStatus = 'failed';
      tier = 0;
    } else if (nin.endsWith('00')) {
      status = 'pending';
      message = 'Your NIN matched. The liveness check is waiting for review. (Test rule: NIN ends with 00.)';
      kycStatus = 'pending';
      tier = 1;
    }

    const result = await db.query(
      'UPDATE users SET kyc_status = $2, kyc_tier = $3, updated_at = now() WHERE id = $1',
      [req.auth.user.id, kycStatus, tier],
    );
    if (result.rowCount === 0) throw new AppError(401, 'UNAUTHENTICATED', 'Your session has ended. Log in again.');
    const user = await findUserById(db, req.auth.user.id);
    if (!user) throw new AppError(401, 'UNAUTHENTICATED', 'Your session has ended. Log in again.');

    const body: KycResult = { status, message, user: toUser(user) };
    res.json(body);
  });

  return router;
}
