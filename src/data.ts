import { useEffect, useState } from 'react';
import type { ApiSummary, ApiTransaction } from './types';
import { savedPin } from './write';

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
  history: [
    { id: 'd1', merchant: 'Third Wave Coffee', label: 'Snacks', at: '2026-12-24T12:40:00+05:30', amount_paise: 26000 },
    { id: 'd2', merchant: 'Uber', label: 'Other', at: '2026-12-24T10:15:00+05:30', amount_paise: 18000 },
    { id: 'd3', merchant: 'Blinkit', label: 'Household expense', at: '2026-12-24T09:02:00+05:30', amount_paise: 11000 },
    { id: 'd4', merchant: 'HP Petrol Pump', label: 'Petrol', at: '2026-12-23T18:20:00+05:30', amount_paise: 50000 },
    { id: 'd5', merchant: 'Chai Point', label: 'Cigarette', at: '2026-12-23T11:05:00+05:30', amount_paise: 13000 },
    { id: 'd6', merchant: 'Zepto', label: 'Household expense', at: '2026-12-22T20:10:00+05:30', amount_paise: 42000 },
    { id: 'd7', merchant: 'Third Wave Coffee', label: 'Snacks', at: '2026-12-21T16:45:00+05:30', amount_paise: 31000 },
    { id: 'd8', merchant: 'Uber', label: 'Other', at: '2026-12-20T22:30:00+05:30', amount_paise: 64000 },
  ],
};

// Published builds read your live data. Local development shows the demo numbers.
const API = (import.meta.env.VITE_API_URL as string | undefined) ?? (import.meta.env.PROD ? '/api/summary' : undefined);
const POLL_MS = 15_000;

async function fetchSummary(): Promise<ApiSummary> {
  if (!API) return DEMO;
  const pin = savedPin();
  const res = await fetch(API, { headers: { accept: 'application/json', ...(pin ? { 'x-pin': pin } : {}) } });
  if (!res.ok) throw new Error(`summary ${res.status}`);
  return (await res.json()) as ApiSummary;
}

/** Loads the summary, then refreshes it every 15 seconds and whenever the app comes back to the foreground. */
export function useSummary() {
  const [data, setData] = useState<ApiSummary | null>(null);
  const [offline, setOffline] = useState(false);
  const [tick, setTick] = useState(0);
  // In demo mode nothing is saved anywhere: Add Spend and Adjust Limit only change what this visitor sees
  const [local, setLocal] = useState<{ txns: ApiTransaction[]; limit?: number; balance?: number | null; cycleEnd?: string }>({ txns: [] });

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
  }, [tick]);

  /** Fetch again right now (used after saving a spend or a new limit). */
  const reload = () => setTick((n) => n + 1);

  const demoApply = (p: Record<string, unknown>) =>
    setLocal((l) => {
      if (p.action === 'add') {
        const t: ApiTransaction = { id: `local-${Date.now()}`, merchant: String(p.merchant || 'Manual entry'), label: String(p.label || 'Other'), at: new Date().toISOString(), amount_paise: Math.round(Number(p.amount) * 100) };
        return { ...l, txns: [t, ...l.txns] };
      }
      return {
        ...l,
        ...(p.daily_limit !== undefined ? { limit: Math.round(Number(p.daily_limit) * 100) } : {}),
        ...(p.balance !== undefined ? { balance: p.balance === null ? null : Math.round(Number(p.balance) * 100) } : {}),
        ...(p.cycle_end !== undefined ? { cycleEnd: String(p.cycle_end) } : {}),
      };
    });

  const shown: ApiSummary | null =
    data && data.demo
      ? {
          ...data,
          limit_paise: local.limit ?? data.limit_paise,
          balance_paise: local.balance !== undefined ? local.balance : data.balance_paise === null ? null : data.balance_paise - local.txns.reduce((a, t) => a + t.amount_paise, 0),
          cycle_end: local.cycleEnd ?? data.cycle_end,
          transactions: [...local.txns, ...data.transactions],
          history: [...local.txns, ...(data.history ?? data.transactions)],
        }
      : data;

  return { data: shown, offline, reload, demoApply };
}
