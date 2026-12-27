// Server function: the page calls /api/summary, this calls your Apps Script.
// The Apps Script link and read key live in Vercel settings, never in the page's code.

export async function GET(): Promise<Response> {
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
