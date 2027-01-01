import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';

/**
 * Environment configuration for the Campus Wallet API.
 * All values are validated at startup. The API does not start with bad config.
 */

const DEV_OTP_PEPPER = 'dev-only-otp-pepper-change-before-production';

const rawSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().min(1).default('127.0.0.1'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  DATABASE_URL: z.string().min(1).default('pglite://memory'),
  OTP_CHANNEL: z.enum(['test', 'sms']).default('test'),
  OTP_TTL_MINUTES: z.coerce.number().int().min(1).max(60).default(10),
  OTP_PEPPER: z.string().default(''),
  SESSION_TTL_HOURS: z.coerce.number().int().min(1).max(720).default(24),
  CORS_ORIGINS: z.string().default(''),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'silent']).default('info'),
  TRUST_PROXY: z.string().default('false'),
  AUTH_RATE_LIMIT_WINDOW_MINUTES: z.coerce.number().int().min(1).max(1440).default(15),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().min(1).max(100000).default(20),
  PAYMENTS_PROVIDER: z.enum(['mock', 'paga']).default('mock'),
});

export type LogLevel = z.infer<typeof rawSchema>['LOG_LEVEL'];

export interface AppConfig {
  nodeEnv: 'development' | 'test' | 'production';
  host: string;
  port: number;
  databaseUrl: string;
  otpChannel: 'test' | 'sms';
  otpTtlMinutes: number;
  otpPepper: string;
  /** Wrong OTP tries allowed before a new code is needed. */
  otpMaxAttempts: number;
  /** Times a code can be resent for one registration. */
  otpMaxResends: number;
  sessionTtlHours: number;
  corsOrigins: string[];
  /** The `biometric_test` unlock method is a development simulation only. */
  allowTestBiometric: boolean;
  logLevel: LogLevel;
  trustProxy: boolean | number | string;
  authRateLimitWindowMs: number;
  authRateLimitMax: number;
  /** `mock` means no real provider is called. `paga` is planned (see docs/architecture/paga-sandbox-plan.md). */
  paymentsProvider: 'mock' | 'paga';
}

/** Loads `.env` files for local development. Real environment values win. */
export function loadEnvFiles(): void {
  const candidates = [path.resolve(process.cwd(), '.env'), path.resolve(process.cwd(), '../../.env')];
  const load = (process as NodeJS.Process & { loadEnvFile?: (file: string) => void }).loadEnvFile;
  if (typeof load !== 'function') return;
  for (const file of candidates) {
    if (!fs.existsSync(file)) continue;
    try {
      load.call(process, file);
    } catch {
      // Ignore a malformed local .env file here. Config validation reports missing values.
    }
  }
}

function parseTrustProxy(value: string): boolean | number | string {
  const trimmed = value.trim();
  if (trimmed === '' || trimmed === 'false') return false;
  if (trimmed === 'true') return true;
  if (/^\d+$/.test(trimmed)) return Number(trimmed);
  return trimmed;
}

export function parseConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = rawSchema.safeParse(env);
  if (!parsed.success) {
    const detail = parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ');
    throw new Error(`Invalid environment configuration: ${detail}`);
  }
  const raw = parsed.data;

  if (raw.NODE_ENV === 'production') {
    if (raw.OTP_CHANNEL === 'test') {
      throw new Error('Invalid environment configuration: OTP_CHANNEL must not be "test" in production.');
    }
    if (raw.OTP_PEPPER.length < 32) {
      throw new Error('Invalid environment configuration: OTP_PEPPER must be at least 32 characters in production.');
    }
    if (raw.CORS_ORIGINS.trim() === '*') {
      throw new Error('Invalid environment configuration: CORS_ORIGINS must list explicit origins in production.');
    }
    if (raw.PAYMENTS_PROVIDER !== 'paga') {
      throw new Error('Invalid environment configuration: PAYMENTS_PROVIDER must be "paga" in production.');
    }
  }
  if (raw.OTP_PEPPER.length > 0 && raw.OTP_PEPPER.length < 32) {
    throw new Error('Invalid environment configuration: OTP_PEPPER must be at least 32 characters.');
  }

  const corsOrigins = raw.CORS_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);

  return {
    nodeEnv: raw.NODE_ENV,
    host: raw.HOST,
    port: raw.PORT,
    databaseUrl: raw.DATABASE_URL,
    otpChannel: raw.OTP_CHANNEL,
    otpTtlMinutes: raw.OTP_TTL_MINUTES,
    otpPepper: raw.OTP_PEPPER.length > 0 ? raw.OTP_PEPPER : DEV_OTP_PEPPER,
    otpMaxAttempts: 5,
    otpMaxResends: 5,
    sessionTtlHours: raw.SESSION_TTL_HOURS,
    corsOrigins,
    allowTestBiometric: raw.NODE_ENV !== 'production',
    logLevel: raw.LOG_LEVEL,
    trustProxy: parseTrustProxy(raw.TRUST_PROXY),
    authRateLimitWindowMs: raw.AUTH_RATE_LIMIT_WINDOW_MINUTES * 60_000,
    authRateLimitMax: raw.AUTH_RATE_LIMIT_MAX,
    paymentsProvider: raw.PAYMENTS_PROVIDER,
  };
}

export function loadConfig(): AppConfig {
  loadEnvFiles();
  return parseConfig(process.env);
}
