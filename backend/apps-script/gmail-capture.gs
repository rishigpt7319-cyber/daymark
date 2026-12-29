// ---------- Gmail capture: reads Union Bank "DEBIT TRANSACTION ALERT" e-mails into the Transactions tab ----------
// Add this as a NEW file in the same Apps Script project (the + next to Files > Script). Do not replace upi-tracker.gs.
// It only looks at e-mails from the bank alert sender below, from the last 2 days.
// It stores amount, payee, time and reference number. It never stores the e-mail text.
// If an SMS already recorded the same reference number (RRN), the e-mail is skipped, so nothing is counted twice.

const BANK_SENDERS = ['noreplyubi-txn']; // add more bank alert senders here later
const LOOKBACK = 'newer_than:2d';

function mailField(text, label) {
  const re = new RegExp(label + '\\s*:\\s*([^\\n]{1,120}?)\\s*(?=\\n|\\s\\d{1,2}\\.\\s+[A-Za-z][A-Za-z /]{1,40}\\s*:|$)', 'i');
  const m = re.exec(text);
  return m ? m[1].trim() : '';
}

function mailToText(html) {
  return String(html)
    .replace(/<(?:style|script)\b[^>]*>[\s\S]*?<\/(?:style|script)>/gi, ' ')
    .replace(/<br\s*\/?>|<\/(?:p|div|tr|li|h[1-6]|table)>/gi, '\n')
    .replace(/<\/t[dh]>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&')
    .replace(/[ \t\u00a0]+/g, ' ')
    .replace(/ ?\n ?/g, '\n')
    .replace(/\n{2,}/g, '\n')
    .trim();
}

// Returns {amount, payee, ref, at} for a successful DEBIT alert, otherwise null
function parseDebitMail(subject, html) {
  if (!/\bdebit\b/i.test(subject)) return null;
  if (/\b(?:statement|otp|reminder|offer|mandate)\b/i.test(subject)) return null;
  const text = mailToText(html);
  const amt = /([\d,]+(?:\.\d{1,2})?)/.exec(mailField(text, 'Amount'));
  if (!amt) return null;
  const status = mailField(text, 'Transaction Status');
  if (status && !/^success/i.test(status)) return null;
  const amount = Number(amt[1].replace(/,/g, ''));
  if (!(amount > 0)) return null;
  const payee = mailField(text, '(?:Payee|Beneficiary) Name').replace(/\s+/g, ' ').slice(0, 60);
  const refMatch = /\b(\d{12})\b/.exec(mailField(text, 'Transaction ID\\s*/\\s*RRN'));
  const t = /(\d{2})-(\d{2})-(\d{4})\s+(\d{2}):(\d{2}):(\d{2})/.exec(mailField(text, 'Transaction Date and Time'));
  const at = t ? new Date(t[3] + '-' + t[2] + '-' + t[1] + 'T' + t[4] + ':' + t[5] + ':' + t[6] + '+05:30') : null;
  return { amount: amount, payee: payee || 'Unknown', ref: refMatch ? refMatch[1] : '', at: at && !isNaN(at) ? at : null };
}

// Runs by itself every 5 minutes once installGmailTrigger has been run
function captureGmail() {
  const query = '(' + BANK_SENDERS.map(s => 'from:' + s).join(' OR ') + ') ' + LOOKBACK;
  const threads = GmailApp.search(query, 0, 30);
  if (!threads.length) return;

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const log = getTab('Transactions', ['Date', 'Amount', 'Payee', 'Label', 'Ref', 'Message']);
    const labels = getTab('Labels', ['Payee contains', 'Label']).getDataRange().getValues().slice(1);
    const seen = {};
    log.getDataRange().getValues().slice(1).forEach(r => { const k = String(r[4]).replace("'", ''); if (k) seen[k] = true; });

    threads.forEach(th => th.getMessages().forEach(msg => {
      const p = parseDebitMail(msg.getSubject(), msg.getBody());
      if (!p) return;
      // Without a reference number we cannot tell if SMS already recorded it, so skip rather than risk a double count
      if (!p.ref || seen[p.ref]) return;
      const hit = labels.find(r => r[0] && p.payee.toLowerCase().includes(String(r[0]).toLowerCase()));
      log.appendRow([p.at || msg.getDate(), p.amount, safe(p.payee), hit ? hit[1] : 'Unlabelled', "'" + p.ref, 'via e-mail']);
      seen[p.ref] = true;
    }));
  } finally {
    lock.releaseLock();
  }
}

// Run this ONCE by hand (choose it in the dropdown, press Run, then press Allow). It sets up the 5-minute check.
function installGmailTrigger() {
  ScriptApp.getProjectTriggers().forEach(t => { if (t.getHandlerFunction() === 'captureGmail') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('captureGmail').timeBased().everyMinutes(5).create();
  captureGmail();
}
