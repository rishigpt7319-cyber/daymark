// Server function for Add Spend and Adjust Limit. The page calls /api/write; this checks the input and passes it
// to your Apps Script together with the secret read key, which only Vercel knows.
// Optional: set APP_PIN in Vercel and every write must carry that PIN (stops strangers who find your link).

const LABELS = ['Cigarette', 'Petrol', 'Snacks', 'Household expense', 'Other'];

export async function POST(request: Request): Promise<Response> {
  const base = process.env.APPS_SCRIPT_URL;
  const key = process.env.READ_KEY;
  if (!base || !key) return json({ error: 'not_configured' }, 500);

  // Writes always need the owner's PIN. If APP_PIN is not set in Vercel, nobody can write.
  const pin = process.env.APP_PIN;
  const given = request.headers.get('x-pin') ?? '';
  if (!pin || !given) return json({ error: 'pin_required' }, 401);
  if (given !== pin) return json({ error: 'wrong_pin' }, 401);

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return json({ error: 'invalid' }, 400);
  }

  let payload: Record<string, unknown>;
  if (body.action === 'add') {
    const amount = Number(body.amount);
    if (!(amount > 0 && amount <= 1_000_000)) return json({ error: 'invalid' }, 400);
    const label = LABELS.includes(String(body.label)) ? String(body.label) : 'Other';
    const merchant = typeof body.merchant === 'string' ? body.merchant.trim().slice(0, 60) : '';
    payload = { action: 'add', amount: Math.round(amount * 100) / 100, label, merchant: merchant || 'Manual entry' };
  } else if (body.action === 'limit') {
    const v = Number(body.daily_limit);
    if (!(v >= 1 && v <= 1_000_000)) return json({ error: 'invalid' }, 400);
    payload = { action: 'limit', daily_limit: Math.round(v) };
  } else if (body.action === 'settings') {
    payload = { action: 'settings' };
    if (body.daily_limit !== undefined) {
      const v = Number(body.daily_limit);
      if (!(v >= 1 && v <= 1_000_000)) return json({ error: 'invalid' }, 400);
      payload.daily_limit = Math.round(v);
    }
    if (body.balance !== undefined) {
      if (body.balance === null || body.balance === '') payload.balance = null;
      else {
        const b = Number(body.balance);
        if (!(b >= 0 && b <= 1_000_000_000)) return json({ error: 'invalid' }, 400);
        payload.balance = Math.round(b * 100) / 100;
      }
    }
    if (body.cycle_end !== undefined) {
      const d = String(body.cycle_end);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || Number.isNaN(Date.parse(`${d}T00:00:00Z`))) return json({ error: 'invalid' }, 400);
      payload.cycle_end = d;
    }
    if (Object.keys(payload).length === 1) return json({ error: 'invalid' }, 400);
  } else {
    return json({ error: 'invalid' }, 400);
  }

  try {
    const res = await fetch(base, {
      method: 'POST',
      headers: { 'content-type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ ...payload, key }),
      redirect: 'follow',
      signal: AbortSignal.timeout(20_000),
    });
    const data = (await res.json()) as { ok?: boolean; error?: string };
    if (!res.ok || !data.ok) return json({ error: 'upstream_rejected' }, 502);
    return json({ ok: true }, 200);
  } catch {
    return json({ error: 'upstream_unreachable' }, 502);
  }
}

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
}
