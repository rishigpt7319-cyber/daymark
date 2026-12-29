// Voice bot server function. Flow: audio -> Sarvam speech-to-text -> your real numbers (computed here, in code)
// -> Sarvam chat words the answer -> Sarvam text-to-speech. The Sarvam key lives only in Vercel settings.
// Nothing is stored or logged: not the audio, not the question, not the answer.

const SARVAM = 'https://api.sarvam.ai';
const MAX_AUDIO_BYTES = 3_000_000;
const MAX_TEXT = 300;

interface Txn { merchant: string; label: string; at: string; amount_paise: number }
interface Summary { date: string; limit_paise: number; balance_paise: number | null; cycle_end: string; transactions: Txn[]; history?: Txn[] }

export async function POST(request: Request): Promise<Response> {
  const sarvamKey = process.env.SARVAM_API_KEY;
  if (!sarvamKey) return json({ error: 'not_configured' }, 500);

  // 1. The question: typed text, or recorded audio
  let question = '';
  try {
    if ((request.headers.get('content-type') ?? '').includes('application/json')) {
      const body = (await request.json()) as { text?: unknown };
      question = typeof body.text === 'string' ? body.text.trim().slice(0, MAX_TEXT) : '';
    } else {
      const form = await request.formData();
      const file = form.get('audio');
      if (!file || typeof file === 'string' || typeof file.arrayBuffer !== 'function') return json({ error: 'stt_failed', detail: 'no audio received' }, 400);
      if (file.size === 0 || file.size > MAX_AUDIO_BYTES) return json({ error: 'stt_failed', detail: `audio size ${file.size} bytes not accepted` }, 400);
      const bytes = await file.arrayBuffer();
      const name = (file as File).name || 'speech.wav';
      const out = new FormData();
      out.append('file', new Blob([bytes], { type: file.type || 'audio/wav' }), name);
      out.append('model', 'saaras:v4');
      const lang = String(form.get('lang') ?? '');
      out.append('language_code', ['en-IN', 'hi-IN', 'unknown'].includes(lang) ? lang : 'en-IN');
      out.append('mode', 'transcribe');
      const res = await fetch(`${SARVAM}/speech-to-text`, { method: 'POST', headers: { 'api-subscription-key': sarvamKey }, body: out, signal: AbortSignal.timeout(20_000) });
      if (!res.ok) {
        // Only Sarvam's own status and error text is passed on, never your audio or words
        const why = (await res.text().catch(() => '')).replace(/\s+/g, ' ').slice(0, 220);
        return json({ error: 'stt_failed', detail: `Sarvam ${res.status} (${file.type || 'unknown type'}, ${file.size} bytes, ${name}): ${why}` }, 502);
      }
      const data = (await res.json()) as { transcript?: string };
      question = (data.transcript ?? '').trim().slice(0, MAX_TEXT);
      if (!question) return json({ error: 'empty_speech' }, 422);
    }
  } catch (e) {
    return json({ error: 'stt_failed', detail: `server error: ${e instanceof Error ? e.message.slice(0, 160) : 'unknown'}` }, 502);
  }
  if (!question) return json({ error: 'empty_speech' }, 422);

  // 2. Your numbers, worked out here in code (the AI never does the arithmetic)
  const pin = process.env.APP_PIN;
  const unlocked = Boolean(pin) && request.headers.get('x-pin') === pin;
  const summary = unlocked ? await loadSummary() : (demoSummary() as Summary);
  if (!summary) return json({ error: 'data_unavailable' }, 502);
  const facts = buildFacts(summary);

  // 3. The reply, worded by Sarvam's chat model
  let reply = '';
  try {
    const res = await fetch(`${SARVAM}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${sarvamKey}`, 'api-subscription-key': sarvamKey },
      body: JSON.stringify({
        model: 'sarvam-105b-conversations',
        temperature: 0.3,
        max_tokens: 300,
        messages: [
          { role: 'system', content: SYSTEM },
          { role: 'user', content: `FACTS (the only numbers you may use):\n${facts}\n\nQUESTION: ${question}` },
        ],
      }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) return json({ error: 'chat_failed' }, 502);
    const data = (await res.json()) as { choices?: { message?: { content?: string | null } }[] };
    reply = (data.choices?.[0]?.message?.content ?? '').replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  } catch {
    return json({ error: 'chat_failed' }, 502);
  }
  if (!reply) return json({ error: 'chat_failed' }, 502);

  // 4. The voice. If this fails the written answer is still returned.
  let audio: string | null = null;
  try {
    const devanagari = (reply.match(/[\u0900-\u097F]/g) ?? []).length;
    const speaker = process.env.SARVAM_SPEAKER;
    const res = await fetch(`${SARVAM}/text-to-speech`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'api-subscription-key': sarvamKey },
      body: JSON.stringify({
        text: reply.slice(0, 2500),
        language_code: devanagari > reply.length * 0.2 ? 'hi-IN' : 'en-IN',
        model: 'bulbul:v4-flash',
        output_audio_codec: 'mp3',
        speech_sample_rate: 24000,
        enable_preprocessing: true,
        ...(speaker ? { speaker } : {}),
      }),
      signal: AbortSignal.timeout(20_000),
    });
    if (res.ok) audio = ((await res.json()) as { audios?: string[] }).audios?.[0] ?? null;
  } catch {
    audio = null;
  }

  return json({ transcript: question, reply, audio }, 200);
}

const SYSTEM = [
  'You are the spending assistant inside the Daymark app. You talk to one person about their own daily spending.',
  'Use ONLY the numbers in FACTS. Never invent, estimate or calculate new numbers. If the answer is not in FACTS, say you do not have that.',
  'Reply in the language the person used (English, Hindi, or Hinglish in simple words). Keep it to 1 to 3 short sentences that sound natural when read aloud.',
  'Write amounts like "rupees 550". Plain text only: no markdown, lists, symbols or emojis.',
  'Stay on spending, limits and saving habits. You do not give investment, stock, tax or loan advice. If asked, say politely that you only help with spending.',
].join(' ');

async function loadSummary(): Promise<Summary | null> {
  const base = process.env.APPS_SCRIPT_URL;
  const key = process.env.READ_KEY;
  if (!base || !key) return null;
  try {
    const res = await fetch(`${base}${base.includes('?') ? '&' : '?'}key=${encodeURIComponent(key)}`, { redirect: 'follow', signal: AbortSignal.timeout(15_000) });
    if (!res.ok) return null;
    const data = (await res.json()) as Summary | { error: string };
    return 'error' in data ? null : data;
  } catch {
    return null;
  }
}

const inr = (paise: number) => {
  const r = paise / 100;
  return `Rs ${Number.isInteger(r) ? r : r.toFixed(2)}`;
};
const dayOf = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
const timeOf = (iso: string) => new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
const sum = (l: Txn[]) => l.reduce((a, t) => a + t.amount_paise, 0);

function category(label: string): string {
  const l = label.toLowerCase();
  if (l.startsWith('cig')) return 'Cigarettes';
  if (l.startsWith('petrol')) return 'Petrol';
  if (l.startsWith('snack')) return 'Snacks';
  if (l.startsWith('household')) return 'Household';
  return 'Others';
}

function buildFacts(s: Summary): string {
  const all = s.history ?? s.transactions;
  const spentToday = sum(s.transactions);
  const left = s.limit_paise - spentToday;
  const lines: string[] = [];
  lines.push(`Today is ${s.date}. Daily limit: ${inr(s.limit_paise)}. Spent today: ${inr(spentToday)}. ` +
    (left >= 0 ? `Left today: ${inr(left)}.` : `Over today's limit by ${inr(-left)}.`));
  lines.push(s.transactions.length
    ? `Today's spends: ${s.transactions.map((t) => `${t.merchant || 'unknown payee'} ${inr(t.amount_paise)} (${category(t.label)}, ${timeOf(t.at)})`).join('; ')}.`
    : 'No spends recorded today yet.');

  const base = Date.parse(`${s.date}T12:00:00+05:30`);
  const dayList = (n: number) => Array.from({ length: n }, (_, i) => dayOf(new Date(base - i * 86_400_000).toISOString()));
  const week = new Set(dayList(7));
  const weekTxns = all.filter((t) => week.has(dayOf(t.at)));
  const days7 = dayList(7).map((d) => `${d}: ${inr(sum(all.filter((t) => dayOf(t.at) === d)))}`);
  lines.push(`Last 7 days total: ${inr(sum(weekTxns))}. Per day: ${days7.join(', ')}.`);
  lines.push(`Last 30 days total: ${inr(sum(all))} across ${all.length} payments.`);

  const byCat = new Map<string, number>();
  for (const t of all) byCat.set(category(t.label), (byCat.get(category(t.label)) ?? 0) + t.amount_paise);
  if (byCat.size) lines.push(`Last 30 days by category: ${[...byCat.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${inr(v)}`).join(', ')}.`);

  const byPayee = new Map<string, number>();
  for (const t of all) byPayee.set(t.merchant || 'unknown payee', (byPayee.get(t.merchant || 'unknown payee') ?? 0) + t.amount_paise);
  if (byPayee.size) lines.push(`Top payees in 30 days: ${[...byPayee.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${k} ${inr(v)}`).join(', ')}.`);

  const biggest = [...all].sort((a, b) => b.amount_paise - a.amount_paise)[0];
  if (biggest) lines.push(`Biggest single spend in 30 days: ${inr(biggest.amount_paise)} at ${biggest.merchant || 'unknown payee'} on ${dayOf(biggest.at)}.`);

  const daysLeft = Math.max(0, Math.round((Date.parse(`${s.cycle_end}T00:00:00+05:30`) - Date.parse(`${s.date}T00:00:00+05:30`)) / 86_400_000));
  lines.push(`Cycle ends ${s.cycle_end} (${daysLeft} days left).` + (s.balance_paise === null ? ' Total balance: not set.' : ` Total balance: ${inr(s.balance_paise)}.`));
  return lines.join('\n');
}

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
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
