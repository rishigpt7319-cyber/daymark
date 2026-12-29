// Server function: the page calls /api/summary, this calls your Apps Script.
// The Apps Script link and read key live in Vercel settings, never in the page's code.

export async function GET(request: Request): Promise<Response> {
  // Only the owner's PIN unlocks real data. Everyone else gets made-up demo data. No PIN set means demo for everyone.
  const pin = process.env.APP_PIN;
  if (!pin || request.headers.get('x-pin') !== pin) return json(demoSummary(), 200);

  const base = process.env.APPS_SCRIPT_URL;
  const key = process.env.READ_KEY;
  if (!base || !key) return json({ error: 'not_configured' }, 500);

  try {
    const url = `${base}${base.includes('?') ? '&' : '?'}key=${encodeURIComponent(key)}`;
    const res = await fetch(url, { redirect: 'follow' });
    if (!res.ok) return json({ error: 'upstream_failed' }, 502);
    const data: unknown = await res.json();
    if (!data || typeof data !== 'object' || 'error' in data) return json({ error: 'upstream_rejected' }, 502);
    return json(data, 200);
  } catch {
    return json({ error: 'upstream_unreachable' }, 502);
  }
}

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  });
}

// ---- Demo mode -------------------------------------------------------------------------------
// Visitors without the owner's PIN only ever see this made-up data. Nothing real is read or written.
interface DemoTxn { id: string; merchant: string; label: string; at: string; amount_paise: number }

function demoSummary() {
  const DAY = 86_400_000;
  const ist = (ms: number) => new Date(ms).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const now = Date.now();
  const today = ist(now);
  const shops: [string, string, number][] = [
    ['Third Wave Coffee', 'Snacks', 260], ['Uber', 'Other', 180], ['Blinkit', 'Household expense', 420], ['HP Petrol Pump', 'Petrol', 500],
    ['Chai Point', 'Cigarette', 130], ['Zepto', 'Household expense', 310], ['Swiggy', 'Snacks', 350], ['Metro Card', 'Other', 200],
  ];
  const history: DemoTxn[] = [];
  for (let i = 0; i < 30; i++) {
    const day = ist(now - i * DAY);
    const n = i === 0 ? 2 : 1 + ((i * 5) % 3);
    for (let k = 0; k < n; k++) {
      const [merchant, label, base] = shops[(i * 3 + k * 5) % shops.length] as [string, string, number];
      const extra = i === 6 && k === 0 ? 900 : ((i + k) % 4) * 10; // one over-limit day, so the charts have a story
      history.push({ id: `demo-${i}-${k}`, merchant, label, at: `${day}T${String(8 + k * 3).padStart(2, '0')}:${String(10 + ((i * 7) % 40)).padStart(2, '0')}:00+05:30`, amount_paise: (base + extra) * 100 });
    }
  }
  history.sort((a, b) => (a.at < b.at ? 1 : -1));
  const [y, m] = today.split('-').map(Number) as [number, number];
  const cycleEnd = `${y}-${String(m).padStart(2, '0')}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, '0')}`;
  return {
    demo: true,
    date: today,
    limit_paise: 100000,
    balance_paise: 3425000,
    cycle_end: cycleEnd,
    transactions: history.filter((t) => ist(Date.parse(t.at)) === today),
    history,
  };
}
