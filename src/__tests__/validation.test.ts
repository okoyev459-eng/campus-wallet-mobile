import {
  amountError,
  isCustomerId,
  isEmail,
  isMeterNumber,
  isNin,
  isOtp,
  isPhoneNG,
  isPin,
  isSmartCardNumber,
  isTenDigits,
  toLocalPhone,
  validateLogin,
  validateRegistration,
  validateTransfer,
} from '@/utils/validation';

describe('field validators', () => {
  it('checks emails', () => {
    expect(isEmail('chinedu.okafor@unilag.edu.ng')).toBe(true);
    expect(isEmail('not-an-email')).toBe(false);
    expect(isEmail('')).toBe(false);
  });

  it('accepts Nigerian mobile numbers in common formats', () => {
    expect(isPhoneNG('08034518920')).toBe(true);
    expect(isPhoneNG('+234 803 451 8920')).toBe(true);
    expect(isPhoneNG('2348034518920')).toBe(true);
    expect(isPhoneNG('8034518920')).toBe(true);
    expect(isPhoneNG('0803451892')).toBe(false); // 9 digits after the 0
    expect(isPhoneNG('01034518920')).toBe(false);
  });

  it('converts to local 11-digit format', () => {
    expect(toLocalPhone('+234 803 451 8920')).toBe('08034518920');
    expect(toLocalPhone('8034518920')).toBe('08034518920');
    expect(toLocalPhone('123')).toBe('');
  });

  it('checks PIN, OTP, NIN and identifier formats', () => {
    expect(isPin('1234')).toBe(true);
    expect(isPin('123')).toBe(false);
    expect(isPin('12a4')).toBe(false);
    expect(isOtp('123456')).toBe(true);
    expect(isOtp('12345')).toBe(false);
    expect(isNin('70482910384')).toBe(true);
    expect(isNin('7048291038')).toBe(false);
    expect(isTenDigits('0123456789')).toBe(true);
    expect(isTenDigits('01234567890')).toBe(false);
    expect(isMeterNumber('12345678901')).toBe(true);
    expect(isMeterNumber('1234')).toBe(false);
    expect(isSmartCardNumber('1234567890')).toBe(true);
    expect(isSmartCardNumber('123')).toBe(false);
    expect(isCustomerId('SPX1234567')).toBe(true);
    expect(isCustomerId('ab')).toBe(false);
  });
});

describe('amountError', () => {
  it('requires an amount and a valid format', () => {
    expect(amountError('')).toBe('Amount is required.');
    expect(amountError('abc')).toBe('Enter a valid amount.');
  });

  it('enforces minimum and maximum in kobo', () => {
    expect(amountError('50')).toContain('Minimum');
    expect(amountError('100')).toBeNull();
    expect(amountError('500', { maxKobo: 10000 })).toContain('more than the available balance');
    expect(amountError('500', { maxKobo: 50000 })).toBeNull();
  });

  it('uses a custom label', () => {
    expect(amountError('', { label: 'Airtime' })).toBe('Airtime is required.');
    expect(amountError('20', { minKobo: 5000, label: 'Airtime' })).toContain('Minimum airtime');
  });
});

describe('validateRegistration', () => {
  const valid = {
    fullName: 'Chinedu Okafor',
    email: 'chinedu.okafor@unilag.edu.ng',
    phone: '08034518920',
    password: 'Test1234!',
    pin: '1234',
    confirmPin: '1234',
  };

  it('passes for valid details', () => {
    expect(validateRegistration(valid)).toEqual({});
  });

  it('reports each field problem', () => {
    const errors = validateRegistration({
      fullName: 'Chinedu',
      email: 'bad',
      phone: '123',
      password: 'short',
      pin: '12',
      confirmPin: '9999',
    });
    expect(errors.fullName).toContain('first and last name');
    expect(errors.email).toBeDefined();
    expect(errors.phone).toBeDefined();
    expect(errors.password).toContain('8 characters');
    expect(errors.pin).toBe('Enter 4 digits.');
    expect(errors.confirmPin).toBe('PINs do not match.');
  });
});

describe('validateTransfer', () => {
  it('passes when all fields are correct', () => {
    expect(
      validateTransfer({
        bankCode: '058',
        accountNumber: '0123456789',
        accountName: 'Amina Bello',
        amount: '2500',
        balanceKobo: 2450000,
      }),
    ).toEqual({});
  });

  it('catches missing bank, missing lookup and over-balance amount', () => {
    const errors = validateTransfer({
      bankCode: '',
      accountNumber: '0123456789',
      amount: '999999',
      balanceKobo: 2450000,
    });
    expect(errors.bankCode).toBe('Select the recipient bank.');
    expect(errors.accountNumber).toContain('account name check');
    expect(errors.amount).toContain('more than the available balance');
  });
});

describe('validateLogin', () => {
  it('accepts email or phone and requires a password', () => {
    expect(validateLogin('chinedu.okafor@unilag.edu.ng', 'secret')).toEqual({});
    expect(validateLogin('08034518920', 'secret')).toEqual({});
    expect(validateLogin('', '')).toEqual({
      identifier: 'Enter your email or phone number.',
      password: 'Enter your password.',
    });
    expect(validateLogin('invalid', 'secret').identifier).toBeDefined();
  });
});
