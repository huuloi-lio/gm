// =========================================================
// BỘ VẼ ĐẤU TRƯỜNG, NHÂN VẬT, HIỆU ỨNG & CẮT CẢNH ULTI (CANVAS 2D)
// Tọa độ ảo cố định 1280 x 720 (tỉ lệ 16:9), tự co giãn sắc nét theo DPR
// =========================================================

import { drawScientistHead, drawSignatureProp, FaceExpression } from './portraits';
import { SCIENTIST_MAP } from './roster';
import {
  CrowdMember,
  FighterState,
  FloatingText,
  GroundCrack,
  HazardZone,
  LightningBolt,
  MatchPhase,
  Particle,
  Projectile,
  ScientistId,
  Shockwave,
  UltiState,
} from './types';

export const ARENA_W = 1280;
export const ARENA_H = 720;
export const GROUND_Y = 612;

export interface RenderSceneData {
  time: number;
  phase: MatchPhase;
  fighters: [FighterState, FighterState];
  projectiles: Projectile[];
  hazards: HazardZone[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  bolts: LightningBolt[];
  shockwaves: Shockwave[];
  cracks: GroundCrack[];
  crowd: CrowdMember[];
  ulti: UltiState | null;
  shakeX: number;
  shakeY: number;
  flashAlpha: number;
  flashColor: string;
  lowHpDrama: boolean;
  leaderIndex: 0 | 1 | -1;
  reducedEffects: boolean;
  shootingStars: Array<{ x: number; y: number; vx: number; vy: number; life: number }>;
  crowdExcitement: number;
  bgShakeAmount: number;
}

export class ArenaRenderer {
  private bgImage: HTMLImageElement | null = null;
  private bgLoaded = false;

  constructor() {
    const img = new Image();
    img.src = '/src/assets/images/science_arena_bg_1797760236413.jpg';
    img.onload = () => {
      this.bgImage = img;
      this.bgLoaded = true;
    };
    img.onerror = () => {
      this.bgLoaded = false;
    };
  }

  public render(ctx: CanvasRenderingContext2D, data: RenderSceneData) {
    ctx.save();
    ctx.clearRect(0, 0, ARENA_W, ARENA_H);

    // Áp dụng rung màn hình có kiểm soát
    const shakeScale = data.reducedEffects ? 0.25 : 1;
    ctx.translate(data.shakeX * shakeScale, data.shakeY * shakeScale);

    // 1. Nền đấu trường + bầu trời sao băng + công thức phát sáng
    this.drawArenaBackground(ctx, data);

    // 2. Khán giả (nhà khoa học, học sinh, robot thí nghiệm) reo hò ở khán đài
    this.drawCrowd(ctx, data);

    // 3. Tia lửa điện chạy trên trần
    this.drawCeilingArcs(ctx, data);

    // 4. Đèn sân đấu đổi màu theo nhân vật đang chiếm ưu thế
    this.drawDynamicSpotlights(ctx, data);

    // 5. Vết nứt phát sáng trên mặt sàn sau các vụ nổ ulti
    this.drawGroundCracks(ctx, data.cracks);

    // 6. Vùng hiệu ứng mặt đất (nhiễm xạ Curie, hố đen mini Hawking, cổng Feynman, bẻ cong thời gian Einstein...)
    this.drawHazards(ctx, data.hazards, data.time, false);

    // 7. Khi một nhân vật bật Ulti -> làm tối sân đấu xung quanh để nhân vật và công thức nổi bật
    if (data.phase === 'ULTI_CUTSCENE') {
      ctx.fillStyle = 'rgba(5, 8, 18, 0.72)';
      ctx.fillRect(-30, -30, ARENA_W + 60, ARENA_H + 60);
    } else if (data.lowHpDrama) {
      // Kịch tính khi một đấu thủ sắp thua
      this.drawLowHpSpotlight(ctx, data.fighters);
    }

    // 8. Vẽ 2 đấu thủ (kèm bóng đổ, dư ảnh dịch chuyển, phân thân lượng tử, lá chắn, hào quang đầy nộ)
    const sorted = [...data.fighters].sort((a, b) => {
      if (data.ulti && data.phase === 'ULTI_CUTSCENE') {
        return a.playerIndex === data.ulti.casterIndex ? 1 : -1;
      }
      return a.y - b.y;
    });
    for (const f of sorted) {
      this.drawFighterShadow(ctx, f);
      if (f.decoy) this.drawDecoy(ctx, f);
      this.drawAfterimages(ctx, f);
      this.drawFighter(ctx, f, data.time, data.phase === 'ULTI_CUTSCENE' && data.ulti?.casterIndex === f.playerIndex);
    }

    // 9. Hiệu ứng vùng ulti phía trên nhân vật (hố đen lớn, nấm năng lượng vàng trắng...)
    this.drawHazards(ctx, data.hazards, data.time, true);

    // 10. Đạn bay / vật thể kỹ năng
    for (const p of data.projectiles) {
      this.drawProjectile(ctx, p, data.time);
    }

    // 11. Tia sét (Faraday, chấn động điện)
    this.drawLightningBolts(ctx, data.bolts);

    // 12. Sóng xung kích & hạt sáng
    this.drawShockwaves(ctx, data.shockwaves);
    this.drawParticles(ctx, data.particles);

    // 13. Chữ sát thương bay lên
    this.drawFloatingTexts(ctx, data.floatingTexts);

    // 14. Chớp sáng màn hình ngắn khi nổ lớn (giảm mạnh nếu người chơi bật giảm chớp)
    if (data.flashAlpha > 0.01) {
      ctx.fillStyle = data.flashColor;
      ctx.globalAlpha = Math.min(data.reducedEffects ? 0.14 : 0.55, data.flashAlpha);
      ctx.fillRect(-40, -40, ARENA_W + 80, ARENA_H + 80);
      ctx.globalAlpha = 1;
    }

    ctx.restore();

    // 15. Hoạt ảnh cắt cảnh ngưng đọng thời gian (không bị rung bởi shake sân)
    if (data.phase === 'ULTI_CUTSCENE' && data.ulti) {
      this.drawUltiCutscene(ctx, data.ulti, data.time, data.reducedEffects);
    }
  }

  private drawArenaBackground(ctx: CanvasRenderingContext2D, data: RenderSceneData) {
    const bgOffY = Math.sin(data.time * 42) * data.bgShakeAmount * (data.reducedEffects ? 0.15 : 1);

    if (this.bgLoaded && this.bgImage) {
      ctx.save();
      ctx.drawImage(this.bgImage, -16, -12 + bgOffY, ARENA_W + 32, ARENA_H + 24);
      // Lớp tương phản nhẹ giúp nhân vật nổi bật rõ trên nền
      const scrim = ctx.createLinearGradient(0, 0, 0, ARENA_H);
      scrim.addColorStop(0, 'rgba(6, 10, 22, 0.22)');
      scrim.addColorStop(0.6, 'rgba(8, 12, 24, 0.16)');
      scrim.addColorStop(0.85, 'rgba(6, 10, 20, 0.34)');
      scrim.addColorStop(1, 'rgba(5, 8, 16, 0.65)');
      ctx.fillStyle = scrim;
      ctx.fillRect(0, 0, ARENA_W, ARENA_H);
      ctx.restore();
    } else {
      // Nền dự phòng vẽ thủ công nếu ảnh chưa tải
      const sky = ctx.createLinearGradient(0, 0, 0, ARENA_H);
      sky.addColorStop(0, '#0B1120');
      sky.addColorStop(0.48, '#1E1B4B');
      sky.addColorStop(0.78, '#2C1E16');
      sky.addColorStop(1, '#111827');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, ARENA_W, ARENA_H);

      // Bảng đen công thức
      ctx.fillStyle = '#134E3A';
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = 8;
      ctx.fillRect(420, 320, 440, 175);
      ctx.strokeRect(420, 320, 440, 175);
      ctx.fillStyle = 'rgba(253, 230, 138, 0.65)';
      ctx.font = '700 22px "JetBrains Mono", monospace';
      ctx.fillText('E = mc²', 460, 380);
      ctx.fillText('F = ma', 700, 430);
    }

    // Sao băng trên vòm kính vũ trụ
    ctx.save();
    for (const s of data.shootingStars) {
      const grad = ctx.createLinearGradient(s.x, s.y, s.x - s.vx * 0.12, s.y - s.vy * 0.12);
      grad.addColorStop(0, 'rgba(255,255,255,0.95)');
      grad.addColorStop(1, 'rgba(147,197,253,0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x - s.vx * 0.12, s.y - s.vy * 0.12);
      ctx.stroke();
    }
    ctx.restore();

    // Hào quang nhẹ trên bảng đen công thức giữa sân
    const pulse = 0.08 + Math.sin(data.time * 2.2) * 0.04;
    ctx.save();
    ctx.fillStyle = `rgba(251, 191, 36, ${pulse})`;
    ctx.beginPath();
    ctx.ellipse(640, 455, 220, 62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Vạch sàn đấu rõ ràng để dễ căn khoảng cách đối kháng
    const floorGlow = ctx.createLinearGradient(0, GROUND_Y - 12, 0, GROUND_Y + 42);
    floorGlow.addColorStop(0, 'rgba(255, 255, 255, 0)');
    floorGlow.addColorStop(0.32, 'rgba(245, 198, 92, 0.22)');
    floorGlow.addColorStop(1, 'rgba(15, 23, 42, 0.35)');
    ctx.fillStyle = floorGlow;
    ctx.fillRect(60, GROUND_Y - 10, ARENA_W - 120, 52);

    ctx.strokeStyle = 'rgba(253, 230, 138, 0.38)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(80, GROUND_Y + 2);
    ctx.lineTo(ARENA_W - 80, GROUND_Y + 2);
    ctx.stroke();
  }

  private drawCrowd(ctx: CanvasRenderingContext2D, data: RenderSceneData) {
    ctx.save();
    for (const c of data.crowd) {
      const cheer = c.cheerTimer > 0 ? Math.abs(Math.sin(data.time * 18 + c.phase)) * 11 : Math.sin(data.time * 3 + c.phase) * 2;
      const cx = c.x;
      const cy = c.y - cheer * (0.6 + data.crowdExcitement * 0.7);

      ctx.globalAlpha = 0.86;
      // Thân bóng khán giả
      ctx.fillStyle = c.color;
      ctx.beginPath();
      ctx.roundRect(cx - 10, cy - c.height * 0.55, 20, c.height * 0.55, [8, 8, 2, 2]);
      ctx.fill();

      // Đầu
      if (c.kind === 'robot') {
        ctx.fillStyle = '#94A3B8';
        ctx.fillRect(cx - 8, cy - c.height * 0.55 - 15, 16, 14);
        ctx.fillStyle = c.cheerTimer > 0 ? '#38BDF8' : '#22C55E';
        ctx.fillRect(cx - 5, cy - c.height * 0.55 - 10, 3, 3);
        ctx.fillRect(cx + 2, cy - c.height * 0.55 - 10, 3, 3);
        // Ăng-ten
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(cx, cy - c.height * 0.55 - 15);
        ctx.lineTo(cx, cy - c.height * 0.55 - 22);
        ctx.stroke();
      } else {
        ctx.fillStyle = c.kind === 'scientist' ? '#E2E8F0' : '#F3CEB4';
        ctx.beginPath();
        ctx.arc(cx, cy - c.height * 0.55 - 8, 7.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Giơ tay reo hò khi combo cao / ulti
      if (c.cheerTimer > 0 || data.crowdExcitement > 0.3) {
        ctx.strokeStyle = c.color;
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - 9, cy - c.height * 0.44);
        ctx.lineTo(cx - 15, cy - c.height * 0.72 - Math.sin(data.time * 22 + c.phase) * 4);
        ctx.moveTo(cx + 9, cy - c.height * 0.44);
        ctx.lineTo(cx + 15, cy - c.height * 0.72 + Math.sin(data.time * 22 + c.phase) * 4);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  private drawCeilingArcs(ctx: CanvasRenderingContext2D, data: RenderSceneData) {
    if (Math.sin(data.time * 7) < 0.7 && data.crowdExcitement < 0.5) return;
    ctx.save();
    const leader = data.leaderIndex === 0 || data.leaderIndex === 1 ? data.fighters[data.leaderIndex] : null;
    ctx.strokeStyle = leader ? SCIENTIST_MAP[leader.scientistId].colorLight : '#93C5FD';
    ctx.globalAlpha = 0.32;
    ctx.lineWidth = 2;
    const xStart = 320 + Math.sin(data.time * 13) * 80;
    ctx.beginPath();
    ctx.moveTo(xStart, 22);
    for (let i = 1; i <= 6; i++) {
      ctx.lineTo(xStart + i * 32, 22 + (i % 2 === 0 ? -6 : 9) + Math.sin(data.time * 40 + i) * 5);
    }
    ctx.stroke();
    ctx.restore();
  }

  private drawDynamicSpotlights(ctx: CanvasRenderingContext2D, data: RenderSceneData) {
    const leader = data.leaderIndex === 0 || data.leaderIndex === 1 ? data.fighters[data.leaderIndex] : null;
    const tint = leader
      ? SCIENTIST_MAP[leader.scientistId].color
      : '#F59E0B';
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const drawBeam = (originX: number, targetX: number, alpha: number) => {
      const grad = ctx.createLinearGradient(originX, 0, targetX, GROUND_Y);
      grad.addColorStop(0, tint);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.moveTo(originX - 24, 0);
      ctx.lineTo(originX + 24, 0);
      ctx.lineTo(targetX + 180, GROUND_Y + 30);
      ctx.lineTo(targetX - 180, GROUND_Y + 30);
      ctx.closePath();
      ctx.fill();
    };
    drawBeam(220, data.fighters[0].x, data.lowHpDrama ? 0.16 : 0.08);
    drawBeam(ARENA_W - 220, data.fighters[1].x, data.lowHpDrama ? 0.16 : 0.08);
    ctx.restore();
  }

  private drawLowHpSpotlight(ctx: CanvasRenderingContext2D, fighters: [FighterState, FighterState]) {
    ctx.save();
    ctx.fillStyle = 'rgba(2, 6, 16, 0.56)';
    ctx.fillRect(0, 0, ARENA_W, ARENA_H);
    ctx.globalCompositeOperation = 'destination-out';
    for (const f of fighters) {
      const g = ctx.createRadialGradient(f.x, f.y - 60, 20, f.x, f.y - 60, 210);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(f.x, f.y - 60, 210, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawGroundCracks(ctx: CanvasRenderingContext2D, cracks: GroundCrack[]) {
    ctx.save();
    for (const c of cracks) {
      const alpha = Math.max(0, c.life / c.maxLife);
      ctx.globalAlpha = alpha * 0.9;
      ctx.strokeStyle = c.color;
      ctx.lineWidth = 3.5;
      ctx.shadowColor = c.color;
      ctx.shadowBlur = 14;
      for (const ray of c.rays) {
        ctx.beginPath();
        ctx.moveTo(c.x, c.y);
        const mx = c.x + Math.cos(ray.angle) * ray.len * 0.52;
        const my = c.y + Math.sin(ray.angle) * ray.len * 0.18;
        const ex = c.x + Math.cos(ray.angle) * ray.len;
        const ey = c.y + Math.sin(ray.angle) * ray.len * 0.24;
        ctx.lineTo(mx + 6, my - 4);
        ctx.lineTo(ex, ey);
        ctx.stroke();
      }
      ctx.shadowBlur = 0;
    }
    ctx.restore();
  }

  private drawFighterShadow(ctx: CanvasRenderingContext2D, f: FighterState) {
    const heightAbove = Math.max(0, GROUND_Y - f.y);
    const scale = Math.max(0.35, 1 - heightAbove / 420);
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(f.x, GROUND_Y + 4, 42 * scale, 11 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawAfterimages(ctx: CanvasRenderingContext2D, f: FighterState) {
    for (const img of f.afterimages) {
      ctx.save();
      ctx.translate(img.x, img.y);
      ctx.scale(img.facing, 1);
      ctx.globalAlpha = img.alpha * 0.45;
      ctx.fillStyle = img.color;
      ctx.beginPath();
      ctx.roundRect(-24, -108, 48, 102, 18);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawDecoy(ctx: CanvasRenderingContext2D, f: FighterState) {
    if (!f.decoy) return;
    const d = f.decoy;
    ctx.save();
    ctx.globalAlpha = 0.52 + Math.sin(d.phase * 18) * 0.18;
    ctx.translate(d.x + Math.sin(d.phase * 28) * 3, d.y);
    ctx.scale(d.facing, 1);
    const def = SCIENTIST_MAP[f.scientistId];
    ctx.fillStyle = def.color;
    ctx.beginPath();
    ctx.roundRect(-22, -92, 44, 72, 14);
    ctx.fill();
    ctx.save();
    ctx.translate(0, -102);
    drawScientistHead(ctx, f.scientistId, 'fierce', d.phase);
    ctx.restore();
    ctx.restore();
  }

  private drawFighter(ctx: CanvasRenderingContext2D, f: FighterState, time: number, isUltiFocus: boolean) {
    const def = SCIENTIST_MAP[f.scientistId];
    ctx.save();

    // Hào quang đầy nộ (vòng năng lượng xoay quanh người)
    if (f.rage >= f.maxRage && f.state !== 'ko') {
      ctx.save();
      ctx.translate(f.x, f.y - 60);
      const auraGrad = ctx.createRadialGradient(0, 0, 12, 0, 0, 78);
      auraGrad.addColorStop(0, `${def.color}55`);
      auraGrad.addColorStop(0.65, `${def.colorLight}22`);
      auraGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.arc(0, 0, 78 + Math.sin(time * 12) * 8, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(time * 3.8);
      ctx.strokeStyle = def.colorLight;
      ctx.lineWidth = 2.6;
      ctx.setLineDash([18, 12]);
      ctx.beginPath();
      ctx.ellipse(0, 0, 56, 72, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Dấu hiệu ULTI nhấp nháy trên đầu nhân vật
      ctx.save();
      ctx.font = '800 13px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = Math.sin(time * 14) > 0 ? '#FEF08A' : def.colorLight;
      ctx.shadowColor = def.color;
      ctx.shadowBlur = 10;
      ctx.fillText('⚡ ULTI SẴN SÀNG', f.x, f.y - 144 + Math.sin(time * 8) * 3);
      ctx.restore();
    }

    // Dấu hiệu điểm yếu Galileo
    if (f.markTimer > 0 && f.state !== 'ko') {
      ctx.save();
      ctx.translate(f.x, f.y - 64);
      ctx.rotate(time * 2.5);
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 42, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(32, 0);
        ctx.lineTo(50, 0);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Dấu hiệu làm chậm Einstein
    if (f.slowTimer > 0 && f.state !== 'ko') {
      ctx.save();
      ctx.translate(f.x, f.y - 52);
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.rotate(-time * 1.4);
      ctx.beginPath();
      ctx.arc(0, 0, 48, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Tọa độ nhân vật
    ctx.translate(f.x, f.y);
    if (isUltiFocus) {
      ctx.scale(1.12, 1.12);
    }

    // Nhấp nháy màu nhân vật khi bị trúng đòn
    if (f.hitFlashTimer > 0) {
      ctx.filter = 'brightness(2.2) contrast(1.1)';
    }

    // Lật hướng mặt
    ctx.scale(f.facing, 1);

    // Chọn biểu cảm khuôn mặt
    let expr: FaceExpression = 'normal';
    if (f.state === 'ko') expr = 'ko';
    else if (f.state === 'victory') expr = 'victory';
    else if (f.state === 'hit') expr = 'hurt';
    else if (f.state === 'ulti') expr = 'ulti';
    else if (f.state === 'attack' || f.state === 'skill1' || f.state === 'skill2' || f.state === 'skill3') expr = 'fierce';

    // Hiệu ứng pose animation
    let bodyTilt = 0;
    let bobY = Math.sin(f.animTime * 4.5) * 3;
    let crouchScaleY = 1;
    let punchOffset = 0;
    let legSwing = 0;

    if (f.state === 'walk') {
      bobY = Math.abs(Math.sin(f.animTime * 11)) * -6;
      legSwing = Math.sin(f.animTime * 11) * 14;
      bodyTilt = 0.08;
    } else if (f.state === 'crouch' || f.state === 'block') {
      crouchScaleY = 0.78;
      bobY = 14;
    } else if (f.state === 'attack' || f.state === 'skill1') {
      bodyTilt = 0.16;
      punchOffset = 22;
    } else if (f.state === 'hit') {
      bodyTilt = -0.22;
    } else if (f.state === 'ko') {
      ctx.rotate(-Math.PI / 2);
      ctx.translate(22, -20);
      bobY = 0;
    } else if (f.state === 'victory') {
      bobY = -Math.abs(Math.sin(time * 5)) * 10;
    } else if (f.state === 'ulti') {
      bobY = -12 + Math.sin(time * 16) * 4;
    }

    ctx.save();
    ctx.translate(0, bobY);
    ctx.rotate(bodyTilt);
    ctx.scale(1, crouchScaleY);

    // Nếu là Stephen Hawking -> Vẽ xe lăn công nghệ cao lơ lửng
    if (f.scientistId === 'hawking') {
      this.drawHawkingWheelchair(ctx, f, time, def.color, def.colorLight);
      // Thân trên Hawking
      ctx.fillStyle = '#1E1B4B';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.roundRect(-20, -82, 38, 44, 12);
      ctx.fill();
      ctx.stroke();

      // Áo sơ mi xanh nhạt & cà vạt tím
      ctx.fillStyle = '#E0E7FF';
      ctx.beginPath();
      ctx.moveTo(-4, -80);
      ctx.lineTo(6, -60);
      ctx.lineTo(14, -80);
      ctx.closePath();
      ctx.fill();

      // Tay & hố đen mini lơ lửng phía trước khi ra đòn
      drawSignatureProp(ctx, 'hawking', 34 + punchOffset * 0.7, -64, 0.95, time);

      // Đầu
      ctx.save();
      ctx.translate(2, -100);
      drawScientistHead(ctx, 'hawking', expr, time);
      ctx.restore();
    } else {
      // Vẽ đôi chân
      const pantColors: Record<ScientistId, string> = {
        einstein: '#334155',
        newton: '#1E293B',
        galileo: '#0F172A',
        faraday: '#1E1B4B',
        maxwell: '#1E293B',
        curie: '#1E293B',
        bohr: '#1F2937',
        feynman: '#374151',
        hawking: '#1E1B4B',
      };
      ctx.strokeStyle = pantColors[f.scientistId];
      ctx.lineWidth = 13;
      ctx.lineCap = 'round';

      // Chân sau
      ctx.beginPath();
      ctx.moveTo(-8, -36);
      ctx.lineTo(-10 - legSwing, -5);
      ctx.stroke();

      // Chân trước
      ctx.beginPath();
      ctx.moveTo(8, -36);
      ctx.lineTo(10 + legSwing, -5);
      ctx.stroke();

      // Giày
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.ellipse(-8 - legSwing, -4, 11, 5.5, 0, 0, Math.PI * 2);
      ctx.ellipse(12 + legSwing, -4, 11, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Thân áo đặc trưng từng nhà khoa học
      const coatColors: Record<ScientistId, string> = {
        einstein: '#6B5842',
        newton: '#991B1B',
        galileo: '#1D4ED8',
        faraday: '#4C1D95',
        maxwell: '#0E7490',
        curie: '#F8FAFC',
        bohr: '#334155',
        feynman: '#BE185D',
        hawking: '#1E1B4B',
      };
      ctx.fillStyle = coatColors[f.scientistId];
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.roundRect(-22, -88, 44, 56, 14);
      ctx.fill();
      ctx.stroke();

      // Váy thí nghiệm dài cho Marie Curie
      if (f.scientistId === 'curie') {
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.moveTo(-20, -40);
        ctx.lineTo(-28, -8);
        ctx.lineTo(28, -8);
        ctx.lineTo(20, -40);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Chi tiết áo sơ mi / nút / nơ
      ctx.fillStyle = f.scientistId === 'curie' ? '#1E293B' : '#F8FAFC';
      ctx.beginPath();
      ctx.moveTo(-7, -86);
      ctx.lineTo(3, -64);
      ctx.lineTo(13, -86);
      ctx.closePath();
      ctx.fill();

      // Cánh tay sau
      ctx.strokeStyle = coatColors[f.scientistId];
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(-12, -78);
      ctx.lineTo(-24, f.state === 'victory' ? -116 : -54);
      ctx.stroke();

      // Cánh tay trước + đạo cụ đặc trưng
      ctx.strokeStyle = coatColors[f.scientistId];
      ctx.lineWidth = 11;
      const handX = f.state === 'victory' ? 28 : 26 + punchOffset;
      const handY = f.state === 'victory' ? -114 : f.state === 'block' ? -78 : -64;
      ctx.beginPath();
      ctx.moveTo(10, -76);
      ctx.lineTo(handX, handY);
      ctx.stroke();

      ctx.fillStyle = '#F5D0B5';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(handX, handY, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Đạo cụ đặc trưng ngay tay
      drawSignatureProp(ctx, f.scientistId, handX + 12, handY - 2, 0.92, time);

      // Đầu
      ctx.save();
      ctx.translate(2, -108);
      drawScientistHead(ctx, f.scientistId, expr, time);
      ctx.restore();
    }

    // Vệt chém / vệt năng lượng khi đánh thường
    if (f.state === 'attack') {
      ctx.save();
      ctx.strokeStyle = def.colorLight;
      ctx.shadowColor = def.color;
      ctx.shadowBlur = 14;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(28, -68, 48, -0.85, 0.85);
      ctx.stroke();
      ctx.restore();
    }

    // Tư thế đỡ đòn cơ bản
    if (f.state === 'block') {
      ctx.save();
      ctx.strokeStyle = '#93C5FD';
      ctx.fillStyle = 'rgba(147, 197, 253, 0.25)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(22, -112, 16, 98, 8);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
    ctx.filter = 'none';
    ctx.restore();

    // Lá chắn kỹ năng (Faraday / Curie / Bohr)
    if (f.shieldHp > 0 && f.shieldTimer > 0 && f.state !== 'ko') {
      ctx.save();
      ctx.translate(f.x, f.y - 60);
      const sColor =
        f.shieldType === 'faraday'
          ? '#A855F7'
          : f.shieldType === 'curie'
            ? '#22C55E'
            : '#F97316';
      ctx.strokeStyle = sColor;
      ctx.fillStyle = `${sColor}24`;
      ctx.lineWidth = 3.5;
      ctx.shadowColor = sColor;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      if (f.shieldType === 'faraday') {
        // Lưới lục giác lồng Faraday
        ctx.arc(0, 0, 62, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.lineWidth = 1.4;
        for (let x = -40; x <= 40; x += 20) {
          ctx.beginPath();
          ctx.moveTo(x, -48);
          ctx.lineTo(x, 48);
          ctx.stroke();
        }
      } else {
        ctx.arc(0, 0, 62 + Math.sin(time * 8) * 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // Trường phản xạ đạn Maxwell
    if (f.reflectTimer > 0 && f.state !== 'ko') {
      ctx.save();
      ctx.translate(f.x, f.y - 60);
      ctx.strokeStyle = '#22D3EE';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 68, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 68, Math.PI * 0.55, Math.PI * 1.45);
      ctx.stroke();
      ctx.restore();
    }

    // Vệ tinh Sao Mộc (Galileo) hoặc Vòng electron (Bohr)
    if (f.orbitTimer > 0 && f.state !== 'ko') {
      const count = f.orbitType === 'galileo' ? 4 : 3;
      const oColor = f.orbitType === 'galileo' ? '#60A5FA' : '#FB923C';
      ctx.save();
      ctx.translate(f.x, f.y - 58);
      for (let i = 0; i < count; i++) {
        const a = time * 4.8 + (i * Math.PI * 2) / count;
        const ox = Math.cos(a) * 76;
        const oy = Math.sin(a) * 36;
        ctx.fillStyle = oColor;
        ctx.shadowColor = oColor;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(ox, oy, f.orbitType === 'galileo' ? 9 : 7.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Nhãn người chơi nhỏ gọn phía trên đầu (không che sân)
    if (f.state !== 'ko') {
      ctx.save();
      const label = f.playerIndex === 0 ? 'P1' : 'P2';
      ctx.font = '800 12px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = f.playerIndex === 0 ? '#FDE047' : '#38BDF8';
      ctx.fillText(`▼ ${label}`, f.x, f.y - 126);
      ctx.restore();
    }
  }

  private drawHawkingWheelchair(
    ctx: CanvasRenderingContext2D,
    f: FighterState,
    time: number,
    color: string,
    light: string
  ) {
    ctx.save();
    // Khung xe lăn công nghệ cao lơ lửng
    ctx.fillStyle = '#0F172A';
    ctx.strokeStyle = light;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(-28, -56, 48, 34, 8);
    ctx.fill();
    ctx.stroke();

    // Tựa lưng cao
    ctx.beginPath();
    ctx.roundRect(-30, -92, 12, 56, 5);
    ctx.fill();
    ctx.stroke();

    // Tay điều khiển & màn hình tổng hợp giọng nói nhỏ
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(10, -56, 12, 7);

    // Bánh xe phản lực năng lượng tím
    const glow = ctx.createRadialGradient(-8, -16, 4, -8, -16, 24);
    glow.addColorStop(0, light);
    glow.addColorStop(0.5, color);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(-8, -16, 22 + Math.sin(time * 10) * 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(-10, -20, 18, 0, Math.PI * 2);
    ctx.stroke();

    // Bánh trước nhỏ
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.arc(18, -12, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = light;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Vệt đệm phản trọng lực dưới sàn
    if (f.onGround) {
      ctx.fillStyle = `${color}66`;
      ctx.beginPath();
      ctx.ellipse(2, -2, 34, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawProjectile(ctx: CanvasRenderingContext2D, p: Projectile, time: number) {
    ctx.save();
    // Vệt sáng đuôi
    if (p.trail.length > 1) {
      ctx.strokeStyle = p.color;
      ctx.lineCap = 'round';
      for (let i = 1; i < p.trail.length; i++) {
        ctx.globalAlpha = (i / p.trail.length) * 0.5;
        ctx.lineWidth = (i / p.trail.length) * p.radius * 1.4;
        ctx.beginPath();
        ctx.moveTo(p.trail[i - 1].x, p.trail[i - 1].y);
        ctx.lineTo(p.trail[i].x, p.trail[i].y);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation);

    if (p.kind === 'einstein_wave') {
      ctx.fillStyle = '#FEF08A';
      ctx.shadowColor = '#F59E0B';
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.radius * 1.5, p.radius * 0.9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.rotate(-p.rotation);
      ctx.fillStyle = '#78350F';
      ctx.font = '800 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('mc²', 0, 4);
    } else if (p.kind === 'newton_apple') {
      ctx.fillStyle = '#DC2626';
      ctx.strokeStyle = '#450A0A';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#22C55E';
      ctx.beginPath();
      ctx.ellipse(6, -p.radius, 7, 3.5, -0.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'galileo_meteor') {
      const mg = ctx.createRadialGradient(0, 0, 4, 0, 0, p.radius * 1.7);
      mg.addColorStop(0, '#FEF08A');
      mg.addColorStop(0.5, '#F97316');
      mg.addColorStop(1, 'rgba(239,68,68,0)');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * 1.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1E3A8A';
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * 0.85, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (p.kind === 'hawking_orb') {
      const g = ctx.createRadialGradient(0, 0, 5, 0, 0, p.radius * 1.6);
      g.addColorStop(0, '#000000');
      g.addColorStop(0.5, '#6366F1');
      g.addColorStop(1, 'rgba(99,102,241,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * 1.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#030712';
      ctx.strokeStyle = '#C4B5FD';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * 0.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (p.kind === 'maxwell_em') {
      ctx.strokeStyle = '#22D3EE';
      ctx.shadowColor = '#06B6D4';
      ctx.shadowBlur = 16;
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let i = -24; i <= 24; i += 4) {
        const y = Math.sin(i * 0.25 + time * 18) * 12;
        if (i === -24) ctx.moveTo(i, y);
        else ctx.lineTo(i, y);
      }
      ctx.stroke();
    } else {
      const g = ctx.createRadialGradient(0, 0, 2, 0, 0, p.radius * 1.35);
      g.addColorStop(0, '#FFFFFF');
      g.addColorStop(0.45, p.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * 1.35, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawHazards(ctx: CanvasRenderingContext2D, hazards: HazardZone[], time: number, foreground: boolean) {
    for (const h of hazards) {
      const isFg = h.kind === 'ulti_blackhole' || h.kind === 'ulti_mushroom' || h.kind === 'ulti_gravity';
      if (isFg !== foreground) continue;

      const alpha = Math.min(1, h.life / Math.min(0.6, h.maxLife));
      ctx.save();
      ctx.translate(h.x, h.y);
      ctx.globalAlpha = alpha;

      if (h.kind === 'curie_rad') {
        const g = ctx.createRadialGradient(0, 0, 8, 0, 0, h.radius);
        g.addColorStop(0, 'rgba(74,222,128,0.48)');
        g.addColorStop(1, 'rgba(34,197,94,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(0, 0, h.radius, h.radius * 0.36, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#86EFAC';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (h.kind === 'hawking_rad' || h.kind === 'newton_pull' || h.kind === 'faraday_field') {
        ctx.strokeStyle = h.color;
        ctx.lineWidth = 2.6;
        ctx.rotate(time * 3.2);
        ctx.setLineDash([12, 10]);
        ctx.beginPath();
        ctx.arc(0, 0, h.radius * (0.72 + Math.sin(time * 8) * 0.08), 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        if (h.kind === 'hawking_rad') {
          ctx.fillStyle = '#030712';
          ctx.beginPath();
          ctx.arc(0, 0, 22, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (h.kind === 'einstein_warp') {
        ctx.strokeStyle = '#FDE047';
        ctx.fillStyle = 'rgba(245, 158, 11, 0.14)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, h.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (h.kind === 'feynman_portal') {
        ctx.rotate(time * 4);
        ctx.strokeStyle = '#EC4899';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(0, 0, 24, 54, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(244, 114, 182, 0.25)';
        ctx.fill();
      } else if (h.kind === 'ulti_blackhole') {
        // Hố đen Hawking khổng lồ với đĩa bồi tụ tím đen
        const bg = ctx.createRadialGradient(0, 0, 32, 0, 0, h.radius * 1.4);
        bg.addColorStop(0, '#000000');
        bg.addColorStop(0.32, '#1E1B4B');
        bg.addColorStop(0.55, '#8B5CF6');
        bg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.arc(0, 0, h.radius * 1.4, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.rotate(time * 4.5);
        ctx.strokeStyle = '#DDD6FE';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.ellipse(0, 0, h.radius * 1.15, h.radius * 0.34, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = '#000000';
        ctx.beginPath();
        ctx.arc(0, 0, 48, 0, Math.PI * 2);
        ctx.fill();
      } else if (h.kind === 'ulti_mushroom') {
        // Vụ nổ năng lượng hình nấm vàng trắng của Einstein
        const t = 1 - h.life / h.maxLife;
        const mg = ctx.createRadialGradient(0, -130 * t, 20, 0, -110 * t, 220);
        mg.addColorStop(0, '#FFFFFF');
        mg.addColorStop(0.45, '#FEF08A');
        mg.addColorStop(0.75, '#F59E0B');
        mg.addColorStop(1, 'rgba(245,158,11,0)');
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.ellipse(0, -140 * t, 175 * (0.5 + t * 0.7), 95 * (0.5 + t * 0.5), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(-52, -140 * t, 104, 150 * t);
      } else if (h.kind === 'ulti_gravity') {
        // Vòng trọng lực xoáy Newton
        ctx.strokeStyle = '#F87171';
        ctx.lineWidth = 4;
        for (let r = 40; r < h.radius; r += 45) {
          ctx.beginPath();
          ctx.ellipse(0, 0, r, r * 0.25, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  private drawLightningBolts(ctx: CanvasRenderingContext2D, bolts: LightningBolt[]) {
    ctx.save();
    for (const b of bolts) {
      if (b.points.length < 2) continue;
      ctx.globalAlpha = Math.max(0, b.life / b.maxLife);
      ctx.strokeStyle = b.color;
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 16;
      ctx.lineWidth = b.width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(b.points[0].x, b.points[0].y);
      for (let i = 1; i < b.points.length; i++) {
        ctx.lineTo(b.points[i].x, b.points[i].y);
      }
      ctx.stroke();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = Math.max(1.5, b.width * 0.4);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawShockwaves(ctx: CanvasRenderingContext2D, waves: Shockwave[]) {
    ctx.save();
    for (const w of waves) {
      const t = w.life / w.maxLife;
      ctx.globalAlpha = t * 0.9;
      ctx.strokeStyle = w.color;
      ctx.lineWidth = w.lineWidth * t;
      ctx.shadowColor = w.color;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(w.x, w.y, w.radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]) {
    ctx.save();
    for (const p of particles) {
      const t = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = p.alpha * t;
      ctx.fillStyle = p.color;
      ctx.strokeStyle = p.color;

      if (p.shape === 'circle' || p.shape === 'smoke') {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (p.shape === 'smoke' ? 1.5 - t * 0.5 : 1), 0, Math.PI * 2);
        ctx.fill();
      } else if (p.shape === 'spark') {
        ctx.lineWidth = Math.max(2, p.size * 0.45);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.045, p.y - p.vy * 0.045);
        ctx.stroke();
      } else if (p.shape === 'square') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation || 0);
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
        ctx.restore();
      } else if (p.shape === 'symbol' && p.symbol) {
        ctx.font = `800 ${Math.round(p.size)}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.fillText(p.symbol, p.x, p.y);
      }
    }
    ctx.restore();
  }

  private drawFloatingTexts(ctx: CanvasRenderingContext2D, texts: FloatingText[]) {
    ctx.save();
    for (const ft of texts) {
      const t = Math.max(0, ft.life / ft.maxLife);
      const pop = t > 0.78 ? 1 + (t - 0.78) * 1.8 : 1;
      ctx.save();
      ctx.translate(ft.x, ft.y);
      ctx.scale(pop, pop);
      ctx.globalAlpha = Math.min(1, t * 1.6);
      ctx.font = `800 ${ft.size}px "Barlow Condensed", sans-serif`;
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#090D16';
      ctx.lineWidth = 5;
      ctx.strokeText(ft.text, 0, 0);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }

  /**
   * HOẠT ẢNH CẮT CẢNH ULTI — NGƯNG ĐỌNG THỜI GIAN (~2.4s)
   * Cận mặt nhân vật, công thức phát sáng, tia năng lượng quanh khung hình, tên Ulti chữ lớn
   */
  private drawUltiCutscene(
    ctx: CanvasRenderingContext2D,
    ulti: UltiState,
    time: number,
    reducedEffects: boolean
  ) {
    const def = SCIENTIST_MAP[ulti.scientistId];
    const progress = 1 - ulti.cutsceneTimer / ulti.cutsceneDuration;
    const slideIn = Math.min(1, progress * 4.5);
    const easeOut = 1 - Math.pow(1 - slideIn, 3);

    ctx.save();

    // Khung dải cắt cảnh chéo kiểu anime đối kháng
    const bandY = 175;
    const bandH = 290;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, bandY + 26);
    ctx.lineTo(ARENA_W, bandY - 26);
    ctx.lineTo(ARENA_W, bandY + bandH - 26);
    ctx.lineTo(0, bandY + bandH + 26);
    ctx.closePath();
    ctx.clip();

    const grad = ctx.createLinearGradient(0, bandY, ARENA_W, bandY + bandH);
    grad.addColorStop(0, '#090D16');
    grad.addColorStop(0.5, def.colorDark);
    grad.addColorStop(1, def.color);
    ctx.fillStyle = grad;
    ctx.fillRect(0, bandY - 40, ARENA_W, bandH + 80);

    // Tia tốc độ chạy ngang
    ctx.strokeStyle = def.colorLight;
    ctx.globalAlpha = reducedEffects ? 0.12 : 0.3;
    for (let i = 0; i < 16; i++) {
      const ly = bandY - 10 + i * 21;
      const lx = ((time * 1800 + i * 230) % (ARENA_W + 400)) - 200;
      ctx.lineWidth = 1.5 + (i % 3);
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx + 190, ly - 8);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Công thức & phát minh khổng lồ phát sáng phía sau
    ctx.save();
    ctx.font = '800 112px "JetBrains Mono", monospace';
    ctx.fillStyle = def.colorLight;
    ctx.globalAlpha = 0.22;
    ctx.textAlign = ulti.casterIndex === 0 ? 'right' : 'left';
    ctx.fillText(def.formula, ulti.casterIndex === 0 ? ARENA_W - 60 : 60, bandY + 185);
    ctx.restore();

    // Cận mặt nhân vật lớn
    const dir = ulti.casterIndex === 0 ? 1 : -1;
    const portraitX =
      ulti.casterIndex === 0
        ? 250 * easeOut + 40
        : ARENA_W - (250 * easeOut + 40);
    ctx.save();
    ctx.translate(portraitX, bandY + bandH * 0.56);
    ctx.scale(dir * 3.8, 3.8);
    drawScientistHead(ctx, ulti.scientistId, 'ulti', time);
    ctx.restore();

    // Chữ Ulti khổng lồ với hiệu ứng nứt sáng
    const textX = ulti.casterIndex === 0 ? 500 : ARENA_W - 500;
    ctx.save();
    ctx.textAlign = ulti.casterIndex === 0 ? 'left' : 'right';
    ctx.font = '800 22px "JetBrains Mono", monospace';
    ctx.fillStyle = def.colorLight;
    ctx.fillText(`${def.name.toUpperCase()}  ·  ${def.formula}`, textX, bandY + 86);

    ctx.font = 'italic 800 72px "Barlow Condensed", sans-serif';
    ctx.shadowColor = def.color;
    ctx.shadowBlur = reducedEffects ? 0 : 24;
    ctx.strokeStyle = '#090D16';
    ctx.lineWidth = 10;
    ctx.strokeText(def.ulti.name.toUpperCase(), textX, bandY + 168);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(def.ulti.name.toUpperCase(), textX, bandY + 168);

    ctx.shadowBlur = 0;
    ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = '#FEF3C7';
    ctx.fillText(`“${def.ulti.cutsceneQuote}”`, textX, bandY + 216);
    ctx.restore();

    ctx.restore();

    // Viền sáng chéo trên/dưới
    ctx.strokeStyle = def.colorLight;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, bandY + 26);
    ctx.lineTo(ARENA_W, bandY - 26);
    ctx.moveTo(0, bandY + bandH + 26);
    ctx.lineTo(ARENA_W, bandY + bandH - 26);
    ctx.stroke();

    // Nhãn thời gian ngưng đọng nhỏ ở đỉnh
    ctx.font = '700 18px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#F8FAFC';
    ctx.fillText('THỜI GIAN NGƯNG ĐỌNG', ARENA_W / 2, bandY - 40);

    ctx.restore();
  }
}
