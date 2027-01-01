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
let sender: TestUser;
let receiver: TestUser;

beforeEach(async () => {
  ctx = await createTestContext();
  sender = await createUser(ctx);
  receiver = await createUser(ctx, SECOND_REGISTRATION);
  await deposit(ctx, sender.token, 500_000);
  const move = await request(ctx.app)
    .post('/api/v1/wallet/vault-moves')
    .set(auth(sender.token))
    .send({ amountKobo: 200_000, pin: '1234' });
  expect(move.status).toBe(200);
});

afterEach(async () => {
  await ctx.db.close();
});

async function createVoucher(token: string, amountKobo: number, note?: string) {
  return request(ctx.app)
    .post('/api/v1/qr/vouchers')
    .set(auth(token))
    .send({ amountKobo, note, pin: '1234' });
}

describe('offline QR vouchers', () => {
  it('reserves vault money, lets another student receive it, and blocks reuse', async () => {
    const created = await createVoucher(sender.token, 50_000, 'Hostel upkeep');
    expect(created.status).toBe(200);
    expect(created.body).toMatchObject({
      amountKobo: 50_000,
      note: 'Hostel upkeep',
      status: 'active',
      wallet: 'vault',
      simulated: true,
    });
    expect(created.body.code).toMatch(/^QR-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    expect(created.body.payload).toContain(created.body.code);

    // Balance is unchanged until the code is scanned, but the money is reserved.
    expect((await getWallet(ctx, sender.token)).vaultKobo).toBe(200_000);
    const blocked = await createVoucher(sender.token, 160_000);
    expect(blocked.status).toBe(422);
    expect(blocked.body.code).toBe('INSUFFICIENT_VAULT');

    const own = await request(ctx.app)
      .post('/api/v1/qr/resolve')
      .set(auth(sender.token))
      .send({ code: created.body.code });
    expect(own.status).toBe(422);
    expect(own.body.code).toBe('OWN_QR_CODE');

    const preview = await request(ctx.app)
      .post('/api/v1/qr/resolve')
      .set(auth(receiver.token))
      .send({ code: created.body.code.toLowerCase() });
    expect(preview.status).toBe(200);
    expect(preview.body).toMatchObject({
      code: created.body.code,
      amountKobo: 50_000,
      senderName: 'Chinedu Okafor',
      note: 'Hostel upkeep',
    });

    const received = await request(ctx.app)
      .post('/api/v1/qr/receive')
      .set(auth(receiver.token))
      .send({ code: created.body.code });
    expect(received.status).toBe(200);
    expect(received.body).toMatchObject({
      type: 'qr_receive',
      direction: 'in',
      wallet: 'vault',
      status: 'completed',
      statusNote: 'Added to Offline Vault',
      amountKobo: 50_000,
      counterpartyName: 'Chinedu Okafor',
    });

    expect((await getWallet(ctx, receiver.token)).vaultKobo).toBe(50_000);
    expect((await getWallet(ctx, sender.token)).vaultKobo).toBe(150_000);

    const senderVouchers = await request(ctx.app).get(`/api/v1/qr/vouchers/${created.body.id}`).set(auth(sender.token));
    expect(senderVouchers.body.status).toBe('scanned');

    const senderTxns = await request(ctx.app).get('/api/v1/transactions').set(auth(sender.token));
    const qrSend = senderTxns.body.find((txn: { type: string }) => txn.type === 'qr_send');
    expect(qrSend.status).toBe('completed');

    const reuse = await request(ctx.app)
      .post('/api/v1/qr/receive')
      .set(auth(receiver.token))
      .send({ code: created.body.code });
    expect(reuse.status).toBe(422);
    expect(reuse.body.code).toBe('QR_NOT_FOUND');
    expect((await getWallet(ctx, receiver.token)).vaultKobo).toBe(50_000);

    const notification = await request(ctx.app).get('/api/v1/notifications').set(auth(receiver.token));
    expect(notification.body[0]).toMatchObject({ title: 'Money added to Offline Vault', kind: 'transaction' });

    await assertLedgerBalanced(ctx.db);
  });

  it('cancels a voucher, releases the reservation and blocks payment', async () => {
    const created = await createVoucher(sender.token, 60_000);
    const cancelled = await request(ctx.app)
      .post(`/api/v1/qr/vouchers/${created.body.id}/cancel`)
      .set(auth(sender.token));
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.status).toBe('cancelled');

    const preview = await request(ctx.app)
      .post('/api/v1/qr/resolve')
      .set(auth(receiver.token))
      .send({ code: created.body.code });
    expect(preview.status).toBe(409);
    expect(preview.body.code).toBe('QR_NOT_ACTIVE');

    const secondCancel = await request(ctx.app)
      .post(`/api/v1/qr/vouchers/${created.body.id}/cancel`)
      .set(auth(sender.token));
    expect(secondCancel.status).toBe(409);

    // The reservation is released: the full vault balance can be used again.
    const next = await createVoucher(sender.token, 200_000);
    expect(next.status).toBe(200);
    expect((await getWallet(ctx, sender.token)).vaultKobo).toBe(200_000);
    await assertLedgerBalanced(ctx.db);
  });

  it('marks expired vouchers and refuses payment', async () => {
    const created = await createVoucher(sender.token, 40_000);
    await ctx.db.query("UPDATE qr_vouchers SET expires_at = now() - interval '1 minute' WHERE id = $1", [
      created.body.id,
    ]);

    const preview = await request(ctx.app)
      .post('/api/v1/qr/resolve')
      .set(auth(receiver.token))
      .send({ code: created.body.code });
    expect(preview.status).toBe(422);
    expect(preview.body.code).toBe('QR_EXPIRED');

    const voucher = await request(ctx.app).get(`/api/v1/qr/vouchers/${created.body.id}`).set(auth(sender.token));
    expect(voucher.body.status).toBe('expired');

    const senderTxns = await request(ctx.app).get('/api/v1/transactions').set(auth(sender.token));
    const qrSend = senderTxns.body.find((txn: { type: string }) => txn.type === 'qr_send');
    expect(qrSend.status).toBe('failed');

    // Reservation released after expiry.
    const next = await createVoucher(sender.token, 200_000);
    expect(next.status).toBe(200);
    await assertLedgerBalanced(ctx.db);
  });

  it('rejects invalid codes, unknown vouchers and wrong PINs', async () => {
    const unknown = await request(ctx.app)
      .post('/api/v1/qr/resolve')
      .set(auth(receiver.token))
      .send({ code: 'QR-AAAA-BBBB' });
    expect(unknown.status).toBe(422);
    expect(unknown.body.code).toBe('QR_NOT_FOUND');

    const empty = await request(ctx.app).post('/api/v1/qr/resolve').set(auth(receiver.token)).send({ code: '  ' });
    expect(empty.status).toBe(422);
    expect(empty.body.code).toBe('VALIDATION_ERROR');

    const wrongPin = await request(ctx.app)
      .post('/api/v1/qr/vouchers')
      .set(auth(sender.token))
      .send({ amountKobo: 20_000, pin: '9999' });
    expect(wrongPin.status).toBe(401);
    expect(wrongPin.body.code).toBe('INVALID_PIN');

    const tooMuch = await createVoucher(sender.token, 300_000);
    expect(tooMuch.status).toBe(422);
    expect(tooMuch.body.code).toBe('INSUFFICIENT_VAULT');

    const tooSmall = await createVoucher(sender.token, 5_000);
    expect(tooSmall.status).toBe(422);
    expect(tooSmall.body.message).toBe('Minimum QR amount is ₦100.');

    const notMine = await request(ctx.app).get('/api/v1/qr/vouchers/00000000-0000-4000-8000-000000000000').set(auth(receiver.token));
    expect(notMine.status).toBe(404);
  });
});
