import { randomUUID } from 'node:crypto';
import cors from 'cors';
import express, { type Express, Router } from 'express';
import helmet from 'helmet';
import pino from 'pino';
import { pinoHttp } from 'pino-http';
import type { AppConfig } from './config/env.js';
import type { Db } from './db/db.js';
import { createAuthRouter } from './modules/auth/auth.routes.js';
import { createOtpSender } from './modules/auth/otp.js';
import { createCollectionsRouter } from './modules/collections/collections.routes.js';
import { createKycRouter } from './modules/kyc/kyc.routes.js';
import { createPaymentsRouter } from './modules/payments/payments.routes.js';
import { createProfileRouter } from './modules/profile/profile.routes.js';
import { createQrRouter } from './modules/qr/qr.routes.js';
import { createWalletRouter } from './modules/wallet/wallet.routes.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { createAuthRateLimiter } from './middleware/rateLimit.js';

export interface BuildAppOptions {
  db: Db;
  config: AppConfig;
}

const REDACTED = '[redacted]';

export function buildApp({ db, config }: BuildAppOptions): Express {
  const app = express();

  const logger = pino({
    level: config.nodeEnv === 'test' ? 'silent' : config.logLevel,
    redact: {
      paths: [
        'req.headers.authorization',
        'req.headers.cookie',
        'req.body.password',
        'req.body.currentPassword',
        'req.body.newPassword',
        'req.body.transactionPin',
        'req.body.pin',
        'req.body.currentPin',
        'req.body.newPin',
        'req.body.otp',
        'req.body.nin',
        'res.headers["set-cookie"]',
      ],
      censor: REDACTED,
    },
  });

  // OTP sender is created at startup on purpose: production fails fast if SMS is not ready.
  const otp = createOtpSender(config);

  // Payments provider is created at startup on purpose: the Paga provider is not built yet,
  // so production refuses to start instead of silently using mock payments.
  if (config.paymentsProvider !== 'mock') {
    throw new Error(
      'PAYMENTS_PROVIDER=paga is not implemented yet. See docs/architecture/paga-sandbox-plan.md.',
    );
  }

  app.disable('x-powered-by');
  if (config.trustProxy !== false) app.set('trust proxy', config.trustProxy);

  app.use(helmet());
  app.use(
    cors({
      // Empty list means no cross-origin browser access. Native apps do not use CORS.
      origin: config.corsOrigins.length > 0 ? config.corsOrigins : false,
    }),
  );
  app.use(
    pinoHttp({
      logger,
      autoLogging: config.nodeEnv !== 'test',
      genReqId: (_req, res) => {
        const id = randomUUID();
        res.setHeader('x-request-id', id);
        return id;
      },
    }),
  );
  app.use(express.json({ limit: '100kb' }));

  app.get('/health', async (_req, res) => {
    await db.query('SELECT 1');
    res.json({ status: 'ok', db: 'ok' });
  });

  const authLimiter = createAuthRateLimiter({
    windowMs: config.authRateLimitWindowMs,
    max: config.authRateLimitMax,
  });
  app.use('/api/v1/auth', authLimiter, createAuthRouter({ db, config, otp }));

  const api = Router();
  api.use(createWalletRouter({ db, config }));
  api.use(createQrRouter({ db, config }));
  api.use(createPaymentsRouter({ db, config }));
  api.use(createCollectionsRouter({ db, config }));
  api.use(createProfileRouter({ db, config }));
  api.use(createKycRouter({ db }));
  app.use('/api/v1', api);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
