import { rateLimit } from 'express-rate-limit';
import type { RequestHandler } from 'express';

/**
 * Simple in-memory rate limiter for authentication endpoints.
 * One API instance only. A shared store (for example Redis) is needed when more than
 * one API instance runs. This needs a Moses review before production.
 */
export function createAuthRateLimiter(options: { windowMs: number; max: number }): RequestHandler {
  return rateLimit({
    windowMs: options.windowMs,
    limit: options.max,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        message: 'Too many attempts. Wait a few minutes and try again.',
        code: 'TOO_MANY_REQUESTS',
      });
    },
  });
}
