import { Flame, Lock, Mic, Send, Sparkles, Square, Volume2 } from 'lucide-react';
import { useState } from 'react';
import { Modal } from './Modal';
import { Orbit } from './Orbit';
import { endsLabel, rupees } from './format';
import { useVoice } from './useVoice';
import type { Lang } from './useVoice';
import type { ApiSummary } from './types';

const mono = 'font-mono';

export function ProfileSheet({ s, onClose, onUnlocked }: { s: ApiSummary; onClose: () => void; onUnlocked: () => void }) {
  const [pin, setPin] = useState('');
  const rows: [string, string][] = [
    ['Daily spending limit', rupees(s.limit_paise)],
    ['Cycle ends', endsLabel(s.cycle_end).replace('Ends ', '')],
    ['Currency', 'INR (₹)'],
    ['Timezone', 'IST · UTC+5:30'],
  ];
  return (
    <Modal eyebrow="YOUR TRACKER" onClose={onClose}>
      <h2 className="mb-4 text-[26px] font-bold leading-8 tracking-[-0.8px] text-[#f4f5f2]">Profile &amp; settings</h2>
      <div className="rounded-[18px] border border-[#383838] bg-[#1e1e1e] px-3.5 py-1.5">
        {rows.map(([k, v]) => (
          <div key={k} className="flex items-center justify-between py-[7px] text-[12px]">
            <p className="text-[#c9ccc6]">{k}</p>
            <p className={`${mono} font-medium text-[#f0f2ee]`}>{v}</p>
          </div>
        ))}
      </div>
      {s.demo ? (
        <form
          className="mt-4"
          onSubmit={(e) => {
            e.preventDefault();
            try {
              localStorage.setItem('daymark_pin', pin.trim());
            } catch {
              /* storage blocked */
            }
            onUnlocked();
            onClose();
          }}
        >
          <p className={`${mono} mb-2 text-[10px] font-medium tracking-[1px] text-[#b8bcb5]`}>OWNER? UNLOCK YOUR DATA</p>
          <div className="flex gap-2">
            <input value={pin} onChange={(e) => setPin(e.target.value)} type="password" autoComplete="off" placeholder="PIN" className="min-w-0 flex-1 rounded-full border border-[#383838] bg-[#1b1b1b] px-4 py-2.5 text-[13px] text-[#f0f2ee] outline-none placeholder:text-[#8d908a] focus:border-[#39c96f]" />
            <button disabled={!pin.trim()} className="rounded-full border border-[#39c96f] bg-[#1db954] px-4 text-[13px] font-bold text-[#0c1a12] disabled:opacity-40">Unlock</button>
          </div>
          <p className="mt-2 text-[11px] leading-4 text-[#a8aba6]">You are looking at sample data. Only the app owner's PIN shows real spends.</p>
        </form>
      ) : (
        <p className="mt-3 text-[11px] leading-4 text-[#a8aba6]">Change the limit and balance with Adjust Limit on the Home screen.</p>
      )}
    </Modal>
  );
}

export function MotivationSheet({ onClose }: { onClose: () => void }) {
  return (
    <Modal eyebrow="MOTIVATION STREAM" onClose={onClose}>
      <div className="relative mb-4 h-[180px] overflow-hidden rounded-[18px] border border-[#383838] bg-[#1c1c1c]">
        <div className="absolute inset-y-0 left-1/2 w-[220px] -translate-x-1/2"><Orbit /></div>
      </div>
      <h2 className="text-[26px] font-bold leading-8 tracking-[-0.8px] text-[#f4f5f2]">Compound your restraint.</h2>
      <p className="mt-3 text-[14px] leading-5 text-[#d5d7d3]">Every ₹100 skipped buys freedom.</p>
      <p className={`${mono} mt-3 text-[10px] tracking-[1px] text-[#a8aba6]`}>01 &nbsp;/&nbsp; SILENT LOOP</p>
    </Modal>
  );
}

export function LeaderboardSheet({ onClose }: { onClose: () => void }) {
  return (
    <Modal
      onClose={onClose}
      badge={
        <div className="flex items-center gap-1.5 rounded-full border border-[#51452d] bg-[#3b3323] px-2.5 py-1.5">
          <Lock size={11} className="text-[#e7cf96]" />
          <p className={`${mono} text-[10px] font-medium tracking-[0.6px] text-[#e7cf96]`}>COMING SOON</p>
        </div>
      }
    >
      <h2 className="text-[30px] font-bold leading-9 tracking-[-0.9px] text-[#f4f5f2]">Leaderboard</h2>
      <p className="mt-1.5 text-[13px] leading-5 text-[#c0c3bd]">See how your within-limit streak stacks up. Rankings aren’t available yet.</p>
      <div className="mt-4 flex items-center gap-2 rounded-[16px] border border-[#2c3d31] bg-[#1b241e] px-3.5 py-3 text-[12px] text-[#dfe6dc]">
        <Flame size={15} className="text-[#83e8a7]" /> Preview · Within-limit streaks
      </div>
    </Modal>
  );
}

export function AiSheet({ s, onClose }: { s: ApiSummary; onClose: () => void }) {
  const spent = s.transactions.reduce((sum, t) => sum + t.amount_paise, 0);
  const left = s.limit_paise - spent;
  const ratio = spent / s.limit_paise;
  const headline = left < 0 ? 'You’re over today’s limit.' : ratio >= 0.7 ? 'Watch your pace today.' : 'You’re comfortably within your limit.';
  const body =
    left < 0
      ? `You’ve spent ${rupees(spent)} of your ${rupees(s.limit_paise)} daily cap, ${rupees(-left)} over.`
      : `You’ve spent ${rupees(spent)} of your ${rupees(s.limit_paise)} daily cap. That leaves ${rupees(left)} until midnight.`;
  const move =
    left < 0
      ? 'Skip one more spend today to get back on track tomorrow.'
      : left >= 10000
        ? 'Set aside ₹100 of what’s left today if you don’t need it before midnight.'
        : 'Keep the rest of today small. Every rupee left is yours to save.';

  const [lang, setLang] = useState<Lang>('en-IN');
  const v = useVoice(lang);
  const [text, setText] = useState('');
  const busy = v.phase === 'thinking';

  return (
    <Modal
      onClose={onClose}
      badge={
        <div className={`${mono} flex items-center gap-1.5 text-[10px] font-medium tracking-[1px] text-[#6fe39a]`}>
          <Sparkles size={13} /> AI SPEND INSIGHTS
        </div>
      }
    >
      <h2 className="text-[26px] font-bold leading-8 tracking-[-0.8px] text-[#f4f5f2]">{headline}</h2>
      <p className="mt-3 text-[13px] leading-5 text-[#c0c3bd]">{body}</p>
      <div className="mt-3 rounded-[16px] border border-[#2c4a36] bg-[#1b261e] px-3.5 py-3">
        <p className={`${mono} text-[9px] font-medium tracking-[0.8px] text-[#83e8a7]`}>SMALL MOVE</p>
        <p className="mt-1 text-[13px] leading-5 text-[#f0f2ee]">{move}</p>
      </div>

      <div className="mt-5 border-t border-[#333633] pt-4">
        <div className="mb-3 flex items-center justify-between">
          <p className={`${mono} text-[10px] font-medium tracking-[1px] text-[#b8bcb5]`}>ASK BY VOICE</p>
          <div className="flex rounded-full border border-[#383838] bg-[#1b1b1b] p-0.5">
            {([['en-IN', 'English'], ['hi-IN', 'हिन्दी'], ['unknown', 'Auto']] as [Lang, string][]).map(([k, name]) => (
              <button key={k} type="button" disabled={v.phase !== 'idle'} onClick={() => setLang(k)} className={`rounded-full px-2.5 py-1 text-[10px] font-medium ${lang === k ? 'bg-[#21382a] text-[#a0f0bb]' : 'text-[#c6cbc3]'}`}>
                {name}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            aria-label={v.phase === 'listening' ? 'Stop and send' : 'Ask by voice'}
            disabled={busy}
            onClick={() => (v.phase === 'listening' ? v.stop() : void v.start())}
            className={`grid size-14 shrink-0 place-items-center rounded-full border text-[#0c1a12] disabled:opacity-50 ${
              v.phase === 'listening' ? 'animate-pulse border-[#ff9c99] bg-[#ef5350]' : 'border-[#39c96f] bg-[#1db954]'
            }`}
          >
            {v.phase === 'listening' ? <Square size={18} fill="currentColor" /> : <Mic size={22} />}
          </button>
          <p className="text-[12px] leading-4 text-[#c0c3bd]">
            {v.phase === 'listening' && 'Listening… tap the square when done.'}
            {v.phase === 'thinking' && 'Thinking…'}
            {v.phase === 'speaking' && 'Speaking…'}
            {v.phase === 'idle' && 'Tap the mic and ask, e.g. “How much have I spent today?” Hindi works too.'}
          </p>
        </div>

        <form
          className="mt-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            v.askText(text);
            setText('');
          }}
        >
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={300}
            placeholder="Or type your question"
            className="min-w-0 flex-1 rounded-full border border-[#383838] bg-[#1b1b1b] px-4 py-2.5 text-[13px] text-[#f0f2ee] outline-none placeholder:text-[#8d908a] focus:border-[#39c96f]"
          />
          <button aria-label="Send question" disabled={busy || !text.trim()} className="grid size-11 shrink-0 place-items-center rounded-full border border-[#414641] bg-[#242624] text-[#e9efe7] disabled:opacity-40">
            <Send size={16} />
          </button>
        </form>

        {v.error && <p className="mt-3 rounded-[12px] border border-[#4a2a2a] bg-[#2a1717] px-3 py-2 whitespace-pre-line break-words text-[12px] leading-4 text-[#ff9c99]">{v.error}</p>}
        {(v.transcript || v.reply) && (
          <div className="mt-3 flex flex-col gap-2">
            {v.transcript && <p className="self-end rounded-[14px] bg-[#2b2b2b] px-3 py-2 text-[12px] leading-4 text-[#e3e4e1]">{v.transcript}</p>}
            {v.reply && (
              <div className="rounded-[14px] border border-[#2c4a36] bg-[#16201a] px-3 py-2.5">
                <p className="text-[13px] leading-5 text-[#f0f8f0]">{v.reply}</p>
                {v.canReplay && (
                  <button onClick={v.phase === 'speaking' ? v.stopSpeaking : v.replay} className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-[#83e8a7]">
                    <Volume2 size={13} /> {v.phase === 'speaking' ? 'Stop' : 'Play answer'}
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
