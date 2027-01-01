import type { Express } from 'express';
import request from 'supertest';
import { expect } from 'vitest';
import { buildApp } from '../src/app.js';
import { parseConfig, type AppConfig } from '../src/config/env.js';
import { createDb, type Db } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';

export interface TestContext {
  app: Express;
  db: Db;
  config: AppConfig;
}

export const TEST_OTP_PEPPER = 'test-pepper-0123456789abcdef0123456789';

export const VALID_REGISTRATION = {
  fullName: 'Chinedu Okafor',
  email: 'chinedu.okafor@unilag.edu.ng',
  phone: '08034518920',
  password: 'Test1234!',
  transactionPin: '1234',
};

export const SECOND_REGISTRATION = {
  fullName: 'Ngozi Eze',
  email: 'ngozi.eze@unilag.edu.ng',
  phone: '08055551234',
  password: 'Test1234!',
  transactionPin: '4321',
};

export async function createTestContext(envOverrides: Record<string, string> = {}): Promise<TestContext> {
  const config = parseConfig({
    NODE_ENV: 'test',
    DATABASE_URL: 'pglite://memory',
    OTP_PEPPER: TEST_OTP_PEPPER,
    AUTH_RATE_LIMIT_MAX: '1000',
    ...envOverrides,
  } as NodeJS.ProcessEnv);
  const db = await createDb(config.databaseUrl);
  await migrate(db);
  const app = buildApp({ db, config });
  return { app, db, config };
}

export interface TestUser {
  token: string;
  user: Record<string, unknown> & { id: string; fullName: string; accountNumber: string };
  password: string;
  pin: string;
  email: string;
  phone: string;
}

/** Registers and verifies a user, returning a working access token. */
export async function createUser(
  ctx: TestContext,
  registration: typeof VALID_REGISTRATION = VALID_REGISTRATION,
): Promise<TestUser> {
  const register = await request(ctx.app).post('/api/v1/auth/register').send(registration);
  expect(register.status).toBe(201);
  const verify = await request(ctx.app)
    .post('/api/v1/auth/verify-otp')
    .send({ registrationId: register.body.registrationId, otp: register.body.testOtp });
  expect(verify.status).toBe(200);
  return {
    token: verify.body.accessToken as string,
    user: verify.body.user,
    password: registration.password,
    pin: registration.transactionPin,
    email: registration.email,
    phone: registration.phone,
  };
}

export function auth(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}

/** Test deposit into the Main Wallet (test endpoint). */
export async function deposit(ctx: TestContext, token: string, amountKobo: number): Promise<void> {
  const res = await request(ctx.app)
    .post('/api/v1/wallet/deposits/test')
    .set(auth(token))
    .send({ amountKobo });
  expect(res.status).toBe(200);
}

export async function getWallet(ctx: TestContext, token: string) {
  const res = await request(ctx.app).get('/api/v1/wallet').set(auth(token));
  expect(res.status).toBe(200);
  return res.body as { mainKobo: number; vaultKobo: number; accountName: string; currency: string };
}

/** Checks double-entry integrity across the ledger. */
export async function assertLedgerBalanced(db: Db): Promise<void> {
  const totals = await db.query<{ debits: string; credits: string }>(
    `SELECT COALESCE(SUM(CASE WHEN direction = 'debit' THEN amount_kobo ELSE 0 END), 0)::bigint AS debits,
            COALESCE(SUM(CASE WHEN direction = 'credit' THEN amount_kobo ELSE 0 END), 0)::bigint AS credits
     FROM ledger_entries`,
  );
  expect(Number(totals.rows[0]?.debits)).toBe(Number(totals.rows[0]?.credits));

  const journals = await db.query<{ type: string; status: string; debits: string; credits: string; count: string }>(
    `SELECT t.type, t.status,
            COALESCE(SUM(CASE WHEN e.direction = 'debit' THEN e.amount_kobo ELSE 0 END), 0)::bigint AS debits,
            COALESCE(SUM(CASE WHEN e.direction = 'credit' THEN e.amount_kobo ELSE 0 END), 0)::bigint AS credits,
            COUNT(e.id) AS count
     FROM ledger_transactions t
     LEFT JOIN ledger_entries e ON e.transaction_id = t.id
     GROUP BY t.id, t.type, t.status`,
  );
  for (const journal of journals.rows) {
    expect(Number(journal.debits), `${journal.type} journal debits should equal credits`).toBe(Number(journal.credits));
    if (journal.status === 'completed') {
      expect(Number(journal.count), `${journal.type} completed journal needs entries`).toBeGreaterThanOrEqual(2);
      expect(Number(journal.debits), `${journal.type} completed journal must move money`).toBeGreaterThan(0);
    } else {
      expect(Number(journal.count), `${journal.type} ${journal.status} journal must not post entries`).toBe(0);
    }
  }
}
