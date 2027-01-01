import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  auth,
  createTestContext,
  createUser,
  deposit,
  SECOND_REGISTRATION,
  type TestContext,
  type TestUser,
} from './helpers.js';

let ctx: TestContext;
let user: TestUser;

beforeEach(async () => {
  ctx = await createTestContext();
  user = await createUser(ctx);
});

afterEach(async () => {
  await ctx.db.close();
});

describe('notifications', () => {
  it('lists notifications and marks them read', async () => {
    await deposit(ctx, user.token, 100_000);
    const list = await request(ctx.app).get('/api/v1/notifications').set(auth(user.token));
    expect(list.status).toBe(200);
    expect(list.body.length).toBe(1);
    expect(list.body[0]).toMatchObject({ title: 'Test deposit added', read: false, kind: 'transaction' });
    const id = list.body[0].id as string;

    const read = await request(ctx.app).post(`/api/v1/notifications/${id}/read`).set(auth(user.token));
    expect(read.status).toBe(204);
    const afterRead = await request(ctx.app).get('/api/v1/notifications').set(auth(user.token));
    expect(afterRead.body[0].read).toBe(true);

    await deposit(ctx, user.token, 100_000);
    const readAll = await request(ctx.app).post('/api/v1/notifications/read-all').set(auth(user.token));
    expect(readAll.status).toBe(204);
    const all = await request(ctx.app).get('/api/v1/notifications').set(auth(user.token));
    expect(all.body.every((item: { read: boolean }) => item.read)).toBe(true);
  });

  it('does not show another student notifications', async () => {
    await deposit(ctx, user.token, 100_000);
    const other = await createUser(ctx, SECOND_REGISTRATION);
    const list = await request(ctx.app).get('/api/v1/notifications').set(auth(other.token));
    expect(list.body).toHaveLength(0);
  });
});

describe('settings', () => {
  it('returns defaults and updates a partial patch', async () => {
    const defaults = await request(ctx.app).get('/api/v1/me/settings').set(auth(user.token));
    expect(defaults.status).toBe(200);
    expect(defaults.body).toEqual({
      biometricLogin: true,
      biometricTransfers: true,
      notifyTransactions: true,
      notifyDues: true,
      notifyReminders: false,
    });

    const updated = await request(ctx.app)
      .patch('/api/v1/me/settings')
      .set(auth(user.token))
      .send({ notifyReminders: true, biometricLogin: false });
    expect(updated.status).toBe(200);
    expect(updated.body).toEqual({
      biometricLogin: false,
      biometricTransfers: true,
      notifyTransactions: true,
      notifyDues: true,
      notifyReminders: true,
    });

    const saved = await request(ctx.app).get('/api/v1/me/settings').set(auth(user.token));
    expect(saved.body).toEqual(updated.body);

    const bad = await request(ctx.app).patch('/api/v1/me/settings').set(auth(user.token)).send({ notifyReminders: 'yes' });
    expect(bad.status).toBe(422);
    expect(bad.body.code).toBe('VALIDATION_ERROR');
  });

  it('uses the biometric transfer switch', async () => {
    await deposit(ctx, user.token, 500_000);
    await request(ctx.app).patch('/api/v1/me/settings').set(auth(user.token)).send({ biometricTransfers: false });

    const blocked = await request(ctx.app)
      .post('/api/v1/transfers')
      .set(auth(user.token))
      .send({
        bankCode: '058',
        accountNumber: '0123456789',
        amountKobo: 100_000,
        authMethod: 'biometric_test',
        idempotencyKey: 'bio-transfer-key-1',
      });
    expect(blocked.status).toBe(403);
    expect(blocked.body.code).toBe('BIOMETRIC_DISABLED');

    await request(ctx.app).patch('/api/v1/me/settings').set(auth(user.token)).send({ biometricTransfers: true });
    const allowed = await request(ctx.app)
      .post('/api/v1/transfers')
      .set(auth(user.token))
      .send({
        bankCode: '058',
        accountNumber: '0123456789',
        amountKobo: 100_000,
        authMethod: 'biometric_test',
        idempotencyKey: 'bio-transfer-key-2',
      });
    expect(allowed.status).toBe(200);
  });
});

describe('devices', () => {
  it('lists sessions, protects the current device and revokes another one', async () => {
    const login = await request(ctx.app)
      .post('/api/v1/auth/login')
      .set('User-Agent', 'CampusWallet-Test-Second-Device')
      .send({ identifier: user.email, password: user.password });
    expect(login.status).toBe(200);
    const secondToken = login.body.accessToken as string;

    const devices = await request(ctx.app).get('/api/v1/me/devices').set(auth(user.token));
    expect(devices.status).toBe(200);
    expect(devices.body).toHaveLength(2);
    const current = devices.body.find((device: { current: boolean }) => device.current);
    const other = devices.body.find((device: { current: boolean }) => !device.current);
    expect(current.name).toBe('This device');
    expect(other.name).toBe('CampusWallet-Test-Second-Device');

    const removeCurrent = await request(ctx.app).delete(`/api/v1/me/devices/${current.id}`).set(auth(user.token));
    expect(removeCurrent.status).toBe(422);
    expect(removeCurrent.body.code).toBe('CURRENT_DEVICE');

    const removeOther = await request(ctx.app).delete(`/api/v1/me/devices/${other.id}`).set(auth(user.token));
    expect(removeOther.status).toBe(204);

    const removedMe = await request(ctx.app).get('/api/v1/auth/me').set(auth(secondToken));
    expect(removedMe.status).toBe(401);

    const remaining = await request(ctx.app).get('/api/v1/me/devices').set(auth(user.token));
    expect(remaining.body).toHaveLength(1);
    expect(remaining.body[0].current).toBe(true);

    const missing = await request(ctx.app).delete('/api/v1/me/devices/00000000-0000-4000-8000-000000000000').set(auth(user.token));
    expect(missing.status).toBe(404);
  });
});

describe('change PIN and password', () => {
  it('changes the PIN and the new PIN is required afterwards', async () => {
    await deposit(ctx, user.token, 500_000);

    const wrongCurrent = await request(ctx.app)
      .post('/api/v1/me/change-pin')
      .set(auth(user.token))
      .send({ currentPin: '9999', newPin: '5678' });
    expect(wrongCurrent.status).toBe(401);
    expect(wrongCurrent.body.code).toBe('INVALID_PIN');

    const same = await request(ctx.app)
      .post('/api/v1/me/change-pin')
      .set(auth(user.token))
      .send({ currentPin: '1234', newPin: '1234' });
    expect(same.status).toBe(422);
    expect(same.body.message).toBe('New PIN must be different from the current PIN.');

    const changed = await request(ctx.app)
      .post('/api/v1/me/change-pin')
      .set(auth(user.token))
      .send({ currentPin: '1234', newPin: '5678' });
    expect(changed.status).toBe(204);

    const oldPin = await request(ctx.app)
      .post('/api/v1/wallet/vault-moves')
      .set(auth(user.token))
      .send({ amountKobo: 100_000, pin: '1234' });
    expect(oldPin.status).toBe(401);

    const newPin = await request(ctx.app)
      .post('/api/v1/wallet/vault-moves')
      .set(auth(user.token))
      .send({ amountKobo: 100_000, pin: '5678' });
    expect(newPin.status).toBe(200);

    const security = await request(ctx.app).get('/api/v1/notifications').set(auth(user.token));
    expect(security.body.some((item: { title: string; kind: string }) => item.title === 'Transaction PIN changed' && item.kind === 'security')).toBe(true);
  });

  it('changes the password and the new password is required for login', async () => {
    const wrongCurrent = await request(ctx.app)
      .post('/api/v1/me/change-password')
      .set(auth(user.token))
      .send({ currentPassword: 'Wrong1234!', newPassword: 'NewPass1234!' });
    expect(wrongCurrent.status).toBe(401);
    expect(wrongCurrent.body.code).toBe('INVALID_PASSWORD');

    const tooShort = await request(ctx.app)
      .post('/api/v1/me/change-password')
      .set(auth(user.token))
      .send({ currentPassword: user.password, newPassword: 'short' });
    expect(tooShort.status).toBe(422);
    expect(tooShort.body.message).toBe('New password must be at least 8 characters.');

    const changed = await request(ctx.app)
      .post('/api/v1/me/change-password')
      .set(auth(user.token))
      .send({ currentPassword: user.password, newPassword: 'NewPass1234!' });
    expect(changed.status).toBe(204);

    const oldLogin = await request(ctx.app)
      .post('/api/v1/auth/login')
      .send({ identifier: user.email, password: user.password });
    expect(oldLogin.status).toBe(401);

    const newLogin = await request(ctx.app)
      .post('/api/v1/auth/login')
      .send({ identifier: user.email, password: 'NewPass1234!' });
    expect(newLogin.status).toBe(200);
  });
});

describe('KYC submission', () => {
  it('verifies a valid NIN, returns pending or failed for the test rules and updates the student', async () => {
    const verified = await request(ctx.app)
      .post('/api/v1/kyc/submissions')
      .set(auth(user.token))
      .send({ nin: '70482910384', livenessCheck: true });
    expect(verified.status).toBe(200);
    expect(verified.body.status).toBe('success');
    expect(verified.body.user).toMatchObject({ kycStatus: 'verified', kycTier: 2 });

    const pending = await request(ctx.app)
      .post('/api/v1/kyc/submissions')
      .set(auth(user.token))
      .send({ nin: '70482910300', livenessCheck: true });
    expect(pending.body.status).toBe('pending');
    expect(pending.body.user).toMatchObject({ kycStatus: 'pending', kycTier: 1 });

    const failed = await request(ctx.app)
      .post('/api/v1/kyc/submissions')
      .set(auth(user.token))
      .send({ nin: '00002910384', livenessCheck: true });
    expect(failed.body.status).toBe('failed');
    expect(failed.body.user).toMatchObject({ kycStatus: 'failed', kycTier: 0 });

    const me = await request(ctx.app).get('/api/v1/auth/me').set(auth(user.token));
    expect(me.body).toMatchObject({ kycStatus: 'failed', kycTier: 0 });

    const noLiveness = await request(ctx.app)
      .post('/api/v1/kyc/submissions')
      .set(auth(user.token))
      .send({ nin: '70482910384', livenessCheck: false });
    expect(noLiveness.status).toBe(422);
    expect(noLiveness.body.code).toBe('LIVENESS_REQUIRED');

    const badNin = await request(ctx.app)
      .post('/api/v1/kyc/submissions')
      .set(auth(user.token))
      .send({ nin: '123', livenessCheck: true });
    expect(badNin.status).toBe(422);
    expect(badNin.body.message).toBe('Enter your 11-digit NIN.');

    // The NIN itself must not be stored anywhere in the users table.
    const row = await ctx.db.query<Record<string, unknown>>('SELECT * FROM users WHERE id = $1', [user.user.id]);
    expect(JSON.stringify(row.rows[0])).not.toContain('70482910384');
  });
});
