import type {
  AuthSession,
  LoginRequest,
  RegisterRequest,
  RegisterResponse,
  ResendOtpResponse,
  UnlockRequest,
  UnlockResponse,
  User,
  VerifyOtpRequest,
} from '@campus-wallet/contracts';
import type { AppConfig } from '../../config/env.js';
import type { Db } from '../../db/db.js';
import { AppError } from '../../utils/errors.js';
import {
  hashOtp,
  hashSecret,
  hashSessionToken,
  isUuid,
  newAccountNumber,
  newOtpCode,
  newSessionToken,
  safeEqualHex,
  verifySecret,
} from '../../utils/crypto.js';
import { normalizePhoneNG } from '../../utils/phone.js';
import type { OtpSender } from './otp.js';
import {
  consumeChallenge,
  findChallenge,
  findExistingAccount,
  findSessionByTokenHash,
  findUserByEmail,
  findUserById,
  findUserByPhone,
  incrementChallengeAttempts,
  insertChallenge,
  insertSession,
  insertUser,
  lockChallenge,
  revokeSession,
  updateChallengeOtp,
  type UserRow,
} from './auth.repository.js';

/**
 * Auth service: registration, OTP verification, login, app-lock unlock, logout.
 * Business rules live here. The frontend never verifies a PIN or changes account state.
 */

export interface AuthServiceDeps {
  db: Db;
  config: AppConfig;
  otp: OtpSender;
}

export interface SessionContext {
  deviceName?: string;
  platform?: 'mobile' | 'web';
}

export function toUser(row: UserRow): User {
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone,
    accountNumber: row.account_number,
    university: row.university,
    ...(row.matric_number ? { matricNumber: row.matric_number } : {}),
    kycStatus: row.kyc_status,
    kycTier: Number(row.kyc_tier) as User['kycTier'],
    createdAt: new Date(row.created_at).toISOString(),
  };
}

function registrationNotFound(): AppError {
  return new AppError(404, 'REGISTRATION_NOT_FOUND', 'This registration has expired. Create the account again.');
}

function invalidCredentials(): AppError {
  return new AppError(401, 'INVALID_CREDENTIALS', 'Email or password is not correct.');
}

function isUniqueViolation(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { code?: string }).code === '23505';
}

function uniqueConstraint(error: unknown): string {
  const constraint = (error as { constraint?: string } | null)?.constraint;
  if (typeof constraint === 'string') return constraint;
  const message = error instanceof Error ? error.message : '';
  if (message.includes('users_email_unique')) return 'users_email_unique';
  if (message.includes('users_phone_unique')) return 'users_phone_unique';
  if (message.includes('users_account_number_unique')) return 'users_account_number_unique';
  return '';
}

export function createAuthService({ db, config, otp }: AuthServiceDeps) {
  const sessionTtlMs = config.sessionTtlHours * 60 * 60 * 1000;
  let dummyHash: Promise<string> | null = null;
  const getDummyHash = (): Promise<string> => {
    dummyHash ??= hashSecret('campus-wallet-dummy-password-for-timing');
    return dummyHash;
  };

  async function createSession(dbOrTx: Db, userId: string, context: SessionContext = {}): Promise<{ token: string; expiresAt: Date }> {
    const token = newSessionToken();
    const expiresAt = new Date(Date.now() + sessionTtlMs);
    await insertSession(dbOrTx, {
      userId,
      tokenHash: hashSessionToken(token),
      expiresAt,
      deviceName: context.deviceName,
      platform: context.platform,
    });
    return { token, expiresAt };
  }

  function otpExpiry(): Date {
    return new Date(Date.now() + config.otpTtlMinutes * 60 * 1000);
  }

  return {
    async register(input: RegisterRequest): Promise<RegisterResponse> {
      const fullName = input.fullName.replace(/\s+/g, ' ').trim();
      const email = input.email.trim().toLowerCase();
      const phone = normalizePhoneNG(input.phone);
      if (!phone) throw new AppError(422, 'VALIDATION_ERROR', 'Enter a valid Nigerian phone number.');

      const existing = await findExistingAccount(db, email, phone);
      if (existing) throw new AppError(409, 'ACCOUNT_EXISTS', 'An account with this email or phone already exists.');

      const [passwordHash, pinHash] = await Promise.all([hashSecret(input.password), hashSecret(input.transactionPin)]);
      const code = newOtpCode();
      const registrationId = await insertChallenge(db, {
        full_name: fullName,
        email,
        phone,
        password_hash: passwordHash,
        pin_hash: pinHash,
        otp_hash: hashOtp(config.otpPepper, code),
        otp_expires_at: otpExpiry(),
      });

      const delivery = await otp.send(phone, code);
      return {
        registrationId,
        phone,
        channel: delivery.channel,
        ...(delivery.testOtp ? { testOtp: delivery.testOtp } : {}),
      };
    },

    async resendOtp(registrationId: string): Promise<ResendOtpResponse> {
      if (!isUuid(registrationId)) throw registrationNotFound();
      const challenge = await findChallenge(db, registrationId);
      if (!challenge || challenge.consumed_at) throw registrationNotFound();
      if (challenge.resend_count >= config.otpMaxResends) {
        throw new AppError(429, 'TOO_MANY_REQUESTS', 'Too many codes requested. Try again later.');
      }

      const code = newOtpCode();
      await updateChallengeOtp(db, registrationId, hashOtp(config.otpPepper, code), otpExpiry());
      const delivery = await otp.send(challenge.phone, code);
      return {
        sent: true,
        channel: delivery.channel,
        ...(delivery.testOtp ? { testOtp: delivery.testOtp } : {}),
      };
    },

    async verifyOtp(input: VerifyOtpRequest, context: SessionContext = {}): Promise<AuthSession> {
      if (!isUuid(input.registrationId)) throw registrationNotFound();
      const challenge = await findChallenge(db, input.registrationId);
      if (!challenge || challenge.consumed_at) throw registrationNotFound();
      if (new Date(challenge.otp_expires_at).getTime() <= Date.now()) {
        throw new AppError(410, 'OTP_EXPIRED', 'The code has expired. Request a new code.');
      }
      if (challenge.attempts >= config.otpMaxAttempts) {
        throw new AppError(429, 'TOO_MANY_ATTEMPTS', 'Too many wrong codes. Request a new code.');
      }

      const matches = safeEqualHex(challenge.otp_hash, hashOtp(config.otpPepper, input.otp));
      if (!matches) {
        await incrementChallengeAttempts(db, input.registrationId);
        throw new AppError(422, 'INVALID_OTP', 'The code is not correct. Check the code and try again.');
      }

      try {
        return await db.transaction(async (tx) => {
          const locked = await lockChallenge(tx, input.registrationId);
          if (!locked || locked.consumed_at) throw registrationNotFound();

          const existing = await findExistingAccount(tx, locked.email, locked.phone);
          if (existing) throw new AppError(409, 'ACCOUNT_EXISTS', 'An account with this email or phone already exists.');

          let user: UserRow | undefined;
          for (let attempt = 0; attempt < 5 && !user; attempt += 1) {
            try {
              user = await insertUser(tx, {
                full_name: locked.full_name,
                email: locked.email,
                phone: locked.phone,
                password_hash: locked.password_hash,
                pin_hash: locked.pin_hash,
                account_number: newAccountNumber(),
              });
            } catch (error) {
              if (!isUniqueViolation(error)) throw error;
              // A random account-number collision is safe to retry. Email/phone means a duplicate account.
              if (uniqueConstraint(error) === 'users_account_number_unique') continue;
              throw new AppError(409, 'ACCOUNT_EXISTS', 'An account with this email or phone already exists.');
            }
          }
          if (!user) throw new AppError(500, 'INTERNAL_ERROR', 'Something went wrong on our side. Try again.');

          await consumeChallenge(tx, input.registrationId);
          const session = await createSession(tx, user.id, context);
          return {
            accessToken: session.token,
            expiresAt: session.expiresAt.toISOString(),
            user: toUser(user),
          };
        });
      } catch (error) {
        if (error instanceof AppError) throw error;
        if (isUniqueViolation(error)) {
          throw new AppError(409, 'ACCOUNT_EXISTS', 'An account with this email or phone already exists.');
        }
        throw error;
      }
    },

    async login(input: LoginRequest, context: SessionContext = {}): Promise<AuthSession> {
      const identifier = input.identifier.trim();
      let user: UserRow | undefined;
      if (identifier.includes('@')) {
        user = await findUserByEmail(db, identifier.toLowerCase());
      } else {
        const phone = normalizePhoneNG(identifier);
        if (phone) user = await findUserByPhone(db, phone);
      }

      if (!user) {
        // Do the same work for unknown accounts so timing does not show which emails exist.
        await verifySecret(input.password, await getDummyHash());
        throw invalidCredentials();
      }
      const passwordOk = await verifySecret(input.password, user.password_hash);
      if (!passwordOk) throw invalidCredentials();

      const session = await createSession(db, user.id, context);
      return {
        accessToken: session.token,
        expiresAt: session.expiresAt.toISOString(),
        user: toUser(user),
      };
    },

    async unlock(userId: string, input: UnlockRequest): Promise<UnlockResponse> {
      if (input.method === 'biometric_test') {
        // Labelled development simulation only. The real biometric assertion design is with Moses.
        if (!config.allowTestBiometric) {
          throw new AppError(403, 'BIOMETRIC_DISABLED', 'Biometric login is turned off. Use your PIN.');
        }
        return { unlocked: true };
      }
      const user = await findUserById(db, userId);
      if (!user) throw new AppError(401, 'UNAUTHENTICATED', 'Your session has ended. Log in again.');
      const pinOk = await verifySecret(input.pin ?? '', user.pin_hash);
      if (!pinOk) throw new AppError(401, 'INVALID_PIN', 'Incorrect PIN. Try again.');
      return { unlocked: true };
    },

    async logout(sessionId: string): Promise<void> {
      await revokeSession(db, sessionId);
    },

    async me(userId: string): Promise<User> {
      const user = await findUserById(db, userId);
      if (!user) throw new AppError(401, 'UNAUTHENTICATED', 'Your session has ended. Log in again.');
      return toUser(user);
    },

    /** Used by the authenticate middleware. */
    findSession(token: string) {
      return findSessionByTokenHash(db, hashSessionToken(token));
    },
  };
}

export type AuthService = ReturnType<typeof createAuthService>;
