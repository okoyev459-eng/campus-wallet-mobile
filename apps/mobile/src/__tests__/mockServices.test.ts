import { ApiError } from '@/api/client';
import { testCredentials } from '@/constants/config';
import { services } from '@/services';
import { mockDb, resetMockDb, setMockLatency } from '@/services/mock/mockDb';

const pin = testCredentials.pin;

beforeAll(() => setMockLatency(0));
beforeEach(() => resetMockDb());

function registration(overrides: Partial<Parameters<typeof services.auth.register>[0]> = {}) {
  return {
    fullName: 'Ada Obi',
    email: 'ada.obi@unilag.edu.ng',
    phone: '08030001122',
    password: 'Password1!',
    transactionPin: '4321',
    ...overrides,
  };
}

describe('mock auth service', () => {
  it('registers a student and returns a clearly labelled test OTP', async () => {
    const result = await services.auth.register(registration());
    expect(result.channel).toBe('test');
    expect(result.testOtp).toBe(testCredentials.otp);
    expect(result.registrationId).toMatch(/^reg_/);
  });

  it('rejects a wrong OTP and accepts the test OTP', async () => {
    const result = await services.auth.register(registration());
    await expect(
      services.auth.verifyOtp({ registrationId: result.registrationId, otp: '000000' }),
    ).rejects.toMatchObject({ code: 'INVALID_OTP' });

    const session = await services.auth.verifyOtp({ registrationId: result.registrationId, otp: result.testOtp! });
    expect(session.accessToken).toBeTruthy();
    expect(session.user.fullName).toBe('Ada Obi');
    expect(session.user.kycStatus).toBe('pending');
    expect(mockDb.pin).toBe('4321');
  });

  it('rejects an invalid registration', async () => {
    await expect(services.auth.register(registration({ email: 'bad' }))).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  });

  it('logs in with the seeded test account and rejects a wrong password', async () => {
    const session = await services.auth.login({
      identifier: testCredentials.email,
      password: testCredentials.password,
    });
    expect(session.user.fullName).toBe('Chinedu Okafor');

    await expect(
      services.auth.login({ identifier: testCredentials.phone, password: testCredentials.password }),
    ).resolves.toBeTruthy();

    await expect(
      services.auth.login({ identifier: testCredentials.email, password: 'wrong-password' }),
    ).rejects.toBeInstanceOf(ApiError);
  });

  it('unlocks with the right PIN only', async () => {
    await expect(services.auth.unlock({ method: 'pin', pin: '0000' })).rejects.toMatchObject({ code: 'INVALID_PIN' });
    await expect(services.auth.unlock({ method: 'pin', pin })).resolves.toEqual({ unlocked: true });
    await expect(services.auth.unlock({ method: 'biometric_test' })).resolves.toEqual({ unlocked: true });
  });

  it('returns success, pending and failed KYC results by test rule', async () => {
    const success = await services.auth.submitKyc({ nin: '70482910384', livenessCheck: true });
    expect(success.status).toBe('success');
    expect(success.user.kycStatus).toBe('verified');
    expect(success.user.kycTier).toBe(2);

    resetMockDb();
    const pending = await services.auth.submitKyc({ nin: '70482910300', livenessCheck: true });
    expect(pending.status).toBe('pending');
    expect(pending.user.kycStatus).toBe('pending');

    resetMockDb();
    const failed = await services.auth.submitKyc({ nin: '00002910384', livenessCheck: true });
    expect(failed.status).toBe('failed');
    expect(failed.user.kycStatus).toBe('failed');

    await expect(services.auth.submitKyc({ nin: '123', livenessCheck: true })).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    });
    await expect(services.auth.submitKyc({ nin: '70482910384', livenessCheck: false })).rejects.toMatchObject({
      code: 'LIVENESS_REQUIRED',
    });
  });
});

describe('mock wallet service', () => {
  const baseTransfer = {
    bankCode: '058',
    accountNumber: '0123456789',
    accountName: 'Amina Bello',
    amountKobo: 250000,
    remark: 'Rent share',
    authMethod: 'pin' as const,
    idempotencyKey: 'test-key-1',
  };

  it('loads the seeded wallet', async () => {
    const wallet = await services.wallet.getWallet();
    expect(wallet.mainKobo).toBe(2450000);
    expect(wallet.vaultKobo).toBe(480000);
    expect(wallet.accountNumber).toBe('0123456789');
  });

  it('resolves known accounts and labels unknown ones as test data', async () => {
    const known = await services.wallet.resolveAccount({ bankCode: '058', accountNumber: '0123456789' });
    expect(known.accountName).toBe('Amina Bello');
    const unknown = await services.wallet.resolveAccount({ bankCode: '011', accountNumber: '1111111111' });
    expect(unknown.accountName).toBe('Test Student');
    await expect(
      services.wallet.resolveAccount({ bankCode: '058', accountNumber: '123' }),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  });

  it('completes a transfer and debits the main wallet', async () => {
    const tx = await services.wallet.transfer({ ...baseTransfer, pin });
    expect(tx.status).toBe('completed');
    expect(tx.title).toBe('Transfer to Amina Bello');
    expect(tx.direction).toBe('out');
    expect(tx.simulated).toBe(true);
    expect((await services.wallet.getWallet()).mainKobo).toBe(2200000);
    const history = await services.wallet.getTransactions();
    expect(history[0].id).toBe(tx.id);
  });

  it('rejects a wrong PIN without moving money', async () => {
    await expect(services.wallet.transfer({ ...baseTransfer, pin: '0000' })).rejects.toMatchObject({
      code: 'INVALID_PIN',
    });
    expect((await services.wallet.getWallet()).mainKobo).toBe(2450000);
  });

  it('rejects an amount above the balance', async () => {
    await expect(
      services.wallet.transfer({ ...baseTransfer, amountKobo: 9999999, pin }),
    ).rejects.toMatchObject({ code: 'INSUFFICIENT_FUNDS' });
    expect((await services.wallet.getWallet()).mainKobo).toBe(2450000);
  });

  it('supports pending and failed mock results through the remark tag', async () => {
    const pending = await services.wallet.transfer({ ...baseTransfer, remark: 'Rent [pending]', pin });
    expect(pending.status).toBe('pending');
    expect(pending.remark).toBe('Rent');
    expect((await services.wallet.getWallet()).mainKobo).toBe(2450000);

    const failed = await services.wallet.transfer({ ...baseTransfer, remark: '[failed]', pin });
    expect(failed.status).toBe('failed');
    expect(failed.remark).toBeUndefined();
    expect((await services.wallet.getWallet()).mainKobo).toBe(2450000);
  });

  it('moves money from the main wallet to the offline vault', async () => {
    const tx = await services.wallet.moveToVault({ amountKobo: 100000, pin });
    expect(tx.type).toBe('vault_move');
    expect(tx.title).toBe('Moved to Offline Vault');
    const wallet = await services.wallet.getWallet();
    expect(wallet.mainKobo).toBe(2350000);
    expect(wallet.vaultKobo).toBe(580000);
  });

  it('rejects a vault move above the main balance', async () => {
    await expect(services.wallet.moveToVault({ amountKobo: 9999999, pin })).rejects.toMatchObject({
      code: 'INSUFFICIENT_FUNDS',
    });
  });

  it('adds a clearly labelled test deposit', async () => {
    const result = await services.wallet.fundWallet({ amountKobo: 100000 });
    expect(result.transaction.type).toBe('deposit');
    expect(result.transaction.title).toBe('Test deposit');
    expect(result.transaction.statusNote).toBe('Simulated test credit');
    expect(result.wallet.mainKobo).toBe(2550000);
  });

  it('reads one transaction by id and reports missing ids', async () => {
    const tx = await services.wallet.getTransaction('txn_seed_001');
    expect(tx.reference).toBe('CW-20261212-8842');
    await expect(services.wallet.getTransaction('missing')).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});

describe('mock offline QR service', () => {
  it('creates a voucher for the vault and cancels it', async () => {
    const voucher = await services.qr.createVoucher({ amountKobo: 45000, note: 'Canteen food', pin });
    expect(voucher.code).toMatch(/^QR-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
    expect(voucher.status).toBe('active');
    expect(voucher.wallet).toBe('vault');
    expect(new Date(voucher.expiresAt).getTime() - new Date(voucher.createdAt).getTime()).toBe(5 * 60 * 1000);

    // Creating the code does not debit the vault. Money leaves when it is scanned.
    expect((await services.wallet.getWallet()).vaultKobo).toBe(480000);

    const cancelled = await services.qr.cancelVoucher(voucher.id);
    expect(cancelled.status).toBe('cancelled');
    await expect(services.qr.cancelVoucher(voucher.id)).rejects.toMatchObject({ code: 'QR_NOT_ACTIVE' });
  });

  it('rejects QR amounts above the vault balance or below the minimum', async () => {
    await expect(services.qr.createVoucher({ amountKobo: 480001, pin })).rejects.toMatchObject({
      code: 'INSUFFICIENT_VAULT',
    });
    await expect(services.qr.createVoucher({ amountKobo: 500, pin })).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    });
  });

  it('resolves a seeded incoming code and credits the vault once', async () => {
    const preview = await services.qr.resolveIncoming(testCredentials.incomingQr);
    expect(preview.senderName).toBe('Ngozi Eze');
    expect(preview.amountKobo).toBe(120000);

    const tx = await services.qr.receive({ code: testCredentials.incomingQr });
    expect(tx.type).toBe('qr_receive');
    expect(tx.wallet).toBe('vault');
    expect(tx.statusNote).toBe('Added to Offline Vault');
    expect((await services.wallet.getWallet()).vaultKobo).toBe(600000);

    await expect(services.qr.receive({ code: testCredentials.incomingQr })).rejects.toMatchObject({
      code: 'QR_NOT_FOUND',
    });
  });

  it('blocks scanning your own QR code and unknown codes', async () => {
    const voucher = await services.qr.createVoucher({ amountKobo: 20000, pin });
    await expect(services.qr.resolveIncoming(voucher.code)).rejects.toMatchObject({ code: 'OWN_QR_CODE' });
    await expect(services.qr.resolveIncoming('QR-NOPE-NOPE')).rejects.toMatchObject({ code: 'QR_NOT_FOUND' });
  });
});

describe('mock payments service', () => {
  it('buys airtime from the main wallet', async () => {
    const tx = await services.payments.buyAirtime({
      network: 'MTN',
      phone: '08034518920',
      amountKobo: 50000,
      pin,
    });
    expect(tx.type).toBe('airtime');
    expect(tx.title).toBe('Airtime · MTN');
    expect(tx.details).toEqual(
      expect.arrayContaining([{ label: 'Phone number', value: '08034518920' }]),
    );
    expect((await services.wallet.getWallet()).mainKobo).toBe(2400000);
  });

  it('rejects airtime below ₦50 and bad phone numbers', async () => {
    await expect(
      services.payments.buyAirtime({ network: 'MTN', phone: '08034518920', amountKobo: 3000, pin }),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    await expect(
      services.payments.buyAirtime({ network: 'MTN', phone: '123', amountKobo: 50000, pin }),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  });

  it('buys a data bundle and rejects a bundle from another network', async () => {
    const tx = await services.payments.buyData({
      network: 'MTN',
      phone: '08034518920',
      bundleId: 'mtn-1gb-7d',
      pin,
    });
    expect(tx.type).toBe('data');
    expect(tx.amountKobo).toBe(50000);
    await expect(
      services.payments.buyData({ network: 'GLO', phone: '08034518920', bundleId: 'mtn-1gb-7d', pin }),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  });

  it('validates electricity meters', async () => {
    const result = await services.payments.validateMeter({
      discoId: 'IKEDC',
      meterNumber: '12345678901',
      meterType: 'PREPAID',
    });
    expect(result.customerName).toContain('TEST');
    await expect(
      services.payments.validateMeter({ discoId: 'IKEDC', meterNumber: '12345670000', meterType: 'PREPAID' }),
    ).rejects.toMatchObject({ code: 'METER_NOT_FOUND' });
    await expect(
      services.payments.validateMeter({ discoId: 'NOPE', meterNumber: '12345678901', meterType: 'PREPAID' }),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  });

  it('pays an electricity bill and records the meter in the receipt', async () => {
    const tx = await services.payments.payElectricity({
      discoId: 'IKEDC',
      meterNumber: '12345678901',
      meterType: 'PREPAID',
      amountKobo: 200000,
      pin,
    });
    expect(tx.type).toBe('electricity');
    expect(tx.details).toEqual(expect.arrayContaining([{ label: 'Meter number', value: '12345678901' }]));
    expect((await services.wallet.getWallet()).mainKobo).toBe(2250000);
  });

  it('pays TV and internet subscriptions', async () => {
    const tv = await services.payments.payTv({
      providerId: 'DSTV',
      smartCardNumber: '1234567890',
      planId: 'dstv-padi',
      pin,
    });
    expect(tv.type).toBe('tv');
    expect(tv.amountKobo).toBe(440000);

    const net = await services.payments.payInternet({
      providerId: 'SPECTRANET',
      customerId: 'SPX1234567',
      planId: 'sp-15gb',
      pin,
    });
    expect(net.type).toBe('internet');
    expect(net.amountKobo).toBe(650000);
    expect((await services.wallet.getWallet()).mainKobo).toBe(2450000 - 440000 - 650000);
  });

  it('validates TV and internet customers and rejects unknown ones', async () => {
    await expect(
      services.payments.validateTvCustomer({ providerId: 'GOTV', smartCardNumber: '1234567890' }),
    ).resolves.toMatchObject({ customerName: 'CHINEDU OKAFOR (TEST)' });
    await expect(
      services.payments.validateTvCustomer({ providerId: 'GOTV', smartCardNumber: '1234560000' }),
    ).rejects.toMatchObject({ code: 'CUSTOMER_NOT_FOUND' });
    await expect(
      services.payments.validateInternetCustomer({ providerId: 'SMILE', customerId: 'SMILE12345' }),
    ).resolves.toMatchObject({ customerName: 'CHINEDU OKAFOR (TEST)' });
    await expect(
      services.payments.validateInternetCustomer({ providerId: 'SMILE', customerId: 'SMI0000' }),
    ).rejects.toMatchObject({ code: 'CUSTOMER_NOT_FOUND' });
  });

  it('rejects payments above the wallet balance', async () => {
    await expect(
      services.payments.buyAirtime({ network: 'MTN', phone: '08034518920', amountKobo: 99999999, pin }),
    ).rejects.toMatchObject({ code: 'INSUFFICIENT_FUNDS' });
  });
});

describe('mock collections service', () => {
  it('lists campus collections', async () => {
    const list = await services.collections.list();
    expect(list.length).toBe(5);
    expect(list.some((c) => c.status === 'paid')).toBe(true);
    expect(list.some((c) => c.status === 'unpaid')).toBe(true);
  });

  it('pays an unpaid collection only once', async () => {
    const tx = await services.collections.pay({ collectionId: 'col_hostel_levy', pin });
    expect(tx.type).toBe('collection');
    expect(tx.amountKobo).toBe(150000);
    expect((await services.collections.get('col_hostel_levy')).status).toBe('paid');
    expect((await services.wallet.getWallet()).mainKobo).toBe(2300000);

    await expect(
      services.collections.pay({ collectionId: 'col_hostel_levy', pin }),
    ).rejects.toMatchObject({ code: 'ALREADY_PAID' });
    await expect(services.collections.get('missing')).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('rejects a paid collection that was already paid (seeded)', async () => {
    await expect(
      services.collections.pay({ collectionId: 'col_library_levy', pin }),
    ).rejects.toMatchObject({ code: 'ALREADY_PAID' });
  });
});

describe('mock profile service', () => {
  it('marks notifications read', async () => {
    const before = await services.profile.getNotifications();
    expect(before.filter((n) => !n.read).length).toBe(2);

    const first = before.find((n) => !n.read)!;
    await services.profile.markNotificationRead(first.id);
    expect((await services.profile.getNotifications()).filter((n) => !n.read).length).toBe(1);

    await services.profile.markAllNotificationsRead();
    expect((await services.profile.getNotifications()).every((n) => n.read)).toBe(true);
  });

  it('updates settings', async () => {
    const next = await services.profile.updateSettings({ notifyReminders: true, biometricTransfers: false });
    expect(next.notifyReminders).toBe(true);
    expect(next.biometricTransfers).toBe(false);
  });

  it('removes other devices only', async () => {
    await expect(services.profile.removeDevice('dev_current')).rejects.toMatchObject({ code: 'CURRENT_DEVICE' });
    await services.profile.removeDevice('dev_web_1');
    expect((await services.profile.getDevices()).length).toBe(1);
  });

  it('changes the PIN and password only with the current secret', async () => {
    await expect(
      services.profile.changePin({ currentPin: '0000', newPin: '5678' }),
    ).rejects.toMatchObject({ code: 'INVALID_PIN' });
    await services.profile.changePin({ currentPin: pin, newPin: '5678' });
    expect(mockDb.pin).toBe('5678');

    await expect(
      services.profile.changePassword({ currentPassword: 'nope', newPassword: 'NewPass123!' }),
    ).rejects.toMatchObject({ code: 'INVALID_PASSWORD' });
    await services.profile.changePassword({ currentPassword: testCredentials.password, newPassword: 'NewPass123!' });
    expect(mockDb.password).toBe('NewPass123!');
  });
});
