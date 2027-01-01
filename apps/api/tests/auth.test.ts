import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.js';
import type { TestContext } from './helpers.js';
import { createTestContext, VALID_REGISTRATION } from './helpers.js';

let ctx: TestContext;

beforeEach(async () => {
  ctx = await createTestContext();
});

afterEach(async () => {
  await ctx.db.close();
});

async function registerAndVerify(context: TestContext = ctx) {
  const register = await request(context.app).post('/api/v1/auth/register').send(VALID_REGISTRATION);
  const verify = await request(context.app)
    .post('/api/v1/auth/verify-otp')
    .send({ registrationId: register.body.registrationId, otp: register.body.testOtp });
  return { register, verify };
}

describe('health', () => {
  it('reports API and database status', async () => {
    const res = await request(ctx.app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', db: 'ok' });
  });
});

describe('POST /api/v1/auth/register', () => {
  it('creates a pending registration and returns the test OTP outside production', async () => {
    const res = await request(ctx.app).post('/api/v1/auth/register').send(VALID_REGISTRATION);
    expect(res.status).toBe(201);
    expect(res.body.registrationId).toMatch(/^[0-9a-f-]{36}$/);
    expect(res.body.phone).toBe('+2348034518920');
    expect(res.body.channel).toBe('test');
    expect(res.body.testOtp).toMatch(/^\d{6}$/);
    expect(res.body.password).toBeUndefined();
    expect(res.body.transactionPin).toBeUndefined();
  });

  it('returns plain-English field errors for bad input', async () => {
    const res = await request(ctx.app).post('/api/v1/auth/register').send({});
    expect(res.status).toBe(422);
    expect(res.body.code).toBe('VALIDATION_ERROR');
    expect(res.body.message).toBe('Enter your full name.');
    expect(res.body.details.errors.length).toBeGreaterThanOrEqual(5);

    const badPin = await request(ctx.app)
      .post('/api/v1/auth/register')
      .send({ ...VALID_REGISTRATION, transactionPin: '12' });
    expect(badPin.status).toBe(422);
    expect(badPin.body.message).toBe('Transaction PIN must be 4 digits.');

    const badPhone = await request(ctx.app)
      .post('/api/v1/auth/register')
      .send({ ...VALID_REGISTRATION, phone: '12345' });
    expect(badPhone.status).toBe(422);
    expect(badPhone.body.message).toBe('Enter a valid Nigerian phone number.');

    const oneName = await request(ctx.app)
      .post('/api/v1/auth/register')
      .send({ ...VALID_REGISTRATION, fullName: 'Chinedu' });
    expect(oneName.status).toBe(422);
    expect(oneName.body.message).toBe('Enter your first and last name.');
  });

  it('rejects an email or phone that already has an account', async () => {
    const { verify } = await registerAndVerify();
    expect(verify.status).toBe(200);

    const sameEmail = await request(ctx.app)
      .post('/api/v1/auth/register')
      .send({ ...VALID_REGISTRATION, phone: '08099999999' });
    expect(sameEmail.status).toBe(409);
    expect(sameEmail.body.code).toBe('ACCOUNT_EXISTS');

    const samePhone = await request(ctx.app)
      .post('/api/v1/auth/register')
      .send({ ...VALID_REGISTRATION, email: 'other@unilag.edu.ng' });
    expect(samePhone.status).toBe(409);
    expect(samePhone.body.code).toBe('ACCOUNT_EXISTS');
  });

  it('stores secrets hashed, never in plain text', async () => {
    const register = await request(ctx.app).post('/api/v1/auth/register').send(VALID_REGISTRATION);
    const challenge = await ctx.db.query<{ password_hash: string; pin_hash: string; otp_hash: string }>(
      'SELECT password_hash, pin_hash, otp_hash FROM otp_challenges WHERE registration_id = $1',
      [register.body.registrationId],
    );
    const row = challenge.rows[0];
    expect(row?.password_hash.startsWith('scrypt$')).toBe(true);
    expect(row?.pin_hash.startsWith('scrypt$')).toBe(true);
    expect(row?.password_hash).not.toContain(VALID_REGISTRATION.password);
    expect(row?.pin_hash).not.toContain(VALID_REGISTRATION.transactionPin);
    expect(row?.otp_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(row?.otp_hash).not.toBe(register.body.testOtp);
  });

  it('rejects a body that is not valid JSON', async () => {
    const res = await request(ctx.app)
      .post('/api/v1/auth/register')
      .set('Content-Type', 'application/json')
      .send('{"fullName": ');
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });
});

describe('POST /api/v1/auth/verify-otp', () => {
  it('creates the user and session, then rejects OTP reuse', async () => {
    const register = await request(ctx.app).post('/api/v1/auth/register').send(VALID_REGISTRATION);
    const res = await request(ctx.app)
      .post('/api/v1/auth/verify-otp')
      .send({ registrationId: register.body.registrationId, otp: register.body.testOtp });

    expect(res.status).toBe(200);
    expect(typeof res.body.accessToken).toBe('string');
    expect(res.body.accessToken.length).toBeGreaterThanOrEqual(40);
    expect(new Date(res.body.expiresAt).getTime()).toBeGreaterThan(Date.now());
    expect(res.body.user).toMatchObject({
      fullName: 'Chinedu Okafor',
      email: 'chinedu.okafor@unilag.edu.ng',
      phone: '+2348034518920',
      kycStatus: 'unverified',
      kycTier: 0,
    });
    expect(res.body.user.accountNumber).toMatch(/^\d{10}$/);
    expect(res.body.user.password_hash).toBeUndefined();
    expect(res.body.user.pin_hash).toBeUndefined();

    const reuse = await request(ctx.app)
      .post('/api/v1/auth/verify-otp')
      .send({ registrationId: register.body.registrationId, otp: register.body.testOtp });
    expect(reuse.status).toBe(404);
    expect(reuse.body.code).toBe('REGISTRATION_NOT_FOUND');

    const users = await ctx.db.query<{ password_hash: string; pin_hash: string }>(
      'SELECT password_hash, pin_hash FROM users WHERE email = $1',
      [VALID_REGISTRATION.email],
    );
    expect(users.rows[0]?.password_hash.startsWith('scrypt$')).toBe(true);
    expect(users.rows[0]?.pin_hash.startsWith('scrypt$')).toBe(true);
  });

  it('rejects a wrong code', async () => {
    const register = await request(ctx.app).post('/api/v1/auth/register').send(VALID_REGISTRATION);
    const wrongOtp = register.body.testOtp === '000000' ? '111111' : '000000';
    const res = await request(ctx.app)
      .post('/api/v1/auth/verify-otp')
      .send({ registrationId: register.body.registrationId, otp: wrongOtp });
    expect(res.status).toBe(422);
    expect(res.body.code).toBe('INVALID_OTP');
    expect(res.body.message).toBe('The code is not correct. Check the code and try again.');
  });

  it('returns not found for unknown or malformed registration IDs', async () => {
    const unknown = await request(ctx.app)
      .post('/api/v1/auth/verify-otp')
      .send({ registrationId: '00000000-0000-4000-8000-000000000000', otp: '123456' });
    expect(unknown.status).toBe(404);
    expect(unknown.body.code).toBe('REGISTRATION_NOT_FOUND');

    const malformed = await request(ctx.app)
      .post('/api/v1/auth/verify-otp')
      .send({ registrationId: 'not-a-uuid', otp: '123456' });
    expect(malformed.status).toBe(404);
  });

  it('locks after five wrong codes until a new code is requested', async () => {
    const register = await request(ctx.app).post('/api/v1/auth/register').send(VALID_REGISTRATION);
    const wrongOtp = register.body.testOtp === '000000' ? '111111' : '000000';

    for (let i = 0; i < 5; i += 1) {
      const attempt = await request(ctx.app)
        .post('/api/v1/auth/verify-otp')
        .send({ registrationId: register.body.registrationId, otp: wrongOtp });
      expect(attempt.status).toBe(422);
    }
    const locked = await request(ctx.app)
      .post('/api/v1/auth/verify-otp')
      .send({ registrationId: register.body.registrationId, otp: register.body.testOtp });
    expect(locked.status).toBe(429);
    expect(locked.body.code).toBe('TOO_MANY_ATTEMPTS');

    const resend = await request(ctx.app)
      .post('/api/v1/auth/resend-otp')
      .send({ registrationId: register.body.registrationId });
    expect(resend.status).toBe(200);
    expect(resend.body.sent).toBe(true);
    expect(resend.body.testOtp).toMatch(/^\d{6}$/);

    const verified = await request(ctx.app)
      .post('/api/v1/auth/verify-otp')
      .send({ registrationId: register.body.registrationId, otp: resend.body.testOtp });
    expect(verified.status).toBe(200);
  });

  it('rejects an expired code but allows a resend', async () => {
    const register = await request(ctx.app).post('/api/v1/auth/register').send(VALID_REGISTRATION);
    await ctx.db.query(
      "UPDATE otp_challenges SET otp_expires_at = now() - interval '1 minute' WHERE registration_id = $1",
      [register.body.registrationId],
    );
    const expired = await request(ctx.app)
      .post('/api/v1/auth/verify-otp')
      .send({ registrationId: register.body.registrationId, otp: register.body.testOtp });
    expect(expired.status).toBe(410);
    expect(expired.body.code).toBe('OTP_EXPIRED');

    const resend = await request(ctx.app)
      .post('/api/v1/auth/resend-otp')
      .send({ registrationId: register.body.registrationId });
    expect(resend.status).toBe(200);
    const verified = await request(ctx.app)
      .post('/api/v1/auth/verify-otp')
      .send({ registrationId: register.body.registrationId, otp: resend.body.testOtp });
    expect(verified.status).toBe(200);
  });
});

describe('POST /api/v1/auth/login', () => {
  it('logs in with email or phone in common formats', async () => {
    await registerAndVerify();

    const byEmail = await request(ctx.app)
      .post('/api/v1/auth/login')
      .send({ identifier: VALID_REGISTRATION.email, password: VALID_REGISTRATION.password });
    expect(byEmail.status).toBe(200);
    expect(byEmail.body.user.email).toBe(VALID_REGISTRATION.email);

    for (const phone of ['08034518920', '+2348034518920', '2348034518920']) {
      const byPhone = await request(ctx.app)
        .post('/api/v1/auth/login')
        .send({ identifier: phone, password: VALID_REGISTRATION.password });
      expect(byPhone.status).toBe(200);
      expect(byPhone.body.user.phone).toBe('+2348034518920');
    }
  });

  it('uses one message for a wrong password and an unknown account', async () => {
    await registerAndVerify();
    const wrongPassword = await request(ctx.app)
      .post('/api/v1/auth/login')
      .send({ identifier: VALID_REGISTRATION.email, password: 'WrongPassword1!' });
    const unknownAccount = await request(ctx.app)
      .post('/api/v1/auth/login')
      .send({ identifier: 'nobody@unilag.edu.ng', password: 'WrongPassword1!' });

    expect(wrongPassword.status).toBe(401);
    expect(unknownAccount.status).toBe(401);
    expect(wrongPassword.body).toEqual({ message: 'Email or password is not correct.', code: 'INVALID_CREDENTIALS' });
    expect(unknownAccount.body).toEqual(wrongPassword.body);
  });
});

describe('session routes', () => {
  it('returns the current user for /auth/me with a valid token', async () => {
    const { verify } = await registerAndVerify();
    const token = verify.body.accessToken;

    const me = await request(ctx.app).get('/api/v1/auth/me').set('Authorization', `Bearer ${token}`);
    expect(me.status).toBe(200);
    expect(me.body.email).toBe(VALID_REGISTRATION.email);

    const noToken = await request(ctx.app).get('/api/v1/auth/me');
    expect(noToken.status).toBe(401);
    expect(noToken.body.code).toBe('UNAUTHENTICATED');

    const badToken = await request(ctx.app).get('/api/v1/auth/me').set('Authorization', 'Bearer not-a-real-token-aaaaaaaaaaaa');
    expect(badToken.status).toBe(401);
  });

  it('revokes the session on logout', async () => {
    const { verify } = await registerAndVerify();
    const token = verify.body.accessToken;

    const logout = await request(ctx.app).post('/api/v1/auth/logout').set('Authorization', `Bearer ${token}`);
    expect(logout.status).toBe(204);

    const me = await request(ctx.app).get('/api/v1/auth/me').set('Authorization', `Bearer ${token}`);
    expect(me.status).toBe(401);
    expect(me.body.code).toBe('UNAUTHENTICATED');
  });

  it('stores only a hash of the session token', async () => {
    const { verify } = await registerAndVerify();
    const sessions = await ctx.db.query<{ token_hash: string }>('SELECT token_hash FROM sessions');
    expect(sessions.rows[0]?.token_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(sessions.rows[0]?.token_hash).not.toBe(verify.body.accessToken);
  });

  it('unlocks with the right PIN and rejects a wrong PIN', async () => {
    const { verify } = await registerAndVerify();
    const token = verify.body.accessToken;

    const wrong = await request(ctx.app)
      .post('/api/v1/auth/unlock')
      .set('Authorization', `Bearer ${token}`)
      .send({ method: 'pin', pin: '9999' });
    expect(wrong.status).toBe(401);
    expect(wrong.body.code).toBe('INVALID_PIN');

    const right = await request(ctx.app)
      .post('/api/v1/auth/unlock')
      .set('Authorization', `Bearer ${token}`)
      .send({ method: 'pin', pin: '1234' });
    expect(right.status).toBe(200);
    expect(right.body).toEqual({ unlocked: true });

    const badPinFormat = await request(ctx.app)
      .post('/api/v1/auth/unlock')
      .set('Authorization', `Bearer ${token}`)
      .send({ method: 'pin', pin: '12' });
    expect(badPinFormat.status).toBe(422);
    expect(badPinFormat.body.code).toBe('VALIDATION_ERROR');
  });

  it('allows biometric_test only outside production', async () => {
    const { verify } = await registerAndVerify();
    const token = verify.body.accessToken;

    const simulated = await request(ctx.app)
      .post('/api/v1/auth/unlock')
      .set('Authorization', `Bearer ${token}`)
      .send({ method: 'biometric_test' });
    expect(simulated.status).toBe(200);
    expect(simulated.body).toEqual({ unlocked: true });

    const lockedApp = buildApp({ db: ctx.db, config: { ...ctx.config, allowTestBiometric: false } });
    const disabled = await request(lockedApp)
      .post('/api/v1/auth/unlock')
      .set('Authorization', `Bearer ${token}`)
      .send({ method: 'biometric_test' });
    expect(disabled.status).toBe(403);
    expect(disabled.body.code).toBe('BIOMETRIC_DISABLED');
  });
});

describe('API safety nets', () => {
  it('returns the agreed error shape for unknown endpoints', async () => {
    const res = await request(ctx.app).get('/api/v1/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ message: 'Endpoint not found.', code: 'NOT_FOUND' });
  });

  it('rate limits auth endpoints', async () => {
    const limited = await createTestContext({ AUTH_RATE_LIMIT_MAX: '2' });
    try {
      const attempt = () =>
        request(limited.app)
          .post('/api/v1/auth/login')
          .send({ identifier: 'nobody@unilag.edu.ng', password: 'WrongPass1!' });
      expect((await attempt()).status).toBe(401);
      expect((await attempt()).status).toBe(401);
      const third = await attempt();
      expect(third.status).toBe(429);
      expect(third.body.code).toBe('TOO_MANY_REQUESTS');
    } finally {
      await limited.db.close();
    }
  });
});
