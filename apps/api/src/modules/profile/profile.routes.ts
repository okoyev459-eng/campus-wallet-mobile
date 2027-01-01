import { Router } from 'express';
import type { AppConfig } from '../../config/env.js';
import type { Db } from '../../db/db.js';
import { authenticate } from '../../middleware/authenticate.js';
import { validateBody } from '../../middleware/validate.js';
import {
  changePasswordSchema,
  changePinSchema,
  settingsPatchSchema,
} from '../wallet/wallet.schemas.js';
import { createProfileService } from './profile.service.js';

export function createProfileRouter({ db, config }: { db: Db; config: AppConfig }): Router {
  const router = Router();
  const service = createProfileService({ db, config });
  const requireAuth = authenticate(db);

  router.get('/notifications', requireAuth, async (req, res) => {
    if (!req.auth) throw new Error('Auth context missing.');
    res.json(await service.getNotifications(req.auth.user.id));
  });

  router.post('/notifications/read-all', requireAuth, async (req, res) => {
    if (!req.auth) throw new Error('Auth context missing.');
    await service.markAllNotificationsRead(req.auth.user.id);
    res.status(204).send();
  });

  router.post('/notifications/:id/read', requireAuth, async (req, res) => {
    if (!req.auth) throw new Error('Auth context missing.');
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    await service.markNotificationRead(req.auth.user.id, id);
    res.status(204).send();
  });

  router.get('/me/settings', requireAuth, async (req, res) => {
    if (!req.auth) throw new Error('Auth context missing.');
    res.json(await service.getSettings(req.auth.user.id));
  });

  router.patch('/me/settings', requireAuth, validateBody(settingsPatchSchema), async (req, res) => {
    if (!req.auth) throw new Error('Auth context missing.');
    res.json(await service.updateSettings(req.auth.user.id, req.body));
  });

  router.get('/me/devices', requireAuth, async (req, res) => {
    if (!req.auth) throw new Error('Auth context missing.');
    res.json(await service.getDevices(req.auth.user.id, req.auth.sessionId));
  });

  router.delete('/me/devices/:id', requireAuth, async (req, res) => {
    if (!req.auth) throw new Error('Auth context missing.');
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    await service.removeDevice(req.auth.user.id, req.auth.sessionId, id);
    res.status(204).send();
  });

  router.post('/me/change-pin', requireAuth, validateBody(changePinSchema), async (req, res) => {
    if (!req.auth) throw new Error('Auth context missing.');
    await service.changePin(req.auth.user.id, req.body);
    res.status(204).send();
  });

  router.post('/me/change-password', requireAuth, validateBody(changePasswordSchema), async (req, res) => {
    if (!req.auth) throw new Error('Auth context missing.');
    await service.changePassword(req.auth.user.id, req.body);
    res.status(204).send();
  });

  return router;
}
