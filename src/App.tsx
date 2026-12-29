import {
  BarChart3, Calendar, FileText, Maximize2, Plus, Receipt,
  Repeat, SlidersHorizontal, Sparkles, TrendingUp, Trophy, User, Wallet, House,
} from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { Activity } from './Activity';
import { Analytics } from './Analytics';
import { CATEGORIES, CATEGORY_ICON, toCategory } from './categories';
import type { Category } from './categories';
import { AdjustLimitSheet, AddSpendSheet } from './Forms';
import { AiSheet, LeaderboardSheet, MotivationSheet, ProfileSheet } from './Sheets';
import { useSummary } from './data';
import { datePill, daysLeft, endsLabel, minusRupees, rupees, timeLabel } from './format';
import { Orbit } from './Orbit';
import type { ApiSummary, ApiTransaction } from './types';

const mono = 'font-mono';

export function App() {
  const { data, offline, reload, demoApply } = useSummary();
  if (!data) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#1e1e1e] px-8 text-center font-mono text-[11px] leading-5 tracking-[0.9px] text-[#a8aba6]">
        {offline ? 'CAN’T REACH YOUR DATA RIGHT NOW. PULL DOWN TO RETRY.' : 'LOADING…'}
      </div>
    );
  }
  return <Shell s={data} offline={offline} reload={reload} demoApply={demoApply} />;
}

type Tab = 'home' | 'analytics' | 'activity';
type Sheet = 'profile' | 'ai' | 'motivation' | 'leaderboard' | 'add' | 'limit' | null;

function Shell({ s, offline, reload, demoApply }: { s: ApiSummary; offline: boolean; reload: () => void; demoApply: (p: Record<string, unknown>) => void }) {
  const [tab, setTab] = useState<Tab>('home');
  const [sheet, setSheet] = useState<Sheet>(null);
  const close = () => setSheet(null);
  return (
    <div className="mx-auto min-h-screen w-full max-w-[390px] bg-[#1e1e1e] px-5 pb-[110px] pt-5 text-white" style={{ paddingTop: 'max(20px, env(safe-area-inset-top))' }}>
      {s.demo && (
        <p className={`${mono} mb-3 rounded-full border border-[#51452d] bg-[#3b3323] px-3 py-1.5 text-center text-[9px] font-medium tracking-[0.6px] text-[#e7cf96]`}>
          DEMO DATA · SAMPLE SPENDS, NOTHING REAL IS SAVED
        </p>
      )}
      {tab === 'home' && <Today s={s} offline={offline} open={setSheet} />}
      {tab !== 'home' && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <button aria-label="Open profile" onClick={() => setSheet('profile')} className="grid size-11 place-items-center rounded-full border border-[#383838] bg-[#202020] text-[#dadcda]"><User size={20} strokeWidth={1.75} /></button>
            <div className="flex items-center gap-[7px] rounded-full border border-[#303030] bg-[#1b1b1b] px-3 py-[7px]">
              <Calendar size={14} className="text-[#a8aba6]" />
              <p className={`${mono} text-[10px] font-medium leading-4 tracking-[0.5px] text-[#dadcda]`}>{datePill(s.date)}</p>
            </div>
            <button aria-label="Open AI insights" onClick={() => setSheet('ai')} className="grid size-11 place-items-center rounded-full border border-[#294734] bg-[#18251d] text-[#6fe39a]"><Sparkles size={20} strokeWidth={1.75} /></button>
          </div>
          {tab === 'analytics' ? <Analytics s={s} /> : <Activity s={s} />}
          {offline && <p className={`${mono} text-center text-[9px] tracking-[0.5px] text-[#e7cf96]`}>OFFLINE · SHOWING LAST DATA</p>}
        </div>
      )}

      <nav className="fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-[390px] px-5" style={{ paddingBottom: 'max(22px, env(safe-area-inset-bottom))' }}>
        <div className="relative flex h-14 items-center gap-[3px] rounded-[28px] border border-[#494e49] bg-[#262927]/85 px-1.5 py-[5px] shadow-[0_6px_12px_#00000059] backdrop-blur">
          <NavItem active={tab === 'home'} onClick={() => setTab('home')} icon={<House size={17} />} label="Home" />
          <NavItem active={tab === 'analytics'} onClick={() => setTab('analytics')} icon={<BarChart3 size={17} />} label="Analytics" />
          <NavItem
            onClick={() => setSheet('leaderboard')}
            icon={
              <span className="flex items-center gap-[3px]">
                <Trophy size={17} />
                <span className="rounded-full border border-[#51452d] bg-[#3b3323] px-1 py-px text-[8px] font-medium leading-[10px] text-[#e7cf96]">Soon</span>
              </span>
            }
            label="Leaderboard"
            muted
          />
          <NavItem active={tab === 'activity'} onClick={() => setTab('activity')} icon={<FileText size={17} />} label="Activity" />
        </div>
      </nav>

      {sheet === 'profile' && <ProfileSheet s={s} onClose={close} onUnlocked={reload} />}
      {sheet === 'ai' && <AiSheet s={s} onClose={close} />}
      {sheet === 'motivation' && <MotivationSheet onClose={close} />}
      {sheet === 'add' && <AddSpendSheet onSaved={reload} onClose={close} demoApply={s.demo ? demoApply : undefined} />}
      {sheet === 'limit' && <AdjustLimitSheet current={s.limit_paise} balance={s.balance_paise} cycleEnd={s.cycle_end} onSaved={reload} onClose={close} demoApply={s.demo ? demoApply : undefined} />}
      {sheet === 'leaderboard' && <LeaderboardSheet onClose={close} />}
    </div>
  );
}

function Today({ s, offline, open }: { s: ApiSummary; offline: boolean; open: (x: Sheet) => void }) {
  const spent = s.transactions.reduce((sum, t) => sum + t.amount_paise, 0);
  const left = s.limit_paise - spent;
  const leftPct = Math.max(0, Math.min(100, (left / s.limit_paise) * 100));
  const within = left >= 0;

  const totals = new Map<Category, number>(CATEGORIES.map((c) => [c, 0]));
  for (const t of s.transactions) {
    const c = toCategory(t.label);
    totals.set(c, (totals.get(c) ?? 0) + t.amount_paise);
  }
  const maxCat = Math.max(...totals.values());

  return (
    <div>
      <div className="flex flex-col gap-3">
        {/* Header */}
        <div className="flex items-center justify-between">
          <button aria-label="Open profile" onClick={() => open('profile')} className="grid size-11 place-items-center rounded-full border border-[#383838] bg-[#202020] text-[#dadcda]">
            <User size={20} strokeWidth={1.75} />
          </button>
          <div className="flex items-center gap-[7px] rounded-full border border-[#303030] bg-[#1b1b1b] px-3 py-[7px]">
            <Calendar size={14} className="text-[#a8aba6]" />
            <p className={`${mono} text-[10px] font-medium leading-4 tracking-[0.5px] text-[#dadcda]`}>{datePill(s.date)}</p>
          </div>
          <button aria-label="Open AI insights" onClick={() => open('ai')} className="grid size-11 place-items-center rounded-full border border-[#294734] bg-[#18251d] text-[#6fe39a]">
            <Sparkles size={20} strokeWidth={1.75} />
          </button>
        </div>

        {/* Title */}
        <div className="flex items-end justify-between">
          <div className="flex flex-col gap-[3px]">
            <p className={`${mono} whitespace-pre text-[10px] font-medium leading-[15px] tracking-[1.05px] text-[#a8aba6]`}>{'DAYMARK  /  SPEND TRACKER'}</p>
            <h1 className="text-[40px] font-bold leading-[46px] tracking-[-1.85px] text-[#f4f5f2]">Today</h1>
          </div>
          <div className={`flex items-center gap-1.5 rounded-full border px-[9px] py-[5px] ${within ? 'border-[#254331] bg-[#14251a]' : 'border-[#4a2a2a] bg-[#2a1717]'}`}>
            <span className={`size-1.5 rounded-full ${within ? 'bg-[#1db954]' : 'bg-[#ef5350]'}`} />
            <p className={`text-[11px] font-medium leading-4 ${within ? 'text-[#83e8a7]' : 'text-[#ff9c99]'}`}>{within ? 'Within limit' : 'Over limit'}</p>
          </div>
        </div>

        {/* Motivation stream */}
        <section className="relative flex h-[154px] flex-col justify-between overflow-hidden rounded-[20px] border border-[#383838] bg-[#202020] px-4 py-[13px]">
          <div className="absolute right-px top-1/2 h-[136px] w-[180px] -translate-y-1/2 overflow-hidden"><Orbit /></div>
          <div className="relative flex items-center gap-[7px]">
            <p className={`${mono} flex-1 text-[9px] font-medium leading-[14px] tracking-[0.9px] text-[#d5d7d3]`}>MOTIVATION STREAM</p>
            <div className="flex items-center gap-1 rounded-full border border-[#434343] bg-[#252525] px-[7px] py-[3px]">
              <Repeat size={11} className="text-[#e3e4e1]" />
              <p className={`${mono} text-[8px] font-medium leading-3 tracking-[0.5px] text-[#e3e4e1]`}>LOOP</p>
            </div>
          </div>
          <div className="relative flex flex-col gap-1.5">
            <p className="text-[23px] font-bold leading-6 tracking-[-0.7px] text-[#f5f6f1]">Compound<br />your restraint.</p>
            <p className="text-[11px] font-medium leading-[14px] text-[#c7cac4]">Every ₹100 skipped<br />buys freedom.</p>
          </div>
          <button aria-label="Expand stream" onClick={() => open('motivation')} className="absolute bottom-[9px] right-3 grid size-11 place-items-center rounded-full border border-[#4a4a4a] bg-[#212121] text-[#e3e4e1]">
            <Maximize2 size={15} />
          </button>
        </section>

        {/* Balance overview */}
        <div className="flex h-[176px] gap-2.5">
          <section className="relative flex min-w-[160px] flex-1 flex-col justify-between overflow-hidden rounded-[20px] border border-[#344b3a] bg-[#1b261e] px-[15px] py-3.5 shadow-[inset_0_1px_1px_#ffffff0f]">
            <div className="flex items-center justify-between">
              <p className={`${mono} text-[10px] font-medium leading-[14px] tracking-[0.65px] text-[#c8d3c9]`}>PER DAY LEFT</p>
              <div className="grid size-[25px] place-items-center rounded-full border border-[#385541] bg-[#24372a] text-[#83e8a7]"><TrendingUp size={15} /></div>
            </div>
            <p className={`${mono} text-[42px] font-bold leading-[50px] tracking-[-2.9px] text-[#f0f8f0]`}>{left < 0 ? `\u2212${rupees(-left)}` : rupees(left)}</p>
            <div className="flex flex-col gap-2">
              <div className="h-[5px] w-full overflow-hidden rounded-full bg-[#34443a]">
                <div className="h-[5px] rounded-full bg-[#1db954]" style={{ width: `${leftPct}%` }} />
              </div>
              <div className="flex items-center justify-between leading-4">
                <p className="text-[11px] font-medium text-[#c0ccc2]">of {rupees(s.limit_paise)} limit</p>
                <p className={`${mono} text-[10px] font-medium text-[#82e6a5]`}>{Math.round(leftPct)}%</p>
              </div>
            </div>
          </section>

          <section className="relative flex w-[128px] shrink-0 flex-col justify-between overflow-hidden rounded-[20px] border border-[#393939] bg-[#222] px-3 py-3.5 shadow-[inset_0_1px_1px_#ffffff0f]">
            <div className="flex flex-col gap-1.5">
              <div className="grid size-[25px] place-items-center rounded-full border border-[#3a3a3a] bg-[#2b2b2b] text-[#bec0ba]"><Wallet size={14} /></div>
              <p className={`${mono} text-[9px] font-medium leading-[13px] tracking-[0.6px] text-[#bec0ba]`}>TOTAL BALANCE</p>
            </div>
            <p className={`${mono} text-[24px] font-bold leading-8 tracking-[-1.75px] text-[#f4f5f2]`}>{s.balance_paise === null ? '—' : rupees(s.balance_paise)}</p>
            <div className="flex flex-col gap-1.5">
              <div className="h-px w-full bg-[#3b3b3b]" />
              <p className="text-[12px] font-medium leading-[15px] text-[#e6e7e2]">{daysLeft(s.date, s.cycle_end)} days left</p>
              <p className="text-[10px] leading-3 text-[#a7aaa4]">{endsLabel(s.cycle_end)}</p>
            </div>
          </section>
        </div>

        {/* Activity split */}
        <div className="flex h-[192px] gap-2.5">
          <section className="flex h-full min-w-0 flex-1 flex-col gap-[5px] overflow-hidden rounded-[18px] border border-[#373737] bg-[#1e1e1e] p-2.5">
            <div className={`${mono} flex items-center justify-between font-medium`}>
              <p className="text-[10px] leading-[15px] tracking-[0.55px] text-[#ebeee8]">{"TODAY'S TXNS"}</p>
              <p className="text-[9px] leading-[14px] text-[#a9afa6]">{String(s.transactions.length).padStart(2, '0')}</p>
            </div>
            <div className="flex flex-col">
              {s.transactions.slice(0, 3).map((t, i) => <TxnRow key={t.id} t={t} first={i === 0} />)}
              {s.transactions.length === 0 && <p className="py-6 text-center text-[11px] text-[#a9afa6]">No spends yet today</p>}
            </div>
            <div className="flex items-center justify-between leading-4">
              <p className="text-[10px] font-medium text-[#b0b8ac]">Spent today</p>
              <p className={`${mono} text-[11px] font-bold text-[#8ae6a9]`}>{rupees(spent)}</p>
            </div>
          </section>

          <section className="flex h-full w-[163px] shrink-0 flex-col gap-1 overflow-hidden rounded-[18px] border border-[#373737] bg-[#1e1e1e] p-2.5">
            <div className={`${mono} flex items-center justify-between font-medium`}>
              <p className="text-[10px] leading-[15px] tracking-[0.55px] text-[#ebeee8]">BY CATEGORY</p>
              <p className="text-[9px] leading-[14px] text-[#adb4aa]">INR</p>
            </div>
            <div className="flex flex-col gap-[5px]">
              {CATEGORIES.map((c) => {
                const v = totals.get(c) ?? 0;
                const w = maxCat > 0 ? (v / maxCat) * 100 : 0;
                return (
                  <div key={c} className="flex flex-col gap-[3px]">
                    <div className="flex items-center justify-between text-[10px] leading-[13px]">
                      <p className="font-medium text-[#dadfd7]">{c}</p>
                      <p className={`${mono} font-medium tracking-[-0.25px] ${v > 0 ? 'text-[#edf2eb]' : 'text-[#adb4aa]'}`}>{rupees(v)}</p>
                    </div>
                    <div className="h-1 w-full overflow-hidden rounded-full bg-[#343b35]">
                      {v > 0 && <div className={`h-1 rounded-full ${v === maxCat ? 'bg-[#1db954]' : 'bg-[#74a184]'}`} style={{ width: `${w}%` }} />}
                    </div>
                  </div>
                );
              })}
            </div>
            <p className={`${mono} text-[9px] font-medium leading-[13px] tracking-[-0.15px] text-[#adb4aa]`}>Today · {rupees(spent)} total</p>
          </section>
        </div>

        {/* Quick actions */}
        <div className="flex h-11 gap-2">
          <button onClick={() => open('add')} className="flex min-w-0 flex-1 items-center justify-center gap-[7px] rounded-full border border-[#39c96f] bg-[#1db954] text-[12px] font-bold tracking-[-0.1px] text-[#0c1a12]">
            <Plus size={16} strokeWidth={2.25} /> Add Spend
          </button>
          <button onClick={() => open('limit')} className="flex min-w-0 flex-1 items-center justify-center gap-[7px] rounded-full border border-[#414641] bg-[#242624] text-[12px] font-bold tracking-[-0.1px] text-[#e9efe7]">
            <SlidersHorizontal size={16} /> Adjust Limit
          </button>
        </div>

        {offline && <p className={`${mono} text-center text-[9px] tracking-[0.5px] text-[#e7cf96]`}>OFFLINE · SHOWING LAST DATA</p>}
      </div>

    </div>
  );
}

function TxnRow({ t, first }: { t: ApiTransaction; first: boolean }) {
  const cat = toCategory(t.label);
  return (
    <>
      {!first && <div className="h-px w-full bg-[#333633]" />}
      <div className="flex h-[39px] items-center gap-[7px]">
        <div className="grid size-[25px] shrink-0 place-items-center rounded-full border border-[#3d413c] bg-[#292b29] text-[#cfd6cc]">{CATEGORY_ICON[cat] ?? <Receipt size={14} />}</div>
        <div className="flex min-w-0 flex-1 flex-col gap-px">
          <p className="truncate text-[11px] font-medium leading-[14px] tracking-[-0.22px] text-[#f0f2ee]">{t.merchant || 'Unknown payee'}</p>
          <div className="flex items-center justify-between text-[9px] leading-3 tracking-[-0.2px]">
            <p className={`${mono} font-medium text-[#adb4aa]`}>{timeLabel(t.at)}</p>
            <p className={`${mono} text-[10px] font-bold text-[#ecefe9]`}>{minusRupees(t.amount_paise)}</p>
          </div>
        </div>
      </div>
    </>
  );
}

function NavItem({ icon, label, active, muted, onClick }: { icon: ReactNode; label: string; active?: boolean; muted?: boolean; onClick?: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`flex h-full min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-[23px] text-[10px] leading-[13px] tracking-[-0.1px] ${
        active ? 'border border-[#355440] bg-[#21382a] font-bold text-[#a0f0bb]' : `font-medium ${muted ? 'text-[#c6cbc3]' : 'text-[#e0e5de]'}`
      }`}
    >
      {icon}
      <span className="whitespace-nowrap">{label}</span>
    </button>
  );
}
