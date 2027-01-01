/** Phone and email helpers that match the rules used by the mobile app. */

export function digitsOnly(value: string): string {
  return value.replace(/\D/g, '');
}

export function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}

function localTen(value: string): string {
  const digits = digitsOnly(value);
  let local = '';
  if (digits.startsWith('234')) local = digits.slice(3);
  else if (digits.startsWith('0')) local = digits.slice(1);
  else if (digits.length === 10) local = digits;
  return local;
}

/** True for 0803..., +234803..., 234803... Nigerian mobile numbers. */
export function isPhoneNG(value: string): boolean {
  return /^[789]\d{9}$/.test(localTen(value));
}

/** Returns the 11-digit local form (0803...) or an empty string. */
export function toLocalPhone(value: string): string {
  const local = localTen(value);
  return /^[789]\d{9}$/.test(local) ? `0${local}` : '';
}

/**
 * Returns the canonical E.164 form (+234XXXXXXXXXX) for a Nigerian mobile number,
 * or null when the input is not a valid Nigerian mobile number.
 */
export function normalizePhoneNG(value: string): string | null {
  const local = localTen(value);
  if (/^[789]\d{9}$/.test(local)) return `+234${local}`;
  return null;
}
