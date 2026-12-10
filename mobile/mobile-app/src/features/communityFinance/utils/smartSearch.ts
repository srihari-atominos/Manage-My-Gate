import { formatINR } from './financeFormatters';

export interface SmartSearchResult {
  /** Words left over after the smart parts were understood, used for the plain text search. */
  text: string;
  minAmount?: number;
  maxAmount?: number;
  type?: 'income' | 'expense';
  startDate?: string;
  endDate?: string;
  /** Short labels shown under the search box so the admin sees how the words were understood. */
  chips: string[];
}

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;

/** "5k" -> 5000, "2.5 lakh" -> 250000, "₹5,000" -> 5000. */
const toAmount = (raw: string, unit?: string): number | undefined => {
  const n = Number(raw.replace(/,/g, ''));
  if (!Number.isFinite(n)) return undefined;
  const u = (unit || '').toLowerCase();
  if (u === 'k') return n * 1000;
  if (u === 'lakh' || u === 'lakhs' || u === 'lac' || u === 'l') return n * 100000;
  if (u === 'cr' || u === 'crore') return n * 10000000;
  return n;
};

const NUM = '₹?\\s*([0-9][0-9,]*(?:\\.[0-9]+)?)\\s*(k|lakhs?|lac|crore|cr)?';
const ABOVE = new RegExp(`\\b(?:above|over|more than|greater than|at least|min)\\s*${NUM}|>\\s*${NUM}`, 'i');
const BELOW = new RegExp(`\\b(?:below|under|less than|up to|upto|at most|max)\\s*${NUM}|<\\s*${NUM}`, 'i');
const INCOME = /\b(income|inflows?|collections?|received|collected)\b/i;
const EXPENSE = /\b(expenses?|outflows?|spent|spending|paid out)\b/i;

/**
 * Understands phrases such as "plumber april above 5000" without any special syntax.
 * Anything it does not recognise stays in `text` and is searched as normal words.
 */
export const parseSmartSearch = (input: string, now: Date = new Date()): SmartSearchResult => {
  let rest = ` ${input || ''} `;
  const out: SmartSearchResult = { text: '', chips: [] };

  const take = (re: RegExp, apply: (m: RegExpMatchArray) => void) => {
    const m = rest.match(re);
    if (!m) return;
    apply(m);
    rest = rest.replace(m[0], ' ');
  };

  take(ABOVE, (m) => {
    const v = toAmount(m[1] ?? m[3], m[2] ?? m[4]);
    if (v !== undefined) {
      out.minAmount = v;
      out.chips.push(`Above ${formatINR(v)}`);
    }
  });
  take(BELOW, (m) => {
    const v = toAmount(m[1] ?? m[3], m[2] ?? m[4]);
    if (v !== undefined) {
      out.maxAmount = v;
      out.chips.push(`Below ${formatINR(v)}`);
    }
  });

  // Month with an optional year: "april", "apr 2026". A month with no year means its most recent occurrence.
  const monthRe = new RegExp(`\\b(${MONTHS.map((m) => `${m}|${m.slice(0, 3)}`).join('|')})\\b(?:\\s+(20\\d{2}))?`, 'i');
  take(monthRe, (m) => {
    const idx = MONTHS.findIndex((name) => name === m[1].toLowerCase() || name.slice(0, 3) === m[1].toLowerCase());
    if (idx < 0) return;
    let year = m[2] ? Number(m[2]) : now.getFullYear();
    if (!m[2] && idx > now.getMonth()) year -= 1;
    const last = new Date(year, idx + 1, 0).getDate();
    out.startDate = ymd(year, idx + 1, 1);
    out.endDate = ymd(year, idx + 1, last);
    out.chips.push(`${MONTHS[idx][0].toUpperCase()}${MONTHS[idx].slice(1)} ${year}`);
  });

  if (EXPENSE.test(rest)) {
    out.type = 'expense';
    out.chips.push('Money out');
    rest = rest.replace(EXPENSE, ' ');
  } else if (INCOME.test(rest)) {
    out.type = 'income';
    out.chips.push('Money in');
    rest = rest.replace(INCOME, ' ');
  }

  out.text = rest.replace(/\s+/g, ' ').trim();
  if (out.text) out.chips.unshift(`"${out.text}"`);
  return out;
};
