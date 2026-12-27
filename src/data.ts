import { useEffect, useState } from 'react';
import type { ApiSummary } from './types';

// Demo numbers that match the Figma design. Used until VITE_API_URL is set.
export const DEMO: ApiSummary = {
  date: '2026-12-24',
  limit_paise: 200000,
  balance_paise: 3420000,
  cycle_end: '2026-12-31',
  transactions: [
    { id: 'd1', merchant: 'Third Wave Coffee', label: 'Snacks', at: '2026-12-24T12:40:00+05:30', amount_paise: 26000 },
    { id: 'd2', merchant: 'Uber', label: 'Other', at: '2026-12-24T10:15:00+05:30', amount_paise: 18000 },
    { id: 'd3', merchant: 'Blinkit', label: 'Household expense', at: '2026-12-24T09:02:00+05:30', amount_paise: 11000 },
  ],
};

// Published builds read your live data. Local development shows the demo numbers.
const API = (import.meta.env.VITE_API_URL as string | undefined) ?? (import.meta.env.PROD ? '/api/summary' : undefined);
const POLL_MS = 15_000;

async function fetchSummary(): Promise<ApiSummary> {
  if (!API) return DEMO;
  const res = await fetch(API, { headers: { accept: 'application/json' } });
  if (!res.ok) throw new Error(`summary ${res.status}`);
  return (await res.json()) as ApiSummary;
}

/** Loads the summary, then refreshes it every 15 seconds and whenever the app comes back to the foreground. */
export function useSummary() {
  const [data, setData] = useState<ApiSummary | null>(null);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    let alive = true;
    const load = () =>
      fetchSummary()
        .then((d) => alive && (setData(d), setOffline(false)))
        .catch(() => alive && setOffline(true));
    load();
    const timer = setInterval(load, POLL_MS);
    const onVisible = () => document.visibilityState === 'visible' && load();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      alive = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  return { data, offline };
}
