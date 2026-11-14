/** Calendar-date helpers. Dates are plain `YYYY-MM-DD` strings everywhere (no time zones), like the API. */
const pad = (n: number) => String(n).padStart(2, '0');
export const toISO = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;

export function localToday(now = new Date()): string {
  return toISO(now.getFullYear(), now.getMonth() + 1, now.getDate());
}
/** Local-midnight Date for an ISO date (never parse ISO with `new Date(iso)` — that's UTC). */
export const fromISO = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d);
};
export const dateToISO = (d: Date) => toISO(d.getFullYear(), d.getMonth() + 1, d.getDate());
export const addDays = (iso: string, n: number) => {
  const d = fromISO(iso);
  d.setDate(d.getDate() + n);
  return dateToISO(d);
};
export const addWeeks = (iso: string, n: number) => addDays(iso, n * 7);
export const monthOf = (iso: string) => iso.slice(0, 7);
export const addMonths = (ym: string, n: number) => {
  const [y, m] = ym.split('-').map(Number) as [number, number];
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
};
export const addMonthsToDate = (iso: string, n: number): string => {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  const targetYear = y + Math.floor((m - 1 + n) / 12);
  const targetMonth = (((m - 1 + n) % 12) + 12) % 12;
  const daysInTargetMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
  const clampedDay = Math.min(d, daysInTargetMonth);
  return toISO(targetYear, targetMonth + 1, clampedDay);
};
export const addYearsToDate = (iso: string, n: number): string => {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  const targetYear = y + n;
  const daysInTargetMonth = new Date(targetYear, m, 0).getDate();
  const clampedDay = Math.min(d, daysInTargetMonth);
  return toISO(targetYear, m, clampedDay);
};

const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-US', o);
const short = fmt({ month: 'short', day: 'numeric' });
const long = fmt({ weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
const mid = fmt({ weekday: 'long', month: 'long', day: 'numeric' });
const medium = fmt({ month: 'short', day: 'numeric', year: 'numeric' });
const monthTitle = fmt({ month: 'long', year: 'numeric' });
const weekdayShort = fmt({ weekday: 'short' });

export const formatShort = (iso: string) => short.format(fromISO(iso)); // Oct 23
export const formatMedium = (iso: string) => medium.format(fromISO(iso)); // Oct 23, 2026
export const formatLong = (iso: string) => long.format(fromISO(iso)); // Saturday, October 24, 2026
export const formatMid = (iso: string) => mid.format(fromISO(iso)); // Saturday, October 24
export const formatMonth = (ym: string) => monthTitle.format(fromISO(`${ym}-01`)); // October 2026
export const weekdayLabel = (iso: string) => weekdayShort.format(fromISO(iso));
export const WEEKDAY_LABELS = Array.from({ length: 7 }, (_, i) => {
  const d = new Date(2026, 9, 17 + i); // 2026-10-17 is Saturday
  return weekdayLabel(
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
  );
});

/** "Today" / "Tomorrow" / "Yesterday" or null. */
export function relativeDay(iso: string, today: string): string | null {
  if (iso === today) return 'Today';
  if (iso === addDays(today, 1)) return 'Tomorrow';
  if (iso === addDays(today, -1)) return 'Yesterday';
  return null;
}

/** 6×7 grid of ISO dates for a month, weeks starting Saturday. */
export function monthGrid(ym: string): string[][] {
  const first = fromISO(`${ym}-01`);
  const offset = (first.getDay() + 1) % 7; // Saturday = 0
  const start = addDays(dateToISO(first), -offset);
  return Array.from({ length: 6 }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => addDays(start, w * 7 + d)),
  );
}

export const timeAgo = (iso: string, now = Date.now()): string => {
  const mins = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60_000));
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} hr ago`;
  const days = Math.round(hrs / 24);
  return days === 1 ? 'Yesterday' : `${days} days ago`;
};
