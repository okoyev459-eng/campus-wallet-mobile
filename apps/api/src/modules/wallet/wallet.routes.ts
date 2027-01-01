import { Router } from 'express';
import type { Bank } from '@campus-wallet/contracts';
import type { AppConfig } from '../../config/env.js';
import type { Db } from '../../db/db.js';
import { authenticate } from '../../middleware/authenticate.js';
import { validateBody } from '../../middleware/validate.js';
import { AppError } from '../../utils/errors.js';
import { listBanks } from './wallet.repository.js';
import {
  fundWalletSchema,
  resolveAccountSchema,
  transferSchema,
  vaultMoveSchema,
} from './wallet.schemas.js';
import { createWalletService } from './wallet.service.js';

export interface WalletRouterDeps {
  db: Db;
  config: AppConfig;
}

/** Routes: /this router is mounted under /api/v1. All routes need a session. */
export function createWalletRouter({ db, config }: WalletRouterDeps): Router {
  const router = Router();
  const service = createWalletService({ db, config });
  const requireAuth = authenticate(db);

  router.get('/banks', requireAuth, async (_req, res) => {
    const banks: Bank[] = await listBanks(db);
    res.json(banks);
  });

  router.get('/wallet', requireAuth, async (req, res) => {
    if (!req.auth) throw new Error('Auth context missing.');
    res.json(await service.getWallet(req.auth.user.id));
  });

  router.get('/transactions', requireAuth, async (req, res) => {
    if (!req.auth) throw new Error('Auth context missing.');
    res.json(await service.getTransactions(req.auth.user.id));
  });

  router.get('/transactions/:id', requireAuth, async (req, res) => {
    if (!req.auth) throw new Error('Auth context missing.');
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    res.json(await service.getTransaction(req.auth.user.id, id));
  });

  router.get('/accounts/resolve', requireAuth, async (req, res) => {
    const parsed = resolveAccountSchema.safeParse({
      bankCode: req.query.bankCode,
      accountNumber: req.query.accountNumber,
    });
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      throw new AppError(422, 'VALIDATION_ERROR', first?.message ?? 'Check the account details and try again.');
    }
    res.json(await service.resolveAccount(parsed.data));
  });

  router.post('/transfers', requireAuth, validateBody(transferSchema), async (req, res) => {
    if (!req.auth) throw new Error('Auth context missing.');
    const headerKey = req.get('Idempotency-Key')?.trim() || undefined;
    res.json(await service.transfer(req.body, req.auth.user.id, headerKey));
  });

  router.post('/wallet/vault-moves', requireAuth, validateBody(vaultMoveSchema), async (req, res) => {
    if (!req.auth) throw new Error('Auth context missing.');
    const headerKey = req.get('Idempotency-Key')?.trim() || undefined;
    res.json(await service.moveToVault(req.body, req.auth.user.id, headerKey));
  });

  router.post('/wallet/deposits/test', requireAuth, validateBody(fundWalletSchema), async (req, res) => {
    if (!req.auth) throw new Error('Auth context missing.');
    res.json(await service.fundWalletTest(req.body, req.auth.user.id));
  });

  return router;
}
