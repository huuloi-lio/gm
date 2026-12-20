// =========================================================
// HỘP THOẠI KẾT NỐI TAY CẦM ĐIỆN THOẠI QUA MÃ QR & MÃ PHÒNG
// =========================================================

import { useState } from 'react';
import { Check, Copy, Smartphone, Wifi, X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';

interface PhoneConnectModalProps {
  roomCode: string;
  connected: [boolean, boolean];
  wsReady: boolean;
  onClose: () => void;
}

export function PhoneConnectModal({
  roomCode,
  connected,
  wsReady,
  onClose,
}: PhoneConnectModalProps) {
  const [copiedSlot, setCopiedSlot] = useState<number | null>(null);

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const urlP1 = `${origin}/?controller=${roomCode}&player=1`;
  const urlP2 = `${origin}/?controller=${roomCode}&player=2`;

  const copyLink = async (url: string, slot: number) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedSlot(slot);
      window.setTimeout(() => setCopiedSlot(null), 1800);
    } catch {
      // Bỏ qua nếu trình duyệt chặn clipboard
    }
  };

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-2xl rounded-2xl border border-white/15 bg-slate-900 p-5 shadow-2xl sm:p-6">
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng"
          className="absolute right-4 top-4 rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-2.5">
          <Smartphone className="h-6 w-6 text-amber-300" />
          <h2 className="font-display text-3xl font-extrabold text-white">
            Kết nối tay cầm điện thoại
          </h2>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-300">
          <span className="inline-flex items-center gap-1.5">
            <Wifi className={`h-3.5 w-3.5 ${wsReady ? 'text-emerald-400' : 'text-amber-400'}`} />
            {wsReady ? 'Máy chủ sẵn sàng' : 'Đang tạo phòng...'}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Mã phòng:{' '}
            <strong className="font-mono-num text-sm tracking-widest text-amber-300">
              {roomCode || '......'}
            </strong>
          </span>
        </div>

        {/* 2 thẻ QR cho Người chơi 1 và Người chơi 2 */}
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {([
            { slot: 0 as const, label: 'Người chơi 1', color: '#FDE047', url: urlP1 },
            { slot: 1 as const, label: 'Người chơi 2', color: '#38BDF8', url: urlP2 },
          ]).map((item) => {
            const isConn = connected[item.slot];
            return (
              <div
                key={item.slot}
                className="flex flex-col items-center rounded-xl border-2 bg-slate-950/75 p-4 text-center"
                style={{ borderColor: isConn ? '#22C55E' : 'rgba(255,255,255,0.14)' }}
              >
                <div className="flex w-full items-center justify-between pb-2 text-xs">
                  <span className="font-bold" style={{ color: item.color }}>
                    {item.label}
                  </span>
                  <span className={isConn ? 'font-bold text-emerald-400' : 'text-slate-400'}>
                    {isConn ? 'Đã kết nối' : 'Chưa kết nối'}
                  </span>
                </div>

                {roomCode ? (
                  <div className="rounded-xl bg-white p-2.5">
                    <QRCodeSVG value={item.url} size={136} level="M" />
                  </div>
                ) : (
                  <div className="flex h-[156px] w-[156px] items-center justify-center rounded-xl bg-slate-800 text-xs text-slate-400">
                    Đang tạo mã...
                  </div>
                )}

                <button
                  type="button"
                  disabled={!roomCode}
                  onClick={() => copyLink(item.url, item.slot)}
                  className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-800 disabled:opacity-50"
                >
                  {copiedSlot === item.slot ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                      Đã sao chép link
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Sao chép link {item.label}
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>

        <div className="mt-4 space-y-1 text-xs text-slate-300">
          <p>• Quét mã QR bằng camera điện thoại (hoặc mở link đã sao chép) và <strong>xoay ngang màn hình</strong> để chơi như tay cầm.</p>
          <p>• Bạn vẫn có thể kết hợp tự do: ví dụ <strong>P1 chơi bàn phím máy tính</strong> và <strong>P2 chơi bằng điện thoại</strong>, hoặc cả hai cùng dùng 2 điện thoại!</p>
        </div>
      </div>
    </div>
  );
}
