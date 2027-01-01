import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { isAppError } from '../utils/errors.js';

/** Unknown endpoints return the same error shape as every other API error. */
export const notFoundHandler: RequestHandler = (_req, res) => {
  res.status(404).json({ message: 'Endpoint not found.', code: 'NOT_FOUND' });
};

/**
 * Catches every error and returns { message, code, details? }.
 * Internal errors are logged on the server and never shown to the student.
 */
export const errorHandler: ErrorRequestHandler = (error, req, res, _next) => {
  if (res.headersSent) return;

  if (isAppError(error)) {
    res.status(error.status).json({
      message: error.message,
      code: error.code,
      ...(error.details !== undefined ? { details: error.details } : {}),
    });
    return;
  }

  if (error instanceof ZodError) {
    const errors = error.issues.map((issue) => ({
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

  const bodyError = error as { type?: string } | null;
  if (bodyError?.type === 'entity.parse.failed') {
    res.status(400).json({ message: 'The request body is not valid JSON.', code: 'VALIDATION_ERROR' });
    return;
  }
  if (bodyError?.type === 'entity.too.large') {
    res.status(413).json({ message: 'The request body is too large.', code: 'VALIDATION_ERROR' });
    return;
  }

  req.log?.error({ err: error }, 'Unhandled API error');
  res.status(500).json({ message: 'Something went wrong on our side. Try again.', code: 'INTERNAL_ERROR' });
};
