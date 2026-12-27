import { CATEGORIES, toCategory } from './categories';
import type { Category } from './categories';
import type { ApiTransaction } from './types';

/** yyyy-mm-dd in India time for an ISO timestamp. */
export const istDay = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

/** The last n days ending today (oldest first), each with its total spend. */
export function lastDays(history: ApiTransaction[], today: string, n: number) {
  const base = Date.parse(`${today}T12:00:00+05:30`);
  const totals = new Map<string, number>();
  for (const t of history) totals.set(istDay(t.at), (totals.get(istDay(t.at)) ?? 0) + t.amount_paise);
  return Array.from({ length: n }, (_, i) => {
    const day = istDay(new Date(base - (n - 1 - i) * 86_400_000).toISOString());
    return { day, total: totals.get(day) ?? 0 };
  });
}

export const weekdayShort = (day: string) =>
  new Date(`${day}T12:00:00+05:30`).toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'Asia/Kolkata' });

export const dayHeading = (day: string) =>
  new Date(`${day}T12:00:00+05:30`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });

export function categoryTotals(list: ApiTransaction[]): [Category, number][] {
  const m = new Map<Category, number>(CATEGORIES.map((c) => [c, 0]));
  for (const t of list) m.set(toCategory(t.label), (m.get(toCategory(t.label)) ?? 0) + t.amount_paise);
  return [...m.entries()];
}

export function topPayees(list: ApiTransaction[], n: number): { name: string; total: number; count: number }[] {
  const m = new Map<string, { name: string; total: number; count: number }>();
  for (const t of list) {
    const key = (t.merchant || 'Unknown payee').trim().toLowerCase();
    const cur = m.get(key) ?? { name: t.merchant || 'Unknown payee', total: 0, count: 0 };
    cur.total += t.amount_paise;
    cur.count += 1;
    m.set(key, cur);
  }
  return [...m.values()].sort((a, b) => b.total - a.total).slice(0, n);
}
