import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  assertLedgerBalanced,
  auth,
  createTestContext,
  createUser,
  deposit,
  getWallet,
  SECOND_REGISTRATION,
  type TestContext,
  type TestUser,
} from './helpers.js';

let ctx: TestContext;
let user: TestUser;

beforeEach(async () => {
  ctx = await createTestContext();
  user = await createUser(ctx);
  await deposit(ctx, user.token, 1_000_000);
});

afterEach(async () => {
  await ctx.db.close();
});

describe('campus collections', () => {
  it('lists the seeded collections sorted by due date', async () => {
    const res = await request(ctx.app).get('/api/v1/collections').set(auth(user.token));
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(5);
    expect(res.body[0]).toMatchObject({ id: 'col_library_levy', status: 'unpaid', simulated: true });
    const dueDates = res.body.map((collection: { dueDate: string }) => new Date(collection.dueDate).getTime());
    expect(dueDates).toEqual([...dueDates].sort((a: number, b: number) => a - b));

    const one = await request(ctx.app).get('/api/v1/collections/col_faculty_dues').set(auth(user.token));
    expect(one.status).toBe(200);
    expect(one.body).toMatchObject({
      id: 'col_faculty_dues',
      amountKobo: 250_000,
      session: '2026/2027',
      status: 'unpaid',
    });

    const missing = await request(ctx.app).get('/api/v1/collections/nope').set(auth(user.token));
    expect(missing.status).toBe(404);
    expect(missing.body.code).toBe('NOT_FOUND');
  });

  it('pays a collection once and blocks a second payment', async () => {
    const paid = await request(ctx.app)
      .post('/api/v1/collections/col_faculty_dues/payments')
      .set(auth(user.token))
      .send({ pin: '1234' });
    expect(paid.status).toBe(200);
    expect(paid.body).toMatchObject({
      type: 'collection',
      direction: 'out',
      status: 'completed',
      statusNote: 'Paid',
      title: 'Faculty of Science Dues 2026/27',
      amountKobo: 250_000,
      wallet: 'main',
      counterpartyName: 'University of Lagos',
    });
    expect((await getWallet(ctx, user.token)).mainKobo).toBe(750_000);

    const collection = await request(ctx.app).get('/api/v1/collections/col_faculty_dues').set(auth(user.token));
    expect(collection.body.status).toBe('paid');
    expect(typeof collection.body.paidAt).toBe('string');

    const again = await request(ctx.app)
      .post('/api/v1/collections/col_faculty_dues/payments')
      .set(auth(user.token))
      .send({ pin: '1234' });
    expect(again.status).toBe(409);
    expect(again.body.code).toBe('ALREADY_PAID');
    expect((await getWallet(ctx, user.token)).mainKobo).toBe(750_000);

    // Another student still sees the collection as unpaid.
    const other = await createUser(ctx, SECOND_REGISTRATION);
    const otherView = await request(ctx.app).get('/api/v1/collections/col_faculty_dues').set(auth(other.token));
    expect(otherView.body.status).toBe('unpaid');

    await assertLedgerBalanced(ctx.db);
  });

  it('rejects a wrong PIN, unknown collection and low balance', async () => {
    const wrongPin = await request(ctx.app)
      .post('/api/v1/collections/col_faculty_dues/payments')
      .set(auth(user.token))
      .send({ pin: '9999' });
    expect(wrongPin.status).toBe(401);
    expect(wrongPin.body.code).toBe('INVALID_PIN');

    const missing = await request(ctx.app)
      .post('/api/v1/collections/nope/payments')
      .set(auth(user.token))
      .send({ pin: '1234' });
    expect(missing.status).toBe(404);
    expect(missing.body.code).toBe('NOT_FOUND');

    const poor = await createUser(ctx, SECOND_REGISTRATION);
    const low = await request(ctx.app)
      .post('/api/v1/collections/col_faculty_dues/payments')
      .set(auth(poor.token))
      .send({ pin: '4321' });
    expect(low.status).toBe(422);
    expect(low.body.code).toBe('INSUFFICIENT_FUNDS');
  });
});
