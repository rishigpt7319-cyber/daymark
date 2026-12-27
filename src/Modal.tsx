import { X } from 'lucide-react';
import { useEffect } from 'react';
import type { ReactNode } from 'react';

const mono = 'font-mono';

/** Centered card on a dimmed backdrop, matching the Figma popups. Closes on X, backdrop tap or Escape. */
export function Modal({ eyebrow, badge, onClose, children }: { eyebrow?: ReactNode; badge?: ReactNode; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 px-5 backdrop-blur-[2px]" onClick={onClose} role="presentation">
      <div
        role="dialog"
        aria-modal="true"
        className="max-h-[88vh] w-full max-w-[350px] overflow-y-auto rounded-[28px] border border-[#383838] bg-[#202020] p-[18px] shadow-[0_18px_40px_#000000a0]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="pt-3">
            {badge ?? <p className={`${mono} text-[10px] font-medium leading-4 tracking-[1px] text-[#b8bcb5]`}>{eyebrow}</p>}
          </div>
          <button aria-label="Close" onClick={onClose} className="grid size-11 shrink-0 place-items-center rounded-full border border-[#434343] bg-[#262626] text-[#e3e4e1]">
            <X size={16} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
