import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  localToday,
  relativeDay,
  addDays,
  addWeeks,
  addMonthsToDate,
  addYearsToDate,
  formatShort,
  formatMid,
  formatLong,
  formatMonth,
  formatDayNumber,
  toPersianDigits,
  monthGrid,
  timeAgo,
} from '../shared/lib/dates.ts';

describe('dates utility library', () => {
  it('localToday returns a YYYY-MM-DD formatted date string', () => {
    const today = localToday();
    assert.match(today, /^\d{4}-\d{2}-\d{2}$/);
    const d = new Date();
    const expectedYear = String(d.getFullYear());
    assert.strictEqual(today.startsWith(expectedYear), true);
  });

  describe('relativeDay', () => {
    const baseToday = '2026-11-15';

    it('identifies Today correctly', () => {
      assert.strictEqual(relativeDay('2026-11-15', baseToday), 'Today');
    });

    it('identifies Yesterday correctly', () => {
      assert.strictEqual(relativeDay('2026-11-14', baseToday), 'Yesterday');
    });

    it('identifies Tomorrow correctly', () => {
      assert.strictEqual(relativeDay('2026-11-16', baseToday), 'Tomorrow');
    });

    it('returns null for future dates beyond tomorrow', () => {
      assert.strictEqual(relativeDay('2026-11-20', baseToday), null);
    });

    it('returns null for past dates before yesterday', () => {
      assert.strictEqual(relativeDay('2026-11-10', baseToday), null);
    });

    it('handles month/year boundaries and Persian labels', () => {
      assert.strictEqual(relativeDay('2026-01-01', '2025-12-31'), 'Tomorrow');
      assert.strictEqual(relativeDay('2025-12-31', '2026-01-01'), 'Yesterday');
      assert.strictEqual(relativeDay('2026-11-16', baseToday, 'fa'), 'فردا');
    });
  });

  describe('date arithmetic', () => {
    it('addDays correctly computes future and past days', () => {
      assert.strictEqual(addDays('2026-11-15', 1), '2026-11-16');
      assert.strictEqual(addDays('2026-11-15', -1), '2026-11-14');
      assert.strictEqual(addDays('2026-11-30', 1), '2026-12-01');
    });

    it('addWeeks adds 7-day multiples', () => {
      assert.strictEqual(addWeeks('2026-11-15', 2), '2026-11-29');
    });

    it('addMonthsToDate handles end-of-month clamping', () => {
      // Jan 31 + 1 month should clamp to Feb 28 in a non-leap year (2025)
      assert.strictEqual(addMonthsToDate('2025-01-31', 1), '2025-02-28');
      assert.strictEqual(addMonthsToDate('2024-01-31', 1), '2024-02-29');
      assert.strictEqual(addMonthsToDate('2025-01-31', -1), '2024-12-31');
    });

    it('addYearsToDate handles leap year to non-leap year', () => {
      // 2024 is leap (Feb 29), +1 year should be 2025-02-28
      assert.strictEqual(addYearsToDate('2024-02-29', 1), '2025-02-28');
      assert.strictEqual(addYearsToDate('2024-02-29', -1), '2023-02-28');
    });
  });

  describe('formatting functions', () => {
    const sample = '2026-11-15';

    it('formatShort produces short readable date', () => {
      const formatted = formatShort(sample);
      assert.ok(formatted.includes('Nov') || formatted.includes('15'));
    });

    it('formatMid produces mid readable date', () => {
      const formatted = formatMid(sample);
      assert.ok(formatted.length > 0);
    });

    it('formatLong produces full human readable date with year', () => {
      const formatted = formatLong(sample);
      assert.ok(formatted.includes('2026'));
      assert.ok(formatted.includes('November') || formatted.includes('Nov'));
    });

    it('formats Persian dates in Jalali calendar with Persian digits', () => {
      // 2026-10-24 is 2 Aban 1405 (Saturday) in Jalali
      const faShort = formatShort('2026-10-24', 'fa');
      assert.ok(faShort.includes('آبان'));
      assert.ok(faShort.includes('۲'));

      const faDay = formatDayNumber('2026-10-24', 'fa');
      assert.strictEqual(faDay, '۲');

      const faMid = formatMid('2026-10-24', 'fa');
      assert.ok(faMid.includes('شنبه') && faMid.includes('آبان'));

      const faLong = formatLong('2026-10-24', 'fa');
      assert.strictEqual(faLong, 'شنبه، ۲ آبان ۱۴۰۵');

      const faMonth = formatMonth('2026-10', 'fa');
      assert.ok(faMonth.includes('مهر') || faMonth.includes('آبان'));
    });

    it('toPersianDigits converts western digits to Persian digits correctly', () => {
      assert.strictEqual(toPersianDigits(0), '۰');
      assert.strictEqual(toPersianDigits(123456789), '۱۲۳۴۵۶۷۸۹');
      assert.strictEqual(toPersianDigits('200 tasks'), '۲۰۰ tasks');
      assert.strictEqual(toPersianDigits('14:30'), '۱۴:۳۰');
    });
  });

  describe('calendar monthGrid', () => {
    it('returns a 6x7 grid (42 days) covering the month', () => {
      const grid = monthGrid('2026-11');
      assert.strictEqual(grid.length, 6);
      for (const week of grid) {
        assert.strictEqual(week.length, 7);
      }
      // Should include all days of November 2026
      assert.ok(grid.some((w) => w.includes('2026-11-01')));
      assert.ok(grid.some((w) => w.includes('2026-11-30')));
    });
  });

  describe('timeAgo', () => {
    it('returns Just now for times less than a minute ago', () => {
      const now = Date.now();
      assert.strictEqual(timeAgo(new Date(now - 10_000).toISOString(), now), 'Just now');
    });

    it('returns minutes for recent activity', () => {
      const now = Date.now();
      assert.strictEqual(timeAgo(new Date(now - 300_000).toISOString(), now), '5 min ago');
    });

    it('returns hours for activity earlier today', () => {
      const now = Date.now();
      assert.strictEqual(timeAgo(new Date(now - 7_200_000).toISOString(), now), '2 hr ago');
    });

    it('handles exact unit boundaries and future timestamps', () => {
      const now = Date.parse('2026-11-25T12:00:00.000Z');
      const ago = (ms: number) => new Date(now - ms).toISOString();
      assert.strictEqual(timeAgo(ago(60_000), now), '1 min ago');
      assert.strictEqual(timeAgo(ago(60 * 60_000), now), '1 hr ago');
      assert.strictEqual(timeAgo(ago(24 * 60 * 60_000), now), 'Yesterday');
      assert.strictEqual(timeAgo(ago(48 * 60 * 60_000), now), '2 days ago');
      assert.strictEqual(timeAgo(ago(-60_000), now), 'Just now');
    });

    it('returns Persian text and Persian numbers for timeAgo in Persian', () => {
      const now = Date.now();
      assert.strictEqual(timeAgo(new Date(now - 10_000).toISOString(), now, 'fa'), 'همین حالا');
      assert.strictEqual(timeAgo(new Date(now - 300_000).toISOString(), now, 'fa'), '۵ دقیقه پیش');
      assert.strictEqual(timeAgo(new Date(now - 7_200_000).toISOString(), now, 'fa'), '۲ ساعت پیش');
    });
  });
});
