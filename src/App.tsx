// =========================================================
// GIAO DIỆN CHÍNH — SCIENCE FIGHTERS: ĐẠI CHIẾN CÁC NHÀ KHOA HỌC
// =========================================================

import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Smartphone,
  Sparkles,
  Swords,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { PhoneConnectModal } from './components/PhoneConnectModal';
import { PhoneControllerView } from './components/PhoneControllerView';
import { ScientistPortrait } from './components/ScientistPortrait';
import { TouchControls } from './components/TouchControls';
import { ScienceFightersEngine } from './game/engine';
import { ARENA_H, ARENA_W } from './game/renderer';
import {
  BASE_HP,
  getStatTotal,
  SCIENTIST_MAP,
  SCIENTISTS,
  STAT_TOTAL_CAP,
  ULTI_MAX_DAMAGE,
} from './game/roster';
import {
  Difficulty,
  GameMode,
  GameSettings,
  HudSnapshot,
  InputState,
  ScientistDef,
  ScientistId,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  screen: 'TITLE_MENU',
  phase: 'INTRO',
  roundNumber: 1,
  roundWins: [0, 0],
  timer: 99,
  bannerText: '',
  bannerSubtext: '',
  bannerKind: 'none',
  winnerIndex: -1,
  p1: {
    id: 'einstein',
    hp: BASE_HP,
    maxHp: BASE_HP,
    displayHp: BASE_HP,
    rage: 0,
    cooldowns: [0, 0, 0],
    comboCount: 0,
    shieldHp: 0,
    slowed: false,
    marked: false,
    maxComboMatch: 0,
    totalDamageDealt: 0,
  },
  p2: {
    id: 'newton',
    hp: BASE_HP,
    maxHp: BASE_HP,
    displayHp: BASE_HP,
    rage: 0,
    cooldowns: [0, 0, 0],
    comboCount: 0,
    shieldHp: 0,
    slowed: false,
    marked: false,
    maxComboMatch: 0,
    totalDamageDealt: 0,
  },
  ultiActive: false,
  ultiCaster: -1,
  lowHpDrama: false,
};

function StatRow({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="flex items-center gap-2 text-xs">
      <span className="w-20 shrink-0 text-slate-300">{label}</span>
      <div className="h-2 flex-1 overflow-hidden rounded-sm bg-slate-800">
        <div
          className="h-full rounded-sm transition-all duration-200"
          style={{ width: `${value}%`, backgroundColor: color }}
        />
      </div>
      <span className="font-mono-num w-7 text-right font-bold text-slate-100">{value}</span>
    </div>
  );
}

function FighterPreviewPanel({
  side,
  def,
  isAi,
}: {
  side: 0 | 1;
  def: ScientistDef;
  isAi: boolean;
}) {
  const total = getStatTotal(def);
  return (
    <div
      className="flex flex-col gap-3 rounded-xl border border-white/15 bg-slate-950/82 p-4"
      style={{
        boxShadow: `inset 0 1px 0 ${def.color}55`,
      }}
    >
      <div className="flex items-center gap-3">
        <div
          className="h-18 w-18 shrink-0 overflow-hidden rounded-lg border-2"
          style={{ borderColor: def.color }}
        >
          <ScientistPortrait id={def.id} expr="fierce" size={88} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span className="font-bold" style={{ color: side === 0 ? '#FDE047' : '#38BDF8' }}>
              {side === 0 ? 'Người chơi 1' : isAi ? 'Máy AI' : 'Người chơi 2'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{def.field}</span>
          </div>
          <h3 className="font-display truncate text-2xl font-extrabold tracking-tight text-white">
            {def.name}
          </h3>
          <div className="font-mono-num text-xs" style={{ color: def.colorLight }}>
            {def.formula}
          </div>
        </div>
      </div>

      {/* Bảng chỉ số cân bằng */}
      <div className="space-y-1.5 border-y border-white/10 py-2.5">
        <StatRow label="Máu cơ bản" value={def.stats.hp} color="#22C55E" />
        <StatRow label="Tấn công" value={def.stats.attack} color="#F59E0B" />
        <StatRow label="Tốc độ" value={def.stats.speed} color="#06B6D4" />
        <StatRow label="Phòng thủ" value={def.stats.defense} color="#A855F7" />
        <StatRow label="Khống chế" value={def.stats.control} color="#EC4899" />
        <div className="flex items-center justify-between pt-1 text-[11px] text-slate-300">
          <span>
            HP {BASE_HP} · Max Ulti {ULTI_MAX_DAMAGE}
          </span>
          <span className="font-mono-num font-bold text-emerald-300">
            Tổng {total}/{STAT_TOTAL_CAP}
          </span>
        </div>
      </div>

      {/* Tóm tắt 3 kĩ năng + 1 Ulti */}
      <div className="space-y-1.5 text-xs">
        {def.skills.map((sk, idx) => (
          <div key={idx} className="flex items-start gap-2 text-slate-200">
            <span className="font-mono-num mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded bg-slate-800 text-[10px] font-bold text-slate-100">
              {side === 0 ? sk.keyLabelP1 : sk.keyLabelP2}
            </span>
            <div className="min-w-0 leading-snug">
              <span className="font-semibold text-white">{sk.name}</span>
              <span className="ml-1.5 text-slate-400">({sk.cooldown.toFixed(1)}s)</span>
              <div className="text-[11px] text-slate-400">{sk.shortDesc}</div>
            </div>
          </div>
        ))}
        <div className="flex items-start gap-2 pt-0.5">
          <span
            className="font-mono-num mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-[10px] font-black text-slate-950"
            style={{ backgroundColor: def.colorLight }}
          >
            {side === 0 ? def.ulti.keyLabelP1 : def.ulti.keyLabelP2}
          </span>
          <div className="min-w-0 leading-snug">
            <span className="font-bold" style={{ color: def.colorLight }}>
              Ulti: {def.ulti.name}
            </span>
            <div className="text-[11px] text-slate-300">{def.ulti.shortDesc}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<ScienceFightersEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [mode, setMode] = useState<GameMode>('ai');
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [p1Choice, setP1Choice] = useState<ScientistId>('einstein');
  const [p2Choice, setP2Choice] = useState<ScientistId>('newton');
  const [activeSlot, setActiveSlot] = useState<0 | 1>(0);
  const [showGuide, setShowGuide] = useState(false);

  // Chế độ tay cầm điện thoại (mở qua ?controller=CODE&player=1|2)
  const [controllerParams, setControllerParams] = useState<{
    active: boolean;
    code: string;
    slot: 0 | 1;
  }>(() => {
    if (typeof window === 'undefined') return { active: false, code: '', slot: 1 };
    const sp = new URLSearchParams(window.location.search);
    const ctrl = sp.get('controller');
    if (!ctrl) return { active: false, code: '', slot: 1 };
    const playerParam = sp.get('player');
    const isCode = /^[A-Z0-9]{4,8}$/i.test(ctrl);
    return {
      active: true,
      code: isCode ? ctrl.toUpperCase() : '',
      slot: playerParam === '1' ? 0 : 1,
    };
  });

  // Trạng thái phòng WebSocket phía máy tính (Host)
  const [showPhoneModal, setShowPhoneModal] = useState(false);
  const [roomCode, setRoomCode] = useState('');
  const [phonesConnected, setPhonesConnected] = useState<[boolean, boolean]>([false, false]);
  const [wsReady, setWsReady] = useState(false);
  const hostWsRef = useRef<WebSocket | null>(null);
  const lastPushRef = useRef(0);

  const [settings, setSettings] = useState<GameSettings>(() => ({
    soundEnabled: true,
    ultiCutsceneEnabled: true,
    reducedEffects:
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
    showTouchControls:
      typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches,
  }));

  useEffect(() => {
    if (controllerParams.active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new ScienceFightersEngine(canvas, (snap) => {
      setHud(snap);
    });
    engineRef.current = engine;
    engine.updateSettings(settings);
    engine.setChoices(p1Choice, p2Choice);

    const onResize = () => engine.resizeCanvas();
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      engine.destroy();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [controllerParams.active]);

  // Đóng WebSocket host khi rời trang
  useEffect(() => {
    return () => {
      hostWsRef.current?.close();
      hostWsRef.current = null;
    };
  }, []);

  const ensureHostRoom = () => {
    const existing = hostWsRef.current;
    if (existing && (existing.readyState === WebSocket.OPEN || existing.readyState === WebSocket.CONNECTING)) {
      return;
    }
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
    hostWsRef.current = ws;
    setWsReady(false);

    ws.onopen = () => {
      ws.send(JSON.stringify({ type: 'host:create' }));
    };

    ws.onmessage = (ev) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(ev.data));
      } catch {
        return;
      }
      if (msg.type === 'host:created' && typeof msg.code === 'string') {
        setRoomCode(msg.code);
        setWsReady(true);
      } else if (msg.type === 'room:status' && Array.isArray(msg.connected)) {
        const c1 = Boolean(msg.connected[0]);
        const c2 = Boolean(msg.connected[1]);
        setPhonesConnected([c1, c2]);
        // Khi P2 điện thoại kết nối -> tự chuyển sang chế độ 2 Người chơi
        if (c2) {
          setMode('pvp');
        }
      } else if (msg.type === 'controller:input') {
        const slot: 0 | 1 = msg.slot === 0 ? 0 : 1;
        if (msg.input && typeof msg.input === 'object') {
          engineRef.current?.setRemoteInput(slot, msg.input as Partial<InputState>);
        }
      } else if (msg.type === 'controller:reset') {
        const slot: 0 | 1 = msg.slot === 0 ? 0 : 1;
        engineRef.current?.clearRemoteInput(slot);
      }
    };

    ws.onclose = () => {
      if (hostWsRef.current === ws) {
        hostWsRef.current = null;
        setWsReady(false);
        setPhonesConnected([false, false]);
      }
    };
  };

  // Đồng bộ trạng thái máu, nộ, hồi chiêu (~12Hz) xuống các điện thoại đang kết nối
  useEffect(() => {
    const ws = hostWsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    if (!phonesConnected[0] && !phonesConnected[1]) return;
    const now = performance.now();
    if (now - lastPushRef.current < 85) return;
    lastPushRef.current = now;
    ws.send(
      JSON.stringify({
        type: 'host:state',
        slots: [
          {
            id: hud.p1.id,
            hp: hud.p1.hp,
            maxHp: hud.p1.maxHp,
            rage: hud.p1.rage,
            cooldowns: hud.p1.cooldowns,
          },
          {
            id: hud.p2.id,
            hp: hud.p2.hp,
            maxHp: hud.p2.maxHp,
            rage: hud.p2.rage,
            cooldowns: hud.p2.cooldowns,
          },
        ],
      })
    );
  }, [hud, phonesConnected]);

  useEffect(() => {
    engineRef.current?.updateSettings(settings);
  }, [settings]);

  useEffect(() => {
    engineRef.current?.setChoices(p1Choice, p2Choice);
  }, [p1Choice, p2Choice]);

  useEffect(() => {
    engineRef.current?.setModeAndDifficulty(mode, difficulty);
  }, [mode, difficulty]);

  const toggleSetting = (key: keyof GameSettings) => {
    engineRef.current?.sound.playUiClick();
    setSettings((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleOpenCharSelect = () => {
    engineRef.current?.sound.unlock();
    engineRef.current?.sound.playUiClick();
    engineRef.current?.setScreen('CHAR_SELECT');
  };

  const handleStartMatch = () => {
    engineRef.current?.sound.unlock();
    engineRef.current?.sound.playUiClick();
    engineRef.current?.startNewMatch(p1Choice, p2Choice, mode, difficulty);
  };

  const handleSelectScientist = (id: ScientistId) => {
    engineRef.current?.sound.playUiClick();
    if (activeSlot === 0) {
      setP1Choice(id);
      setActiveSlot(1);
    } else {
      setP2Choice(id);
    }
  };

  const handleRandomPair = () => {
    engineRef.current?.sound.playUiClick();
    const pool = [...SCIENTISTS];
    const i1 = Math.floor(Math.random() * pool.length);
    let i2 = Math.floor(Math.random() * pool.length);
    if (i2 === i1) i2 = (i2 + 1) % pool.length;
    setP1Choice(pool[i1].id);
    setP2Choice(pool[i2].id);
  };

  const p1Def = SCIENTIST_MAP[hud.p1.id];
  const p2Def = SCIENTIST_MAP[hud.p2.id];
  const selectedP1Def = SCIENTIST_MAP[p1Choice];
  const selectedP2Def = SCIENTIST_MAP[p2Choice];

  const isFightView =
    hud.screen === 'PLAYING' || hud.screen === 'PAUSED' || hud.screen === 'MATCH_OVER';

  const connectedCount = (phonesConnected[0] ? 1 : 0) + (phonesConnected[1] ? 1 : 0);

  if (controllerParams.active) {
    return (
      <PhoneControllerView
        initialCode={controllerParams.code}
        initialSlot={controllerParams.slot}
        onExit={() => {
          window.history.replaceState({}, '', window.location.pathname);
          setControllerParams({ active: false, code: '', slot: 1 });
        }}
      />
    );
  }

  return (
    <div className="relative flex h-screen w-screen items-center justify-center overflow-hidden bg-[#060911]">
      {/* Khung 16:9 tự co giãn theo màn hình */}
      <div
        className="relative aspect-video max-h-full max-w-full overflow-hidden bg-[#090d16] shadow-2xl"
        style={{ width: `min(100vw, calc(100vh * ${ARENA_W} / ${ARENA_H}))` }}
      >
        {/* Canvas game 60fps */}
        <canvas
          ref={canvasRef}
          className="h-full w-full block"
          style={{ width: '100%', height: '100%' }}
        />

        {/* ===== MÀN HÌNH CHÍNH (TITLE MENU) ===== */}
        {hud.screen === 'TITLE_MENU' && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-between bg-gradient-to-b from-slate-950/65 via-slate-950/50 to-slate-950/88 px-6 py-6 sm:py-9">
            {/* Thanh tiện ích nhỏ gọn trên cùng */}
            <div className="flex w-full items-center justify-between">
              <span className="font-mono-num text-xs font-medium tracking-wider text-amber-200/85">
                9 nhà khoa học · Cân bằng công bằng 350 điểm
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    engineRef.current?.sound.playUiClick();
                    ensureHostRoom();
                    setShowPhoneModal(true);
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-400/35 bg-emerald-950/65 px-3 text-xs font-semibold text-emerald-200 whitespace-nowrap shrink-0 hover:bg-emerald-900/75"
                >
                  <Smartphone className="h-4 w-4 text-emerald-300" />
                  {connectedCount > 0 ? `Tay cầm ĐT (${connectedCount})` : 'Tay cầm ĐT'}
                </button>
                <button
                  type="button"
                  onClick={() => toggleSetting('soundEnabled')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-slate-900/75 px-3 text-xs font-medium text-slate-100 whitespace-nowrap shrink-0 hover:bg-slate-800"
                >
                  {settings.soundEnabled ? <Volume2 className="h-4 w-4 text-amber-300" /> : <VolumeX className="h-4 w-4 text-slate-400" />}
                  {settings.soundEnabled ? 'Tiếng: Bật' : 'Tiếng: Tắt'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowGuide(true)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-slate-900/75 px-3 text-xs font-medium text-slate-100 whitespace-nowrap shrink-0 hover:bg-slate-800"
                >
                  <BookOpen className="h-4 w-4 text-sky-300" />
                  Hướng dẫn
                </button>
              </div>
            </div>

            {/* Tiêu đề & nút chọn chế độ */}
            <div className="flex max-w-2xl flex-col items-center text-center">
              <h1
                className="font-display text-balance text-5xl font-extrabold italic tracking-tight text-white sm:text-7xl"
                style={{ textShadow: '0 6px 28px rgba(245,158,11,0.45), 0 2px 0 #090d16' }}
              >
                SCIENCE <span className="text-amber-400">FIGHTERS</span>
              </h1>
              <p className="mt-1 text-lg font-bold tracking-wide text-amber-200 sm:text-2xl">
                Đại chiến các nhà khoa học
              </p>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-200/95 sm:text-base">
                Các bộ óc vĩ đại nhất lịch sử được triệu hồi vào đấu trường vượt thời gian để phân định lĩnh vực khoa học nào mạnh nhất bằng chính phát minh và định luật của mình.
              </p>

              {/* Chọn chế độ chơi */}
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <div className="flex items-center gap-1 rounded-xl border border-white/15 bg-slate-900/80 p-1">
                  <button
                    type="button"
                    onClick={() => {
                      engineRef.current?.sound.playUiClick();
                      setMode('ai');
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                      mode === 'ai'
                        ? 'bg-amber-400 text-slate-950'
                        : 'text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    <Swords className="h-4 w-4" />
                    Đấu với máy AI
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      engineRef.current?.sound.playUiClick();
                      setMode('pvp');
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                      mode === 'pvp'
                        ? 'bg-sky-400 text-slate-950'
                        : 'text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    <Users className="h-4 w-4" />
                    2 Người chơi
                  </button>
                </div>

                {mode === 'ai' && (
                  <div className="flex items-center gap-1 rounded-xl border border-white/15 bg-slate-900/80 p-1">
                    {([
                      ['easy', 'Dễ'],
                      ['normal', 'Vừa'],
                      ['hard', 'Khó'],
                    ] as const).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          engineRef.current?.sound.playUiClick();
                          setDifficulty(key);
                        }}
                        className={`rounded-lg px-3.5 py-2 text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                          difficulty === key
                            ? 'bg-white text-slate-950'
                            : 'text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={handleOpenCharSelect}
                className="font-display mt-6 inline-flex items-center gap-2.5 rounded-xl bg-amber-400 px-10 py-3.5 text-2xl font-extrabold tracking-wide text-slate-950 shadow-xl transition-transform hover:scale-[1.03] hover:bg-amber-300 active:scale-[0.98]"
              >
                <Play className="h-6 w-6 fill-slate-950" />
                Chọn nhân vật &amp; Chiến đấu
              </button>
            </div>

            {/* Tùy chọn trải nghiệm dưới đáy */}
            <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-slate-300">
              <button
                type="button"
                onClick={() => toggleSetting('ultiCutsceneEnabled')}
                className="inline-flex items-center gap-1.5 hover:text-white whitespace-nowrap shrink-0"
              >
                <Sparkles className={`h-3.5 w-3.5 ${settings.ultiCutsceneEnabled ? 'text-amber-300' : 'text-slate-500'}`} />
                Hoạt ảnh Ulti: <strong className="text-white">{settings.ultiCutsceneEnabled ? 'Bật' : 'Tắt'}</strong>
              </button>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <button
                type="button"
                onClick={() => toggleSetting('reducedEffects')}
                className="inline-flex items-center gap-1.5 hover:text-white whitespace-nowrap shrink-0"
              >
                <Shield className={`h-3.5 w-3.5 ${settings.reducedEffects ? 'text-emerald-300' : 'text-slate-500'}`} />
                Giảm chớp/rung: <strong className="text-white">{settings.reducedEffects ? 'Bật' : 'Tắt'}</strong>
              </button>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <button
                type="button"
                onClick={() => toggleSetting('showTouchControls')}
                className="inline-flex items-center gap-1.5 hover:text-white whitespace-nowrap shrink-0"
              >
                <Smartphone className={`h-3.5 w-3.5 ${settings.showTouchControls ? 'text-sky-300' : 'text-slate-500'}`} />
                Nút cảm ứng: <strong className="text-white">{settings.showTouchControls ? 'Bật' : 'Tắt'}</strong>
              </button>
            </div>
          </div>
        )}

        {/* ===== MÀN HÌNH CHỌN NHÂN VẬT ===== */}
        {hud.screen === 'CHAR_SELECT' && (
          <div className="absolute inset-0 z-20 flex flex-col bg-slate-950/88 p-4 sm:p-6">
            <div className="flex items-center justify-between gap-4 pb-3">
              <div>
                <h2 className="font-display text-3xl font-extrabold tracking-tight text-white">
                  Chọn nhà khoa học
                </h2>
                <p className="text-xs text-slate-300">
                  Mọi nhân vật có tổng chỉ số cân bằng đúng {STAT_TOTAL_CAP} điểm · Máu {BASE_HP} · Ulti tối đa {ULTI_MAX_DAMAGE} sát thương
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    engineRef.current?.sound.playUiClick();
                    ensureHostRoom();
                    setShowPhoneModal(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/35 bg-emerald-950/65 px-3 py-2 text-xs font-semibold text-emerald-200 whitespace-nowrap shrink-0 hover:bg-emerald-900/75"
                >
                  <Smartphone className="h-3.5 w-3.5 text-emerald-300" />
                  {connectedCount > 0 ? `Tay cầm ĐT (${connectedCount})` : 'Tay cầm ĐT'}
                </button>
                <button
                  type="button"
                  onClick={handleRandomPair}
                  className="rounded-lg border border-white/15 bg-slate-800 px-3 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 hover:bg-slate-700"
                >
                  Ngẫu nhiên
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.setScreen('TITLE_MENU')}
                  className="rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 whitespace-nowrap shrink-0 hover:bg-slate-800"
                >
                  Về menu
                </button>
              </div>
            </div>

            {/* Bố cục 3 cột cân đối */}
            <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-[1fr_1.35fr_1fr]">
              <div className="thin-scroll overflow-y-auto">
                <FighterPreviewPanel side={0} def={selectedP1Def} isAi={false} />
              </div>

              {/* Lưới 9 nhân vật ở giữa */}
              <div className="flex flex-col justify-between gap-3">
                <div className="flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveSlot(0)}
                    className={`rounded-lg border px-4 py-1.5 text-xs font-bold whitespace-nowrap shrink-0 ${
                      activeSlot === 0
                        ? 'border-amber-300 bg-amber-400 text-slate-950'
                        : 'border-white/15 bg-slate-900 text-slate-300'
                    }`}
                  >
                    Đang chọn cho P1
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveSlot(1)}
                    className={`rounded-lg border px-4 py-1.5 text-xs font-bold whitespace-nowrap shrink-0 ${
                      activeSlot === 1
                        ? 'border-sky-300 bg-sky-400 text-slate-950'
                        : 'border-white/15 bg-slate-900 text-slate-300'
                    }`}
                  >
                    Đang chọn cho {mode === 'ai' ? 'Máy AI' : 'P2'}
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  {SCIENTISTS.map((s) => {
                    const isP1 = p1Choice === s.id;
                    const isP2 = p2Choice === s.id;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => handleSelectScientist(s.id)}
                        className="group relative flex flex-col overflow-hidden rounded-xl border-2 bg-slate-900 text-left transition-transform hover:scale-[1.03] active:scale-[0.98]"
                        style={{
                          borderColor: isP1
                            ? '#FDE047'
                            : isP2
                              ? '#38BDF8'
                              : 'rgba(255,255,255,0.14)',
                        }}
                      >
                        <div className="relative aspect-square w-full overflow-hidden">
                          <ScientistPortrait id={s.id} size={96} showFormula />
                          {(isP1 || isP2) && (
                            <div className="absolute top-1 left-1 flex gap-1">
                              {isP1 && (
                                <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-slate-950">
                                  P1
                                </span>
                              )}
                              {isP2 && (
                                <span className="rounded bg-sky-400 px-1.5 py-0.5 text-[10px] font-black text-slate-950">
                                  {mode === 'ai' ? 'AI' : 'P2'}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center justify-between px-2 py-1.5">
                          <span className="font-display truncate text-sm font-bold text-white">
                            {s.shortName}
                          </span>
                          <span
                            className="h-2 w-2 rounded-full shrink-0"
                            style={{ backgroundColor: s.color }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={handleStartMatch}
                  className="font-display w-full rounded-xl bg-amber-400 py-3 text-2xl font-extrabold tracking-wide text-slate-950 shadow-lg transition-colors hover:bg-amber-300"
                >
                  Bắt đầu trận đấu
                </button>
              </div>

              <div className="thin-scroll overflow-y-auto">
                <FighterPreviewPanel side={1} def={selectedP2Def} isAi={mode === 'ai'} />
              </div>
            </div>
          </div>
        )}

        {/* ===== HUD KHI ĐANG CHIẾN ĐẤU ===== */}
        {isFightView && (
          <>
            {/* Thanh máu, nộ, điểm hiệp và đồng hồ phía trên */}
            <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-3 px-4 pt-3 sm:px-6 sm:pt-4">
              {/* P1 HUD */}
              <div className="flex min-w-0 flex-1 items-start gap-2.5">
                <div
                  className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border-2 bg-slate-900 sm:h-14 sm:w-14"
                  style={{ borderColor: p1Def.color }}
                >
                  <ScientistPortrait
                    id={p1Def.id}
                    expr={hud.p1.hp <= 0 ? 'ko' : hud.p1.hp < 300 ? 'hurt' : 'fierce'}
                    size={64}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-display truncate text-lg font-extrabold tracking-tight text-white sm:text-xl">
                      {p1Def.shortName}{' '}
                      <span className="text-xs font-semibold text-amber-300">P1</span>
                    </span>
                    <span className="font-mono-num text-xs font-bold text-slate-100">
                      {hud.p1.hp}/{hud.p1.maxHp}
                    </span>
                  </div>
                  {/* Thanh máu */}
                  <div className="relative mt-0.5 h-4 w-full overflow-hidden rounded-sm border border-white/25 bg-slate-950/90 sm:h-5">
                    <div
                      className="absolute inset-y-0 left-0 bg-red-600/80 transition-all duration-150"
                      style={{ width: `${(hud.p1.displayHp / hud.p1.maxHp) * 100}%` }}
                    />
                    <div
                      className="absolute inset-y-0 left-0"
                      style={{
                        width: `${(hud.p1.hp / hud.p1.maxHp) * 100}%`,
                        background: `linear-gradient(90deg, ${p1Def.color}, ${p1Def.colorLight})`,
                      }}
                    />
                  </div>
                  {/* Thanh nộ + số hiệp thắng */}
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <div className="relative h-2.5 flex-1 overflow-hidden rounded-sm border border-white/20 bg-slate-950/90">
                      <div
                        className={`h-full transition-all duration-100 ${
                          hud.p1.rage >= 100 ? 'bg-yellow-300' : 'bg-amber-500'
                        }`}
                        style={{ width: `${hud.p1.rage}%` }}
                      />
                    </div>
                    <span className="font-mono-num text-[10px] font-bold text-amber-200">
                      {hud.p1.rage >= 100 ? (
                        <span className="animate-pulse-ulti inline-block text-yellow-300">ULTI!</span>
                      ) : (
                        `${Math.floor(hud.p1.rage)}%`
                      )}
                    </span>
                    <div className="flex items-center gap-1">
                      {[0, 1].map((i) => (
                        <span
                          key={i}
                          className={`h-2.5 w-2.5 rounded-full border ${
                            hud.roundWins[0] > i
                              ? 'border-amber-200 bg-amber-400'
                              : 'border-white/30 bg-slate-900'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Đồng hồ & số hiệp ở giữa */}
              <div className="flex shrink-0 flex-col items-center">
                <div className="font-mono-num flex h-12 w-16 items-center justify-center rounded-lg border-2 border-amber-300/60 bg-slate-950/90 text-2xl font-bold text-white shadow-lg sm:h-14 sm:w-20 sm:text-3xl">
                  {hud.timer}
                </div>
                <span className="mt-0.5 text-[10px] font-bold tracking-wider text-amber-200">
                  HIỆP {hud.roundNumber}
                </span>
              </div>

              {/* P2 / AI HUD */}
              <div className="flex min-w-0 flex-1 flex-row-reverse items-start gap-2.5">
                <div
                  className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border-2 bg-slate-900 sm:h-14 sm:w-14"
                  style={{ borderColor: p2Def.color }}
                >
                  <ScientistPortrait
                    id={p2Def.id}
                    expr={hud.p2.hp <= 0 ? 'ko' : hud.p2.hp < 300 ? 'hurt' : 'fierce'}
                    size={64}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-mono-num text-xs font-bold text-slate-100">
                      {hud.p2.hp}/{hud.p2.maxHp}
                    </span>
                    <span className="font-display truncate text-lg font-extrabold tracking-tight text-white sm:text-xl">
                      <span className="text-xs font-semibold text-sky-300">
                        {mode === 'ai' ? 'AI' : 'P2'}
                      </span>{' '}
                      {p2Def.shortName}
                    </span>
                  </div>
                  <div className="relative mt-0.5 h-4 w-full overflow-hidden rounded-sm border border-white/25 bg-slate-950/90 sm:h-5">
                    <div
                      className="absolute inset-y-0 right-0 bg-red-600/80 transition-all duration-150"
                      style={{ width: `${(hud.p2.displayHp / hud.p2.maxHp) * 100}%` }}
                    />
                    <div
                      className="absolute inset-y-0 right-0"
                      style={{
                        width: `${(hud.p2.hp / hud.p2.maxHp) * 100}%`,
                        background: `linear-gradient(270deg, ${p2Def.color}, ${p2Def.colorLight})`,
                      }}
                    />
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      {[0, 1].map((i) => (
                        <span
                          key={i}
                          className={`h-2.5 w-2.5 rounded-full border ${
                            hud.roundWins[1] > i
                              ? 'border-sky-200 bg-sky-400'
                              : 'border-white/30 bg-slate-900'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="font-mono-num text-[10px] font-bold text-sky-200">
                      {hud.p2.rage >= 100 ? (
                        <span className="animate-pulse-ulti inline-block text-yellow-300">ULTI!</span>
                      ) : (
                        `${Math.floor(hud.p2.rage)}%`
                      )}
                    </span>
                    <div className="relative h-2.5 flex-1 overflow-hidden rounded-sm border border-white/20 bg-slate-950/90">
                      <div
                        className={`absolute inset-y-0 right-0 transition-all duration-100 ${
                          hud.p2.rage >= 100 ? 'bg-yellow-300' : 'bg-sky-400'
                        }`}
                        style={{ width: `${hud.p2.rage}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Nút điều khiển nhanh ở góc trên (tạm dừng, tiếng, cảm ứng) */}
            <div className="absolute right-4 top-20 z-20 flex items-center gap-1.5 sm:right-6">
              <button
                type="button"
                onClick={() => toggleSetting('soundEnabled')}
                title="Bật/tắt tiếng"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-slate-950/75 text-slate-200 hover:bg-slate-800"
              >
                {settings.soundEnabled ? <Volume2 className="h-4 w-4 text-amber-300" /> : <VolumeX className="h-4 w-4" />}
              </button>
              {mode === 'ai' && (
                <button
                  type="button"
                  onClick={() => toggleSetting('showTouchControls')}
                  title="Bật/tắt nút cảm ứng"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-slate-950/75 text-slate-200 hover:bg-slate-800"
                >
                  <Smartphone className={`h-4 w-4 ${settings.showTouchControls ? 'text-sky-300' : 'text-slate-400'}`} />
                </button>
              )}
              <button
                type="button"
                onClick={() => engineRef.current?.togglePause()}
                title="Tạm dừng (Esc/P)"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-slate-950/75 text-slate-200 hover:bg-slate-800"
              >
                <Pause className="h-4 w-4" />
              </button>
            </div>

            {/* Hiển thị Combo bùng nổ */}
            {hud.p1.comboCount >= 2 && (
              <div className="pointer-events-none absolute left-6 top-28 z-10 animate-ko-pop">
                <div className="font-display text-4xl font-extrabold italic text-amber-300 drop-shadow-[0_4px_12px_rgba(245,158,11,0.75)]">
                  {hud.p1.comboCount} COMBO!
                </div>
              </div>
            )}
            {hud.p2.comboCount >= 2 && (
              <div className="pointer-events-none absolute right-6 top-28 z-10 animate-ko-pop text-right">
                <div className="font-display text-4xl font-extrabold italic text-sky-300 drop-shadow-[0_4px_12px_rgba(56,189,248,0.75)]">
                  {hud.p2.comboCount} COMBO!
                </div>
              </div>
            )}

            {/* Banner giữa màn hình: HIỆP / CHIẾN ĐẤU / K.O. */}
            {hud.bannerKind !== 'none' && hud.screen === 'PLAYING' && (
              <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center">
                <div
                  key={hud.bannerText}
                  className="animate-ko-pop flex flex-col items-center text-center"
                >
                  <div
                    className={`font-display font-extrabold italic tracking-tight ${
                      hud.bannerKind === 'ko'
                        ? 'text-7xl text-amber-300 sm:text-9xl'
                        : 'text-6xl text-white sm:text-8xl'
                    }`}
                    style={{ textShadow: '0 8px 32px rgba(0,0,0,0.85), 0 0 28px rgba(245,158,11,0.55)' }}
                  >
                    {hud.bannerText}
                  </div>
                  {hud.bannerSubtext && (
                    <div className="mt-1 text-lg font-bold text-slate-100 drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)] sm:text-2xl">
                      {hud.bannerSubtext}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Thanh hồi chiêu kĩ năng phía dưới (ẩn khi bật nút cảm ứng trên mobile) */}
            {!(settings.showTouchControls && mode === 'ai') && (
              <div className="pointer-events-none absolute inset-x-0 bottom-2.5 z-10 flex items-end justify-between px-4 sm:px-6">
                {/* P1 skills */}
                <div className="flex items-center gap-1.5">
                  <div className="relative flex h-11 w-13 flex-col items-center justify-center rounded-lg border border-amber-300/35 bg-slate-950/80 text-center">
                    <span className="text-[11px] font-bold text-white">Đánh</span>
                    <span className="font-mono-num text-[9px] text-amber-300">1</span>
                  </div>
                  {p1Def.skills.map((sk, idx) => {
                    const cd = hud.p1.cooldowns[idx];
                    return (
                      <div
                        key={idx}
                        className="relative flex h-11 w-14 flex-col items-center justify-center rounded-lg border border-white/20 bg-slate-950/80 text-center"
                      >
                        <span className="text-xs font-bold text-white">{sk.symbol}</span>
                        <span className="font-mono-num text-[9px] text-amber-300">{sk.keyLabelP1}</span>
                        {cd > 0 && (
                          <div className="font-mono-num absolute inset-0 flex items-center justify-center rounded-lg bg-slate-950/85 text-xs font-bold text-amber-300">
                            {cd.toFixed(1)}s
                          </div>
                        )}
                      </div>
                    );
                  })}
                  <div
                    className={`relative flex h-11 w-16 flex-col items-center justify-center rounded-lg border-2 text-center ${
                      hud.p1.rage >= 100
                        ? 'animate-pulse-ulti border-yellow-200 bg-amber-400 text-slate-950'
                        : 'border-white/20 bg-slate-950/80 text-slate-400'
                    }`}
                  >
                    <Zap className="h-3.5 w-3.5" />
                    <span className="font-mono-num text-[9px] font-black">ULTI [5]</span>
                  </div>
                </div>

                {/* P2 skills */}
                <div className="flex items-center gap-1.5">
                  <div
                    className={`relative flex h-11 w-16 flex-col items-center justify-center rounded-lg border-2 text-center ${
                      hud.p2.rage >= 100
                        ? 'animate-pulse-ulti border-sky-200 bg-sky-400 text-slate-950'
                        : 'border-white/20 bg-slate-950/80 text-slate-400'
                    }`}
                  >
                    <Zap className="h-3.5 w-3.5" />
                    <span className="font-mono-num text-[9px] font-black">ULTI [N5]</span>
                  </div>
                  {p2Def.skills.map((sk, idx) => {
                    const cd = hud.p2.cooldowns[idx];
                    return (
                      <div
                        key={idx}
                        className="relative flex h-11 w-14 flex-col items-center justify-center rounded-lg border border-white/20 bg-slate-950/80 text-center"
                      >
                        <span className="text-xs font-bold text-white">{sk.symbol}</span>
                        <span className="font-mono-num text-[9px] text-sky-300">{sk.keyLabelP2}</span>
                        {cd > 0 && (
                          <div className="font-mono-num absolute inset-0 flex items-center justify-center rounded-lg bg-slate-950/85 text-xs font-bold text-sky-300">
                            {cd.toFixed(1)}s
                          </div>
                        )}
                      </div>
                    );
                  })}
                  <div className="relative flex h-11 w-14 flex-col items-center justify-center rounded-lg border border-sky-300/35 bg-slate-950/80 text-center">
                    <span className="text-[11px] font-bold text-white">Đánh</span>
                    <span className="font-mono-num text-[9px] text-sky-300">J/N1</span>
                  </div>
                </div>
              </div>
            )}

            {/* Nút cảm ứng cho điện thoại khi đấu AI */}
            {settings.showTouchControls && mode === 'ai' && hud.screen === 'PLAYING' && (
              <TouchControls
                onInput={(partial) => engineRef.current?.setTouchInput(partial)}
                ultiReady={hud.p1.rage >= 100}
                cooldowns={hud.p1.cooldowns}
                accentColor={p1Def.colorLight}
              />
            )}
          </>
        )}

        {/* ===== TẠM DỪNG ===== */}
        {hud.screen === 'PAUSED' && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/78 p-4 backdrop-blur-sm">
            <div className="w-full max-w-md rounded-2xl border border-white/15 bg-slate-900 p-6 text-center shadow-2xl">
              <h2 className="font-display text-4xl font-extrabold text-white">Tạm dừng</h2>
              <div className="mt-4 grid grid-cols-1 gap-2">
                <button
                  type="button"
                  onClick={() => engineRef.current?.togglePause()}
                  className="rounded-xl bg-amber-400 py-2.5 text-sm font-extrabold text-slate-950 hover:bg-amber-300"
                >
                  Tiếp tục trận đấu
                </button>
                <button
                  type="button"
                  onClick={handleStartMatch}
                  className="rounded-xl border border-white/15 bg-slate-800 py-2.5 text-sm font-bold text-white hover:bg-slate-700"
                >
                  Đấu lại
                </button>
                <button
                  type="button"
                  onClick={handleOpenCharSelect}
                  className="rounded-xl border border-white/15 bg-slate-800 py-2.5 text-sm font-bold text-white hover:bg-slate-700"
                >
                  Đổi nhân vật
                </button>
                <button
                  type="button"
                  onClick={() => {
                    ensureHostRoom();
                    setShowPhoneModal(true);
                  }}
                  className="rounded-xl border border-emerald-400/35 bg-emerald-950/70 py-2.5 text-sm font-bold text-emerald-200 hover:bg-emerald-900/80"
                >
                  {connectedCount > 0 ? `Tay cầm ĐT (${connectedCount} đã kết nối)` : 'Kết nối tay cầm điện thoại'}
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.setScreen('TITLE_MENU')}
                  className="rounded-xl border border-white/15 bg-slate-950 py-2.5 text-sm font-semibold text-slate-300 hover:bg-slate-800"
                >
                  Về menu chính
                </button>
              </div>
              <div className="mt-4 flex flex-wrap justify-center gap-3 border-t border-white/10 pt-3 text-xs text-slate-300">
                <button
                  type="button"
                  onClick={() => toggleSetting('ultiCutsceneEnabled')}
                  className="hover:text-white"
                >
                  Hoạt ảnh Ulti: <strong>{settings.ultiCutsceneEnabled ? 'Bật' : 'Tắt'}</strong>
                </button>
                <button
                  type="button"
                  onClick={() => toggleSetting('reducedEffects')}
                  className="hover:text-white"
                >
                  Giảm chớp/rung: <strong>{settings.reducedEffects ? 'Bật' : 'Tắt'}</strong>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ===== KẾT THÚC TRẬN ĐẤU ===== */}
        {hud.screen === 'MATCH_OVER' && hud.winnerIndex >= 0 && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/82 p-4 backdrop-blur-sm">
            {(() => {
              const winDef = hud.winnerIndex === 0 ? p1Def : p2Def;
              const winLabel =
                hud.winnerIndex === 0
                  ? 'Người chơi 1'
                  : mode === 'ai'
                    ? 'Máy AI'
                    : 'Người chơi 2';
              return (
                <div className="w-full max-w-lg rounded-2xl border-2 bg-slate-900 p-6 text-center shadow-2xl" style={{ borderColor: winDef.color }}>
                  <div className="mx-auto mb-3 h-24 w-24 overflow-hidden rounded-xl border-2" style={{ borderColor: winDef.colorLight }}>
                    <ScientistPortrait id={winDef.id} expr="victory" size={96} />
                  </div>
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300">
                    <Trophy className="h-4 w-4" />
                    {winLabel} chiến thắng!
                  </div>
                  <h2 className="font-display mt-1 text-4xl font-extrabold text-white">
                    {winDef.name}
                  </h2>
                  <p className="mt-1 text-sm italic text-slate-300">
                    “{winDef.victoryQuote}”
                  </p>

                  <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-slate-950/75 p-3 text-xs">
                    <div>
                      <div className="text-slate-400">Tỉ số hiệp</div>
                      <div className="font-mono-num text-lg font-bold text-white">
                        {hud.roundWins[0]} - {hud.roundWins[1]}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400">Combo cao nhất</div>
                      <div className="font-mono-num text-lg font-bold text-amber-300">
                        {Math.max(hud.p1.maxComboMatch, hud.p2.maxComboMatch)}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400">Sát thương P1 / P2</div>
                      <div className="font-mono-num text-sm font-bold text-sky-300">
                        {hud.p1.totalDamageDealt} / {hud.p2.totalDamageDealt}
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={handleStartMatch}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-6 py-2.5 text-sm font-extrabold text-slate-950 hover:bg-amber-300"
                    >
                      <RotateCcw className="h-4 w-4" />
                      Đấu lại
                    </button>
                    <button
                      type="button"
                      onClick={handleOpenCharSelect}
                      className="rounded-xl border border-white/15 bg-slate-800 px-5 py-2.5 text-sm font-bold text-white hover:bg-slate-700"
                    >
                      Đổi nhân vật
                    </button>
                    <button
                      type="button"
                      onClick={() => engineRef.current?.setScreen('TITLE_MENU')}
                      className="rounded-xl border border-white/15 bg-slate-950 px-5 py-2.5 text-sm font-semibold text-slate-300 hover:bg-slate-800"
                    >
                      Về menu
                    </button>
                  </div>
                </div>
              );
            })()}
          </div>
        )}

        {/* ===== HỘP THOẠI HƯỚNG DẪN ĐIỀU KHIỂN ===== */}
        {showGuide && (
          <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/82 p-4 backdrop-blur-sm">
            <div className="relative w-full max-w-2xl rounded-2xl border border-white/15 bg-slate-900 p-6 shadow-2xl">
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Đóng hướng dẫn"
                className="absolute right-4 top-4 rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
              <h2 className="font-display text-3xl font-extrabold text-white">
                Hướng dẫn điều khiển &amp; Luật chơi
              </h2>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-xl bg-slate-950/75 p-4 text-sm">
                  <div className="font-bold text-amber-300">Người chơi 1 (Trái · Đấu máy AI)</div>
                  <ul className="mt-2 space-y-1.5 text-xs text-slate-200">
                    <li><strong className="font-mono-num text-white">A / D</strong> : Di chuyển trái / phải</li>
                    <li><strong className="font-mono-num text-white">W</strong> : Nhảy · <strong className="font-mono-num text-white">S</strong> : Cúi / Đỡ đòn</li>
                    <li><strong className="font-mono-num text-white">1</strong> : Đánh thường (combo 3 đòn)</li>
                    <li><strong className="font-mono-num text-white">2 / 3 / 4</strong> : Kĩ năng 1 / 2 / 3</li>
                    <li><strong className="font-mono-num text-amber-300">5</strong> : Kích hoạt Ulti khi đầy nộ 100%</li>
                  </ul>
                </div>
                <div className="rounded-xl bg-slate-950/75 p-4 text-sm">
                  <div className="font-bold text-sky-300">Người chơi 2 (Phải · 2 Người)</div>
                  <ul className="mt-2 space-y-1.5 text-xs text-slate-200">
                    <li><strong className="font-mono-num text-white">← / →</strong> : Di chuyển trái / phải</li>
                    <li><strong className="font-mono-num text-white">↑</strong> : Nhảy · <strong className="font-mono-num text-white">↓</strong> : Cúi / Đỡ đòn</li>
                    <li><strong className="font-mono-num text-white">J / Numpad 1</strong> : Đánh thường</li>
                    <li><strong className="font-mono-num text-white">K, L, ;</strong> (hoặc <strong className="font-mono-num text-white">Numpad 2–4</strong>) : Kĩ năng 1 / 2 / 3</li>
                    <li><strong className="font-mono-num text-sky-300">&apos; / Numpad 5</strong> : Kích hoạt Ulti khi đầy nộ 100%</li>
                  </ul>
                </div>
              </div>
              <div className="mt-4 space-y-1 text-xs leading-relaxed text-slate-300">
                <p>• Thắng 2 hiệp trước (Best of 3) để giành chiến thắng chung cuộc. Nhấn <strong>Esc / P</strong> để tạm dừng.</p>
                <p>• Mọi nhà khoa học đều có cùng <strong>{BASE_HP} máu</strong>, cùng tốc độ tích nộ và cùng giới hạn <strong>{ULTI_MAX_DAMAGE} sát thương Ulti</strong>. Có thể né Ulti nếu đứng ngoài vùng an toàn trước khi cắt cảnh bắt đầu.</p>
                <p>• Sau khi bị làm chậm hoặc kéo/hút, nhân vật nhận <strong>miễn khống chế ngắn</strong> để tránh bị khóa chiêu liên tục.</p>
              </div>
            </div>
          </div>
        )}
        {/* ===== HỘP THOẠI KẾT NỐI TAY CẦM ĐIỆN THOẠI ===== */}
        {showPhoneModal && (
          <PhoneConnectModal
            roomCode={roomCode}
            connected={phonesConnected}
            wsReady={wsReady}
            onClose={() => setShowPhoneModal(false)}
          />
        )}
      </div>
    </div>
  );
}
