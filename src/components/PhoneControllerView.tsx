// =========================================================
// GIAO DIỆN TAY CẦM ĐIỆN THOẠI (MỞ QUA MÃ QR HOẶC LINK PHÒNG)
// Hỗ trợ cảm ứng đa điểm (vừa di chuyển vừa ra chiêu), rung nhẹ
// và đồng bộ hồi chiêu / nộ thời gian thực từ màn hình máy tính.
// =========================================================

import { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw, Smartphone, Wifi, WifiOff, Zap } from 'lucide-react';
import { SCIENTIST_MAP } from '../game/roster';
import { InputState, ScientistId } from '../game/types';

export interface RemoteFighterMeta {
  id: ScientistId;
  hp: number;
  maxHp: number;
  rage: number;
  cooldowns: [number, number, number];
}

interface PhoneControllerViewProps {
  initialCode: string;
  initialSlot: 0 | 1;
  onExit: () => void;
}

const EMPTY_REMOTE: InputState = {
  left: false,
  right: false,
  up: false,
  down: false,
  attack: false,
  skill1: false,
  skill2: false,
  skill3: false,
  ulti: false,
};

function getWsUrl(): string {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws`;
}

export function PhoneControllerView({
  initialCode,
  initialSlot,
  onExit,
}: PhoneControllerViewProps) {
  const [code, setCode] = useState(initialCode.toUpperCase());
  const [slot, setSlot] = useState<0 | 1>(initialSlot);
  const [status, setStatus] = useState<'idle' | 'connecting' | 'connected' | 'error'>(
    initialCode ? 'connecting' : 'idle'
  );
  const [errorMsg, setErrorMsg] = useState('');
  const [meta, setMeta] = useState<RemoteFighterMeta>({
    id: initialSlot === 0 ? 'einstein' : 'newton',
    hp: 1000,
    maxHp: 1000,
    rage: 0,
    cooldowns: [0, 0, 0],
  });
  const [pressed, setPressed] = useState<InputState>(EMPTY_REMOTE);

  const wsRef = useRef<WebSocket | null>(null);
  const inputRef = useRef<InputState>({ ...EMPTY_REMOTE });
  const reconnectTimerRef = useRef<number | null>(null);
  const manualDisconnectRef = useRef(false);

  const sendInput = useCallback((delta: Partial<InputState>) => {
    inputRef.current = { ...inputRef.current, ...delta };
    setPressed({ ...inputRef.current });
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'controller:input', input: delta }));
    }
  }, []);

  const connect = useCallback(
    (targetCode: string, targetSlot: 0 | 1) => {
      const clean = targetCode.toUpperCase().trim();
      if (!/^[A-Z0-9]{4,8}$/.test(clean)) {
        setStatus('error');
        setErrorMsg('Mã phòng gồm 4–8 ký tự chữ hoặc số.');
        return;
      }

      manualDisconnectRef.current = false;
      if (reconnectTimerRef.current) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }

      setStatus('connecting');
      setErrorMsg('');

      const ws = new WebSocket(getWsUrl());
      wsRef.current = ws;

      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            type: 'controller:join',
            code: clean,
            slot: targetSlot,
          })
        );
      };

      ws.onmessage = (ev) => {
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(String(ev.data));
        } catch {
          return;
        }
        if (msg.type === 'controller:joined') {
          setStatus('connected');
          setErrorMsg('');
          inputRef.current = { ...EMPTY_REMOTE };
          setPressed({ ...EMPTY_REMOTE });
        } else if (msg.type === 'host:state' && msg.state && typeof msg.state === 'object') {
          setMeta(msg.state as RemoteFighterMeta);
        } else if (msg.type === 'controller:replaced') {
          manualDisconnectRef.current = true;
          setStatus('error');
          setErrorMsg('Một điện thoại khác đã thay thế khe người chơi này.');
        } else if (msg.type === 'room:closed') {
          manualDisconnectRef.current = true;
          setStatus('error');
          setErrorMsg('Máy tính đã đóng phòng chơi.');
        } else if (msg.type === 'error') {
          setStatus('error');
          setErrorMsg(String(msg.message || 'Không thể kết nối phòng.'));
        }
      };

      ws.onclose = () => {
        if (!manualDisconnectRef.current && wsRef.current === ws) {
          setStatus('connecting');
          reconnectTimerRef.current = window.setTimeout(() => {
            connect(clean, targetSlot);
          }, 1800);
        }
      };

      ws.onerror = () => {
        setErrorMsg('Mất kết nối tới máy tính, đang thử lại...');
      };
    },
    []
  );

  useEffect(() => {
    if (initialCode) {
      connect(initialCode, initialSlot);
    }
    return () => {
      manualDisconnectRef.current = true;
      if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) wsRef.current.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const vibrate = (ms = 14) => {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(ms);
      } catch {
        // Thiết bị không hỗ trợ rung
      }
    }
  };

  const bindBtn = (key: keyof InputState, heavy = false) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture?.(e.pointerId);
      vibrate(heavy ? 32 : 14);
      sendInput({ [key]: true });
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      sendInput({ [key]: false });
    },
    onPointerCancel: () => sendInput({ [key]: false }),
    onLostPointerCapture: () => sendInput({ [key]: false }),
  });

  const def = SCIENTIST_MAP[meta.id];
  const ultiReady = meta.rage >= 100;
  const hpPct = Math.max(0, Math.min(100, (meta.hp / meta.maxHp) * 100));

  // Nếu chưa kết nối thành công -> hiện form nhập mã phòng
  if (status !== 'connected') {
    return (
      <div className="flex min-h-screen w-screen flex-col items-center justify-center bg-[#090d16] p-5 text-white">
        <div className="w-full max-w-sm rounded-2xl border border-white/15 bg-slate-900 p-6 shadow-2xl">
          <div className="flex items-center gap-2.5 text-amber-300">
            <Smartphone className="h-6 w-6" />
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-white">
              Tay cầm điện thoại
            </h1>
          </div>
          <p className="mt-1.5 text-xs text-slate-300">
            Nhập mã phòng đang hiện trên màn hình máy tính để điều khiển nhân vật không dây.
          </p>

          <div className="mt-4 space-y-3">
            <div>
              <label className="text-xs font-semibold text-slate-300">Mã phòng</label>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 8))}
                placeholder="VD: SF4K9M"
                className="font-mono-num mt-1 w-full rounded-xl border border-white/20 bg-slate-950 px-4 py-3 text-center text-2xl font-bold tracking-widest text-amber-300 outline-none focus:border-amber-400"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSlot(0)}
                className={`rounded-xl border py-2.5 text-xs font-bold ${
                  slot === 0
                    ? 'border-amber-300 bg-amber-400 text-slate-950'
                    : 'border-white/15 bg-slate-950 text-slate-300'
                }`}
              >
                Người chơi 1
              </button>
              <button
                type="button"
                onClick={() => setSlot(1)}
                className={`rounded-xl border py-2.5 text-xs font-bold ${
                  slot === 1
                    ? 'border-sky-300 bg-sky-400 text-slate-950'
                    : 'border-white/15 bg-slate-950 text-slate-300'
                }`}
              >
                Người chơi 2
              </button>
            </div>

            {errorMsg && (
              <div className="rounded-lg border border-red-400/35 bg-red-950/60 px-3 py-2 text-xs text-red-200">
                {errorMsg}
              </div>
            )}

            <button
              type="button"
              disabled={status === 'connecting'}
              onClick={() => connect(code, slot)}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 py-3 text-sm font-extrabold text-slate-950 hover:bg-amber-300 disabled:opacity-60"
            >
              {status === 'connecting' ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  Đang kết nối...
                </>
              ) : (
                'Kết nối ngay'
              )}
            </button>

            <button
              type="button"
              onClick={onExit}
              className="w-full rounded-xl py-2 text-xs font-medium text-slate-400 hover:text-white"
            >
              Mở lại game trên thiết bị này
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ===== MÀN HÌNH TAY CẦM CHÍNH KHI ĐÃ KẾT NỐI =====
  return (
    <div
      className="fixed inset-0 flex flex-col justify-between overflow-hidden bg-[#070b14] px-4 py-3 text-white select-none"
      style={{ touchAction: 'none' }}
    >
      {/* Thanh trạng thái gọn ở đỉnh */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {status === 'connected' ? (
            <Wifi className="h-4 w-4 text-emerald-400" />
          ) : (
            <WifiOff className="h-4 w-4 text-red-400" />
          )}
          <span className="font-display text-lg font-extrabold tracking-tight text-white">
            {slot === 0 ? 'P1' : 'P2'} · {def.shortName}
          </span>
          <span className="font-mono-num text-[11px] text-slate-400">
            Phòng {code}
          </span>
        </div>

        {/* Máu & Nộ thu nhỏ */}
        <div className="flex flex-1 max-w-xs items-center gap-2">
          <div className="h-3 flex-1 overflow-hidden rounded-sm bg-slate-800">
            <div
              className="h-full transition-all duration-100"
              style={{ width: `${hpPct}%`, backgroundColor: def.color }}
            />
          </div>
          <span className="font-mono-num text-[11px] font-bold text-amber-300">
            {Math.floor(meta.rage)}%
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            manualDisconnectRef.current = true;
            wsRef.current?.close();
            setStatus('idle');
          }}
          className="rounded-lg border border-white/15 bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-slate-300"
        >
          Ngắt
        </button>
      </div>

      {/* Cụm điều khiển cảm ứng đa điểm lớn */}
      <div className="flex flex-1 items-center justify-between gap-4 py-2">
        {/* Bên trái: D-Pad */}
        <div className="grid grid-cols-3 grid-rows-3 gap-2">
          <div />
          <button
            type="button"
            {...bindBtn('up')}
            aria-label="Nhảy"
            className={`flex h-16 w-16 items-center justify-center rounded-2xl border-2 text-2xl font-black transition-transform sm:h-20 sm:w-20 ${
              pressed.up
                ? 'scale-95 border-amber-300 bg-amber-400 text-slate-950'
                : 'border-white/25 bg-slate-900/90 text-white'
            }`}
          >
            ▲
          </button>
          <div />

          <button
            type="button"
            {...bindBtn('left')}
            aria-label="Trái"
            className={`flex h-16 w-16 items-center justify-center rounded-2xl border-2 text-2xl font-black transition-transform sm:h-20 sm:w-20 ${
              pressed.left
                ? 'scale-95 border-amber-300 bg-amber-400 text-slate-950'
                : 'border-white/25 bg-slate-900/90 text-white'
            }`}
          >
            ◀
          </button>
          <button
            type="button"
            {...bindBtn('down')}
            aria-label="Cúi / Đỡ"
            className={`flex h-16 w-16 items-center justify-center rounded-2xl border-2 text-xs font-extrabold transition-transform sm:h-20 sm:w-20 ${
              pressed.down
                ? 'scale-95 border-sky-300 bg-sky-400 text-slate-950'
                : 'border-sky-300/35 bg-slate-900/90 text-sky-200'
            }`}
          >
            ĐỠ
          </button>
          <button
            type="button"
            {...bindBtn('right')}
            aria-label="Phải"
            className={`flex h-16 w-16 items-center justify-center rounded-2xl border-2 text-2xl font-black transition-transform sm:h-20 sm:w-20 ${
              pressed.right
                ? 'scale-95 border-amber-300 bg-amber-400 text-slate-950'
                : 'border-white/25 bg-slate-900/90 text-white'
            }`}
          >
            ▶
          </button>

          <div />
          <div />
          <div />
        </div>

        {/* Bên phải: Nút Đánh + 3 Kĩ năng + ULTI */}
        <div className="flex items-center gap-3">
          <div className="grid grid-cols-2 gap-2.5">
            {([0, 1, 2] as const).map((idx) => {
              const sk = def.skills[idx];
              const cd = meta.cooldowns[idx];
              const keyName = idx === 0 ? 'skill1' : idx === 1 ? 'skill2' : 'skill3';
              const isDown = pressed[keyName];
              return (
                <button
                  key={idx}
                  type="button"
                  {...bindBtn(keyName, true)}
                  className={`relative flex h-18 w-20 flex-col items-center justify-center rounded-2xl border-2 px-1 text-center transition-transform sm:h-22 sm:w-24 ${
                    isDown ? 'scale-95 brightness-125' : ''
                  }`}
                  style={{
                    borderColor: cd > 0 ? 'rgba(255,255,255,0.15)' : def.color,
                    backgroundColor: cd > 0 ? 'rgba(15,23,42,0.85)' : `${def.colorDark}cc`,
                  }}
                >
                  <span className="text-sm font-black text-white">{sk.symbol}</span>
                  <span className="truncate text-[10px] font-semibold text-slate-200">
                    [{idx + 2}] {sk.name.split(' ').slice(0, 2).join(' ')}
                  </span>
                  {cd > 0 && (
                    <span className="font-mono-num absolute inset-0 flex items-center justify-center rounded-2xl bg-slate-950/80 text-base font-bold text-amber-300">
                      {cd.toFixed(1)}
                    </span>
                  )}
                </button>
              );
            })}

            <button
              type="button"
              {...bindBtn('attack')}
              className={`flex h-18 w-20 flex-col items-center justify-center rounded-2xl border-2 border-amber-300 text-center font-black transition-transform sm:h-22 sm:w-24 ${
                pressed.attack
                  ? 'scale-95 bg-amber-300 text-slate-950'
                  : 'bg-amber-400/90 text-slate-950'
              }`}
            >
              <span className="text-sm">ĐÁNH</span>
              <span className="font-mono-num text-[10px]">[1]</span>
            </button>
          </div>

          <button
            type="button"
            {...bindBtn('ulti', true)}
            style={{
              backgroundColor: ultiReady ? def.colorLight : 'rgba(15,23,42,0.85)',
              borderColor: ultiReady ? '#FEF08A' : 'rgba(255,255,255,0.2)',
            }}
            className={`flex h-28 w-24 flex-col items-center justify-center rounded-full border-4 text-center font-black transition-transform sm:h-34 sm:w-28 ${
              ultiReady
                ? 'animate-pulse-ulti text-slate-950 shadow-[0_0_32px_rgba(250,204,21,0.7)]'
                : 'text-slate-400'
            } ${pressed.ulti ? 'scale-95' : ''}`}
          >
            <Zap className="h-7 w-7" />
            <span className="font-display mt-0.5 text-xl leading-none">ULTI</span>
            <span className="font-mono-num text-[10px]">
              {ultiReady ? '[5] SẴN SÀNG' : `${Math.floor(meta.rage)}%`}
            </span>
          </button>
        </div>
      </div>

      <div className="text-center text-[10px] text-slate-500">
        Mẹo: Xoay ngang điện thoại để bấm mượt nhất · Hỗ trợ bấm nhiều nút cùng lúc
      </div>
    </div>
  );
}
