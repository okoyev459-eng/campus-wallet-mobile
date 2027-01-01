import {
  digitsOnly,
  formatAccountNumber,
  formatCountdown,
  formatDate,
  formatDateTime,
  formatKobo,
  formatMonthYear,
  formatPhone,
  formatSignedKobo,
  formatTime,
  initials,
  maskPhone,
  parseNairaToKobo,
} from '@/utils/format';

describe('formatKobo', () => {
  it('formats naira amounts with two decimals and commas', () => {
    expect(formatKobo(2450000)).toBe('₦24,500.00');
    expect(formatKobo(120000)).toBe('₦1,200.00');
    expect(formatKobo(450)).toBe('₦4.50');
    expect(formatKobo(0)).toBe('₦0.00');
  });

  it('keeps the minus sign for negative values', () => {
    expect(formatKobo(-250000)).toBe('-₦2,500.00');
  });

  it('formats signed transaction amounts from direction', () => {
    expect(formatSignedKobo(250000, 'out')).toBe('-₦2,500.00');
    expect(formatSignedKobo(120000, 'in')).toBe('+₦1,200.00');
  });
});

describe('parseNairaToKobo', () => {
  it('parses whole naira and kobo', () => {
    expect(parseNairaToKobo('2500')).toBe(250000);
    expect(parseNairaToKobo('2,500.50')).toBe(250050);
    expect(parseNairaToKobo('₦450')).toBe(45000);
    expect(parseNairaToKobo('0.01')).toBe(1);
  });

  it('rejects invalid input', () => {
    expect(parseNairaToKobo('')).toBeNull();
    expect(parseNairaToKobo('abc')).toBeNull();
    expect(parseNairaToKobo('-100')).toBeNull();
    expect(parseNairaToKobo('10.999')).toBeNull();
    expect(parseNairaToKobo('1.2.3')).toBeNull();
  });
});

describe('account, phone and name helpers', () => {
  it('formats account number like the mockup', () => {
    expect(formatAccountNumber('0123456789')).toBe('0123 4567 89');
    expect(formatAccountNumber('123')).toBe('123');
  });

  it('formats phone numbers', () => {
    expect(formatPhone('+234 803 451 8920')).toBe('0803 451 8920');
    expect(formatPhone('08034518920')).toBe('0803 451 8920');
  });

  it('masks phone numbers for the OTP screen', () => {
    expect(maskPhone('+234 803 451 8920')).toBe('+234 803 *** 8920');
  });

  it('builds initials', () => {
    expect(initials('Chinedu Okafor')).toBe('CO');
    expect(initials('Amina Bello')).toBe('AB');
    expect(initials('Ngozi Eze')).toBe('NE');
    expect(initials('Tunde')).toBe('TU');
    expect(initials('')).toBe('CW');
  });

  it('keeps digits only', () => {
    expect(digitsOnly('+234 803-451-8920')).toBe('2348034518920');
  });
});

describe('date helpers (West Africa Time)', () => {
  it('formats date and time like the mockup', () => {
    expect(formatDateTime('2026-12-12T15:10:00.000Z')).toBe('12 Dec 2026, 4:10 PM');
    expect(formatDate('2027-01-31T23:59:00.000Z')).toBe('1 Feb 2027');
    expect(formatTime('2026-12-12T15:10:00.000Z')).toBe('4:10 PM');
    expect(formatMonthYear('2026-12-12T15:10:00.000Z')).toBe('Dec 2026');
  });

  it('formats countdowns and never goes below zero', () => {
    expect(formatCountdown(298000)).toBe('4:58');
    expect(formatCountdown(0)).toBe('0:00');
    expect(formatCountdown(-5000)).toBe('0:00');
  });
});
