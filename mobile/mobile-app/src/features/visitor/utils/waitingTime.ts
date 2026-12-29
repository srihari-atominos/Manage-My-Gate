import { localeFor } from '@/src/utils/i18n/locale';

type Translate = (key: string, fallback: string, params?: Record<string, any>) => string;

/** "40 sec", "12 min 5 sec", "2 hr 15 min", "6 days 1 hr": the two largest parts, so it reads at a glance. */
export function waitingTime(ms: number, t: Translate): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const s = total % 60;
  const m = Math.floor(total / 60) % 60;
  const h = Math.floor(total / 3600) % 24;
  const d = Math.floor(total / 86400);
  if (d === 1) return t('gate_wait_day', '1 day {h} hr', { h });
  if (d > 1) return t('gate_wait_days', '{d} days {h} hr', { d, h });
  if (h > 0) return t('gate_wait_hours', '{h} hr {m} min', { h, m });
  if (m > 0) return t('gate_wait_minutes', '{m} min {s} sec', { m, s });
  return t('gate_wait_seconds', '{s} sec', { s });
}

/** The time alone for today, with the date for any other day. */
export function askedAtText(iso: string | undefined, now: number, language: string, t: Translate): string {
  if (!iso) return '';
  const asked = new Date(iso);
  const time = asked.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (asked.toDateString() === new Date(now).toDateString()) return t('gate_asked_at', 'Asked at {time}', { time });
  const date = asked.toLocaleDateString(localeFor(language), { day: 'numeric', month: 'short' });
  return t('gate_asked_on', 'Asked on {date}, {time}', { date, time });
}
