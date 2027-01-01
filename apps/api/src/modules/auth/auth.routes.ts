import { Router } from 'express';
import type { AppConfig } from '../../config/env.js';
import type { Db } from '../../db/db.js';
import { authenticate } from '../../middleware/authenticate.js';
import { validateBody } from '../../middleware/validate.js';
import type { OtpSender } from './otp.js';
import { loginSchema, registerSchema, resendOtpSchema, unlockSchema, verifyOtpSchema } from './auth.schemas.js';
import { createAuthService, toUser } from './auth.service.js';

export interface AuthRouterDeps {
  db: Db;
  config: AppConfig;
  otp: OtpSender;
}

/** Routes for /api/v1/auth. Thin handlers only: validate, call the service, send the result. */
export function createAuthRouter(deps: AuthRouterDeps): Router {
  const router = Router();
  const service = createAuthService(deps);
  const requireAuth = authenticate(deps.db);

  router.post('/register', validateBody(registerSchema), async (req, res) => {
    const result = await service.register(req.body);
    res.status(201).json(result);
  });

  router.post('/resend-otp', validateBody(resendOtpSchema), async (req, res) => {
    const result = await service.resendOtp(req.body.registrationId);
    res.json(result);
  });

  router.post('/verify-otp', validateBody(verifyOtpSchema), async (req, res) => {
    const userAgent = typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : undefined;
    const result = await service.verifyOtp(req.body, {
      deviceName: userAgent ? userAgent.slice(0, 120) : undefined,
    });
    res.json(result);
  });

  router.post('/login', validateBody(loginSchema), async (req, res) => {
    const userAgent = typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : undefined;
    const result = await service.login(req.body, {
      deviceName: userAgent ? userAgent.slice(0, 120) : undefined,
    });
    res.json(result);
  });

  router.post('/unlock', requireAuth, validateBody(unlockSchema), async (req, res) => {
    if (!req.auth) throw new Error('Auth context missing after authenticate middleware.');
    const result = await service.unlock(req.auth.user.id, req.body);
    res.json(result);
  });

  router.post('/logout', requireAuth, async (req, res) => {
    if (!req.auth) throw new Error('Auth context missing after authenticate middleware.');
    await service.logout(req.auth.sessionId);
    res.status(204).send();
  });

  router.get('/me', requireAuth, async (req, res) => {
    if (!req.auth) throw new Error('Auth context missing after authenticate middleware.');
    res.json(toUser(req.auth.user));
  });

  return router;
}
