import { describe, expect, it } from 'vitest';
import { parseConfig } from '../src/config/env.js';

const BASE = {
  NODE_ENV: 'test',
  DATABASE_URL: 'pglite://memory',
  OTP_PEPPER: 'test-pepper-0123456789abcdef0123456789',
} as NodeJS.ProcessEnv;

describe('environment config', () => {
  it('uses safe development defaults', () => {
    const config = parseConfig({} as NodeJS.ProcessEnv);
    expect(config.nodeEnv).toBe('development');
    expect(config.port).toBe(4000);
    expect(config.host).toBe('127.0.0.1');
    expect(config.databaseUrl).toBe('pglite://memory');
    expect(config.otpChannel).toBe('test');
    expect(config.allowTestBiometric).toBe(true);
    expect(config.otpMaxAttempts).toBe(5);
  });

  it('rejects OTP_CHANNEL=test in production', () => {
    expect(() =>
      parseConfig({
        NODE_ENV: 'production',
        OTP_CHANNEL: 'test',
        OTP_PEPPER: 'a'.repeat(40),
        DATABASE_URL: 'postgres://user:pass@localhost:5432/db',
      } as NodeJS.ProcessEnv),
    ).toThrow(/OTP_CHANNEL must not be "test" in production/);
  });

  it('requires a long OTP_PEPPER in production', () => {
    expect(() =>
      parseConfig({
        NODE_ENV: 'production',
        OTP_CHANNEL: 'sms',
        OTP_PEPPER: 'short',
        DATABASE_URL: 'postgres://user:pass@localhost:5432/db',
      } as NodeJS.ProcessEnv),
    ).toThrow(/OTP_PEPPER/);
  });

  it('rejects wildcard CORS in production', () => {
    expect(() =>
      parseConfig({
        NODE_ENV: 'production',
        OTP_CHANNEL: 'sms',
        OTP_PEPPER: 'a'.repeat(40),
        CORS_ORIGINS: '*',
        DATABASE_URL: 'postgres://user:pass@localhost:5432/db',
      } as NodeJS.ProcessEnv),
    ).toThrow(/CORS_ORIGINS/);
  });

  it('rejects a short OTP_PEPPER in development', () => {
    expect(() => parseConfig({ ...BASE, OTP_PEPPER: 'too-short' } as NodeJS.ProcessEnv)).toThrow(/OTP_PEPPER/);
  });

  it('rejects the mock payments provider in production', () => {
    expect(() =>
      parseConfig({
        NODE_ENV: 'production',
        OTP_CHANNEL: 'sms',
        OTP_PEPPER: 'a'.repeat(40),
        DATABASE_URL: 'postgres://user:pass@localhost:5432/db',
      } as NodeJS.ProcessEnv),
    ).toThrow(/PAYMENTS_PROVIDER/);
  });

  it('parses a valid production config and turns off test biometrics', () => {
    const config = parseConfig({
      NODE_ENV: 'production',
      OTP_CHANNEL: 'sms',
      OTP_PEPPER: 'a'.repeat(40),
      PAYMENTS_PROVIDER: 'paga',
      CORS_ORIGINS: 'https://app.example.com, https://admin.example.com',
      DATABASE_URL: 'postgres://user:pass@localhost:5432/db',
    } as NodeJS.ProcessEnv);
    expect(config.otpChannel).toBe('sms');
    expect(config.paymentsProvider).toBe('paga');
    expect(config.corsOrigins).toEqual(['https://app.example.com', 'https://admin.example.com']);
    expect(config.allowTestBiometric).toBe(false);
  });
});
