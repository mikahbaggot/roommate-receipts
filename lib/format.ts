const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

// Format a whole number of cents as dollars, e.g. 1234 → "$12.34".
export function formatCents(cents: number): string {
  return money.format(cents / 100);
}

// Cents → "12.34" for pre-filling an amount input.
export function centsToInput(cents: number): string {
  return (cents / 100).toFixed(2);
}

// "12.34", "$12.34", "12" → 1234. Returns null if it isn't a valid amount.
export function parseMoneyToCents(value: string): number | null {
  const cleaned = value.replace(/[$,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const [whole, fraction = ""] = cleaned.split(".");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}

// Dates are stored as "YYYY-MM-DD". The app uses this time zone to decide
// what "today" is (Washington State is on Pacific time).
export const APP_TIME_ZONE = "America/Los_Angeles";

export function todayISO(now: Date = new Date()): string {
  // en-CA formats dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function isValidISODate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return (
    date.getUTCFullYear() === y &&
    date.getUTCMonth() === m - 1 &&
    date.getUTCDate() === d
  );
}

function parts(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return { y, m, d };
}

// "2026-12-05" → "Dec 5, 2026"
export function formatDate(iso: string): string {
  const { y, m, d } = parts(iso);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

// "2026-12" → "December 2026"
export function formatMonth(iso: string): string {
  const { y, m } = parts(iso);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

// Same day next month; Jan 31 → Feb 28 (or 29) instead of rolling into March.
export function addOneMonth(iso: string): string {
  const { y, m, d } = parts(iso);
  const nextMonthIndex = m; // 0-based index of the following month
  const year = y + Math.floor(nextMonthIndex / 12);
  const month = (nextMonthIndex % 12) + 1;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const day = Math.min(d, daysInMonth);
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

// Whole days from `fromISO` to `toISO` (negative if `toISO` is earlier).
export function daysBetween(fromISO: string, toISO: string): number {
  const a = parts(fromISO);
  const b = parts(toISO);
  const ms = Date.UTC(b.y, b.m - 1, b.d) - Date.UTC(a.y, a.m - 1, a.d);
  return Math.round(ms / 86_400_000);
}
