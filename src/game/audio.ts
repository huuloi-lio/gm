// =========================================================
// HỆ THỐNG ÂM THANH WEB AUDIO API (TỔNG HỢP THỜI GIAN THỰC)
// Không cần file mp3 bên ngoài, chạy tức thì, nhẹ và không lỗi.
// =========================================================

import { ScientistId } from './types';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private enabled = true;
  private musicActive = false;
  private intenseMode = false;

  public setEnabled(val: boolean) {
    this.enabled = val;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(val ? 0.38 : 0, this.ctx.currentTime, 0.04);
    }
    if (!val) {
      this.stopMusic();
    } else if (this.musicActive) {
      this.startMusicLoop();
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.enabled ? 0.38 : 0;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public startMusic(intense = false) {
    this.intenseMode = intense;
    this.musicActive = true;
    if (!this.enabled) return;
    this.unlock();
    this.startMusicLoop();
  }

  public setIntense(intense: boolean) {
    if (this.intenseMode === intense) return;
    this.intenseMode = intense;
    if (this.musicActive && this.enabled) {
      this.startMusicLoop();
    }
  }

  public stopMusic() {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private startMusicLoop() {
    this.stopMusic();
    const bpm = this.intenseMode ? 156 : 132;
    const stepMs = (60 / bpm / 2) * 1000;
    const bassNotes = this.intenseMode
      ? [110, 110, 130.8, 110, 146.8, 146.8, 164.8, 130.8]
      : [110, 110, 123.5, 130.8, 146.8, 130.8, 98, 110];
    const arpNotes = this.intenseMode
      ? [440, 523.3, 659.3, 587.3, 659.3, 784, 659.3, 523.3]
      : [329.6, 392, 440, 523.3, 440, 392, 329.6, 293.7];

    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || !this.masterGain || !this.enabled || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const s = this.musicStep % 8;

      // Bass punch
      const bOsc = this.ctx.createOscillator();
      const bGain = this.ctx.createGain();
      bOsc.type = this.intenseMode ? 'sawtooth' : 'triangle';
      bOsc.frequency.setValueAtTime(bassNotes[s], now);
      bGain.gain.setValueAtTime(this.intenseMode ? 0.08 : 0.06, now);
      bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      const bFilter = this.ctx.createBiquadFilter();
      bFilter.type = 'lowpass';
      bFilter.frequency.setValueAtTime(this.intenseMode ? 520 : 380, now);
      bOsc.connect(bFilter);
      bFilter.connect(bGain);
      bGain.connect(this.masterGain);
      bOsc.start(now);
      bOsc.stop(now + 0.18);

      // Lead arpeggio nhẹ
      if (s % 2 === 0 || this.intenseMode) {
        const aOsc = this.ctx.createOscillator();
        const aGain = this.ctx.createGain();
        aOsc.type = 'square';
        aOsc.frequency.setValueAtTime(arpNotes[(this.musicStep >> 1) % 8], now);
        aGain.gain.setValueAtTime(this.intenseMode ? 0.028 : 0.018, now);
        aGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        aOsc.connect(aGain);
        aGain.connect(this.masterGain);
        aOsc.start(now);
        aOsc.stop(now + 0.14);
      }

      // Kick nhẹ mỗi 2 phách
      if (s % 2 === 0) {
        const kOsc = this.ctx.createOscillator();
        const kGain = this.ctx.createGain();
        kOsc.type = 'sine';
        kOsc.frequency.setValueAtTime(140, now);
        kOsc.frequency.exponentialRampToValueAtTime(42, now + 0.09);
        kGain.gain.setValueAtTime(this.intenseMode ? 0.16 : 0.1, now);
        kGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        kOsc.connect(kGain);
        kGain.connect(this.masterGain);
        kOsc.start(now);
        kOsc.stop(now + 0.11);
      }

      this.musicStep++;
    }, stepMs);
  }

  private playNoise(duration: number, volume: number, filterFreq: number, type: BiquadFilterType = 'bandpass') {
    if (!this.ctx || !this.masterGain || !this.enabled) return;
    const now = this.ctx.currentTime;
    const bufferSize = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.setValueAtTime(1.2, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(now);
  }

  public playHit(combo = 1, heavy = false) {
    if (!this.ctx || !this.masterGain || !this.enabled) return;
    this.unlock();
    const now = this.ctx.currentTime;
    const pitchBoost = Math.min(combo * 18, 120);

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = heavy ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime((heavy ? 185 : 220) + pitchBoost, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + (heavy ? 0.19 : 0.11));
    gain.gain.setValueAtTime(heavy ? 0.42 : 0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.2 : 0.12));
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.21);

    this.playNoise(heavy ? 0.14 : 0.08, heavy ? 0.26 : 0.16, heavy ? 900 : 1400, 'lowpass');
  }

  public playBlock() {
    if (!this.ctx || !this.masterGain || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.08);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playJump() {
    if (!this.ctx || !this.masterGain || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.12);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playSwing() {
    if (!this.ctx || !this.masterGain || !this.enabled) return;
    this.playNoise(0.09, 0.14, 1600, 'bandpass');
  }

  public playSkill(scientistId: ScientistId, slot: 1 | 2 | 3) {
    if (!this.ctx || !this.masterGain || !this.enabled) return;
    this.unlock();
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    if (scientistId === 'faraday' || scientistId === 'maxwell') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(slot === 1 ? 820 : 480, now);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.2);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      this.playNoise(0.15, 0.18, 2800, 'highpass');
    } else if (scientistId === 'curie') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(980, now);
      osc.frequency.linearRampToValueAtTime(460, now + 0.22);
      gain.gain.setValueAtTime(0.19, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    } else if (scientistId === 'hawking' || scientistId === 'newton') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(slot === 2 ? 150 : 280, now);
      osc.frequency.exponentialRampToValueAtTime(60, now + 0.28);
      gain.gain.setValueAtTime(0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    } else if (scientistId === 'bohr' || scientistId === 'feynman') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(520 + slot * 140, now);
      osc.frequency.exponentialRampToValueAtTime(1040, now + 0.14);
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(440 + slot * 90, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.22);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    }

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  public playRageFull() {
    if (!this.ctx || !this.masterGain || !this.enabled) return;
    this.unlock();
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.065);
      gain.gain.setValueAtTime(0.22, now + idx * 0.065);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.065 + 0.26);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + idx * 0.065);
      osc.stop(now + idx * 0.065 + 0.28);
    });
  }

  // Tiếng ngưng đọng thời gian khi kích hoạt Ulti
  public playUltiTimeStop() {
    if (!this.ctx || !this.masterGain || !this.enabled) return;
    this.unlock();
    const now = this.ctx.currentTime;

    const drop = this.ctx.createOscillator();
    const dropGain = this.ctx.createGain();
    drop.type = 'sawtooth';
    drop.frequency.setValueAtTime(620, now);
    drop.frequency.exponentialRampToValueAtTime(48, now + 0.55);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2200, now);
    lp.frequency.exponentialRampToValueAtTime(140, now + 0.55);
    dropGain.gain.setValueAtTime(0.38, now);
    dropGain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    drop.connect(lp);
    lp.connect(dropGain);
    dropGain.connect(this.masterGain);
    drop.start(now);
    drop.stop(now + 0.62);

    // Âm sáng công thức hiện lên
    const shimmer = [880, 1174.66, 1567.98];
    shimmer.forEach((f, i) => {
      if (!this.ctx || !this.masterGain) return;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(f, now + 0.48 + i * 0.14);
      g.gain.setValueAtTime(0.14, now + 0.48 + i * 0.14);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.05 + i * 0.14);
      o.connect(g);
      g.connect(this.masterGain);
      o.start(now + 0.48 + i * 0.14);
      o.stop(now + 1.15 + i * 0.14);
    });
  }

  // Tiếng vụ nổ lớn khi Ulti kết thúc hoạt ảnh
  public playUltiExplosion(scientistId: ScientistId) {
    if (!this.ctx || !this.masterGain || !this.enabled) return;
    this.unlock();
    const now = this.ctx.currentTime;

    // Boom trầm
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(scientistId === 'hawking' ? 110 : 160, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 0.85);
    subGain.gain.setValueAtTime(0.55, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
    sub.connect(subGain);
    subGain.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 0.92);

    // Tiếng kính vỡ / sét xẹt / nổ năng lượng
    this.playNoise(0.65, 0.36, scientistId === 'faraday' ? 2400 : 800, scientistId === 'faraday' ? 'highpass' : 'lowpass');
    this.playCrowdCheer(0.6);
  }

  public playCrowdCheer(intensity = 0.4) {
    if (!this.ctx || !this.masterGain || !this.enabled) return;
    this.playNoise(0.95, 0.15 * intensity, 1150, 'bandpass');
    this.playNoise(0.85, 0.11 * intensity, 1850, 'bandpass');
  }

  public playKO() {
    if (!this.ctx || !this.masterGain || !this.enabled) return;
    this.unlock();
    const now = this.ctx.currentTime;
    // Tiếng gục ngã + hồi chuông
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.65);
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.68);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.7);

    // Chuông K.O.
    const bell = this.ctx.createOscillator();
    const bg = this.ctx.createGain();
    bell.type = 'triangle';
    bell.frequency.setValueAtTime(740, now + 0.05);
    bg.gain.setValueAtTime(0.3, now + 0.05);
    bg.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
    bell.connect(bg);
    bg.connect(this.masterGain);
    bell.start(now + 0.05);
    bell.stop(now + 0.92);

    this.playCrowdCheer(0.9);
  }

  public playRoundStart() {
    if (!this.ctx || !this.masterGain || !this.enabled) return;
    this.unlock();
    const now = this.ctx.currentTime;
    [392, 523.25, 659.25].forEach((f, i) => {
      if (!this.ctx || !this.masterGain) return;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(f, now + i * 0.09);
      g.gain.setValueAtTime(0.24, now + i * 0.09);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.25);
      o.connect(g);
      g.connect(this.masterGain);
      o.start(now + i * 0.09);
      o.stop(now + i * 0.09 + 0.27);
    });
  }

  public playUiClick() {
    if (!this.ctx || !this.masterGain || !this.enabled) return;
    this.unlock();
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(620, now);
    o.frequency.exponentialRampToValueAtTime(840, now + 0.055);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    o.connect(g);
    g.connect(this.masterGain);
    o.start(now);
    o.stop(now + 0.065);
  }
}
