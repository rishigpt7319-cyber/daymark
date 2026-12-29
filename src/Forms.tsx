import { useState } from 'react';
import type { FormEvent } from 'react';
import { Modal } from './Modal';
import { write, savedPin } from './write';

const mono = 'font-mono';
const LABEL_CHOICES: [string, string][] = [
  ['Cigarette', 'Cigarette'],
  ['Petrol', 'Petrol'],
  ['Snacks', 'Snacks'],
  ['Household', 'Household expense'],
  ['Other', 'Other'],
];

const inputCls =
  'w-full rounded-[14px] border border-[#383838] bg-[#1b1b1b] px-4 py-3 text-[15px] text-[#f0f2ee] outline-none placeholder:text-[#8d908a] focus:border-[#39c96f]';
const primaryBtn = 'mt-4 h-12 w-full rounded-full border border-[#39c96f] bg-[#1db954] text-[14px] font-bold text-[#0c1a12] disabled:opacity-50';

function useSave(payload: () => Record<string, unknown> | string, onSaved: () => void, onClose: () => void, demoApply?: (p: Record<string, unknown>) => void) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [needsPin, setNeedsPin] = useState(false);
  const [pin, setPin] = useState(savedPin());
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const p = payload();
    if (typeof p === 'string') return setError(p);
    if (demoApply) {
      demoApply(p); // demo mode: only changes what this visitor sees
      onClose();
      return;
    }
    setBusy(true);
    setError('');
    const r = await write(p, pin.trim());
    setBusy(false);
    if (r.error) {
      setError(r.error);
      setNeedsPin(r.needsPin);
      return;
    }
    onSaved();
    onClose();
  };
  return { busy, error, needsPin, pin, setPin, submit };
}

function PinField({ pin, setPin }: { pin: string; setPin: (v: string) => void }) {
  return (
    <input
      value={pin}
      onChange={(e) => setPin(e.target.value)}
      type="password"
      inputMode="numeric"
      autoComplete="off"
      placeholder="PIN"
      className={`${inputCls} mt-3`}
    />
  );
}

export function AddSpendSheet({ onSaved, onClose, demoApply }: { onSaved: () => void; onClose: () => void; demoApply?: (p: Record<string, unknown>) => void }) {
  const [amount, setAmount] = useState('');
  const [merchant, setMerchant] = useState('');
  const [label, setLabel] = useState('Snacks');
  const f = useSave(
    () => (Number(amount) > 0 ? { action: 'add', amount: Number(amount), merchant, label } : 'Enter the amount you spent.'),
    onSaved,
    onClose,
    demoApply,
  );
  return (
    <Modal eyebrow="ADD SPEND" onClose={onClose}>
      <h2 className="mb-1 text-[26px] font-bold leading-8 tracking-[-0.8px] text-[#f4f5f2]">What did you spend?</h2>
      <p className="mb-4 text-[12px] leading-4 text-[#a8aba6]">For cash or anything the bank did not message you about.</p>
      <form onSubmit={f.submit}>
        <div className="relative">
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[18px] text-[#a8aba6]">₹</span>
          <input
            autoFocus
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ''))}
            inputMode="decimal"
            placeholder="0"
            className={`${inputCls} ${mono} pl-9 text-[22px] font-bold`}
          />
        </div>
        <input value={merchant} onChange={(e) => setMerchant(e.target.value)} maxLength={60} placeholder="Paid to (optional)" className={`${inputCls} mt-3`} />
        <p className={`${mono} mb-2 mt-4 text-[10px] font-medium tracking-[1px] text-[#b8bcb5]`}>LABEL</p>
        <div className="flex flex-wrap gap-2">
          {LABEL_CHOICES.map(([show, value]) => (
            <button
              type="button"
              key={value}
              onClick={() => setLabel(value)}
              className={`rounded-full border px-3.5 py-2 text-[12px] font-medium ${label === value ? 'border-[#355440] bg-[#21382a] text-[#a0f0bb]' : 'border-[#414641] bg-[#242624] text-[#e0e5de]'}`}
            >
              {show}
            </button>
          ))}
        </div>
        {f.needsPin && <PinField pin={f.pin} setPin={f.setPin} />}
        {f.error && <p className="mt-3 rounded-[12px] border border-[#4a2a2a] bg-[#2a1717] px-3 py-2 text-[12px] leading-4 text-[#ff9c99]">{f.error}</p>}
        <button disabled={f.busy} className={primaryBtn}>{f.busy ? 'Saving…' : 'Save spend'}</button>
      </form>
    </Modal>
  );
}

export function AdjustLimitSheet({ current, balance, cycleEnd, onSaved, onClose, demoApply }: { current: number; balance: number | null; cycleEnd: string; onSaved: () => void; onClose: () => void; demoApply?: (p: Record<string, unknown>) => void }) {
  const startBalance = balance === null ? '' : String(Math.round(balance / 100));
  const [value, setValue] = useState(String(Math.round(current / 100)));
  const [bal, setBal] = useState(startBalance);
  const [end, setEnd] = useState(cycleEnd);
  const f = useSave(
    () => {
      if (!(Number(value) >= 1)) return 'Enter a daily limit of at least ₹1.';
      const payload: Record<string, unknown> = { action: 'settings', daily_limit: Number(value), cycle_end: end };
      if (bal !== startBalance) payload.balance = bal === '' ? null : Number(bal); // only changed when you edit it
      return payload;
    },
    onSaved,
    onClose,
    demoApply,
  );
  return (
    <Modal eyebrow="LIMIT & BALANCE" onClose={onClose}>
      <h2 className="mb-4 text-[26px] font-bold leading-8 tracking-[-0.8px] text-[#f4f5f2]">Your numbers</h2>
      <form onSubmit={f.submit}>
        <p className={`${mono} mb-2 text-[10px] font-medium tracking-[1px] text-[#b8bcb5]`}>DAILY LIMIT</p>
        <div className="relative">
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[18px] text-[#a8aba6]">₹</span>
          <input value={value} onChange={(e) => setValue(e.target.value.replace(/[^0-9]/g, ''))} inputMode="numeric" className={`${inputCls} ${mono} pl-9 text-[20px] font-bold`} />
        </div>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {[500, 1000, 1500, 2000].map((n) => (
            <button type="button" key={n} onClick={() => setValue(String(n))} className="rounded-full border border-[#414641] bg-[#242624] px-3.5 py-2 text-[12px] font-medium text-[#e0e5de]">
              ₹{n.toLocaleString('en-IN')}
            </button>
          ))}
        </div>

        <p className={`${mono} mb-2 mt-5 text-[10px] font-medium tracking-[1px] text-[#b8bcb5]`}>TOTAL BALANCE</p>
        <div className="relative">
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[18px] text-[#a8aba6]">₹</span>
          <input value={bal} onChange={(e) => setBal(e.target.value.replace(/[^0-9.]/g, ''))} inputMode="decimal" placeholder="Not set" className={`${inputCls} ${mono} pl-9 text-[20px] font-bold`} />
        </div>
        <p className="mt-1.5 text-[11px] leading-4 text-[#a8aba6]">Enter your balance at the start of the month. It then goes down with every spend and up with every credit the app records.</p>

        <p className={`${mono} mb-2 mt-5 text-[10px] font-medium tracking-[1px] text-[#b8bcb5]`}>CYCLE ENDS</p>
        <input type="date" value={end} onChange={(e) => setEnd(e.target.value)} className={inputCls} />

        {f.needsPin && <PinField pin={f.pin} setPin={f.setPin} />}
        {f.error && <p className="mt-3 rounded-[12px] border border-[#4a2a2a] bg-[#2a1717] px-3 py-2 text-[12px] leading-4 text-[#ff9c99]">{f.error}</p>}
        <button disabled={f.busy} className={primaryBtn}>{f.busy ? 'Saving…' : 'Save'}</button>
      </form>
    </Modal>
  );
}
