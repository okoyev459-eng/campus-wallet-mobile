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
});

afterEach(async () => {
  await ctx.db.close();
});

describe('wallet', () => {
  it('requires a session', async () => {
    const res = await request(ctx.app).get('/api/v1/wallet');
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('UNAUTHENTICATED');
  });

  it('starts empty with the account name and NGN currency', async () => {
    const wallet = await getWallet(ctx, user.token);
    expect(wallet).toMatchObject({
      accountName: 'Chinedu Okafor',
      currency: 'NGN',
      mainKobo: 0,
      vaultKobo: 0,
    });
  });

  it('adds test deposits through the ledger and lists the transaction', async () => {
    await deposit(ctx, user.token, 500_000);
    await deposit(ctx, user.token, 100_000);

    const wallet = await getWallet(ctx, user.token);
    expect(wallet.mainKobo).toBe(600_000);
    expect(wallet.vaultKobo).toBe(0);

    const list = await request(ctx.app).get('/api/v1/transactions').set(auth(user.token));
    expect(list.status).toBe(200);
    expect(list.body).toHaveLength(2);
    expect(list.body[0]).toMatchObject({
      type: 'deposit',
      direction: 'in',
      status: 'completed',
      amountKobo: 100_000,
      wallet: 'main',
      simulated: true,
    });

    const one = await request(ctx.app).get(`/api/v1/transactions/${list.body[0].id}`).set(auth(user.token));
    expect(one.status).toBe(200);
    expect(one.body.id).toBe(list.body[0].id);

    const unknown = await request(ctx.app).get('/api/v1/transactions/00000000-0000-4000-8000-000000000000').set(auth(user.token));
    expect(unknown.status).toBe(404);
    expect(unknown.body.code).toBe('NOT_FOUND');

    await assertLedgerBalanced(ctx.db);
  });

  it('rejects a test deposit below the minimum', async () => {
    const res = await request(ctx.app)
      .post('/api/v1/wallet/deposits/test')
      .set(auth(user.token))
      .send({ amountKobo: 5_000 });
    expect(res.status).toBe(422);
    expect(res.body.message).toBe('Minimum test deposit is ₦100.');
  });

  it('keeps each student wallet separate', async () => {
    await deposit(ctx, user.token, 250_000);
    const other = await createUser(ctx, {
      fullName: 'Ngozi Eze',
      email: 'ngozi.eze@unilag.edu.ng',
      phone: '08055551234',
      password: 'Test1234!',
      transactionPin: '4321',
    });
    const otherWallet = await getWallet(ctx, other.token);
    expect(otherWallet.mainKobo).toBe(0);

    const list = await request(ctx.app).get('/api/v1/transactions').set(auth(other.token));
    expect(list.body).toHaveLength(0);

    const stolen = await request(ctx.app)
      .get(`/api/v1/transactions/${(await request(ctx.app).get('/api/v1/transactions').set(auth(user.token))).body[0].id}`)
      .set(auth(other.token));
    expect(stolen.status).toBe(404);
  });
});

describe('banks and account lookup', () => {
  it('lists banks and resolves test accounts', async () => {
    const banks = await request(ctx.app).get('/api/v1/banks').set(auth(user.token));
    expect(banks.status).toBe(200);
    expect(banks.body).toHaveLength(7);
    expect(banks.body).toContainEqual({ code: '058', name: 'GTBank' });

    const known = await request(ctx.app)
      .get('/api/v1/accounts/resolve?bankCode=058&accountNumber=0123456789')
      .set(auth(user.token));
    expect(known.status).toBe(200);
    expect(known.body).toEqual({ bankCode: '058', accountNumber: '0123456789', accountName: 'Amina Bello' });

    const unknown = await request(ctx.app)
      .get('/api/v1/accounts/resolve?bankCode=058&accountNumber=9999999999')
      .set(auth(user.token));
    expect(unknown.status).toBe(200);
    expect(unknown.body.accountName).toBe('Test Student');

    const badAccount = await request(ctx.app)
      .get('/api/v1/accounts/resolve?bankCode=058&accountNumber=123')
      .set(auth(user.token));
    expect(badAccount.status).toBe(422);
    expect(badAccount.body.message).toBe('Account number must be 10 digits.');

    const badBank = await request(ctx.app)
      .get('/api/v1/accounts/resolve?bankCode=000&accountNumber=0123456789')
      .set(auth(user.token));
    expect(badBank.status).toBe(422);
    expect(badBank.body.message).toBe('Select the recipient bank.');
  });
});

describe('moving money to the Offline Vault', () => {
  it('moves money from Main Wallet to the vault with the PIN', async () => {
    await deposit(ctx, user.token, 500_000);
    const res = await request(ctx.app)
      .post('/api/v1/wallet/vault-moves')
      .set(auth(user.token))
      .send({ amountKobo: 150_000, pin: '1234' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      type: 'vault_move',
      direction: 'out',
      wallet: 'main',
      status: 'completed',
      amountKobo: 150_000,
      title: 'Moved to Offline Vault',
    });

    const wallet = await getWallet(ctx, user.token);
    expect(wallet.mainKobo).toBe(350_000);
    expect(wallet.vaultKobo).toBe(150_000);
    await assertLedgerBalanced(ctx.db);
  });

  it('rejects a wrong PIN or too little balance without changing balances', async () => {
    await deposit(ctx, user.token, 100_000);

    const wrongPin = await request(ctx.app)
      .post('/api/v1/wallet/vault-moves')
      .set(auth(user.token))
      .send({ amountKobo: 50_000, pin: '9999' });
    expect(wrongPin.status).toBe(401);
    expect(wrongPin.body.code).toBe('INVALID_PIN');

    const tooMuch = await request(ctx.app)
      .post('/api/v1/wallet/vault-moves')
      .set(auth(user.token))
      .send({ amountKobo: 200_000, pin: '1234' });
    expect(tooMuch.status).toBe(422);
    expect(tooMuch.body.code).toBe('INSUFFICIENT_FUNDS');

    const wallet = await getWallet(ctx, user.token);
    expect(wallet.mainKobo).toBe(100_000);
    expect(wallet.vaultKobo).toBe(0);
  });
});

describe('bank transfers', () => {
  const baseTransfer = {
    bankCode: '058',
    accountNumber: '0123456789',
    accountName: 'Amina Bello',
    amountKobo: 250_000,
    remark: 'Rent share',
    pin: '1234',
    authMethod: 'pin',
    idempotencyKey: 'transfer-key-0001',
  };

  it('completes a transfer, updates the balance and is idempotent', async () => {
    await deposit(ctx, user.token, 500_000);

    const first = await request(ctx.app).post('/api/v1/transfers').set(auth(user.token)).send(baseTransfer);
    expect(first.status).toBe(200);
    expect(first.body).toMatchObject({
      type: 'transfer',
      direction: 'out',
      status: 'completed',
      title: 'Transfer to Amina Bello',
      amountKobo: 250_000,
      wallet: 'main',
      counterpartyName: 'Amina Bello',
      counterpartyBank: 'GTBank',
      counterpartyAccount: '0123456789',
      remark: 'Rent share',
    });
    expect((await getWallet(ctx, user.token)).mainKobo).toBe(250_000);

    // Same key, same request: returns the original result and does not move money again.
    const again = await request(ctx.app).post('/api/v1/transfers').set(auth(user.token)).send(baseTransfer);
    expect(again.status).toBe(200);
    expect(again.body.id).toBe(first.body.id);
    expect((await getWallet(ctx, user.token)).mainKobo).toBe(250_000);

    const list = await request(ctx.app).get('/api/v1/transactions').set(auth(user.token));
    const transfers = list.body.filter((txn: { type: string }) => txn.type === 'transfer');
    expect(transfers).toHaveLength(1);
    expect(list.body[0].type).toBe('transfer');

    const notifications = await request(ctx.app).get('/api/v1/notifications').set(auth(user.token));
    expect(notifications.body[0]).toMatchObject({ title: 'Transfer successful', kind: 'transaction' });

    await assertLedgerBalanced(ctx.db);
  });

  it('returns a conflict when the same key is used with different details', async () => {
    await deposit(ctx, user.token, 500_000);
    await request(ctx.app).post('/api/v1/transfers').set(auth(user.token)).send(baseTransfer);
    const changed = await request(ctx.app)
      .post('/api/v1/transfers')
      .set(auth(user.token))
      .send({ ...baseTransfer, amountKobo: 200_000 });
    expect(changed.status).toBe(409);
    expect(changed.body.code).toBe('IDEMPOTENCY_CONFLICT');
  });

  it('handles pending and failed test remarks without debiting', async () => {
    await deposit(ctx, user.token, 500_000);

    const pending = await request(ctx.app)
      .post('/api/v1/transfers')
      .set(auth(user.token))
      .send({ ...baseTransfer, remark: 'Rent share [pending]', idempotencyKey: 'transfer-key-0002' });
    expect(pending.status).toBe(200);
    expect(pending.body).toMatchObject({ status: 'pending', remark: 'Rent share', statusNote: 'Waiting for the bank to confirm' });

    const failed = await request(ctx.app)
      .post('/api/v1/transfers')
      .set(auth(user.token))
      .send({ ...baseTransfer, remark: 'Rent [failed]', idempotencyKey: 'transfer-key-0003' });
    expect(failed.status).toBe(200);
    expect(failed.body).toMatchObject({ status: 'failed', remark: 'Rent', statusNote: 'The bank declined this transfer' });

    expect((await getWallet(ctx, user.token)).mainKobo).toBe(500_000);
    await assertLedgerBalanced(ctx.db);
  });

  it('rejects a wrong PIN, too little money and a small amount', async () => {
    await deposit(ctx, user.token, 100_000);

    const wrongPin = await request(ctx.app)
      .post('/api/v1/transfers')
      .set(auth(user.token))
      .send({ ...baseTransfer, pin: '9999', idempotencyKey: 'transfer-key-0010' });
    expect(wrongPin.status).toBe(401);
    expect(wrongPin.body.code).toBe('INVALID_PIN');

    const tooMuch = await request(ctx.app)
      .post('/api/v1/transfers')
      .set(auth(user.token))
      .send({ ...baseTransfer, amountKobo: 300_000, idempotencyKey: 'transfer-key-0011' });
    expect(tooMuch.status).toBe(422);
    expect(tooMuch.body.code).toBe('INSUFFICIENT_FUNDS');

    const small = await request(ctx.app)
      .post('/api/v1/transfers')
      .set(auth(user.token))
      .send({ ...baseTransfer, amountKobo: 5_000, idempotencyKey: 'transfer-key-0012' });
    expect(small.status).toBe(422);
    expect(small.body.message).toBe('Minimum transfer amount is ₦100.');

    expect((await getWallet(ctx, user.token)).mainKobo).toBe(100_000);
  });

  it('accepts the Idempotency-Key header for money requests', async () => {
    await deposit(ctx, user.token, 500_000);
    const body = { amountKobo: 100_000, pin: '1234' };
    const first = await request(ctx.app)
      .post('/api/v1/wallet/vault-moves')
      .set(auth(user.token))
      .set('Idempotency-Key', 'vault-move-key-0001')
      .send(body);
    expect(first.status).toBe(200);
    const again = await request(ctx.app)
      .post('/api/v1/wallet/vault-moves')
      .set(auth(user.token))
      .set('Idempotency-Key', 'vault-move-key-0001')
      .send(body);
    expect(again.body.id).toBe(first.body.id);
    const wallet = await getWallet(ctx, user.token);
    expect(wallet.mainKobo).toBe(400_000);
    expect(wallet.vaultKobo).toBe(100_000);
  });
});
