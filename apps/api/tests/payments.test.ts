import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  assertLedgerBalanced,
  auth,
  createTestContext,
  createUser,
  deposit,
  getWallet,
  type TestContext,
  type TestUser,
} from './helpers.js';

let ctx: TestContext;
let user: TestUser;

beforeEach(async () => {
  ctx = await createTestContext();
  user = await createUser(ctx);
  await deposit(ctx, user.token, 2_000_000);
});

afterEach(async () => {
  await ctx.db.close();
});

describe('bill catalogues', () => {
  it('returns networks, bundles, discos, TV and internet providers', async () => {
    const res = await request(ctx.app).get('/api/v1/billers').set(auth(user.token));
    expect(res.status).toBe(200);
    expect(res.body.networks.map((n: { id: string }) => n.id)).toEqual(['MTN', 'AIRTEL', 'GLO', '9MOBILE']);
    expect(res.body.dataBundles.length).toBeGreaterThan(0);
    expect(res.body.discos.length).toBe(6);
    expect(res.body.tvProviders.length).toBe(3);
    expect(res.body.internetProviders.length).toBe(3);

    const anonymous = await request(ctx.app).get('/api/v1/billers');
    expect(anonymous.status).toBe(401);
  });
});

describe('airtime and data', () => {
  it('buys airtime, debits the main wallet and is idempotent with a header key', async () => {
    const body = { network: 'MTN', phone: '08034518920', amountKobo: 50_000, pin: '1234' };
    const res = await request(ctx.app)
      .post('/api/v1/payments/airtime')
      .set(auth(user.token))
      .set('Idempotency-Key', 'airtime-key-0001')
      .send(body);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      type: 'airtime',
      direction: 'out',
      status: 'completed',
      title: 'Airtime · MTN',
      amountKobo: 50_000,
      wallet: 'main',
      counterpartyName: '08034518920',
    });
    expect(res.body.details).toContainEqual({ label: 'Network', value: 'MTN' });
    expect(res.body.details).toContainEqual({ label: 'Phone number', value: '08034518920' });

    const again = await request(ctx.app)
      .post('/api/v1/payments/airtime')
      .set(auth(user.token))
      .set('Idempotency-Key', 'airtime-key-0001')
      .send(body);
    expect(again.body.id).toBe(res.body.id);
    expect((await getWallet(ctx, user.token)).mainKobo).toBe(1_950_000);

    await assertLedgerBalanced(ctx.db);
  });

  it('rejects bad airtime input', async () => {
    const badNetwork = await request(ctx.app)
      .post('/api/v1/payments/airtime')
      .set(auth(user.token))
      .send({ network: 'AIRTEL', phone: '12345', amountKobo: 50_000, pin: '1234' });
    expect(badNetwork.status).toBe(422);
    expect(badNetwork.body.message).toBe('Enter a valid Nigerian phone number.');

    const tooSmall = await request(ctx.app)
      .post('/api/v1/payments/airtime')
      .set(auth(user.token))
      .send({ network: 'MTN', phone: '08034518920', amountKobo: 4_000, pin: '1234' });
    expect(tooSmall.status).toBe(422);
    expect(tooSmall.body.message).toBe('Minimum airtime is ₦50.');

    const wrongPin = await request(ctx.app)
      .post('/api/v1/payments/airtime')
      .set(auth(user.token))
      .send({ network: 'MTN', phone: '08034518920', amountKobo: 50_000, pin: '0000' });
    expect(wrongPin.status).toBe(401);
    expect(wrongPin.body.code).toBe('INVALID_PIN');
  });

  it('buys a data bundle using the bundle price and rejects a bundle for another network', async () => {
    const res = await request(ctx.app)
      .post('/api/v1/payments/data')
      .set(auth(user.token))
      .send({ network: 'MTN', phone: '08034518920', bundleId: 'mtn-1gb-7d', pin: '1234' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      type: 'data',
      title: 'Data · MTN 1GB',
      amountKobo: 50_000,
      wallet: 'main',
    });

    const mismatch = await request(ctx.app)
      .post('/api/v1/payments/data')
      .set(auth(user.token))
      .send({ network: 'AIRTEL', phone: '08034518920', bundleId: 'mtn-1gb-7d', pin: '1234' });
    expect(mismatch.status).toBe(422);
    expect(mismatch.body.message).toBe('Select a data bundle for this network.');
  });
});

describe('electricity, TV and internet', () => {
  it('validates a meter and pays electricity', async () => {
    const valid = await request(ctx.app)
      .post('/api/v1/bills/electricity/validate')
      .set(auth(user.token))
      .send({ discoId: 'IKEDC', meterNumber: '12345678901', meterType: 'PREPAID' });
    expect(valid.status).toBe(200);
    expect(valid.body).toMatchObject({ discoId: 'IKEDC', meterNumber: '12345678901' });
    expect(valid.body.customerName).toMatch(/\(TEST\)$/);

    const notFound = await request(ctx.app)
      .post('/api/v1/bills/electricity/validate')
      .set(auth(user.token))
      .send({ discoId: 'IKEDC', meterNumber: '12345670000', meterType: 'PREPAID' });
    expect(notFound.status).toBe(422);
    expect(notFound.body.code).toBe('METER_NOT_FOUND');

    const badDisco = await request(ctx.app)
      .post('/api/v1/bills/electricity/validate')
      .set(auth(user.token))
      .send({ discoId: 'NOPE', meterNumber: '12345678901', meterType: 'PREPAID' });
    expect(badDisco.status).toBe(422);
    expect(badDisco.body.message).toBe('Select your electricity provider.');

    const paid = await request(ctx.app)
      .post('/api/v1/payments/electricity')
      .set(auth(user.token))
      .send({ discoId: 'IKEDC', meterNumber: '12345678901', meterType: 'PREPAID', amountKobo: 100_000, pin: '1234' });
    expect(paid.status).toBe(200);
    expect(paid.body).toMatchObject({
      type: 'electricity',
      title: 'Electricity · Ikeja Electric',
      amountKobo: 100_000,
      wallet: 'main',
    });
    expect(paid.body.details).toContainEqual({ label: 'Meter number', value: '12345678901' });
    expect(paid.body.details).toContainEqual({ label: 'Meter type', value: 'Prepaid' });

    const tooSmall = await request(ctx.app)
      .post('/api/v1/payments/electricity')
      .set(auth(user.token))
      .send({ discoId: 'IKEDC', meterNumber: '12345678901', meterType: 'PREPAID', amountKobo: 5_000, pin: '1234' });
    expect(tooSmall.status).toBe(422);
    expect(tooSmall.body.message).toBe('The amount is too small.');
  });

  it('validates a TV smart card and pays a plan price', async () => {
    const valid = await request(ctx.app)
      .post('/api/v1/bills/tv/validate')
      .set(auth(user.token))
      .send({ providerId: 'DSTV', smartCardNumber: '1234567890' });
    expect(valid.status).toBe(200);
    expect(valid.body.reference).toBe('DStv · 1234567890');

    const notFound = await request(ctx.app)
      .post('/api/v1/bills/tv/validate')
      .set(auth(user.token))
      .send({ providerId: 'DSTV', smartCardNumber: '1234560000' });
    expect(notFound.status).toBe(422);
    expect(notFound.body.code).toBe('CUSTOMER_NOT_FOUND');

    const paid = await request(ctx.app)
      .post('/api/v1/payments/tv')
      .set(auth(user.token))
      .send({ providerId: 'DSTV', smartCardNumber: '1234567890', planId: 'dstv-padi', pin: '1234' });
    expect(paid.status).toBe(200);
    expect(paid.body).toMatchObject({
      type: 'tv',
      title: 'DStv · DStv Padi',
      amountKobo: 440_000,
      wallet: 'main',
    });

    const badPlan = await request(ctx.app)
      .post('/api/v1/payments/tv')
      .set(auth(user.token))
      .send({ providerId: 'DSTV', smartCardNumber: '1234567890', planId: 'gotv-jinja', pin: '1234' });
    expect(badPlan.status).toBe(422);
    expect(badPlan.body.message).toBe('Select a subscription plan.');
  });

  it('validates an internet customer ID and pays a plan price', async () => {
    const valid = await request(ctx.app)
      .post('/api/v1/bills/internet/validate')
      .set(auth(user.token))
      .send({ providerId: 'SPECTRANET', customerId: 'abc123' });
    expect(valid.status).toBe(200);
    expect(valid.body.reference).toBe('Spectranet · ABC123');

    const notFound = await request(ctx.app)
      .post('/api/v1/bills/internet/validate')
      .set(auth(user.token))
      .send({ providerId: 'SPECTRANET', customerId: 'ABC0000' });
    expect(notFound.status).toBe(422);
    expect(notFound.body.code).toBe('CUSTOMER_NOT_FOUND');

    const paid = await request(ctx.app)
      .post('/api/v1/payments/internet')
      .set(auth(user.token))
      .send({ providerId: 'SMILE', customerId: 'abc123', planId: 'sm-10gb', pin: '1234' });
    expect(paid.status).toBe(200);
    expect(paid.body).toMatchObject({
      type: 'internet',
      title: 'Smile · 10GB',
      amountKobo: 500_000,
      wallet: 'main',
    });
    expect(paid.body.details).toContainEqual({ label: 'Customer ID', value: 'ABC123' });
  });

  it('rejects a payment when the wallet balance is too low', async () => {
    const poor = await createUser(ctx, {
      fullName: 'Tunde Ade',
      email: 'tunde.ade@unilag.edu.ng',
      phone: '08066661234',
      password: 'Test1234!',
      transactionPin: '1234',
    });
    const res = await request(ctx.app)
      .post('/api/v1/payments/airtime')
      .set(auth(poor.token))
      .send({ network: 'MTN', phone: '08034518920', amountKobo: 50_000, pin: '1234' });
    expect(res.status).toBe(422);
    expect(res.body.code).toBe('INSUFFICIENT_FUNDS');
    expect(res.body.message).toBe('Insufficient wallet balance.');
    expect((await getWallet(ctx, poor.token)).mainKobo).toBe(0);
    await assertLedgerBalanced(ctx.db);
  });
});
