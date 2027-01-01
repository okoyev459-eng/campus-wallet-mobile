import { ApiError } from '@/api/client';

/** Turns any thrown value into a short message that is safe to show on screen. */
export function getErrorMessage(error: unknown, fallback = 'Something went wrong. Try again.'): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === 'string' && error.trim()) return error;
  return fallback;
}
