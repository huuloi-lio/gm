// =========================================================
// ĐỊNH NGHĨA KIỂU DỮ LIỆU CHUNG CHO SCIENCE FIGHTERS
// =========================================================

export type ScientistId =
  | 'einstein'
  | 'newton'
  | 'galileo'
  | 'faraday'
  | 'maxwell'
  | 'curie'
  | 'bohr'
  | 'feynman'
  | 'hawking';

export type GameScreen =
  | 'TITLE_MENU'
  | 'CHAR_SELECT'
  | 'PLAYING'
  | 'PAUSED'
  | 'MATCH_OVER';

export type MatchPhase =
  | 'INTRO'
  | 'FIGHTING'
  | 'ULTI_CUTSCENE'
  | 'ULTI_RESOLVE'
  | 'ROUND_OVER';

export type GameMode = 'pvp' | 'ai';
export type Difficulty = 'easy' | 'normal' | 'hard';

export interface SkillMeta {
  keyLabelP1: string;
  keyLabelP2: string;
  name: string;
  shortDesc: string;
  cooldown: number; // giây (0 đối với ulti)
  symbol: string;
}

export interface BalancedStats {
  hp: number;      // Máu cơ bản (giống hệt nhau: 70 -> 1000 HP thực)
  attack: number;  // Sức tấn công
  speed: number;   // Tốc độ di chuyển & ra đòn
  defense: number; // Khả năng phòng thủ / lá chắn
  control: number; // Khống chế & gây nhiễu
}

export interface ScientistDef {
  id: ScientistId;
  name: string;
  shortName: string;
  field: string;
  formula: string;
  tagline: string;
  color: string;       // Màu hào quang chủ đạo
  colorLight: string;  // Màu nhấn sáng
  colorDark: string;   // Màu tối tương phản
  accentHex: string;   // Màu phụ đạo cụ
  stats: BalancedStats; // Tổng luôn = 350 điểm
  baseHp: number;      // 1000 cho mọi nhân vật
  maxRage: number;     // 100 cho mọi nhân vật
  ultiMaxDmg: number;  // 220 cho mọi nhân vật (công bằng tuyệt đối)
  moveSpeed: number;   // px/s trong hệ tọa độ ảo 1280x720
  jumpForce: number;
  basicDmg: number;
  defenseMult: number; // Hệ số nhận sát thương (nhỏ hơn = trâu hơn)
  skills: [SkillMeta, SkillMeta, SkillMeta];
  ulti: SkillMeta & {
    cutsceneQuote: string;
    explosionType: ScientistId;
  };
  victoryQuote: string;
}

export type ActionState =
  | 'idle'
  | 'walk'
  | 'jump'
  | 'crouch'
  | 'block'
  | 'attack'
  | 'skill1'
  | 'skill2'
  | 'skill3'
  | 'ulti'
  | 'hit'
  | 'ko'
  | 'victory';

export interface FighterState {
  playerIndex: 0 | 1;
  scientistId: ScientistId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  onGround: boolean;

  hp: number;
  maxHp: number;
  displayHp: number; // Thanh máu tụt trễ để tăng cảm giác lực
  rage: number;
  maxRage: number;

  state: ActionState;
  stateTimer: number;
  animTime: number;

  // Hệ thống đánh thường & combo
  attackHitDone: boolean;
  attackCooldown: number;
  comboStep: number;
  comboCount: number;
  comboTimer: number;
  maxComboMatch: number;
  totalDamageDealt: number;

  // Hồi chiêu 3 kĩ năng
  cooldowns: [number, number, number];

  // Hiệu ứng trạng thái & khống chế cân bằng
  shieldHp: number;
  shieldMaxHp: number;
  shieldTimer: number;
  shieldType: 'none' | 'faraday' | 'curie' | 'bohr';

  slowTimer: number;        // Einstein làm chậm
  markTimer: number;        // Galileo kính thiên văn đánh dấu điểm yếu
  ccImmunityTimer: number;  // Miễn khống chế sau khi bị hút/kéo/làm chậm
  orbitTimer: number;       // Galileo 4 vệ tinh / Bohr vòng electron
  orbitHitCooldown: number;
  orbitType: 'none' | 'galileo' | 'bohr';
  reflectTimer: number;     // Maxwell đổi hướng đạn bay
  dashTimer: number;        // Newton / Maxwell lao nhanh
  dashHitDone: boolean;
  dashKind: 'none' | 'newton' | 'maxwell';
  hitFlashTimer: number;
  invulnTimer: number;
  crouching: boolean;
  blocking: boolean;
  bufferedUlti: boolean;

  // Trạng thái hình ảnh phụ
  afterimages: Array<{ x: number; y: number; facing: 1 | -1; alpha: number; color: string }>;
  decoy: { x: number; y: number; facing: 1 | -1; timer: number; phase: number } | null;
}

export type ProjectileKind =
  | 'einstein_wave'
  | 'newton_apple'
  | 'galileo_ball'
  | 'faraday_spark'
  | 'maxwell_em'
  | 'curie_ray'
  | 'bohr_electron'
  | 'feynman_photon'
  | 'hawking_orb'
  | 'galileo_meteor'
  | 'bohr_ulti_e'
  | 'feynman_ulti_p';

export interface Projectile {
  id: number;
  owner: 0 | 1;
  kind: ProjectileKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  rageGain: number;
  color: string;
  secondaryColor: string;
  life: number;
  maxLife: number;
  pierceShield?: boolean;
  gravity?: number;
  zigzagAmp?: number;
  zigzagFreq?: number;
  baseY?: number;
  age: number;
  rotation: number;
  pullStrength?: number;
  orbitCenter?: { x: number; y: number };
  orbitAngle?: number;
  orbitRadius?: number;
  reflected?: boolean;
  portalRedirected?: boolean;
  hitTarget?: boolean;
  trail: Array<{ x: number; y: number }>;
}

export interface HazardZone {
  id: number;
  owner: 0 | 1;
  kind: 'curie_rad' | 'hawking_rad' | 'feynman_portal' | 'einstein_warp' | 'faraday_field' | 'newton_pull' | 'ulti_blackhole' | 'ulti_mushroom' | 'ulti_gravity';
  x: number;
  y: number;
  radius: number;
  height?: number;
  life: number;
  maxLife: number;
  tickTimer: number;
  color: string;
  angle: number;
  damagePerTick: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity: number;
  shape: 'circle' | 'spark' | 'ring' | 'square' | 'symbol' | 'smoke';
  symbol?: string;
  rotation?: number;
  vRot?: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  size: number;
  life: number;
  maxLife: number;
  isCrit?: boolean;
}

export interface LightningBolt {
  points: Array<{ x: number; y: number }>;
  color: string;
  life: number;
  maxLife: number;
  width: number;
}

export interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  lineWidth: number;
  life: number;
  maxLife: number;
}

export interface GroundCrack {
  x: number;
  y: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
  rays: Array<{ angle: number; len: number }>;
}

export interface CrowdMember {
  x: number;
  y: number;
  kind: 'scientist' | 'student' | 'robot';
  color: string;
  height: number;
  phase: number;
  cheerTimer: number;
}

export interface UltiState {
  casterIndex: 0 | 1;
  scientistId: ScientistId;
  cutsceneTimer: number;
  cutsceneDuration: number;
  resolveTimer: number;
  resolveDuration: number;
  ticksDone: number;
  targetStartX: number;
  targetStartY: number;
  // Lưu vị trí an toàn để người đối diện có thể né nếu đã đứng xa trước khi ulti nổ
  safeDodgeCheck: boolean;
  totalDamageApplied: number;
  originX: number;
  originY: number;
}

export interface InputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  attack: boolean;
  skill1: boolean;
  skill2: boolean;
  skill3: boolean;
  ulti: boolean;
}

export interface GameSettings {
  soundEnabled: boolean;
  ultiCutsceneEnabled: boolean;
  reducedEffects: boolean; // Giảm chớp sáng và rung màn hình
  showTouchControls: boolean;
}

export interface HudSnapshot {
  screen: GameScreen;
  phase: MatchPhase;
  roundNumber: number;
  roundWins: [number, number];
  timer: number;
  bannerText: string;
  bannerSubtext: string;
  bannerKind: 'none' | 'round' | 'fight' | 'ko' | 'timeout' | 'draw';
  winnerIndex: 0 | 1 | -1;
  p1: {
    id: ScientistId;
    hp: number;
    maxHp: number;
    displayHp: number;
    rage: number;
    cooldowns: [number, number, number];
    comboCount: number;
    shieldHp: number;
    slowed: boolean;
    marked: boolean;
    maxComboMatch: number;
    totalDamageDealt: number;
  };
  p2: {
    id: ScientistId;
    hp: number;
    maxHp: number;
    displayHp: number;
    rage: number;
    cooldowns: [number, number, number];
    comboCount: number;
    shieldHp: number;
    slowed: boolean;
    marked: boolean;
    maxComboMatch: number;
    totalDamageDealt: number;
  };
  ultiActive: boolean;
  ultiCaster: 0 | 1 | -1;
  lowHpDrama: boolean;
}
