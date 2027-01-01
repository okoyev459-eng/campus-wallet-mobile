import { Router } from 'express';
import type { AppConfig } from '../../config/env.js';
import type { Db } from '../../db/db.js';
import { authenticate } from '../../middleware/authenticate.js';
import { validateBody } from '../../middleware/validate.js';
import { createQrSchema, receiveQrSchema, resolveQrSchema } from '../wallet/wallet.schemas.js';
import { createQrService } from './qr.service.js';

export function createQrRouter({ db, config }: { db: Db; config: AppConfig }): Router {
  const router = Router();
  const service = createQrService(config, db);
  const requireAuth = authenticate(db);
  router.use('/qr', requireAuth);

  router.post('/qr/vouchers', validateBody(createQrSchema), async (req, res) => {
    if (!req.auth) throw new Error('Auth context missing.');
    const headerKey = req.get('Idempotency-Key')?.trim() || undefined;
    res.json(await service.createVoucher(req.body, req.auth.user.id, headerKey));
  });

  router.get('/qr/vouchers/:id', async (req, res) => {
    if (!req.auth) throw new Error('Auth context missing.');
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    res.json(await service.getVoucher(req.auth.user.id, id));
  });

  router.post('/qr/vouchers/:id/cancel', async (req, res) => {
    if (!req.auth) throw new Error('Auth context missing.');
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    res.json(await service.cancelVoucher(req.auth.user.id, id));
  });

  router.post('/qr/resolve', validateBody(resolveQrSchema), async (req, res) => {
    if (!req.auth) throw new Error('Auth context missing.');
    res.json(await service.resolveIncoming(req.auth.user.id, req.body.code));
  });

  router.post('/qr/receive', validateBody(receiveQrSchema), async (req, res) => {
    if (!req.auth) throw new Error('Auth context missing.');
    res.json(await service.receive(req.auth.user.id, req.body.code));
  });

  return router;
}
