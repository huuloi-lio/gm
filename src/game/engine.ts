// =========================================================
// ENGINE MÔ PHỎNG ĐỐI KHÁNG 60FPS — SCIENCE FIGHTERS
// Tách biệt hoàn toàn khỏi React để đảm bảo mượt mà 60fps.
// =========================================================

import { emptyInput, FighterAI } from './ai';
import { SoundEngine } from './audio';
import { ARENA_H, ARENA_W, ArenaRenderer, GROUND_Y } from './renderer';
import {
  BASE_HP,
  CC_IMMUNITY_DURATION,
  MAX_RAGE,
  SCIENTIST_MAP,
  SHIELD_MAX_HP,
  ULTI_MAX_DAMAGE,
} from './roster';
import {
  CrowdMember,
  Difficulty,
  FighterState,
  FloatingText,
  GameMode,
  GameScreen,
  GameSettings,
  GroundCrack,
  HazardZone,
  HudSnapshot,
  InputState,
  LightningBolt,
  MatchPhase,
  Particle,
  Projectile,
  ScientistId,
  Shockwave,
  UltiState,
} from './types';

const GRAVITY = 1650;
const ROUND_TIME = 99;
const LEFT_WALL = 86;
const RIGHT_WALL = ARENA_W - 86;
const PUSH_DIST = 68;

export class ScienceFightersEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private renderer = new ArenaRenderer();
  public sound = new SoundEngine();
  private ai = new FighterAI();
  private onHudUpdate: (snap: HudSnapshot) => void;

  private rafId: number | null = null;
  private lastTs = 0;
  private time = 0;
  private hudAccum = 0;

  private screen: GameScreen = 'TITLE_MENU';
  private phase: MatchPhase = 'INTRO';
  private mode: GameMode = 'ai';
  private difficulty: Difficulty = 'normal';
  private settings: GameSettings = {
    soundEnabled: true,
    ultiCutsceneEnabled: true,
    reducedEffects: false,
    showTouchControls: false,
  };

  private p1Choice: ScientistId = 'einstein';
  private p2Choice: ScientistId = 'newton';

  private roundNumber = 1;
  private roundWins: [number, number] = [0, 0];
  private timer = ROUND_TIME;
  private phaseTimer = 0;
  private bannerText = '';
  private bannerSubtext = '';
  private bannerKind: HudSnapshot['bannerKind'] = 'none';
  private winnerIndex: 0 | 1 | -1 = -1;

  private fighters: [FighterState, FighterState];
  private projectiles: Projectile[] = [];
  private hazards: HazardZone[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private bolts: LightningBolt[] = [];
  private shockwaves: Shockwave[] = [];
  private cracks: GroundCrack[] = [];
  private crowd: CrowdMember[] = [];
  private shootingStars: Array<{ x: number; y: number; vx: number; vy: number; life: number }> = [];

  private ulti: UltiState | null = null;
  private nextId = 1;

  // Juice / Camera
  private hitstopTimer = 0;
  private slowMoTimer = 0;
  private shakeMag = 0;
  private shakeX = 0;
  private shakeY = 0;
  private flashAlpha = 0;
  private flashColor = '#FFFFFF';
  private crowdExcitement = 0;
  private bgShakeAmount = 0;

  // Input bàn phím, cảm ứng nội bộ & tay cầm điện thoại (WebSocket)
  private keys = new Set<string>();
  private touchInput: InputState = emptyInput();
  private remoteInputs: [InputState, InputState] = [emptyInput(), emptyInput()];
  private prevP1: InputState = emptyInput();
  private prevP2: InputState = emptyInput();

  private handleKeyDownBound: (e: KeyboardEvent) => void;
  private handleKeyUpBound: (e: KeyboardEvent) => void;

  constructor(canvas: HTMLCanvasElement, onHudUpdate: (snap: HudSnapshot) => void) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Không thể khởi tạo Canvas 2D');
    this.ctx = ctx;
    this.onHudUpdate = onHudUpdate;

    this.fighters = [
      this.createFighter(0, this.p1Choice),
      this.createFighter(1, this.p2Choice),
    ];
    this.initCrowd();

    this.handleKeyDownBound = this.handleKeyDown.bind(this);
    this.handleKeyUpBound = this.handleKeyUp.bind(this);
    window.addEventListener('keydown', this.handleKeyDownBound, { passive: false });
    window.addEventListener('keyup', this.handleKeyUpBound);

    this.resizeCanvas();
    this.startLoop();
  }

  public destroy() {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.sound.stopMusic();
    window.removeEventListener('keydown', this.handleKeyDownBound);
    window.removeEventListener('keyup', this.handleKeyUpBound);
  }

  public resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = ARENA_W * dpr;
    this.canvas.height = ARENA_H * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // ===== CẤU HÌNH TỪ GIAO DIỆN REACT =====

  public updateSettings(partial: Partial<GameSettings>) {
    this.settings = { ...this.settings, ...partial };
    this.sound.setEnabled(this.settings.soundEnabled);
    this.emitHud();
  }

  public setModeAndDifficulty(mode: GameMode, difficulty: Difficulty) {
    this.mode = mode;
    this.difficulty = difficulty;
  }

  public setChoices(p1: ScientistId, p2: ScientistId) {
    this.p1Choice = p1;
    this.p2Choice = p2;
    if (this.screen !== 'PLAYING' && this.screen !== 'PAUSED') {
      this.fighters = [this.createFighter(0, p1), this.createFighter(1, p2)];
    }
  }

  public setScreen(screen: GameScreen) {
    this.screen = screen;
    if (screen === 'PLAYING') {
      this.sound.unlock();
      this.sound.startMusic(false);
    } else if (screen === 'TITLE_MENU' || screen === 'CHAR_SELECT') {
      this.sound.stopMusic();
      this.ulti = null;
      this.phase = 'INTRO';
      this.bannerKind = 'none';
      this.fighters = [this.createFighter(0, this.p1Choice), this.createFighter(1, this.p2Choice)];
      this.projectiles = [];
      this.hazards = [];
      this.bolts = [];
      this.shockwaves = [];
      this.cracks = [];
    }
    this.emitHud();
  }

  public startNewMatch(p1: ScientistId, p2: ScientistId, mode: GameMode, difficulty: Difficulty) {
    this.sound.unlock();
    this.p1Choice = p1;
    this.p2Choice = p2;
    this.mode = mode;
    this.difficulty = difficulty;
    this.roundNumber = 1;
    this.roundWins = [0, 0];
    this.winnerIndex = -1;
    this.screen = 'PLAYING';
    this.sound.startMusic(false);
    this.setupRound(true);
    this.emitHud();
  }

  public togglePause() {
    if (this.screen === 'PLAYING') {
      this.screen = 'PAUSED';
      this.emitHud();
    } else if (this.screen === 'PAUSED') {
      this.screen = 'PLAYING';
      this.emitHud();
    }
  }

  public setTouchInput(partial: Partial<InputState>) {
    this.touchInput = { ...this.touchInput, ...partial };
  }

  public clearTouchInput() {
    this.touchInput = emptyInput();
  }

  public setRemoteInput(slot: 0 | 1, partial: Partial<InputState>) {
    this.remoteInputs[slot] = { ...this.remoteInputs[slot], ...partial };
  }

  public clearRemoteInput(slot: 0 | 1) {
    this.remoteInputs[slot] = emptyInput();
  }

  private setupRound(resetMatchStats = false) {
    const oldP1 = this.fighters[0];
    const oldP2 = this.fighters[1];
    this.fighters = [
      this.createFighter(0, this.p1Choice),
      this.createFighter(1, this.p2Choice),
    ];
    if (!resetMatchStats) {
      this.fighters[0].maxComboMatch = oldP1.maxComboMatch;
      this.fighters[0].totalDamageDealt = oldP1.totalDamageDealt;
      this.fighters[1].maxComboMatch = oldP2.maxComboMatch;
      this.fighters[1].totalDamageDealt = oldP2.totalDamageDealt;
      // Giữ lại tối đa 30% nộ sang hiệp sau để giữ nhịp trận đấu gay cấn
      this.fighters[0].rage = Math.min(30, oldP1.rage * 0.4);
      this.fighters[1].rage = Math.min(30, oldP2.rage * 0.4);
    }

    this.timer = ROUND_TIME;
    this.phase = 'INTRO';
    this.phaseTimer = 1.65;
    this.bannerText = `HIỆP ${this.roundNumber}`;
    this.bannerSubtext = 'SẴN SÀNG...';
    this.bannerKind = 'round';

    this.projectiles = [];
    this.hazards = [];
    this.particles = [];
    this.floatingTexts = [];
    this.bolts = [];
    this.shockwaves = [];
    this.ulti = null;
    this.hitstopTimer = 0;
    this.slowMoTimer = 0;
    this.flashAlpha = 0;
    this.shakeMag = 0;
    this.sound.setIntense(false);
    this.sound.playRoundStart();
  }

  private createFighter(playerIndex: 0 | 1, id: ScientistId): FighterState {
    return {
      playerIndex,
      scientistId: id,
      x: playerIndex === 0 ? 310 : ARENA_W - 310,
      y: GROUND_Y,
      vx: 0,
      vy: 0,
      facing: playerIndex === 0 ? 1 : -1,
      onGround: true,
      hp: BASE_HP,
      maxHp: BASE_HP,
      displayHp: BASE_HP,
      rage: 0,
      maxRage: MAX_RAGE,
      state: 'idle',
      stateTimer: 0,
      animTime: playerIndex * 1.3,
      attackHitDone: false,
      attackCooldown: 0,
      comboStep: 0,
      comboCount: 0,
      comboTimer: 0,
      maxComboMatch: 0,
      totalDamageDealt: 0,
      cooldowns: [0, 0, 0],
      shieldHp: 0,
      shieldMaxHp: SHIELD_MAX_HP,
      shieldTimer: 0,
      shieldType: 'none',
      slowTimer: 0,
      markTimer: 0,
      ccImmunityTimer: 0,
      orbitTimer: 0,
      orbitHitCooldown: 0,
      orbitType: 'none',
      reflectTimer: 0,
      dashTimer: 0,
      dashHitDone: false,
      dashKind: 'none',
      hitFlashTimer: 0,
      invulnTimer: 0,
      crouching: false,
      blocking: false,
      bufferedUlti: false,
      afterimages: [],
      decoy: null,
    };
  }

  private initCrowd() {
    this.crowd = [];
    const kinds: CrowdMember['kind'][] = ['scientist', 'student', 'robot'];
    const colors = ['#334155', '#1E3A8A', '#7C2D12', '#14532D', '#581C87', '#0F766E'];
    // Khán đài bên trái & bên phải sân khấu
    for (let i = 0; i < 8; i++) {
      this.crowd.push({
        x: 92 + i * 38,
        y: 526 + (i % 2) * 8,
        kind: kinds[i % 3],
        color: colors[i % colors.length],
        height: 44 + (i % 3) * 6,
        phase: Math.random() * Math.PI * 2,
        cheerTimer: 0,
      });
      this.crowd.push({
        x: ARENA_W - 92 - i * 38,
        y: 526 + (i % 2) * 8,
        kind: kinds[(i + 1) % 3],
        color: colors[(i + 2) % colors.length],
        height: 44 + ((i + 1) % 3) * 6,
        phase: Math.random() * Math.PI * 2,
        cheerTimer: 0,
      });
    }
  }

  // ===== BÀN PHÍM =====

  private handleKeyDown(e: KeyboardEvent) {
    const code = e.code;
    if (
      ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)
    ) {
      e.preventDefault();
    }
    if (code === 'Escape' || code === 'KeyP') {
      if (this.screen === 'PLAYING' || this.screen === 'PAUSED') {
        this.togglePause();
        return;
      }
    }
    this.keys.add(code);
  }

  private handleKeyUp(e: KeyboardEvent) {
    this.keys.delete(e.code);
  }

  private readP1Input(): InputState {
    const r = this.remoteInputs[0];
    return {
      left: this.keys.has('KeyA') || this.touchInput.left || r.left,
      right: this.keys.has('KeyD') || this.touchInput.right || r.right,
      up: this.keys.has('KeyW') || this.touchInput.up || r.up,
      down: this.keys.has('KeyS') || this.touchInput.down || r.down,
      attack: this.keys.has('Digit1') || this.touchInput.attack || r.attack,
      skill1: this.keys.has('Digit2') || this.touchInput.skill1 || r.skill1,
      skill2: this.keys.has('Digit3') || this.touchInput.skill2 || r.skill2,
      skill3: this.keys.has('Digit4') || this.touchInput.skill3 || r.skill3,
      ulti: this.keys.has('Digit5') || this.touchInput.ulti || r.ulti,
    };
  }

  private readP2Input(): InputState {
    const r = this.remoteInputs[1];
    return {
      left: this.keys.has('ArrowLeft') || r.left,
      right: this.keys.has('ArrowRight') || r.right,
      up: this.keys.has('ArrowUp') || r.up,
      down: this.keys.has('ArrowDown') || r.down,
      attack: this.keys.has('Numpad1') || this.keys.has('KeyJ') || r.attack,
      skill1: this.keys.has('Numpad2') || this.keys.has('KeyK') || r.skill1,
      skill2: this.keys.has('Numpad3') || this.keys.has('KeyL') || r.skill2,
      skill3: this.keys.has('Numpad4') || this.keys.has('Semicolon') || r.skill3,
      ulti: this.keys.has('Numpad5') || this.keys.has('Quote') || r.ulti,
    };
  }

  // ===== VÒNG LẶP CHÍNH 60FPS =====

  private startLoop() {
    this.lastTs = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastTs) / 1000;
      this.lastTs = now;
      const dt = Math.min(rawDt, 0.05);

      this.update(dt);
      this.render();

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private update(rawDt: number) {
    this.time += rawDt;

    // Sao băng nền sống động kể cả ở menu
    if (Math.random() < rawDt * 0.45 && this.shootingStars.length < 3) {
      this.shootingStars.push({
        x: 280 + Math.random() * 680,
        y: 30 + Math.random() * 140,
        vx: -280 - Math.random() * 160,
        vy: 110 + Math.random() * 70,
        life: 0.9,
      });
    }
    for (let i = this.shootingStars.length - 1; i >= 0; i--) {
      const s = this.shootingStars[i];
      s.x += s.vx * rawDt;
      s.y += s.vy * rawDt;
      s.life -= rawDt;
      if (s.life <= 0) this.shootingStars.splice(i, 1);
    }

    // Dừng mô phỏng khi đang tạm dừng
    if (this.screen === 'PAUSED') return;

    // Hoạt ảnh thở nhẹ trên màn Title / Chọn nhân vật
    if (this.screen === 'TITLE_MENU' || this.screen === 'CHAR_SELECT') {
      this.fighters[0].animTime += rawDt;
      this.fighters[1].animTime += rawDt;
      return;
    }

    // Cập nhật rung & chớp
    this.flashAlpha = Math.max(0, this.flashAlpha - rawDt * 1.9);
    this.bgShakeAmount = Math.max(0, this.bgShakeAmount - rawDt * 10);
    this.crowdExcitement = Math.max(0, this.crowdExcitement - rawDt * 0.35);
    if (this.shakeMag > 0.2) {
      this.shakeX = (Math.random() * 2 - 1) * this.shakeMag;
      this.shakeY = (Math.random() * 2 - 1) * this.shakeMag;
      this.shakeMag *= Math.pow(0.001, rawDt);
    } else {
      this.shakeX = 0;
      this.shakeY = 0;
      this.shakeMag = 0;
    }

    // Khán giả reo hò giảm dần
    for (const c of this.crowd) {
      if (c.cheerTimer > 0) c.cheerTimer -= rawDt;
    }

    // Hitstop ngắn khi đánh trúng mạnh
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= rawDt;
      this.updateVfxOnly(rawDt * 0.25);
      return;
    }

    // Làm chậm khoảnh khắc bùng nổ Ulti đạt đỉnh
    const dt = this.slowMoTimer > 0 ? rawDt * 0.42 : rawDt;
    if (this.slowMoTimer > 0) this.slowMoTimer -= rawDt;

    // ===== QUẢN LÝ CÁC PHA TRẬN ĐẤU =====

    if (this.phase === 'INTRO') {
      this.phaseTimer -= rawDt;
      this.fighters[0].animTime += rawDt;
      this.fighters[1].animTime += rawDt;
      if (this.phaseTimer <= 0.65 && this.bannerKind === 'round') {
        this.bannerText = 'CHIẾN ĐẤU!';
        this.bannerSubtext = '';
        this.bannerKind = 'fight';
        this.sound.playHit(2, false);
      }
      if (this.phaseTimer <= 0) {
        this.phase = 'FIGHTING';
        this.bannerKind = 'none';
      }
      this.emitHudThrottled(rawDt);
      return;
    }

    if (this.phase === 'ULTI_CUTSCENE' && this.ulti) {
      // MỌI THỨ NGƯNG ĐỌNG: đồng hồ, đối thủ, đạn bay, hạt hiệu ứng đều dừng
      this.ulti.cutsceneTimer -= rawDt;
      if (this.ulti.cutsceneTimer <= 0) {
        this.startUltiResolve();
      }
      this.emitHudThrottled(rawDt);
      return;
    }

    if (this.phase === 'ULTI_RESOLVE' && this.ulti) {
      this.updateUltiResolve(dt);
      this.updateVfxOnly(dt);
      this.updateDisplayHp(rawDt);
      this.checkRoundEnd();
      this.emitHudThrottled(rawDt);
      return;
    }

    if (this.phase === 'ROUND_OVER') {
      this.phaseTimer -= rawDt;
      this.fighters[0].animTime += rawDt;
      this.fighters[1].animTime += rawDt;
      this.updateVfxOnly(rawDt);
      this.updateDisplayHp(rawDt);
      if (this.phaseTimer <= 0) {
        if (this.roundWins[0] >= 2 || this.roundWins[1] >= 2) {
          this.winnerIndex = this.roundWins[0] >= 2 ? 0 : 1;
          this.screen = 'MATCH_OVER';
          this.sound.stopMusic();
          this.emitHud();
        } else {
          this.roundNumber++;
          this.setupRound(false);
          this.emitHud();
        }
      }
      return;
    }

    // ===== PHA CHIẾN ĐẤU CHÍNH (FIGHTING) =====
    this.timer = Math.max(0, this.timer - dt);
    if (this.timer <= 0) {
      this.resolveTimeout();
      return;
    }

    // Nhạc dồn dập khi một nhân vật sắp thua
    const lowHp = this.isLowHpDrama();
    this.sound.setIntense(lowHp);

    // Đọc input cho P1 & P2 (hoặc AI)
    const p1In = this.readP1Input();
    const p2In =
      this.mode === 'ai'
        ? this.ai.computeInput(this.fighters[1], this.fighters[0], this.projectiles, this.difficulty, dt)
        : this.readP2Input();

    this.updateFighter(this.fighters[0], this.fighters[1], p1In, this.prevP1, dt);
    this.updateFighter(this.fighters[1], this.fighters[0], p2In, this.prevP2, dt);

    this.prevP1 = { ...p1In };
    this.prevP2 = { ...p2In };

    // Tách pushbox hai đấu thủ không bị chồng lên nhau
    this.resolveFighterPush();

    // Cập nhật hướng quay mặt tự nhiên khi đứng trên mặt đất
    if (this.fighters[0].state !== 'attack' && this.fighters[0].state !== 'hit' && this.fighters[0].dashTimer <= 0) {
      this.fighters[0].facing = this.fighters[1].x >= this.fighters[0].x ? 1 : -1;
    }
    if (this.fighters[1].state !== 'attack' && this.fighters[1].state !== 'hit' && this.fighters[1].dashTimer <= 0) {
      this.fighters[1].facing = this.fighters[0].x >= this.fighters[1].x ? 1 : -1;
    }

    // Cập nhật đạn bay, vùng hiệu ứng, hiệu ứng hạt
    this.updateProjectiles(dt);
    this.updateHazards(dt);
    this.updateVfxOnly(dt);
    this.updateDisplayHp(rawDt);

    // Kiểm tra kết thúc hiệp
    this.checkRoundEnd();
    this.emitHudThrottled(rawDt);
  }

  private updateDisplayHp(dt: number) {
    for (const f of this.fighters) {
      if (f.displayHp > f.hp) {
        f.displayHp = Math.max(f.hp, f.displayHp - dt * 260);
      } else {
        f.displayHp = f.hp;
      }
    }
  }

  private isLowHpDrama(): boolean {
    return (
      this.phase === 'FIGHTING' &&
      (this.fighters[0].hp < this.fighters[0].maxHp * 0.28 ||
        this.fighters[1].hp < this.fighters[1].maxHp * 0.28)
    );
  }

  private resolveFighterPush() {
    const a = this.fighters[0];
    const b = this.fighters[1];
    const dx = b.x - a.x;
    const dist = Math.abs(dx);
    if (dist < PUSH_DIST && Math.abs(a.y - b.y) < 88) {
      const overlap = (PUSH_DIST - dist) * 0.5;
      const sign = dx >= 0 ? 1 : -1;
      a.x -= sign * overlap;
      b.x += sign * overlap;
      a.x = Math.max(LEFT_WALL, Math.min(RIGHT_WALL, a.x));
      b.x = Math.max(LEFT_WALL, Math.min(RIGHT_WALL, b.x));
    }
  }

  private updateFighter(f: FighterState, opp: FighterState, inp: InputState, prev: InputState, dt: number) {
    const def = SCIENTIST_MAP[f.scientistId];
    f.animTime += dt;
    f.attackCooldown = Math.max(0, f.attackCooldown - dt);
    f.hitFlashTimer = Math.max(0, f.hitFlashTimer - dt);
    f.invulnTimer = Math.max(0, f.invulnTimer - dt);
    f.slowTimer = Math.max(0, f.slowTimer - dt);
    f.markTimer = Math.max(0, f.markTimer - dt);
    f.ccImmunityTimer = Math.max(0, f.ccImmunityTimer - dt);
    f.reflectTimer = Math.max(0, f.reflectTimer - dt);
    f.orbitHitCooldown = Math.max(0, f.orbitHitCooldown - dt);

    for (let i = 0; i < 3; i++) {
      f.cooldowns[i] = Math.max(0, f.cooldowns[i] - dt);
    }

    if (f.shieldTimer > 0) {
      f.shieldTimer -= dt;
      if (f.shieldTimer <= 0) {
        f.shieldHp = 0;
        f.shieldType = 'none';
      }
    }

    if (f.orbitTimer > 0) {
      f.orbitTimer -= dt;
      if (f.orbitTimer <= 0) f.orbitType = 'none';
      // Sát thương tiếp xúc của Vệ tinh Sao Mộc (Galileo) hoặc vòng electron (Bohr)
      if (f.orbitHitCooldown <= 0 && Math.abs(f.x - opp.x) < 102 && Math.abs(f.y - opp.y) < 92) {
        f.orbitHitCooldown = 0.65;
        this.applyDamage(f, opp, f.orbitType === 'galileo' ? 28 : 22, 6, def.colorLight, false, false, 140);
      }
    }

    // Dư ảnh dịch chuyển / lướt
    for (let i = f.afterimages.length - 1; i >= 0; i--) {
      f.afterimages[i].alpha -= dt * 3.2;
      if (f.afterimages[i].alpha <= 0) f.afterimages.splice(i, 1);
    }

    // Phân thân lượng tử Feynman
    if (f.decoy) {
      f.decoy.timer -= dt;
      f.decoy.phase += dt;
      if (f.decoy.timer <= 0) {
        this.spawnBurst(f.decoy.x, f.decoy.y - 60, '#EC4899', 14);
        f.decoy = null;
      }
    }

    // Bộ đếm combo
    if (f.comboTimer > 0) {
      f.comboTimer -= dt;
      if (f.comboTimer <= 0) f.comboCount = 0;
    }

    // Xử lý đang lao nhanh (Newton Định luật III / Maxwell Lướt ánh sáng)
    if (f.dashTimer > 0) {
      f.dashTimer -= dt;
      f.afterimages.push({ x: f.x, y: f.y, facing: f.facing, alpha: 0.9, color: def.color });
      if (f.dashKind === 'newton' && !f.dashHitDone && Math.abs(f.x - opp.x) < 82 && Math.abs(f.y - opp.y) < 82) {
        f.dashHitDone = true;
        this.applyDamage(f, opp, 74, 14, def.color, true, false, 440);
        this.spawnShockwave(opp.x, opp.y - 60, 120, '#F87171', 6);
      }
      if (f.dashTimer <= 0) {
        f.vx *= 0.25;
        f.dashKind = 'none';
      }
    }

    // Đếm trạng thái hành động khóa ngắn
    if (f.stateTimer > 0) {
      f.stateTimer -= dt;
      if (f.state === 'attack' && !f.attackHitDone && f.stateTimer < 0.14) {
        f.attackHitDone = true;
        this.performBasicHitCheck(f, opp);
      }
      if (f.stateTimer <= 0 && f.state !== 'ko') {
        f.state = 'idle';
      }
    }

    const canAct = f.state !== 'hit' && f.state !== 'ko' && f.state !== 'ulti' && f.dashTimer <= 0;

    // Ưu tiên nhấn Ulti (vừa nhấn xuống hoặc giữ khi đầy nộ)
    if (inp.ulti && !prev.ulti && f.rage >= f.maxRage && canAct) {
      this.triggerUlti(f, opp);
      return;
    }

    if (canAct && f.stateTimer <= 0) {
      // Kĩ năng 1, 2, 3
      if (inp.skill1 && !prev.skill1 && f.cooldowns[0] <= 0) {
        this.castSkill1(f, opp);
        return;
      }
      if (inp.skill2 && !prev.skill2 && f.cooldowns[1] <= 0) {
        this.castSkill2(f, opp);
        return;
      }
      if (inp.skill3 && !prev.skill3 && f.cooldowns[2] <= 0) {
        this.castSkill3(f, opp);
        return;
      }
      // Đánh thường
      if (inp.attack && !prev.attack && f.attackCooldown <= 0) {
        f.state = 'attack';
        f.stateTimer = 0.24;
        f.attackCooldown = 0.28;
        f.attackHitDone = false;
        f.comboStep = (f.comboStep + 1) % 3;
        this.sound.playSwing();
        return;
      }
    }

    // Di chuyển / Cúi / Đỡ / Nhảy
    const slowMult = f.slowTimer > 0 ? 0.56 : 1;
    f.crouching = false;
    f.blocking = false;

    if (canAct && f.state !== 'attack') {
      if (inp.down && f.onGround) {
        f.crouching = true;
        f.blocking = true;
        f.vx *= Math.pow(0.001, dt);
        f.state = 'block';
      } else {
        let moveDir = 0;
        if (inp.left) moveDir -= 1;
        if (inp.right) moveDir += 1;
        f.vx = moveDir * def.moveSpeed * slowMult;
        if (f.onGround) {
          f.state = moveDir !== 0 ? 'walk' : 'idle';
        }
      }

      if (inp.up && !prev.up && f.onGround) {
        f.vy = -def.jumpForce * (f.slowTimer > 0 ? 0.85 : 1);
        f.onGround = false;
        f.state = 'jump';
        this.sound.playJump();
      }
    } else if (f.state === 'hit' || f.state === 'attack') {
      f.vx *= Math.pow(0.02, dt);
    }

    // Vật lí trọng lực
    f.x += f.vx * dt;
    f.vy += GRAVITY * dt;
    f.y += f.vy * dt;

    if (f.y >= GROUND_Y) {
      f.y = GROUND_Y;
      f.vy = 0;
      f.onGround = true;
    }

    f.x = Math.max(LEFT_WALL, Math.min(RIGHT_WALL, f.x));
  }

  private performBasicHitCheck(attacker: FighterState, target: FighterState) {
    const def = SCIENTIST_MAP[attacker.scientistId];
    const reach = 122;
    const dx = target.x - attacker.x;
    const inFront = attacker.facing === 1 ? dx >= -22 && dx <= reach : dx <= 22 && dx >= -reach;
    if (inFront && Math.abs(target.y - attacker.y) < 92) {
      const dmg = def.basicDmg + attacker.comboStep * 4;
      this.applyDamage(attacker, target, dmg, 10, def.colorLight, attacker.comboStep === 2, false, 195);
    }
  }

  // ===== KĨ NĂNG 1, 2, 3 CHO 9 NHÀ KHOA HỌC =====

  private castSkill1(f: FighterState, opp: FighterState) {
    const def = SCIENTIST_MAP[f.scientistId];
    f.cooldowns[0] = def.skills[0].cooldown;
    f.state = 'skill1';
    f.stateTimer = 0.28;
    this.sound.playSkill(f.scientistId, 1);

    const sx = f.x + f.facing * 42;
    const sy = f.y - 68;

    switch (f.scientistId) {
      case 'einstein':
        this.spawnProjectile({
          owner: f.playerIndex,
          kind: 'einstein_wave',
          x: sx,
          y: sy,
          vx: f.facing * 690,
          vy: 0,
          radius: 22,
          damage: 80,
          rageGain: 14,
          color: '#F59E0B',
          secondaryColor: '#FEF08A',
          maxLife: 1.8,
        });
        break;
      case 'newton':
        this.spawnProjectile({
          owner: f.playerIndex,
          kind: 'newton_apple',
          x: sx,
          y: sy - 24,
          vx: f.facing * 500,
          vy: -360,
          radius: 17,
          damage: 86,
          rageGain: 15,
          color: '#EF4444',
          secondaryColor: '#FCA5A5',
          maxLife: 2.0,
          gravity: 880,
        });
        break;
      case 'galileo':
        this.spawnProjectile({
          owner: f.playerIndex,
          kind: 'galileo_ball',
          x: sx,
          y: GROUND_Y - 22,
          vx: f.facing * 580,
          vy: 0,
          radius: 20,
          damage: 78,
          rageGain: 14,
          color: '#3B82F6',
          secondaryColor: '#93C5FD',
          maxLife: 2.1,
        });
        break;
      case 'faraday':
        this.spawnLightning(sx, sy, opp.x, opp.y - 60, '#A855F7', 5);
        this.spawnProjectile({
          owner: f.playerIndex,
          kind: 'faraday_spark',
          x: sx,
          y: sy,
          vx: f.facing * 760,
          vy: 0,
          radius: 18,
          damage: 72,
          rageGain: 14,
          color: '#A855F7',
          secondaryColor: '#E879F9',
          maxLife: 1.4,
        });
        break;
      case 'maxwell':
        this.spawnProjectile({
          owner: f.playerIndex,
          kind: 'maxwell_em',
          x: sx,
          y: sy,
          vx: f.facing * 720,
          vy: 0,
          radius: 21,
          damage: 74,
          rageGain: 14,
          color: '#06B6D4',
          secondaryColor: '#CFFAFE',
          maxLife: 1.9,
          pierceShield: true, // Xuyên lá chắn yếu
        });
        break;
      case 'curie':
        this.spawnProjectile({
          owner: f.playerIndex,
          kind: 'curie_ray',
          x: sx,
          y: sy,
          vx: f.facing * 710,
          vy: 0,
          radius: 17,
          damage: 76,
          rageGain: 14,
          color: '#22C55E',
          secondaryColor: '#86EFAC',
          maxLife: 1.8,
        });
        break;
      case 'bohr':
        this.spawnProjectile({
          owner: f.playerIndex,
          kind: 'bohr_electron',
          x: sx,
          y: sy,
          vx: f.facing * 590,
          vy: 0,
          radius: 16,
          damage: 74,
          rageGain: 14,
          color: '#F97316',
          secondaryColor: '#FDE047',
          maxLife: 2.0,
          zigzagAmp: 56,
          zigzagFreq: 9,
          baseY: sy,
        });
        break;
      case 'feynman':
        this.spawnProjectile({
          owner: f.playerIndex,
          kind: 'feynman_photon',
          x: sx,
          y: sy,
          vx: f.facing * 630,
          vy: 0,
          radius: 15,
          damage: 76,
          rageGain: 14,
          color: '#EC4899',
          secondaryColor: '#FDE047',
          maxLife: 1.9,
          zigzagAmp: 82,
          zigzagFreq: 14,
          baseY: sy,
        });
        break;
      case 'hawking':
        this.spawnProjectile({
          owner: f.playerIndex,
          kind: 'hawking_orb',
          x: sx,
          y: sy,
          vx: f.facing * 430,
          vy: 0,
          radius: 23,
          damage: 68,
          rageGain: 15,
          color: '#6366F1',
          secondaryColor: '#C4B5FD',
          maxLife: 2.2,
          pullStrength: 220,
        });
        break;
    }

    this.spawnBurst(sx, sy, def.colorLight, 8);
  }

  private castSkill2(f: FighterState, opp: FighterState) {
    const def = SCIENTIST_MAP[f.scientistId];
    f.cooldowns[1] = def.skills[1].cooldown;
    f.state = 'skill2';
    f.stateTimer = 0.28;
    this.sound.playSkill(f.scientistId, 2);

    switch (f.scientistId) {
      case 'einstein': {
        // Bẻ cong không-thời gian làm chậm đối thủ
        this.hazards.push({
          id: this.nextId++,
          owner: f.playerIndex,
          kind: 'einstein_warp',
          x: opp.x,
          y: opp.y - 45,
          radius: 118,
          life: 2.4,
          maxLife: 2.4,
          tickTimer: 0,
          color: '#F59E0B',
          angle: 0,
          damagePerTick: 0,
        });
        if (Math.abs(opp.x - f.x) < 620 && opp.ccImmunityTimer <= 0) {
          opp.slowTimer = 2.4;
          opp.ccImmunityTimer = CC_IMMUNITY_DURATION + 1.8;
          this.spawnText(opp.x, opp.y - 120, 'CHẬM!', '#FDE047', 26);
        } else if (opp.ccImmunityTimer > 0) {
          this.spawnText(opp.x, opp.y - 120, 'MIỄN KHỐNG CHẾ', '#94A3B8', 18);
        }
        break;
      }
      case 'newton': {
        // Trường hấp dẫn kéo đối thủ về phía Newton
        this.hazards.push({
          id: this.nextId++,
          owner: f.playerIndex,
          kind: 'newton_pull',
          x: f.x + f.facing * 120,
          y: f.y - 50,
          radius: 185,
          life: 1.0,
          maxLife: 1.0,
          tickTimer: 0,
          color: '#EF4444',
          angle: 0,
          damagePerTick: 18,
        });
        this.applyPull(f, opp, 220);
        this.spawnShockwave(f.x, f.y - 50, 220, '#F87171', 4);
        break;
      }
      case 'galileo': {
        // Kính thiên văn đánh dấu điểm yếu: đòn tiếp theo +35% sát thương
        opp.markTimer = 4.5;
        this.spawnShockwave(opp.x, opp.y - 60, 90, '#38BDF8', 4);
        this.spawnText(opp.x, opp.y - 128, 'ĐÁNH DẤU +35%', '#38BDF8', 24);
        f.rage = Math.min(f.maxRage, f.rage + 8);
        break;
      }
      case 'faraday': {
        // Lồng Faraday tạo lá chắn chặn tối đa 110 sát thương
        f.shieldHp = 110;
        f.shieldMaxHp = 110;
        f.shieldTimer = 3.2;
        f.shieldType = 'faraday';
        this.spawnShockwave(f.x, f.y - 60, 95, '#A855F7', 4);
        this.spawnText(f.x, f.y - 128, 'LỒNG FARADAY', '#D8B4FE', 22);
        break;
      }
      case 'maxwell': {
        // Trường điện từ đổi hướng đạn bay
        f.reflectTimer = 1.45;
        this.spawnShockwave(f.x, f.y - 60, 100, '#22D3EE', 5);
        this.spawnText(f.x, f.y - 128, 'PHẢN XẠ', '#67E8F9', 22);
        break;
      }
      case 'curie': {
        // Vùng nhiễm xạ gây sát thương dần trong 3.2s
        const tx = Math.max(140, Math.min(ARENA_W - 140, f.x + f.facing * 260));
        this.hazards.push({
          id: this.nextId++,
          owner: f.playerIndex,
          kind: 'curie_rad',
          x: tx,
          y: GROUND_Y - 12,
          radius: 120,
          life: 3.2,
          maxLife: 3.2,
          tickTimer: 0.15,
          color: '#22C55E',
          angle: 0,
          damagePerTick: 18,
        });
        this.spawnBurst(tx, GROUND_Y - 20, '#4ADE80', 18);
        break;
      }
      case 'bohr': {
        // Nhảy mức năng lượng: dịch chuyển ngắn để lại vệt sáng
        this.spawnBurst(f.x, f.y - 60, '#F97316', 16);
        f.afterimages.push({ x: f.x, y: f.y, facing: f.facing, alpha: 1, color: '#F97316' });
        const dir = opp.x >= f.x ? 1 : -1;
        f.x = Math.max(LEFT_WALL, Math.min(RIGHT_WALL, f.x + dir * 210));
        f.invulnTimer = 0.25;
        this.spawnShockwave(f.x, f.y - 60, 90, '#FDBA74', 4);
        break;
      }
      case 'feynman': {
        // Cổng giản đồ Feynman bẻ hướng đạn đánh lừa
        const px = Math.max(160, Math.min(ARENA_W - 160, f.x + f.facing * 170));
        this.hazards.push({
          id: this.nextId++,
          owner: f.playerIndex,
          kind: 'feynman_portal',
          x: px,
          y: f.y - 65,
          radius: 64,
          life: 3.5,
          maxLife: 3.5,
          tickTimer: 0,
          color: '#EC4899',
          angle: 0,
          damagePerTick: 0,
        });
        this.spawnShockwave(px, f.y - 65, 80, '#F472B6', 4);
        break;
      }
      case 'hawking': {
        // Bức xạ Hawking gây sát thương dần quanh hố đen mini
        const hx = Math.max(160, Math.min(ARENA_W - 160, (f.x + opp.x) * 0.5));
        this.hazards.push({
          id: this.nextId++,
          owner: f.playerIndex,
          kind: 'hawking_rad',
          x: hx,
          y: GROUND_Y - 58,
          radius: 130,
          life: 3.2,
          maxLife: 3.2,
          tickTimer: 0.2,
          color: '#818CF8',
          angle: 0,
          damagePerTick: 19,
        });
        break;
      }
    }
  }

  private castSkill3(f: FighterState, opp: FighterState) {
    const def = SCIENTIST_MAP[f.scientistId];
    f.cooldowns[2] = def.skills[2].cooldown;
    f.state = 'skill3';
    f.stateTimer = 0.26;
    this.sound.playSkill(f.scientistId, 3);

    switch (f.scientistId) {
      case 'einstein': {
        // Dịch chuyển tức thời một đoạn ngắn
        this.spawnBurst(f.x, f.y - 60, '#FDE047', 16);
        f.afterimages.push({ x: f.x, y: f.y, facing: f.facing, alpha: 1, color: '#F59E0B' });
        f.x = Math.max(LEFT_WALL, Math.min(RIGHT_WALL, f.x + f.facing * 235));
        f.invulnTimer = 0.24;
        this.spawnShockwave(f.x, f.y - 60, 88, '#FEF08A', 4);
        break;
      }
      case 'newton': {
        // Ba định luật chuyển động: lao tới húc đẩy lùi
        f.dashTimer = 0.26;
        f.dashHitDone = false;
        f.dashKind = 'newton';
        f.vx = f.facing * 860;
        break;
      }
      case 'galileo': {
        // Bốn vệ tinh Sao Mộc quay quanh người
        f.orbitTimer = 4.6;
        f.orbitType = 'galileo';
        f.orbitHitCooldown = 0;
        this.spawnShockwave(f.x, f.y - 60, 96, '#60A5FA', 4);
        break;
      }
      case 'faraday': {
        // Từ trường hút đối thủ lại gần rồi giật điện
        this.hazards.push({
          id: this.nextId++,
          owner: f.playerIndex,
          kind: 'faraday_field',
          x: f.x,
          y: f.y - 54,
          radius: 190,
          life: 0.7,
          maxLife: 0.7,
          tickTimer: 0,
          color: '#A855F7',
          angle: 0,
          damagePerTick: 0,
        });
        this.applyPull(f, opp, 195);
        if (Math.abs(f.x - opp.x) < 280) {
          this.spawnLightning(f.x, f.y - 60, opp.x, opp.y - 60, '#C084FC', 6);
          this.applyDamage(f, opp, 62, 13, '#D8B4FE', true, false, 120);
        }
        break;
      }
      case 'maxwell': {
        // Tăng tốc điện từ, lướt nhanh né đòn
        f.dashTimer = 0.24;
        f.dashKind = 'maxwell';
        f.invulnTimer = 0.3;
        f.vx = f.facing * 940;
        this.spawnBurst(f.x, f.y - 50, '#22D3EE', 12);
        break;
      }
      case 'curie': {
        // Khiên Radium phát sáng chặn sát thương
        f.shieldHp = 115;
        f.shieldMaxHp = 115;
        f.shieldTimer = 3.0;
        f.shieldType = 'curie';
        this.spawnShockwave(f.x, f.y - 60, 95, '#4ADE80', 4);
        this.spawnText(f.x, f.y - 128, 'KHIÊN RADIUM', '#86EFAC', 22);
        break;
      }
      case 'bohr': {
        // Vòng electron bảo vệ (khiên nhỏ + chạm gây sát thương)
        f.shieldHp = 75;
        f.shieldMaxHp = 75;
        f.shieldTimer = 3.4;
        f.shieldType = 'bohr';
        f.orbitTimer = 3.8;
        f.orbitType = 'bohr';
        f.orbitHitCooldown = 0;
        this.spawnShockwave(f.x, f.y - 60, 92, '#FB923C', 4);
        break;
      }
      case 'feynman': {
        // Phân thân lượng tử ngắn hạn gây nhiễu
        f.decoy = {
          x: Math.max(LEFT_WALL, Math.min(RIGHT_WALL, f.x + f.facing * 120)),
          y: f.y,
          facing: f.facing,
          timer: 3.4,
          phase: 0,
        };
        this.spawnBurst(f.decoy.x, f.decoy.y - 58, '#EC4899', 14);
        // Phóng 1 photon nhỏ từ phân thân để gây bất ngờ
        this.spawnProjectile({
          owner: f.playerIndex,
          kind: 'feynman_photon',
          x: f.decoy.x + f.facing * 24,
          y: f.decoy.y - 62,
          vx: f.facing * 520,
          vy: 0,
          radius: 11,
          damage: 36,
          rageGain: 7,
          color: '#F472B6',
          secondaryColor: '#FDE047',
          maxLife: 1.5,
          zigzagAmp: 40,
          zigzagFreq: 12,
          baseY: f.decoy.y - 62,
        });
        break;
      }
      case 'hawking': {
        // Cong không gian, dịch chuyển ngắn qua vết nứt vũ trụ
        this.spawnShockwave(f.x, f.y - 60, 74, '#6366F1', 5);
        f.afterimages.push({ x: f.x, y: f.y, facing: f.facing, alpha: 1, color: '#6366F1' });
        f.x = Math.max(LEFT_WALL, Math.min(RIGHT_WALL, f.x + f.facing * 225));
        f.invulnTimer = 0.28;
        this.spawnShockwave(f.x, f.y - 60, 88, '#A78BFA', 5);
        break;
      }
    }
  }

  private applyPull(caster: FighterState, target: FighterState, strength: number) {
    if (target.ccImmunityTimer > 0) {
      this.spawnText(target.x, target.y - 120, 'MIỄN HÚT', '#94A3B8', 18);
      return;
    }
    const dir = caster.x > target.x ? 1 : -1;
    target.x = Math.max(LEFT_WALL, Math.min(RIGHT_WALL, target.x + dir * Math.min(strength, Math.abs(caster.x - target.x) - 82)));
    target.ccImmunityTimer = CC_IMMUNITY_DURATION;
  }

  // ===== ULTI: NGƯNG ĐỌNG THỜI GIAN & BÙNG NỔ =====

  private triggerUlti(caster: FighterState, target: FighterState) {
    caster.rage = 0;
    caster.state = 'ulti';
    caster.stateTimer = 3.2;
    caster.vx = 0;
    this.projectiles = this.projectiles.filter((p) => p.owner === caster.playerIndex);

    const cutsceneDur = this.settings.ultiCutsceneEnabled ? 2.35 : 0.08;
    const dist = Math.abs(caster.x - target.x);
    // Cho phép né Ulti công bằng nếu đối thủ đã ở rất xa (vượt tầm an toàn > 740px) trước khi cutscene bắt đầu
    const canBeDodged = dist > 740;

    this.ulti = {
      casterIndex: caster.playerIndex,
      scientistId: caster.scientistId,
      cutsceneTimer: cutsceneDur,
      cutsceneDuration: cutsceneDur,
      resolveTimer: 1.45,
      resolveDuration: 1.45,
      ticksDone: 0,
      targetStartX: target.x,
      targetStartY: target.y,
      safeDodgeCheck: canBeDodged,
      totalDamageApplied: 0,
      originX: caster.x,
      originY: caster.y,
    };

    if (this.settings.ultiCutsceneEnabled) {
      this.phase = 'ULTI_CUTSCENE';
      this.sound.playUltiTimeStop();
      this.cheerCrowd(2.8);
    } else {
      this.startUltiResolve();
    }
    this.emitHud();
  }

  private startUltiResolve() {
    if (!this.ulti) return;
    const caster = this.fighters[this.ulti.casterIndex];
    const target = this.fighters[this.ulti.casterIndex === 0 ? 1 : 0];
    const def = SCIENTIST_MAP[this.ulti.scientistId];

    this.phase = 'ULTI_RESOLVE';
    this.sound.playUltiExplosion(this.ulti.scientistId);
    this.shakeMag = this.settings.reducedEffects ? 5 : 22;
    this.bgShakeAmount = 9;
    this.flashAlpha = 0.55;
    this.flashColor = def.colorLight;
    this.slowMoTimer = this.settings.reducedEffects ? 0 : 0.24;
    this.cheerCrowd(3.5);

    // Vết nứt phát sáng trên mặt sân
    const rays = [];
    for (let i = 0; i < 8; i++) {
      rays.push({ angle: (i * Math.PI) / 4 + Math.random() * 0.25, len: 100 + Math.random() * 95 });
    }
    this.cracks.push({
      x: (caster.x + target.x) * 0.5,
      y: GROUND_Y + 6,
      radius: 170,
      color: def.colorLight,
      life: 5.5,
      maxLife: 5.5,
      rays,
    });

    // Sóng xung kích trung tâm
    this.spawnShockwave(target.x, target.y - 60, 420, def.color, 12);

    // Hoạt ảnh vụ nổ riêng theo từng lĩnh vực khoa học
    switch (this.ulti.scientistId) {
      case 'einstein':
        this.hazards.push({
          id: this.nextId++,
          owner: caster.playerIndex,
          kind: 'ulti_mushroom',
          x: target.x,
          y: GROUND_Y,
          radius: 260,
          life: 1.45,
          maxLife: 1.45,
          tickTimer: 0,
          color: '#F59E0B',
          angle: 0,
          damagePerTick: 0,
        });
        this.spawnBurst(target.x, GROUND_Y - 120, '#FEF08A', 42);
        break;
      case 'newton':
        this.hazards.push({
          id: this.nextId++,
          owner: caster.playerIndex,
          kind: 'ulti_gravity',
          x: target.x,
          y: GROUND_Y - 40,
          radius: 240,
          life: 1.4,
          maxLife: 1.4,
          tickTimer: 0,
          color: '#EF4444',
          angle: 0,
          damagePerTick: 0,
        });
        for (let i = 0; i < 10; i++) {
          this.spawnProjectile({
            owner: caster.playerIndex,
            kind: 'newton_apple',
            x: 160 + i * 105,
            y: -40 - Math.random() * 140,
            vx: (target.x - (160 + i * 105)) * 0.4,
            vy: 380 + Math.random() * 120,
            radius: 16,
            damage: 0,
            rageGain: 0,
            color: '#DC2626',
            secondaryColor: '#FCA5A5',
            maxLife: 1.2,
            gravity: 600,
          });
        }
        break;
      case 'galileo':
        for (let i = 0; i < 7; i++) {
          this.spawnProjectile({
            owner: caster.playerIndex,
            kind: 'galileo_meteor',
            x: target.x - 240 + i * 80,
            y: -60 - i * 45,
            vx: 140,
            vy: 740,
            radius: 24,
            damage: 0,
            rageGain: 0,
            color: '#3B82F6',
            secondaryColor: '#FDE047',
            maxLife: 1.3,
          });
        }
        break;
      case 'faraday':
        for (let i = 0; i < 7; i++) {
          const lx = 180 + i * 155;
          this.spawnLightning(lx, 0, lx + (Math.random() - 0.5) * 90, GROUND_Y, '#C084FC', 8);
        }
        break;
      case 'maxwell':
        this.spawnShockwave(caster.x, caster.y - 60, 680, '#22D3EE', 14);
        this.spawnBurst(caster.x + caster.facing * 260, caster.y - 60, '#67E8F9', 36);
        break;
      case 'curie':
        this.spawnBurst(target.x, GROUND_Y - 70, '#4ADE80', 46, 'smoke');
        this.spawnShockwave(target.x, GROUND_Y - 30, 390, '#22C55E', 10);
        break;
      case 'bohr':
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * Math.PI * 2;
          this.particles.push({
            x: caster.x,
            y: caster.y - 64,
            vx: Math.cos(a) * 520,
            vy: Math.sin(a) * 520,
            size: 10,
            color: i % 2 === 0 ? '#F97316' : '#FEF08A',
            alpha: 1,
            life: 0.9,
            maxLife: 0.9,
            gravity: 0,
            shape: 'circle',
          });
        }
        break;
      case 'feynman':
        for (let i = 0; i < 8; i++) {
          this.spawnLightning(Math.random() * ARENA_W, Math.random() * 480, target.x, target.y - 60, '#EC4899', 4);
        }
        this.spawnBurst(target.x, target.y - 60, '#FDE047', 40);
        break;
      case 'hawking':
        this.hazards.push({
          id: this.nextId++,
          owner: caster.playerIndex,
          kind: 'ulti_blackhole',
          x: (caster.x + target.x) * 0.5,
          y: GROUND_Y - 125,
          radius: 170,
          life: 1.45,
          maxLife: 1.45,
          tickTimer: 0,
          color: '#6366F1',
          angle: 0,
          damagePerTick: 0,
        });
        break;
    }

    // Nếu đối thủ đứng quá xa trước khi cắt cảnh -> NÉ ĐƯỢC!
    if (this.ulti.safeDodgeCheck) {
      this.spawnText(target.x, target.y - 135, 'NÉ ĐƯỢC!', '#38BDF8', 32, true);
    }
  }

  private updateUltiResolve(dt: number) {
    if (!this.ulti) return;
    const caster = this.fighters[this.ulti.casterIndex];
    const target = this.fighters[this.ulti.casterIndex === 0 ? 1 : 0];
    const def = SCIENTIST_MAP[this.ulti.scientistId];

    this.ulti.resolveTimer -= dt;
    const elapsed = this.ulti.resolveDuration - this.ulti.resolveTimer;

    // Hiệu ứng hút vào tâm đối với Hawking / Newton
    if (!this.ulti.safeDodgeCheck && (this.ulti.scientistId === 'hawking' || this.ulti.scientistId === 'newton')) {
      const pullTargetX = this.ulti.scientistId === 'hawking' ? (caster.x + this.ulti.targetStartX) * 0.5 : target.x;
      target.x += (pullTargetX - target.x) * dt * 4;
      if (this.ulti.scientistId === 'newton') {
        target.y = Math.min(GROUND_Y, target.y + 420 * dt);
      }
    }

    // Chia đều sát thương Ulti (MỌI nhân vật đều bị giới hạn ĐÚNG 220 sát thương tối đa -> công bằng tuyệt đối!)
    const targetTicks = 4;
    if (!this.ulti.safeDodgeCheck && this.ulti.ticksDone < targetTicks && elapsed >= this.ulti.ticksDone * 0.25 + 0.08) {
      this.ulti.ticksDone++;
      const chunk = Math.round(ULTI_MAX_DAMAGE / targetTicks);
      const remaining = Math.max(0, ULTI_MAX_DAMAGE - this.ulti.totalDamageApplied);
      const dmg = Math.min(remaining, chunk);
      if (dmg > 0) {
        this.ulti.totalDamageApplied += dmg;
        this.applyDamage(caster, target, dmg, 0, def.colorLight, true, true, 160);
      }
      if (this.ulti.scientistId === 'faraday') {
        this.spawnLightning(target.x + (Math.random() - 0.5) * 90, 0, target.x, target.y - 50, '#E879F9', 7);
      }
    }

    if (this.ulti.resolveTimer <= 0) {
      this.ulti = null;
      if (this.phase === 'ULTI_RESOLVE') {
        this.phase = 'FIGHTING';
        caster.state = 'idle';
      }
    }
  }

  // ===== SÁT THƯƠNG, PHÒNG THỦ & TÍCH NỘ CÂN BẰNG =====

  private applyDamage(
    attacker: FighterState,
    target: FighterState,
    rawDamage: number,
    attackerRageGain: number,
    color: string,
    heavy: boolean,
    ignoreBlock = false,
    knockback = 180
  ) {
    if (target.state === 'ko' || target.invulnTimer > 0) return;

    const targetDef = SCIENTIST_MAP[target.scientistId];
    let dmg = rawDamage * targetDef.defenseMult;

    // Điểm yếu Galileo (+35% cho đòn tiếp theo)
    let isWeakHit = false;
    if (target.markTimer > 0) {
      dmg *= 1.35;
      target.markTimer = 0;
      isWeakHit = true;
    }

    // Đỡ đòn cơ bản giảm 55% sát thương
    let blocked = false;
    if (!ignoreBlock && target.blocking && !heavy) {
      dmg *= 0.45;
      blocked = true;
      this.sound.playBlock();
    } else if (!ignoreBlock && target.blocking && heavy) {
      dmg *= 0.65;
      blocked = true;
      this.sound.playBlock();
    }

    dmg = Math.round(Math.max(4, dmg));

    // Lá chắn kỹ năng (Faraday / Curie / Bohr) hấp thụ giới hạn
    if (target.shieldHp > 0 && !ignoreBlock) {
      const absorbed = Math.min(target.shieldHp, dmg);
      target.shieldHp -= absorbed;
      dmg -= absorbed;
      this.spawnText(target.x, target.y - 104, `CHẮN ${absorbed}`, '#93C5FD', 20);
      if (target.shieldHp <= 0) {
        target.shieldTimer = 0;
        target.shieldType = 'none';
        this.spawnBurst(target.x, target.y - 60, '#E2E8F0', 14);
      }
    }

    if (dmg > 0) {
      target.hp = Math.max(0, target.hp - dmg);
      target.hitFlashTimer = 0.12;
      attacker.totalDamageDealt += dmg;

      // Tích nộ công bằng: đánh trúng được nhiều hơn, bị đánh được một phần nhỏ
      if (attackerRageGain > 0) {
        const before = attacker.rage;
        attacker.rage = Math.min(attacker.maxRage, attacker.rage + attackerRageGain);
        if (before < attacker.maxRage && attacker.rage >= attacker.maxRage) {
          this.sound.playRageFull();
          this.spawnText(attacker.x, attacker.y - 150, 'ĐẦY NỘ!', '#FEF08A', 28, true);
        }
      }
      const victimBefore = target.rage;
      target.rage = Math.min(target.maxRage, target.rage + Math.max(3, Math.round(dmg * 0.08)));
      if (victimBefore < target.maxRage && target.rage >= target.maxRage) {
        this.sound.playRageFull();
      }

      // Combo
      attacker.comboCount++;
      attacker.comboTimer = 2.1;
      if (attacker.comboCount > attacker.maxComboMatch) {
        attacker.maxComboMatch = attacker.comboCount;
      }

      if (attacker.comboCount >= 3) {
        this.cheerCrowd(1.4);
      }

      // Đẩy lùi & trạng thái trúng đòn
      const dir = target.x >= attacker.x ? 1 : -1;
      target.vx = dir * (blocked ? knockback * 0.35 : knockback);
      if (!blocked && target.state !== 'ulti') {
        target.state = 'hit';
        target.stateTimer = heavy ? 0.24 : 0.16;
      }

      this.sound.playHit(attacker.comboCount, heavy || isWeakHit);
      this.spawnBurst(target.x, target.y - 62, color, heavy ? 20 : 10, heavy ? 'spark' : 'circle');
      this.spawnShockwave(target.x, target.y - 62, heavy ? 95 : 54, color, heavy ? 5 : 3);
      this.spawnText(
        target.x + (Math.random() - 0.5) * 28,
        target.y - 102,
        isWeakHit ? `${dmg}!` : `-${dmg}`,
        isWeakHit ? '#38BDF8' : heavy ? '#FEF08A' : '#FFFFFF',
        heavy || isWeakHit ? 34 : 24,
        heavy || isWeakHit
      );

      if (heavy) {
        this.hitstopTimer = this.settings.reducedEffects ? 0 : 0.045;
        this.shakeMag = Math.max(this.shakeMag, this.settings.reducedEffects ? 2 : 9);
      } else {
        this.shakeMag = Math.max(this.shakeMag, this.settings.reducedEffects ? 1 : 4);
      }
    }
  }

  // ===== ĐẠN BAY & VÙNG HIỆU ỨNG =====

  private spawnProjectile(p: Omit<Projectile, 'id' | 'age' | 'rotation' | 'trail' | 'life'>) {
    this.projectiles.push({
      ...p,
      id: this.nextId++,
      life: p.maxLife,
      age: 0,
      rotation: 0,
      trail: [],
    });
  }

  private updateProjectiles(dt: number) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.age += dt;
      p.life -= dt;
      if (p.gravity) p.vy += p.gravity * dt;

      if (p.zigzagAmp && p.zigzagFreq && p.baseY !== undefined) {
        p.y = p.baseY + Math.sin(p.age * p.zigzagFreq) * p.zigzagAmp;
      } else {
        p.y += p.vy * dt;
      }
      p.x += p.vx * dt;
      p.rotation += dt * (p.kind === 'newton_apple' || p.kind === 'galileo_ball' ? 10 : 2);

      // Vệt sáng
      p.trail.push({ x: p.x, y: p.y });
      if (p.trail.length > 9) p.trail.shift();

      // Kiểm tra chạm cổng Feynman đổi hướng đạn
      for (const h of this.hazards) {
        if (h.kind === 'feynman_portal' && !p.portalRedirected && Math.hypot(p.x - h.x, p.y - h.y) < h.radius) {
          p.portalRedirected = true;
          p.vy = -120 + Math.random() * 240;
          p.vx *= 1.15;
          p.damage = Math.round(p.damage * 1.1);
          this.spawnShockwave(h.x, h.y, 70, '#EC4899', 4);
        }
      }

      // Chạm mục tiêu
      const target = this.fighters[p.owner === 0 ? 1 : 0];
      const caster = this.fighters[p.owner];
      if (p.damage > 0 && Math.hypot(p.x - target.x, p.y - (target.y - 58)) < p.radius + 34) {
        // Trường phản xạ Maxwell đổi hướng đạn bay
        if (target.reflectTimer > 0 && !p.reflected) {
          p.reflected = true;
          p.owner = target.playerIndex;
          p.vx = -p.vx * 1.15;
          this.spawnText(target.x, target.y - 122, 'PHẢN ĐÒN!', '#67E8F9', 26, true);
          this.spawnShockwave(p.x, p.y, 76, '#22D3EE', 4);
          continue;
        }

        if (p.pullStrength && target.ccImmunityTimer <= 0) {
          this.applyPull(caster, target, 120);
        }
        this.applyDamage(caster, target, p.damage, p.rageGain, p.color, p.damage >= 80, Boolean(p.pierceShield), 220);
        this.projectiles.splice(i, 1);
        continue;
      }

      // Quả cầu lăn/táo chạm đất
      if (p.kind === 'newton_apple' && p.y > GROUND_Y - 12 && p.vy > 0) {
        this.spawnBurst(p.x, GROUND_Y - 10, '#EF4444', 10);
        this.projectiles.splice(i, 1);
        continue;
      }
      if (p.kind === 'galileo_meteor' && p.y > GROUND_Y - 10) {
        this.spawnBurst(p.x, GROUND_Y - 10, '#F97316', 16);
        this.spawnShockwave(p.x, GROUND_Y - 8, 95, '#FDE047', 5);
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.life <= 0 || p.x < -80 || p.x > ARENA_W + 80 || p.y > ARENA_H + 80) {
        this.projectiles.splice(i, 1);
      }
    }
  }

  private updateHazards(dt: number) {
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.life -= dt;
      h.angle += dt * 3;
      const caster = this.fighters[h.owner];
      const opp = this.fighters[h.owner === 0 ? 1 : 0];

      if (h.damagePerTick > 0) {
        h.tickTimer -= dt;
        if (h.tickTimer <= 0 && Math.abs(opp.x - h.x) < h.radius && Math.abs(opp.y - 45 - h.y) < 130) {
          h.tickTimer = 0.45;
          this.applyDamage(caster, opp, h.damagePerTick, 4, h.color, false, false, 30);
        }
      }

      if (h.kind === 'curie_rad' && Math.random() < dt * 8) {
        this.particles.push({
          x: h.x + (Math.random() - 0.5) * h.radius * 1.4,
          y: GROUND_Y - 8,
          vx: (Math.random() - 0.5) * 20,
          vy: -40 - Math.random() * 60,
          size: 8 + Math.random() * 8,
          color: '#4ADE80',
          alpha: 0.7,
          life: 0.65,
          maxLife: 0.65,
          gravity: -20,
          shape: 'smoke',
        });
      }

      if (h.life <= 0) this.hazards.splice(i, 1);
    }
  }

  // ===== KIỂM TRA KẾT THÚC HIỆP =====

  private checkRoundEnd() {
    if (this.phase === 'ROUND_OVER') return;
    const p1Dead = this.fighters[0].hp <= 0;
    const p2Dead = this.fighters[1].hp <= 0;
    if (!p1Dead && !p2Dead) return;

    this.phase = 'ROUND_OVER';
    this.phaseTimer = 2.6;
    this.ulti = null;
    this.sound.playKO();
    this.shakeMag = this.settings.reducedEffects ? 6 : 20;
    this.flashAlpha = 0.45;
    this.flashColor = '#FEF08A';
    this.cheerCrowd(4);

    if (p1Dead && p2Dead) {
      this.bannerText = 'HÒA!';
      this.bannerSubtext = 'Cả hai cùng kiệt sức!';
      this.bannerKind = 'draw';
      this.fighters[0].state = 'ko';
      this.fighters[1].state = 'ko';
    } else {
      const winnerIdx: 0 | 1 = p1Dead ? 1 : 0;
      const loserIdx: 0 | 1 = p1Dead ? 0 : 1;
      this.roundWins[winnerIdx]++;
      this.fighters[winnerIdx].state = 'victory';
      this.fighters[loserIdx].state = 'ko';
      this.bannerText = 'K.O.!';
      this.bannerSubtext = `${SCIENTIST_MAP[this.fighters[winnerIdx].scientistId].name} thắng hiệp ${this.roundNumber}`;
      this.bannerKind = 'ko';
      this.spawnShockwave(this.fighters[loserIdx].x, this.fighters[loserIdx].y - 40, 320, '#FDE047', 10);
      this.spawnBurst(this.fighters[loserIdx].x, this.fighters[loserIdx].y - 40, '#F59E0B', 34, 'spark');
    }
    this.emitHud();
  }

  private resolveTimeout() {
    this.phase = 'ROUND_OVER';
    this.phaseTimer = 2.4;
    this.sound.playKO();
    if (this.fighters[0].hp === this.fighters[1].hp) {
      this.bannerText = 'HẾT GIỜ — HÒA!';
      this.bannerSubtext = 'Sức mạnh cân bằng tuyệt đối!';
      this.bannerKind = 'draw';
    } else {
      const wIdx: 0 | 1 = this.fighters[0].hp > this.fighters[1].hp ? 0 : 1;
      this.roundWins[wIdx]++;
      this.fighters[wIdx].state = 'victory';
      this.bannerText = 'HẾT GIỜ!';
      this.bannerSubtext = `${SCIENTIST_MAP[this.fighters[wIdx].scientistId].name} dẫn trước về máu`;
      this.bannerKind = 'timeout';
    }
    this.emitHud();
  }

  // ===== HIỆU ỨNG HẠT & TIA SÉT =====

  private spawnBurst(x: number, y: number, color: string, count: number, shape: Particle['shape'] = 'circle') {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 120 + Math.random() * 340;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 60,
        size: 4 + Math.random() * 6,
        color,
        alpha: 1,
        life: 0.35 + Math.random() * 0.4,
        maxLife: 0.75,
        gravity: shape === 'smoke' ? -40 : 480,
        shape,
      });
    }
  }

  private spawnShockwave(x: number, y: number, maxRadius: number, color: string, lineWidth = 5) {
    this.shockwaves.push({
      x,
      y,
      radius: 14,
      maxRadius,
      color,
      lineWidth,
      life: 0.42,
      maxLife: 0.42,
    });
  }

  private spawnLightning(x1: number, y1: number, x2: number, y2: number, color: string, width = 4) {
    const pts = [{ x: x1, y: y1 }];
    const steps = 8;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      pts.push({
        x: x1 + (x2 - x1) * t + (Math.random() - 0.5) * 44,
        y: y1 + (y2 - y1) * t + (Math.random() - 0.5) * 28,
      });
    }
    pts.push({ x: x2, y: y2 });
    this.bolts.push({ points: pts, color, life: 0.24, maxLife: 0.24, width });
  }

  private spawnText(x: number, y: number, text: string, color: string, size = 24, isCrit = false) {
    this.floatingTexts.push({
      x,
      y,
      vy: -78,
      text,
      color,
      size,
      life: isCrit ? 1.15 : 0.78,
      maxLife: isCrit ? 1.15 : 0.78,
      isCrit,
    });
  }

  private cheerCrowd(duration: number) {
    this.crowdExcitement = Math.min(1, this.crowdExcitement + 0.55);
    for (const c of this.crowd) {
      c.cheerTimer = Math.max(c.cheerTimer, duration);
    }
  }

  private updateVfxOnly(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      ft.y += ft.vy * dt;
      ft.vy *= Math.pow(0.18, dt);
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      this.bolts[i].life -= dt;
      if (this.bolts[i].life <= 0) this.bolts.splice(i, 1);
    }
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const w = this.shockwaves[i];
      w.life -= dt;
      const t = 1 - w.life / w.maxLife;
      w.radius = 14 + (w.maxRadius - 14) * (1 - Math.pow(1 - t, 3));
      if (w.life <= 0) this.shockwaves.splice(i, 1);
    }
    for (let i = this.cracks.length - 1; i >= 0; i--) {
      this.cracks[i].life -= dt;
      if (this.cracks[i].life <= 0) this.cracks.splice(i, 1);
    }
  }

  private render() {
    const leaderIndex: 0 | 1 | -1 =
      this.fighters[0].hp === this.fighters[1].hp
        ? -1
        : this.fighters[0].hp > this.fighters[1].hp
          ? 0
          : 1;

    this.renderer.render(this.ctx, {
      time: this.time,
      phase: this.phase,
      fighters: this.fighters,
      projectiles: this.projectiles,
      hazards: this.hazards,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      bolts: this.bolts,
      shockwaves: this.shockwaves,
      cracks: this.cracks,
      crowd: this.crowd,
      ulti: this.ulti,
      shakeX: this.shakeX,
      shakeY: this.shakeY,
      flashAlpha: this.flashAlpha,
      flashColor: this.flashColor,
      lowHpDrama: this.isLowHpDrama(),
      leaderIndex,
      reducedEffects: this.settings.reducedEffects,
      shootingStars: this.shootingStars,
      crowdExcitement: this.crowdExcitement,
      bgShakeAmount: this.bgShakeAmount,
    });
  }

  private emitHudThrottled(dt: number) {
    this.hudAccum += dt;
    if (this.hudAccum >= 0.05) {
      this.hudAccum = 0;
      this.emitHud();
    }
  }

  private emitHud() {
    const f1 = this.fighters[0];
    const f2 = this.fighters[1];
    this.onHudUpdate({
      screen: this.screen,
      phase: this.phase,
      roundNumber: this.roundNumber,
      roundWins: [this.roundWins[0], this.roundWins[1]],
      timer: Math.ceil(this.timer),
      bannerText: this.bannerText,
      bannerSubtext: this.bannerSubtext,
      bannerKind: this.bannerKind,
      winnerIndex: this.winnerIndex,
      p1: {
        id: f1.scientistId,
        hp: f1.hp,
        maxHp: f1.maxHp,
        displayHp: f1.displayHp,
        rage: f1.rage,
        cooldowns: [...f1.cooldowns] as [number, number, number],
        comboCount: f1.comboCount,
        shieldHp: f1.shieldHp,
        slowed: f1.slowTimer > 0,
        marked: f1.markTimer > 0,
        maxComboMatch: f1.maxComboMatch,
        totalDamageDealt: f1.totalDamageDealt,
      },
      p2: {
        id: f2.scientistId,
        hp: f2.hp,
        maxHp: f2.maxHp,
        displayHp: f2.displayHp,
        rage: f2.rage,
        cooldowns: [...f2.cooldowns] as [number, number, number],
        comboCount: f2.comboCount,
        shieldHp: f2.shieldHp,
        slowed: f2.slowTimer > 0,
        marked: f2.markTimer > 0,
        maxComboMatch: f2.maxComboMatch,
        totalDamageDealt: f2.totalDamageDealt,
      },
      ultiActive: this.phase === 'ULTI_CUTSCENE' || this.phase === 'ULTI_RESOLVE',
      ultiCaster: this.ulti ? this.ulti.casterIndex : -1,
      lowHpDrama: this.isLowHpDrama(),
    });
  }
}
