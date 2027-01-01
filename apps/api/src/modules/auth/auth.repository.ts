import type { KycStatus, KycTier } from '@campus-wallet/contracts';
import type { Db } from '../../db/db.js';

/** Database row types and SQL for the identity/auth module. No business rules here. */

export interface UserRow {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  password_hash: string;
  pin_hash: string;
  account_number: string;
  university: string;
  matric_number: string | null;
  kyc_status: KycStatus;
  kyc_tier: KycTier;
  created_at: Date;
  updated_at: Date;
}

export interface ChallengeRow {
  registration_id: string;
  full_name: string;
  email: string;
  phone: string;
  password_hash: string;
  pin_hash: string;
  otp_hash: string;
  otp_expires_at: Date;
  attempts: number;
  resend_count: number;
  consumed_at: Date | null;
  created_at: Date;
}

export interface SessionRow {
  id: string;
  user_id: string;
  token_hash: string;
  expires_at: Date;
  revoked_at: Date | null;
}

export interface SessionWithUser {
  sessionId: string;
  user: UserRow;
}

const USER_COLUMNS = `u.id, u.full_name, u.email, u.phone, u.password_hash, u.pin_hash,
  u.account_number, u.university, u.matric_number, u.kyc_status, u.kyc_tier,
  u.created_at, u.updated_at`;

export interface NewUserInput {
  full_name: string;
  email: string;
  phone: string;
  password_hash: string;
  pin_hash: string;
  account_number: string;
}

export interface NewChallengeInput {
  full_name: string;
  email: string;
  phone: string;
  password_hash: string;
  pin_hash: string;
  otp_hash: string;
  otp_expires_at: Date;
}

export async function findExistingAccount(db: Db, email: string, phone: string): Promise<{ id: string } | undefined> {
  const result = await db.query<{ id: string }>('SELECT id FROM users WHERE email = $1 OR phone = $2 LIMIT 1', [email, phone]);
  return result.rows[0];
}

export async function findUserByEmail(db: Db, email: string): Promise<UserRow | undefined> {
  const result = await db.query<UserRow>('SELECT * FROM users WHERE email = $1 LIMIT 1', [email]);
  return result.rows[0];
}

export async function findUserByPhone(db: Db, phone: string): Promise<UserRow | undefined> {
  const result = await db.query<UserRow>('SELECT * FROM users WHERE phone = $1 LIMIT 1', [phone]);
  return result.rows[0];
}

export async function findUserById(db: Db, id: string): Promise<UserRow | undefined> {
  const result = await db.query<UserRow>('SELECT * FROM users WHERE id = $1 LIMIT 1', [id]);
  return result.rows[0];
}

export async function insertUser(db: Db, input: NewUserInput): Promise<UserRow> {
  const result = await db.query<UserRow>(
    `INSERT INTO users (full_name, email, phone, password_hash, pin_hash, account_number)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [input.full_name, input.email, input.phone, input.password_hash, input.pin_hash, input.account_number],
  );
  const row = result.rows[0];
  if (!row) throw new Error('User insert returned no row.');
  return row;
}

export async function insertChallenge(db: Db, input: NewChallengeInput): Promise<string> {
  const result = await db.query<{ registration_id: string }>(
    `INSERT INTO otp_challenges (full_name, email, phone, password_hash, pin_hash, otp_hash, otp_expires_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING registration_id`,
    [input.full_name, input.email, input.phone, input.password_hash, input.pin_hash, input.otp_hash, input.otp_expires_at],
  );
  const row = result.rows[0];
  if (!row) throw new Error('OTP challenge insert returned no row.');
  return row.registration_id;
}

export async function findChallenge(db: Db, registrationId: string): Promise<ChallengeRow | undefined> {
  const result = await db.query<ChallengeRow>('SELECT * FROM otp_challenges WHERE registration_id = $1 LIMIT 1', [
    registrationId,
  ]);
  return result.rows[0];
}

/** Locks the challenge row inside a transaction so two verifies cannot both pass. */
export async function lockChallenge(tx: Db, registrationId: string): Promise<ChallengeRow | undefined> {
  const result = await tx.query<ChallengeRow>('SELECT * FROM otp_challenges WHERE registration_id = $1 FOR UPDATE', [
    registrationId,
  ]);
  return result.rows[0];
}

export async function updateChallengeOtp(
  db: Db,
  registrationId: string,
  otpHash: string,
  expiresAt: Date,
): Promise<void> {
  await db.query(
    `UPDATE otp_challenges
     SET otp_hash = $2, otp_expires_at = $3, attempts = 0, resend_count = resend_count + 1
     WHERE registration_id = $1`,
    [registrationId, otpHash, expiresAt],
  );
}

export async function incrementChallengeAttempts(db: Db, registrationId: string): Promise<void> {
  await db.query('UPDATE otp_challenges SET attempts = attempts + 1 WHERE registration_id = $1', [registrationId]);
}

export async function consumeChallenge(tx: Db, registrationId: string): Promise<void> {
  await tx.query('UPDATE otp_challenges SET consumed_at = now() WHERE registration_id = $1', [registrationId]);
}

export async function insertSession(
  db: Db,
  input: { userId: string; tokenHash: string; expiresAt: Date; deviceName?: string; platform?: 'mobile' | 'web' },
): Promise<void> {
  await db.query(
    `INSERT INTO sessions (user_id, token_hash, device_name, platform, expires_at)
     VALUES ($1, $2, $3, $4, $5)`,
    [input.userId, input.tokenHash, input.deviceName ?? '', input.platform ?? 'mobile', input.expiresAt],
  );
}

export async function findSessionByTokenHash(db: Db, tokenHash: string): Promise<SessionWithUser | undefined> {
  const result = await db.query<UserRow & { session_id: string }>(
    `SELECT s.id AS session_id, ${USER_COLUMNS}
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1
       AND s.revoked_at IS NULL
       AND s.expires_at > now()
     LIMIT 1`,
    [tokenHash],
  );
  const row = result.rows[0];
  if (!row) return undefined;
  const { session_id: sessionId, ...user } = row;
  return { sessionId, user };
}

export async function revokeSession(db: Db, sessionId: string): Promise<void> {
  await db.query('UPDATE sessions SET revoked_at = now() WHERE id = $1 AND revoked_at IS NULL', [sessionId]);
}
