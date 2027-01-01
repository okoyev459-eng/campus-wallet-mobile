import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';

/**
 * Validates and cleans req.body with a Zod schema.
 * Replaces req.body with the parsed value so unknown fields are dropped.
 * On failure returns the agreed error shape with plain-English messages.
 */
export function validateBody<T>(schema: ZodType<T>): RequestHandler {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const errors = result.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      }));
      res.status(422).json({
        message: errors[0]?.message ?? 'Check the form and try again.',
        code: 'VALIDATION_ERROR',
        details: { errors },
      });
      return;
    }
    req.body = result.data;
    next();
  };
}
