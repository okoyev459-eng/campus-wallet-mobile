/** Phone and email helpers that match the rules used by the mobile app. */

export function digitsOnly(value: string): string {
  return value.replace(/\D/g, '');
}

export function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}

/**
 * Returns the canonical E.164 form (+234XXXXXXXXXX) for a Nigerian mobile number,
 * or null when the input is not a valid Nigerian mobile number.
 * Accepts 0803..., +234803..., 234803... and 803... forms.
 */
export function normalizePhoneNG(value: string): string | null {
  const digits = digitsOnly(value);
  let local = '';
  if (digits.startsWith('234')) local = digits.slice(3);
  else if (digits.startsWith('0')) local = digits.slice(1);
  else if (digits.length === 10) local = digits;
  if (/^[789]\d{9}$/.test(local)) return `+234${local}`;
  return null;
}
