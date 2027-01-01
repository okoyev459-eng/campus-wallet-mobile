import type { Express } from 'express';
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
