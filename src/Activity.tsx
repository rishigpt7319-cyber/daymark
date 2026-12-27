import { Receipt } from 'lucide-react';
import { CATEGORY_ICON, toCategory } from './categories';
import { minusRupees, rupees, timeLabel } from './format';
import { dayHeading, istDay } from './stats';
import type { ApiSummary, ApiTransaction } from './types';

const mono = 'font-mono';

export function Activity({ s }: { s: ApiSummary }) {
  const all = s.history ?? s.transactions;
  const groups = new Map<string, ApiTransaction[]>();
  for (const t of all) {
    const d = istDay(t.at);
    groups.set(d, [...(groups.get(d) ?? []), t]);
  }
  const days = [...groups.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1));

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-[3px]">
        <p className={`${mono} text-[10px] font-medium leading-[15px] tracking-[1.05px] text-[#a8aba6]`}>DAYMARK&nbsp; /&nbsp; SPEND TRACKER</p>
        <h1 className="text-[40px] font-bold leading-[46px] tracking-[-1.85px] text-[#f4f5f2]">Activity</h1>
      </div>
      {days.length === 0 && <p className="py-10 text-center text-[12px] text-[#a9afa6]">No spends yet. They appear here as soon as a debit is recorded.</p>}
      {days.map(([day, list]) => (
        <section key={day} className="rounded-[18px] border border-[#373737] bg-[#1e1e1e] px-3 py-2.5">
          <div className={`${mono} flex items-center justify-between pb-1 text-[10px] font-medium`}>
            <p className="tracking-[0.55px] text-[#ebeee8]">{dayHeading(day).toUpperCase()}</p>
            <p className="text-[#8ae6a9]">{rupees(list.reduce((sum, t) => sum + t.amount_paise, 0))}</p>
          </div>
          {list.map((t, i) => {
            const cat = toCategory(t.label);
            return (
              <div key={t.id} className={`flex items-center gap-2.5 py-2 ${i > 0 ? 'border-t border-[#333633]' : ''}`}>
                <div className="grid size-[30px] shrink-0 place-items-center rounded-full border border-[#3d413c] bg-[#292b29] text-[#cfd6cc]">{CATEGORY_ICON[cat] ?? <Receipt size={14} />}</div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12px] font-medium text-[#f0f2ee]">{t.merchant || 'Unknown payee'}</p>
                  <p className="text-[10px] text-[#a9afa6]">{cat} · {timeLabel(t.at)}</p>
                </div>
                <p className={`${mono} text-[12px] font-bold text-[#ecefe9]`}>{minusRupees(t.amount_paise)}</p>
              </div>
            );
          })}
        </section>
      ))}
    </div>
  );
}
