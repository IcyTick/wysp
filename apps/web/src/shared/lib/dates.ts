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

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
export function toPersianDigits(value: number | string): string {
  return String(value).replace(/\d/g, (digit) => PERSIAN_DIGITS[Number(digit)] ?? digit);
}

const fmt = (locale: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, o);

const shortEn = fmt('en-US', { month: 'short', day: 'numeric' });
const longEn = fmt('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
const midEn = fmt('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
const mediumEn = fmt('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const monthTitleEn = fmt('en-US', { month: 'long', year: 'numeric' });
const weekdayShortEn = fmt('en-US', { weekday: 'short' });
const dayEn = fmt('en-US', { day: 'numeric' });

const shortFa = fmt('fa-IR-u-ca-persian', { month: 'short', day: 'numeric' });
const longFa = fmt('fa-IR-u-ca-persian', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
const midFa = fmt('fa-IR-u-ca-persian', { weekday: 'long', month: 'long', day: 'numeric' });
const mediumFa = fmt('fa-IR-u-ca-persian', { month: 'short', day: 'numeric', year: 'numeric' });
const monthTitleFa = fmt('fa-IR-u-ca-persian', { month: 'long', year: 'numeric' });
const weekdayShortFa = fmt('fa-IR-u-ca-persian', { weekday: 'short' });
const dayFa = fmt('fa-IR-u-ca-persian', { day: 'numeric' });

export function formatPersianLong(d: Date): string {
  const parts = longFa.formatToParts(d);
  let weekday = '';
  let day = '';
  let month = '';
  let year = '';
  for (const part of parts) {
    if (part.type === 'weekday') weekday = part.value;
    else if (part.type === 'day') day = part.value;
    else if (part.type === 'month') month = part.value;
    else if (part.type === 'year') year = part.value;
  }
  return `${weekday}، ${day} ${month} ${year}`;
}

export const formatShort = (iso: string, lang = 'en') =>
  (lang === 'fa' ? shortFa : shortEn).format(fromISO(iso)); // Oct 23 or ۲ آبان
export const formatMedium = (iso: string, lang = 'en') =>
  (lang === 'fa' ? mediumFa : mediumEn).format(fromISO(iso)); // Oct 23, 2026 or ۲ آبان ۱۴۰۵
export const formatLong = (iso: string, lang = 'en') =>
  lang === 'fa' ? formatPersianLong(fromISO(iso)) : longEn.format(fromISO(iso)); // Saturday, October 24, 2026 or شنبه، ۲ آبان ۱۴۰۵
export const formatMid = (iso: string, lang = 'en') =>
  (lang === 'fa' ? midFa : midEn).format(fromISO(iso)); // Saturday, October 24 or شنبه ۲ آبان
export const formatMonth = (ym: string, lang = 'en') =>
  (lang === 'fa' ? monthTitleFa : monthTitleEn).format(fromISO(`${ym}-01`)); // October 2026 or آبان ۱۴۰۵
export const formatDayNumber = (iso: string, lang = 'en') =>
  (lang === 'fa' ? dayFa : dayEn).format(fromISO(iso));
export const weekdayLabel = (iso: string, lang = 'en') =>
  (lang === 'fa' ? weekdayShortFa : weekdayShortEn).format(fromISO(iso));

export const WEEKDAY_LABELS = Array.from({ length: 7 }, (_, i) => {
  const d = new Date(2026, 9, 17 + i); // 2026-10-17 is Saturday
  return weekdayLabel(
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
    'en',
  );
});

export const WEEKDAY_LABELS_FA = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];

export const getWeekdayLabels = (lang = 'en') => (lang === 'fa' ? WEEKDAY_LABELS_FA : WEEKDAY_LABELS);

/** "Today" / "Tomorrow" / "Yesterday" or null. */
export function relativeDay(iso: string, today: string, lang = 'en'): string | null {
  if (iso === today) return lang === 'fa' ? 'امروز' : 'Today';
  if (iso === addDays(today, 1)) return lang === 'fa' ? 'فردا' : 'Tomorrow';
  if (iso === addDays(today, -1)) return lang === 'fa' ? 'دیروز' : 'Yesterday';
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

export const timeAgo = (iso: string, now = Date.now(), lang = 'en'): string => {
  const isFa = lang === 'fa';
  const mins = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60_000));
  if (mins < 1) return isFa ? 'همین حالا' : 'Just now';
  if (mins < 60) return isFa ? `${toPersianDigits(mins)} دقیقه پیش` : `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return isFa ? `${toPersianDigits(hrs)} ساعت پیش` : `${hrs} hr ago`;
  const days = Math.round(hrs / 24);
  return days === 1 ? (isFa ? 'دیروز' : 'Yesterday') : isFa ? `${toPersianDigits(days)} روز پیش` : `${days} days ago`;
};
