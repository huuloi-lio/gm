// =========================================================
// NÚT CẢM ỨNG TRÊN ĐIỆN THOẠI (CHẾ ĐỘ ĐẤU MÁY AI)
// =========================================================

import { InputState } from '../game/types';

interface TouchControlsProps {
  onInput: (partial: Partial<InputState>) => void;
  ultiReady: boolean;
  cooldowns: [number, number, number];
  accentColor: string;
}

export function TouchControls({ onInput, ultiReady, cooldowns, accentColor }: TouchControlsProps) {
  const bind = (key: keyof InputState) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      onInput({ [key]: true });
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.preventDefault();
      onInput({ [key]: false });
    },
    onPointerLeave: () => onInput({ [key]: false }),
    onPointerCancel: () => onInput({ [key]: false }),
  });

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex items-end justify-between px-4 sm:px-6">
      {/* Cụm di chuyển bên trái */}
      <div className="pointer-events-auto flex items-center gap-2">
        <button
          type="button"
          {...bind('left')}
          aria-label="Sang trái"
          className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/25 bg-slate-950/65 text-lg font-bold text-white active:scale-95 active:bg-slate-800/90"
        >
          ◀
        </button>
        <div className="flex flex-col gap-2">
          <button
            type="button"
            {...bind('up')}
            aria-label="Nhảy"
            className="flex h-11 w-12 items-center justify-center rounded-xl border border-white/25 bg-slate-950/65 text-base font-bold text-white active:scale-95 active:bg-slate-800/90"
          >
            ▲
          </button>
          <button
            type="button"
            {...bind('down')}
            aria-label="Đỡ đòn"
            className="flex h-11 w-12 items-center justify-center rounded-xl border border-white/25 bg-slate-950/65 text-xs font-bold text-sky-200 active:scale-95 active:bg-slate-800/90"
          >
            ĐỠ
          </button>
        </div>
        <button
          type="button"
          {...bind('right')}
          aria-label="Sang phải"
          className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/25 bg-slate-950/65 text-lg font-bold text-white active:scale-95 active:bg-slate-800/90"
        >
          ▶
        </button>
      </div>

      {/* Cụm chiêu thức bên phải */}
      <div className="pointer-events-auto flex items-end gap-2">
        <button
          type="button"
          {...bind('attack')}
          className="flex h-12 w-14 items-center justify-center rounded-xl border border-amber-300/50 bg-amber-500/80 text-xs font-extrabold text-slate-950 active:scale-95"
        >
          ĐÁNH
        </button>
        {([0, 1, 2] as const).map((idx) => (
          <button
            key={idx}
            type="button"
            {...bind(idx === 0 ? 'skill1' : idx === 1 ? 'skill2' : 'skill3')}
            className="relative flex h-12 w-12 items-center justify-center rounded-xl border border-white/25 bg-slate-900/80 text-xs font-bold text-white active:scale-95"
          >
            K{idx + 1}
            {cooldowns[idx] > 0 && (
              <span className="font-mono-num absolute inset-0 flex items-center justify-center rounded-xl bg-black/70 text-xs text-amber-300">
                {cooldowns[idx].toFixed(1)}
              </span>
            )}
          </button>
        ))}
        <button
          type="button"
          {...bind('ulti')}
          style={{
            backgroundColor: ultiReady ? accentColor : 'rgba(15,23,42,0.65)',
          }}
          className={`flex h-14 w-14 items-center justify-center rounded-full border-2 text-xs font-black tracking-tight active:scale-95 ${
            ultiReady
              ? 'animate-pulse-ulti border-yellow-200 text-slate-950 shadow-lg'
              : 'border-white/20 text-slate-400'
          }`}
        >
          ULTI
        </button>
      </div>
    </div>
  );
}
