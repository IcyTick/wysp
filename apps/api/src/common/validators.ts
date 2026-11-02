import { registerDecorator, type ValidationOptions } from 'class-validator';

/** `YYYY-MM-DD` that is a REAL calendar date (rejects 2026-02-31). */
export function isCalendarDate(v: unknown): v is string {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

export function isClockTime(v: unknown): v is string {
  return typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
}

const make =
  (name: string, test: (v: unknown) => boolean, message: string) =>
  (opts?: ValidationOptions) =>
  (target: object, property: string) =>
    registerDecorator({
      name,
      target: target.constructor,
      propertyName: property,
      options: { message, ...opts },
      validator: { validate: test },
    });

export const IsCalendarDate = make(
  'isCalendarDate',
  isCalendarDate,
  'Use a valid date (YYYY-MM-DD).',
);
export const IsClockTime = make('isClockTime', isClockTime, 'Use a valid time (HH:mm, 24-hour).');
