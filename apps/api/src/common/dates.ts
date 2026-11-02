export const parseDate = (s: string) => new Date(`${s}T00:00:00Z`);
export const formatDate = (d: Date) => d.toISOString().slice(0, 10);
export const parseTime = (s: string) => new Date(`1970-01-01T${s}:00Z`);
export const formatTime = (d: Date) => d.toISOString().slice(11, 16);

/** Today's calendar date (YYYY-MM-DD) in an IANA time zone; falls back to UTC for unknown zones. */
export function todayIn(timeZone: string, now = new Date()): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(now);
  } catch {
    return now.toISOString().slice(0, 10);
  }
}
