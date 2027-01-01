import type { RequestHandler } from 'express';
import type { Db } from '../db/db.js';
import { AppError } from '../utils/errors.js';
import { hashSessionToken } from '../utils/crypto.js';
import { findSessionByTokenHash, type UserRow } from '../modules/auth/auth.repository.js';

export interface AuthContext {
  user: UserRow;
  sessionId: string;
}

function unauthenticated(): AppError {
  return new AppError(401, 'UNAUTHENTICATED', 'Your session has ended. Log in again.');
}

/**
 * Requires `Authorization: Bearer <accessToken>`.
 * Looks up the hashed token in the sessions table and rejects missing, revoked or
 * expired sessions. It does not accept a token that the database does not know.
 */
export function authenticate(db: Db): RequestHandler {
  return async (req, _res, next) => {
    try {
      const header = req.headers.authorization;
      if (!header || !header.startsWith('Bearer ')) throw unauthenticated();
      const token = header.slice('Bearer '.length).trim();
      if (token.length < 20) throw unauthenticated();

      const session = await findSessionByTokenHash(db, hashSessionToken(token));
      if (!session) throw unauthenticated();

      req.auth = { user: session.user, sessionId: session.sessionId };
      next();
    } catch (error) {
      next(error);
    }
  };
}
