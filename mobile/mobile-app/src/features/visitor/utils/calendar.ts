import { toLocalDateKey } from './localDate';

/** A calendar day, month or year on this phone. */
export type PeriodUnit = 'DAY' | 'MONTH' | 'YEAR';
export interface Period {
  unit: PeriodUnit;
  /** Any moment inside the period. */
  date: Date;
}

/** From its first moment up to, not including, the first moment after it. */
export function periodRange({ unit, date }: Period): { from: Date; to: Date } {
  const [y, m, d] = [date.getFullYear(), date.getMonth(), date.getDate()];
  if (unit === 'DAY') return { from: new Date(y, m, d), to: new Date(y, m, d + 1) };
  if (unit === 'MONTH') return { from: new Date(y, m, 1), to: new Date(y, m + 1, 1) };
  return { from: new Date(y, 0, 1), to: new Date(y + 1, 0, 1) };
}

export const periodLabel = ({ unit, date }: Period, locale: string): string =>
  date.toLocaleDateString(locale, {
    ...(unit === 'DAY' ? { day: 'numeric' } : {}),
    ...(unit === 'YEAR' ? {} : { month: unit === 'DAY' ? 'short' : 'long' }),
    year: 'numeric',
  });

/** "2026-12-29", "2026-12" or "2026": safe in a file name. */
export const periodKey = ({ unit, date }: Period): string =>
  toLocalDateKey(date).slice(0, unit === 'DAY' ? 10 : unit === 'MONTH' ? 7 : 4);

/** The day `key` ("2026-12-29") names, on this phone. */
export const fromDateKey = (key: string): Date => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const addDays = (date: Date, days: number): Date =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);

/** The same day in a later month, or that month's last day when it is shorter. */
export const addMonths = (date: Date, months: number): Date => {
  const lastDay = new Date(date.getFullYear(), date.getMonth() + months + 1, 0).getDate();
  return new Date(date.getFullYear(), date.getMonth() + months, Math.min(date.getDate(), lastDay));
};

export const endOfDay = (date: Date): Date =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999);
