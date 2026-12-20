/** Formatting helpers. Money is always handled as integer kobo (1 naira = 100 kobo). */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WAT_OFFSET_MS = 60 * 60 * 1000; // West Africa Time is UTC+1, no daylight saving.

function withCommas(value: number): string {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** 2450000 -> "₦24,500.00", -250000 -> "-₦2,500.00" */
export function formatKobo(kobo: number): string {
  const safe = Number.isFinite(kobo) ? Math.round(kobo) : 0;
  const abs = Math.abs(safe);
  const naira = Math.floor(abs / 100);
  const koboPart = abs % 100;
  const body = `₦${withCommas(naira)}.${String(koboPart).padStart(2, '0')}`;
  return safe < 0 ? `-${body}` : body;
}

/** Shows a plus or minus sign based on the money direction. */
export function formatSignedKobo(kobo: number, direction: 'in' | 'out'): string {
  return `${direction === 'in' ? '+' : '-'}${formatKobo(Math.abs(kobo))}`;
}

/** Parses user input in naira ("2,500.50") to integer kobo. Returns null for invalid input. */
export function parseNairaToKobo(input: string): number | null {
  const clean = input.replace(/[,\s₦]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return null;
  const [whole, frac = ''] = clean.split('.');
  const kobo = Number(whole) * 100 + Number((frac + '00').slice(0, 2));
  return Number.isSafeInteger(kobo) ? kobo : null;
}

export function digitsOnly(value: string): string {
  return value.replace(/\D/g, '');
}

/** 0123456789 -> "0123 4567 89" (matches the mockup account format). */
export function formatAccountNumber(accountNumber: string): string {
  const d = digitsOnly(accountNumber);
  if (d.length !== 10) return d;
  return `${d.slice(0, 4)} ${d.slice(4, 8)} ${d.slice(8)}`;
}

/** +234 803 451 8920 -> "0803 451 8920" style display. */
export function formatPhone(value: string): string {
  let d = digitsOnly(value);
  if (d.startsWith('234')) d = `0${d.slice(3)}`;
  if (d.length === 11) return `${d.slice(0, 4)} ${d.slice(4, 7)} ${d.slice(7)}`;
  if (d.length === 10) return `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}`;
  return value;
}

/** Masks a phone number for the OTP screen: "+234 803 *** 8920" */
export function maskPhone(value: string): string {
  const d = digitsOnly(value);
  const local = (d.startsWith('234') ? d.slice(3) : d.startsWith('0') ? d.slice(1) : d).padStart(10, '•');
  return `+234 ${local.slice(0, 3)} *** ${local.slice(6)}`;
}

export function initials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CW';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/* ---------- Dates (shown in West Africa Time, UTC+1) ---------- */

function watParts(iso: string) {
  const d = new Date(new Date(iso).getTime() + WAT_OFFSET_MS);
  return {
    day: d.getUTCDate(),
    month: MONTHS[d.getUTCMonth()],
    year: d.getUTCFullYear(),
    hours24: d.getUTCHours(),
    minutes: String(d.getUTCMinutes()).padStart(2, '0'),
  };
}

/** "12 Dec 2026, 4:10 PM" */
export function formatDateTime(iso: string): string {
  const p = watParts(iso);
  const hour12 = p.hours24 % 12 || 12;
  const ampm = p.hours24 >= 12 ? 'PM' : 'AM';
  return `${p.day} ${p.month} ${p.year}, ${hour12}:${p.minutes} ${ampm}`;
}

/** "12 Dec 2026" */
export function formatDate(iso: string): string {
  const p = watParts(iso);
  return `${p.day} ${p.month} ${p.year}`;
}

/** "4:10 PM" */
export function formatTime(iso: string): string {
  const p = watParts(iso);
  const hour12 = p.hours24 % 12 || 12;
  const ampm = p.hours24 >= 12 ? 'PM' : 'AM';
  return `${hour12}:${p.minutes} ${ampm}`;
}

/** "Dec 2026" */
export function formatMonthYear(iso: string): string {
  const p = watParts(iso);
  return `${p.month} ${p.year}`;
}

/** Remaining time as "m:ss", never negative. */
export function formatCountdown(remainingMs: number): string {
  const total = Math.max(0, Math.ceil(remainingMs / 1000));
  const m = Math.floor(total / 60);
  const s = String(total % 60).padStart(2, '0');
  return `${m}:${s}`;
}
