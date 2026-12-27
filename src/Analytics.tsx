import { useState } from 'react';
import { CATEGORIES } from './categories';
import { rupees } from './format';
import { categoryTotals, lastDays, topPayees, weekdayShort } from './stats';
import type { ApiSummary } from './types';

const mono = 'font-mono';

export function Analytics({ s }: { s: ApiSummary }) {
  const [range, setRange] = useState<7 | 30>(7);
  const all = s.history ?? s.transactions;
  const days = lastDays(all, s.date, range);
  const from = days[0]?.day ?? s.date;
  const list = all.filter((t) => new Date(t.at).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }) >= from);

  const total = days.reduce((sum, d) => sum + d.total, 0);
  const avg = total / range;
  const over = days.filter((d) => d.total > s.limit_paise).length;
  const maxBar = Math.max(s.limit_paise, ...days.map((d) => d.total));
  const cats = categoryTotals(list);
  const maxCat = Math.max(...cats.map(([, v]) => v));
  const payees = topPayees(list, 4);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-end justify-between">
        <div className="flex flex-col gap-[3px]">
          <p className={`${mono} text-[10px] font-medium leading-[15px] tracking-[1.05px] text-[#a8aba6]`}>DAYMARK&nbsp; /&nbsp; SPEND TRACKER</p>
          <h1 className="text-[40px] font-bold leading-[46px] tracking-[-1.85px] text-[#f4f5f2]">Analytics</h1>
        </div>
        <div className="flex rounded-full border border-[#383838] bg-[#1b1b1b] p-0.5">
          {([7, 30] as const).map((r) => (
            <button key={r} onClick={() => setRange(r)} className={`${mono} rounded-full px-3 py-1.5 text-[10px] font-medium ${range === r ? 'bg-[#21382a] text-[#a0f0bb]' : 'text-[#c6cbc3]'}`}>
              {r}D
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        <Stat label="SPENT" value={rupees(total)} />
        <Stat label="DAILY AVG" value={rupees(avg)} />
        <Stat label="OVER LIMIT" value={`${over} day${over === 1 ? '' : 's'}`} tone={over > 0 ? 'warn' : 'ok'} />
      </div>

      <section className="rounded-[18px] border border-[#373737] bg-[#1e1e1e] p-3">
        <div className={`${mono} mb-3 flex items-center justify-between text-[10px] font-medium`}>
          <p className="tracking-[0.55px] text-[#ebeee8]">DAILY SPEND</p>
          <p className="text-[9px] text-[#adb4aa]">LIMIT {rupees(s.limit_paise)}</p>
        </div>
        <div className="relative h-[130px]">
          <div className="absolute inset-x-0 border-t border-dashed border-[#4f6a58]" style={{ bottom: `${(s.limit_paise / maxBar) * 100}%` }} />
          <div className="absolute inset-0 flex items-end gap-[3px]">
            {days.map((d) => (
              <div key={d.day} className="flex h-full min-w-0 flex-1 items-end">
                <div
                  title={`${d.day}: ${rupees(d.total)}`}
                  className={`w-full rounded-t-[4px] ${d.total > s.limit_paise ? 'bg-[#ef5350]' : 'bg-[#1db954]'}`}
                  style={{ height: `${d.total > 0 ? Math.max(2, (d.total / maxBar) * 100) : 0}%` }}
                />
              </div>
            ))}
          </div>
        </div>
        <div className={`${mono} mt-1.5 flex gap-[3px] text-[8px] text-[#adb4aa]`}>
          {days.map((d, i) => (
            <p key={d.day} className="min-w-0 flex-1 text-center">{range === 7 || i % 5 === 0 ? (range === 7 ? weekdayShort(d.day).slice(0, 2) : d.day.slice(8)) : ''}</p>
          ))}
        </div>
      </section>

      <section className="rounded-[18px] border border-[#373737] bg-[#1e1e1e] p-3">
        <p className={`${mono} mb-2.5 text-[10px] font-medium tracking-[0.55px] text-[#ebeee8]`}>BY CATEGORY</p>
        <div className="flex flex-col gap-2.5">
          {CATEGORIES.map((c) => {
            const v = cats.find(([k]) => k === c)?.[1] ?? 0;
            return (
              <div key={c} className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-[11px]">
                  <p className="font-medium text-[#dadfd7]">{c}</p>
                  <p className={`${mono} font-medium ${v > 0 ? 'text-[#edf2eb]' : 'text-[#adb4aa]'}`}>{rupees(v)}</p>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#343b35]">
                  {v > 0 && <div className={`h-1.5 rounded-full ${v === maxCat ? 'bg-[#1db954]' : 'bg-[#74a184]'}`} style={{ width: `${(v / maxCat) * 100}%` }} />}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="rounded-[18px] border border-[#373737] bg-[#1e1e1e] p-3">
        <p className={`${mono} mb-1.5 text-[10px] font-medium tracking-[0.55px] text-[#ebeee8]`}>TOP PAYEES</p>
        {payees.length === 0 && <p className="py-3 text-center text-[11px] text-[#a9afa6]">No spends in this period</p>}
        {payees.map((p, i) => (
          <div key={p.name} className={`flex items-center justify-between py-2 text-[12px] ${i > 0 ? 'border-t border-[#333633]' : ''}`}>
            <div className="min-w-0">
              <p className="truncate font-medium text-[#f0f2ee]">{p.name}</p>
              <p className="text-[10px] text-[#a9afa6]">{p.count} payment{p.count === 1 ? '' : 's'}</p>
            </div>
            <p className={`${mono} font-bold text-[#ecefe9]`}>{rupees(p.total)}</p>
          </div>
        ))}
      </section>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: 'ok' | 'warn' }) {
  return (
    <div className="flex flex-col gap-1 rounded-[16px] border border-[#373737] bg-[#222] px-2.5 py-2.5">
      <p className={`${mono} text-[8px] font-medium tracking-[0.6px] text-[#bec0ba]`}>{label}</p>
      <p className={`${mono} text-[15px] font-bold tracking-[-0.6px] ${tone === 'warn' ? 'text-[#ff9c99]' : 'text-[#f4f5f2]'}`}>{value}</p>
    </div>
  );
}
