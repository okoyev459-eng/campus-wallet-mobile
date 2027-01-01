import { digitsOnly, parseNairaToKobo } from '@/utils/format';

export function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}

/** True for 0803..., +234803..., 234803... Nigerian mobile numbers. */
export function isPhoneNG(value: string): boolean {
  const d = digitsOnly(value);
  let local = '';
  if (d.startsWith('234')) local = d.slice(3);
  else if (d.startsWith('0')) local = d.slice(1);
  else if (d.length === 10) local = d;
  return local.length === 10 && /^[789]\d{9}$/.test(local);
}

/** Returns the 11-digit local form (0803...) or an empty string. */
export function toLocalPhone(value: string): string {
  const d = digitsOnly(value);
  let local = '';
  if (d.startsWith('234')) local = d.slice(3);
  else if (d.startsWith('0')) local = d.slice(1);
  else if (d.length === 10) local = d;
  return local.length === 10 ? `0${local}` : '';
}

export function isPin(value: string): boolean {
  return /^\d{4}$/.test(value);
}

export function isTenDigits(value: string): boolean {
  return /^\d{10}$/.test(value);
}

export function isNin(value: string): boolean {
  return /^\d{11}$/.test(value);
}

export function isOtp(value: string): boolean {
  return /^\d{6}$/.test(value);
}

export function isMeterNumber(value: string): boolean {
  return /^\d{10,13}$/.test(digitsOnly(value));
}

export function isSmartCardNumber(value: string): boolean {
  return /^\d{10,12}$/.test(digitsOnly(value));
}

export function isCustomerId(value: string): boolean {
  return /^[A-Za-z0-9-]{6,20}$/.test(value.trim());
}

export type AmountRule = { minKobo?: number; maxKobo?: number; label?: string };

/** Validates an amount typed in naira. Returns an error message or null. */
export function amountError(input: string, rule: AmountRule = {}): string | null {
  const { minKobo = 10000, maxKobo, label = 'Amount' } = rule;
  if (!input.trim()) return `${label} is required.`;
  const kobo = parseNairaToKobo(input);
  if (kobo === null) return 'Enter a valid amount.';
  if (kobo < minKobo) return `Minimum ${label.toLowerCase()} is ₦${(minKobo / 100).toLocaleString('en-US')}.`;
  if (kobo > 0 === false) return 'Enter a valid amount.';
  if (maxKobo !== undefined && kobo > maxKobo) {
    return `Amount is more than the available balance of ₦${(maxKobo / 100).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}.`;
  }
  return null;
}

/* ---------- Form validators ---------- */

export interface RegistrationFields {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  pin: string;
  confirmPin: string;
}

export function validateRegistration(fields: RegistrationFields): Record<string, string> {
  const errors: Record<string, string> = {};
  const name = fields.fullName.trim();
  if (name.length < 3) errors.fullName = 'Enter your full name.';
  else if (!name.includes(' ')) errors.fullName = 'Enter your first and last name.';
  if (!fields.email.trim()) errors.email = 'Email address is required.';
  else if (!isEmail(fields.email)) errors.email = 'Enter a valid email address.';
  if (!fields.phone.trim()) errors.phone = 'Phone number is required.';
  else if (!isPhoneNG(fields.phone)) errors.phone = 'Enter a valid Nigerian phone number.';
  if (fields.password.length < 8) errors.password = 'Password must be at least 8 characters.';
  if (!isPin(fields.pin)) errors.pin = 'Enter 4 digits.';
  if (fields.confirmPin !== fields.pin || !isPin(fields.confirmPin)) errors.confirmPin = 'PINs do not match.';
  return errors;
}

export interface TransferFields {
  bankCode: string;
  accountNumber: string;
  accountName?: string;
  amount: string;
  balanceKobo?: number;
}

export function validateTransfer(fields: TransferFields): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!fields.bankCode) errors.bankCode = 'Select the recipient bank.';
  if (!isTenDigits(fields.accountNumber)) errors.accountNumber = 'Account number must be 10 digits.';
  else if (!fields.accountName) errors.accountNumber = 'Wait for the account name check.';
  const amount = amountError(fields.amount, { minKobo: 10000, maxKobo: fields.balanceKobo, label: 'Amount' });
  if (amount) errors.amount = amount;
  return errors;
}

export function validateLogin(identifier: string, password: string): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!identifier.trim()) errors.identifier = 'Enter your email or phone number.';
  else if (!isEmail(identifier) && !isPhoneNG(identifier)) {
    errors.identifier = 'Enter a valid email address or phone number.';
  }
  if (!password) errors.password = 'Enter your password.';
  return errors;
}
