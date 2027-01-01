import { randomUUID } from 'node:crypto';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import pino from 'pino';
import { pinoHttp } from 'pino-http';
import type { AppConfig } from './config/env.js';
import type { Db } from './db/db.js';
import { createAuthRouter } from './modules/auth/auth.routes.js';
import { createOtpSender } from './modules/auth/otp.js';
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
        'req.body.transactionPin',
        'req.body.pin',
        'req.body.currentPin',
        'req.body.newPin',
        'req.body.otp',
        'res.headers["set-cookie"]',
      ],
      censor: REDACTED,
    },
  });

  // OTP sender is created at startup on purpose: production fails fast if SMS is not ready.
  const otp = createOtpSender(config);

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

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
