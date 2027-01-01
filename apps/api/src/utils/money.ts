/** Money helpers. Amounts are integer kobo (₦1 = 100 kobo). Never floats for money logic. */

export const MIN_AMOUNT_KOBO = 10_000; // ₦100

/** Converts a database bigint (string or bigint in some drivers) to a safe integer. */
export function toKobo(value: unknown): number {
  if (typeof value === 'number') return value;
  if (typeof value === 'bigint') return Number(value);
  if (typeof value === 'string' && value.trim() !== '') return Number(value);
  return 0;
}

function groupThousands(value: string): string {
  return value.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** Formats kobo as naira with two decimals, for example 250000 -> "₦2,500.00". */
export function formatKobo(kobo: number): string {
  const sign = kobo < 0 ? '-' : '';
  const abs = Math.abs(Math.trunc(kobo));
  const naira = Math.floor(abs / 100);
  const minor = String(abs % 100).padStart(2, '0');
  return `${sign}₦${groupThousands(String(naira))}.${minor}`;
}
