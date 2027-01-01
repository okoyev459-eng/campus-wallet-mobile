import { Router } from 'express';
import type { AppConfig } from '../../config/env.js';
import type { Db } from '../../db/db.js';
import { authenticate } from '../../middleware/authenticate.js';
import { validateBody } from '../../middleware/validate.js';
import { collectionPaySchema } from '../wallet/wallet.schemas.js';
import { createCollectionsService } from './collections.service.js';

export function createCollectionsRouter({ db, config }: { db: Db; config: AppConfig }): Router {
  const router = Router();
  const service = createCollectionsService({ db, config });
  const requireAuth = authenticate(db);

  router.get('/collections', requireAuth, async (req, res) => {
    if (!req.auth) throw new Error('Auth context missing.');
    res.json(await service.list(req.auth.user.id));
  });

  router.get('/collections/:id', requireAuth, async (req, res) => {
    if (!req.auth) throw new Error('Auth context missing.');
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    res.json(await service.get(req.auth.user.id, id));
  });

  router.post('/collections/:id/payments', requireAuth, validateBody(collectionPaySchema), async (req, res) => {
    if (!req.auth) throw new Error('Auth context missing.');
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    const headerKey = req.get('Idempotency-Key')?.trim() || undefined;
    res.json(await service.pay(req.auth.user.id, id, req.body.pin, headerKey));
  });

  return router;
}
