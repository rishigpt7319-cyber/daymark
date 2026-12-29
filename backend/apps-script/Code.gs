// UPI expense tracker: iPhone Shortcut -> this script -> Google Sheet
const SECRET = 'CHANGE_ME_PASSWORD'; // password the iPhone Shortcut sends. Pick your own.
const DAILY_LIMIT = 1000;

function parseSms(text) {
  // Drop the "Not you?" footer so its phone number isn't read as the payee
  const t = String(text).replace(/\s+/g, ' ').replace(/not (?:you|u)\s*\?.*$/i, '').trim();
  if (/\b(otp is|is your otp|is the otp|one[- ]time password|will be debited|will be credited|has requested|failed|declined|not debited|not been debited|rejection|reversed)\b/i.test(t)) return null;
  const approved = /transaction of .+ has been successfully approved/i.test(t);
  // Banks word it differently: "debited", Union Bank's "Dr Rs", card "spent", ATM "withdrawn"
  const debitStrong = /\bdebited\b|\bdr\.? ?(?:rs|inr|₹)/i.test(t) || /;\s*[^;]+? credited/i.test(t); // ICICI: "debited ...; SWIGGY credited"
  const credit = /\bcredited\b|\bcr\.? ?(?:rs|inr|₹)|\bdeposited\b/i.test(t);
  const debitWeak = approved || /\b(sent|spent|paid|withdrawn)\b/i.test(t);
  const type = debitStrong ? 'debit' : credit ? 'credit' : debitWeak ? 'debit' : null;
  if (!type) return null;
  // Money paid into a credit card is a bill payment, not income
  if (type === 'credit' && /credit card|card (?:ending|no\b|xx)/i.test(t)) return null;

  const amt =
    t.match(/(?:debited|credited) (?:by|for|with|of) (?:rs\.?|inr|₹)?\s*:?\s*([\d,]+(?:\.\d{1,2})?)/i) ||
    t.match(/(?:\brs\.?|\binr|₹)\s*:?\s*([\d,]+(?:\.\d{1,2})?)/i);   // Union Bank writes "Rs:340.00"
  if (!amt) return null;

  const payee = type === 'credit'
    ? t.match(/\bfrom\s+(.+?)(?=\s+(?:on|ref|refno|upi|via)\b|\.\s|\.$|$)/i)   // "credited ... from GOOGLE INDIA DI."
    : t.match(/;\s*(.+?) credited/i) ||
    t.match(/\bfv\.?\s*([^,]+?)(?=,|\s+bal\b|$)/i) ||   // Union Bank: "Fv.UMESH" = paid to UMESH
    t.match(/\b(?:trf to|to vpa|paid to|to|at)\s+(.+?)(?=\s+(?:on|ref|refno|upi|via)\b|\.\s|\.$|$)/i);
  const ref = t.match(/(?:upi|ref|refno|rrn|\bmb)\D{0,15}(\d{12})/i);

  return {
    type: type,
    amount: Number(amt[1].replace(/,/g, '')),
    payee: payee ? payee[1].trim() : 'Unknown',
    ref: ref ? ref[1] : ''
  };
}

// Stops message text from being run as a spreadsheet formula
function safe(s) {
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function getTab(name, header) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.appendRow(header);
  }
  return sh;
}

function doPost(e) {
  const body = JSON.parse(e.postData.contents);
  if (body.action) return handleApp(body); // from the Daymark app (Add Spend, Adjust Limit)
  if (body.key !== SECRET) return reply('Wrong key');

  const p = parseSms(body.text);
  if (!p) return reply('Ignored: not a payment');

  // The debit automation (with the label picker) records debits.
  // The credit automation sends only: 'credit', so each message is handled exactly once.
  const wanted = body.only === 'credit' ? 'credit' : 'debit';
  if (p.type !== wanted) return reply('Ignored: not a ' + wanted);

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    return p.type === 'credit' ? recordCredit(p, body) : recordDebit(p, body);
  } finally {
    lock.releaseLock();
  }
}

function recordDebit(p, body) {
  const log = getTab('Transactions', ['Date', 'Amount', 'Payee', 'Label', 'Ref', 'Message']);
  const rows = log.getDataRange().getValues().slice(1);
  if (p.ref && rows.some(r => String(r[4]).replace("'", '') === p.ref)) return reply('Already logged');

  // Add your own names in the Labels tab: column A = payee, column B = label
  const labels = getTab('Labels', ['Payee contains', 'Label']).getDataRange().getValues().slice(1);
  const hit = labels.find(r => r[0] && p.payee.toLowerCase().includes(String(r[0]).toLowerCase()));
  // A label picked on the iPhone wins over the Labels tab
  const label = body.label ? safe(String(body.label)) : hit ? hit[1] : 'Unlabelled';

  const now = new Date();
  log.appendRow([now, p.amount, safe(p.payee), label, p.ref ? "'" + p.ref : '', safe(String(body.text))]);

  const day = d => Utilities.formatDate(new Date(d), 'Asia/Kolkata', 'yyyy-MM-dd');
  const spent = rows.filter(r => day(r[0]) === day(now))
    .reduce((sum, r) => sum + Number(r[1]), p.amount);
  const left = (Number(readSettings().daily_limit) || DAILY_LIMIT) - spent;

  return reply('₹' + p.amount + ' - ' + label + '. ' +
    (left >= 0 ? '₹' + left.toFixed(0) + ' left today.' : 'Over today\'s limit by ₹' + (-left).toFixed(0) + '.'));
}

// Money in goes to its own tab, so it never counts toward the daily limit or "spent" totals
function recordCredit(p, body) {
  const income = getTab('Income', ['Date', 'Amount', 'From', 'Ref', 'Message']);
  const rows = income.getDataRange().getValues().slice(1);
  if (p.ref && rows.some(r => String(r[3]).replace("'", '') === p.ref)) return reply('Already logged');
  income.appendRow([new Date(), p.amount, safe(p.payee), p.ref ? "'" + p.ref : '', safe(String(body.text))]);
  return reply('₹' + p.amount + ' received from ' + p.payee + '.');
}

function reply(msg) {
  return ContentService.createTextOutput(msg);
}


// ---------- Read endpoint for the Daymark dashboard ----------
// Put this same value in Vercel as READ_KEY. Keep it private: anyone who has it can read your spends.
const READ_KEY = 'CHANGE_ME_LONG_RANDOM_KEY'; // the app's key. Use 32+ random characters. Same value goes in Vercel as READ_KEY.

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// Settings tab: daily_limit (rupees), cycle_end (yyyy-mm-dd), balance (rupees, optional). Edit the values there.
function readSettings() {
  const sh = getTab('Settings', ['Setting', 'Value']);
  if (sh.getDataRange().getValues().length < 2) {
    const now = new Date();
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    sh.appendRow(['daily_limit', DAILY_LIMIT]);
    sh.appendRow(['cycle_end', Utilities.formatDate(end, 'Asia/Kolkata', 'yyyy-MM-dd')]);
    sh.appendRow(['balance', '']);
  }
  const out = {};
  sh.getDataRange().getValues().slice(1).forEach(r => { if (r[0]) out[String(r[0]).trim()] = r[1]; });
  return out;
}

function doGet(e) {
  const params = (e && e.parameter) || {};
  if (params.key !== READ_KEY) return json({ error: 'forbidden' });

  const tz = 'Asia/Kolkata';
  const day = d => Utilities.formatDate(new Date(d), tz, 'yyyy-MM-dd');
  const today = day(new Date());
  const settings = readSettings();
  const asDay = v => (v instanceof Date ? day(v) : String(v || '').trim());

  const rows = getTab('Transactions', ['Date', 'Amount', 'Payee', 'Label', 'Ref', 'Message']).getDataRange().getValues().slice(1);
  const transactions = [];
  const history = []; // last 30 days including today, for the Analytics and Activity screens
  const since = day(new Date(Date.now() - 29 * 24 * 3600 * 1000));
  rows.forEach((r, i) => {
    if (!r[0]) return;
    const d = day(r[0]);
    if (d < since) return;
    const t = {
      id: 'r' + (i + 2),
      merchant: String(r[2] || ''),
      label: String(r[3] || 'Unlabelled'),
      at: Utilities.formatDate(new Date(r[0]), tz, "yyyy-MM-dd'T'HH:mm:ssXXX"),
      amount_paise: Math.round(Number(r[1]) * 100),
    };
    history.push(t);
    if (d === today) transactions.push(t);
  });
  transactions.reverse(); // newest first
  history.reverse();

  let balance = settings.balance === '' || settings.balance === undefined ? NaN : Number(settings.balance);
  // If the balance was set from the app, count it down with every spend and up with every credit since then
  const setAt = settings.balance_set_at ? new Date(String(settings.balance_set_at)) : null;
  if (!isNaN(balance) && setAt && !isNaN(setAt)) {
    const out = rows.reduce((sum, r) => (r[0] && new Date(r[0]) >= setAt ? sum + Number(r[1] || 0) : sum), 0);
    const inc = getTab('Income', ['Date', 'Amount', 'From', 'Ref', 'Message']).getDataRange().getValues().slice(1)
      .reduce((sum, r) => (r[0] && new Date(r[0]) >= setAt ? sum + Number(r[1] || 0) : sum), 0);
    balance = balance - out + inc;
  }
  return json({
    date: today,
    limit_paise: Math.round((Number(settings.daily_limit) || DAILY_LIMIT) * 100),
    balance_paise: isNaN(balance) ? null : Math.round(balance * 100),
    cycle_end: asDay(settings.cycle_end) || today,
    transactions: transactions,
    history: history.slice(0, 600),
  });
}


// ---------- Writes from the Daymark app: Add Spend and Adjust Limit (protected by READ_KEY) ----------
function handleApp(body) {
  if (body.key !== READ_KEY) return json({ error: 'forbidden' });
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    if (body.action === 'add') {
      const amount = Number(body.amount);
      if (!(amount > 0 && amount <= 10000000)) return json({ error: 'invalid' });
      const log = getTab('Transactions', ['Date', 'Amount', 'Payee', 'Label', 'Ref', 'Message']);
      log.appendRow([new Date(), amount, safe(String(body.merchant || 'Manual entry').slice(0, 60)), safe(String(body.label || 'Other').slice(0, 40)), '', 'manual']);
      return json({ ok: true });
    }
    if (body.action === 'limit') {
      const v = Number(body.daily_limit);
      if (!(v >= 1 && v <= 1000000)) return json({ error: 'invalid' });
      readSettings(); // makes sure the Settings tab exists
      const sh = getTab('Settings', ['Setting', 'Value']);
      const vals = sh.getDataRange().getValues();
      for (let i = 1; i < vals.length; i++) {
        if (String(vals[i][0]).trim() === 'daily_limit') { sh.getRange(i + 1, 2).setValue(v); return json({ ok: true }); }
      }
      sh.appendRow(['daily_limit', v]);
      return json({ ok: true });
    }
    if (body.action === 'settings') {
      readSettings(); // makes sure the Settings tab exists
      if (body.daily_limit !== undefined) {
        const v = Number(body.daily_limit);
        if (!(v >= 1 && v <= 1000000)) return json({ error: 'invalid' });
        setSetting('daily_limit', v);
      }
      if (body.cycle_end !== undefined) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(String(body.cycle_end))) return json({ error: 'invalid' });
        setSetting('cycle_end', String(body.cycle_end), true);
      }
      if (body.balance !== undefined) {
        if (body.balance === null || body.balance === '') {
          setSetting('balance', '');
          setSetting('balance_set_at', '', true);
        } else {
          const b = Number(body.balance);
          if (!(b >= 0 && b <= 1000000000)) return json({ error: 'invalid' });
          setSetting('balance', b);
          // From now on the app counts the balance down with each spend and up with each credit
          setSetting('balance_set_at', new Date().toISOString(), true);
        }
      }
      return json({ ok: true });
    }
    return json({ error: 'invalid' });
  } finally {
    lock.releaseLock();
  }
}

// Writes one value in the Settings tab (adds the row if it is missing). asText keeps dates from being converted.
function setSetting(name, value, asText) {
  const sh = getTab('Settings', ['Setting', 'Value']);
  const vals = sh.getDataRange().getValues();
  let row = 0;
  for (let i = 1; i < vals.length; i++) if (String(vals[i][0]).trim() === name) { row = i + 1; break; }
  if (!row) { sh.appendRow([name, '']); row = vals.length + 1; }
  const cell = sh.getRange(row, 2);
  if (asText) cell.setNumberFormat('@');
  cell.setValue(value);
}
