// =========================================================
// BỘ VẼ CHÂN DUNG & ĐẦU NHÂN VẬT 2D HOẠT HÌNH CHO 9 NHÀ KHOA HỌC
// Dùng chung cho: Đấu trường, Cắt cảnh Ulti, Chọn nhân vật, HUD
// =========================================================

import { SCIENTIST_MAP } from './roster';
import { ScientistId } from './types';

export type FaceExpression = 'normal' | 'fierce' | 'hurt' | 'ulti' | 'ko' | 'victory';

/**
 * Vẽ đầu + tóc + biểu cảm + phụ kiện khuôn mặt tại gốc tọa độ (0,0) (tâm đầu, bán kính ~22px)
 */
export function drawScientistHead(
  ctx: CanvasRenderingContext2D,
  id: ScientistId,
  expr: FaceExpression = 'normal',
  time = 0
) {
  ctx.save();

  const skinMap: Record<ScientistId, string> = {
    einstein: '#F5D0B5',
    newton: '#F6D7C3',
    galileo: '#ECC3A1',
    faraday: '#F3CEB4',
    maxwell: '#F5D2B8',
    curie: '#F7D9C8',
    bohr: '#F6D5BE',
    feynman: '#F2C7A8',
    hawking: '#F3D2BC',
  };
  const skin = skinMap[id];

  // Tóc sau (nếu có)
  if (id === 'einstein') {
    ctx.fillStyle = '#E2E8F0';
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    const spikes = 13;
    for (let i = 0; i < spikes * 2; i++) {
      const a = (i / (spikes * 2)) * Math.PI * 2 + Math.PI;
      const r = i % 2 === 0 ? 31 + Math.sin(time * 8 + i) * 1.4 : 21;
      const px = Math.cos(a) * r - 2;
      const py = Math.sin(a) * r - 3;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (id === 'newton') {
    // Tóc xoăn dài thế kỷ 17
    ctx.fillStyle = '#CBD5E1';
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-18, -14);
    ctx.bezierCurveTo(-30, -4, -32, 18, -22, 28);
    ctx.lineTo(-10, 22);
    ctx.lineTo(-6, -12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, -10, 21, Math.PI, Math.PI * 2);
    ctx.lineTo(22, 16);
    ctx.quadraticCurveTo(18, 28, 10, 20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (id === 'curie') {
    // Búi tóc cổ điển thanh lịch
    ctx.fillStyle = '#3B2820';
    ctx.strokeStyle = '#1E1B18';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(-18, -9, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -5, 21, Math.PI * 0.85, Math.PI * 2.1);
    ctx.fill();
    ctx.stroke();
  }

  // Khuôn mặt chính
  ctx.fillStyle = skin;
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, 18, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Má hồng nhẹ cho Curie
  if (id === 'curie') {
    ctx.fillStyle = 'rgba(244, 114, 182, 0.25)';
    ctx.beginPath();
    ctx.ellipse(9, 5, 4.5, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tóc mái / mũ đặc trưng
  if (id === 'galileo') {
    ctx.fillStyle = '#94A3B8';
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-2, -3, 18, Math.PI * 0.8, Math.PI * 1.45);
    ctx.fill();
    ctx.stroke();
    // Mũ học giả Phục hưng
    ctx.fillStyle = '#1E3A8A';
    ctx.beginPath();
    ctx.ellipse(0, -14, 21, 7.5, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-2, -16, 13, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (id === 'faraday') {
    // Tóc nâu gọn gàng + tóc mai Victorian
    ctx.fillStyle = '#4A3728';
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -7, 19, Math.PI * 0.92, Math.PI * 2.08);
    ctx.fill();
    ctx.stroke();
    // Tóc mai
    ctx.beginPath();
    ctx.moveTo(-14, -2);
    ctx.quadraticCurveTo(-18, 9, -8, 12);
    ctx.lineTo(-9, 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (id === 'maxwell') {
    ctx.fillStyle = '#3F2D22';
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -7, 19, Math.PI * 0.95, Math.PI * 2.05);
    ctx.fill();
    ctx.stroke();
  } else if (id === 'bohr') {
    ctx.fillStyle = '#6B4F3A';
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-18, -6);
    ctx.quadraticCurveTo(-16, -24, 4, -23);
    ctx.quadraticCurveTo(18, -20, 18, -6);
    ctx.quadraticCurveTo(6, -13, -18, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (id === 'feynman') {
    ctx.fillStyle = '#2D201A';
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-18, -5);
    ctx.quadraticCurveTo(-18, -24, 0, -25);
    ctx.lineTo(14, -26);
    ctx.lineTo(20, -14);
    ctx.lineTo(15, -6);
    ctx.quadraticCurveTo(0, -14, -18, -5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (id === 'hawking') {
    ctx.fillStyle = '#9CA3AF';
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-17, -7);
    ctx.quadraticCurveTo(-12, -23, 6, -21);
    ctx.quadraticCurveTo(17, -18, 17, -7);
    ctx.quadraticCurveTo(2, -14, -17, -7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (id === 'newton') {
    // Mái tóc xoăn trên trán
    ctx.fillStyle = '#E2E8F0';
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-8, -14, 9, 0, Math.PI * 2);
    ctx.arc(6, -15, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (id === 'curie') {
    ctx.fillStyle = '#4B3227';
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-17, -5);
    ctx.quadraticCurveTo(-6, -21, 16, -9);
    ctx.quadraticCurveTo(11, -18, -2, -20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Râu đặc trưng
  if (id === 'galileo') {
    ctx.fillStyle = '#CBD5E1';
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-8, 10);
    ctx.quadraticCurveTo(3, 27, 15, 11);
    ctx.lineTo(13, 7);
    ctx.lineTo(-4, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (id === 'maxwell') {
    ctx.fillStyle = '#4B362A';
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-9, 9);
    ctx.quadraticCurveTo(2, 26, 16, 10);
    ctx.lineTo(14, 6);
    ctx.lineTo(-6, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Mắt & lông mày theo biểu cảm
  const def = SCIENTIST_MAP[id];
  const eyeY = -2;
  const eyeX1 = 1;
  const eyeX2 = 11;

  if (expr === 'ko') {
    // Mắt chữ X khi K.O.
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2.4;
    [eyeX1, eyeX2].forEach((ex) => {
      ctx.beginPath();
      ctx.moveTo(ex - 3.2, eyeY - 3.2);
      ctx.lineTo(ex + 3.2, eyeY + 3.2);
      ctx.moveTo(ex + 3.2, eyeY - 3.2);
      ctx.lineTo(ex - 3.2, eyeY + 3.2);
      ctx.stroke();
    });
  } else {
    // Lòng trắng & con ngươi
    [eyeX1, eyeX2].forEach((ex) => {
      ctx.fillStyle = expr === 'ulti' ? def.colorLight : '#FFFFFF';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      if (expr === 'hurt') {
        ctx.ellipse(ex, eyeY, 3.6, 1.5, 0, 0, Math.PI * 2);
      } else {
        ctx.ellipse(ex, eyeY, 3.5, expr === 'ulti' ? 4.2 : 3.6, 0, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.stroke();

      if (expr !== 'hurt') {
        ctx.fillStyle = expr === 'ulti' ? def.color : '#0F172A';
        ctx.beginPath();
        ctx.arc(ex + 1, eyeY, expr === 'ulti' ? 2.1 : 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(ex + 1.5, eyeY - 1.1, 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    // Lông mày
    ctx.strokeStyle = id === 'einstein' || id === 'galileo' ? '#E2E8F0' : '#1E293B';
    ctx.lineWidth = id === 'einstein' ? 3.2 : 2.2;
    ctx.beginPath();
    if (expr === 'fierce' || expr === 'ulti') {
      ctx.moveTo(eyeX1 - 4, eyeY - 7.5);
      ctx.lineTo(eyeX1 + 4, eyeY - 5);
      ctx.moveTo(eyeX2 - 4, eyeY - 5);
      ctx.lineTo(eyeX2 + 4, eyeY - 8.5);
    } else if (expr === 'hurt') {
      ctx.moveTo(eyeX1 - 3.5, eyeY - 5);
      ctx.lineTo(eyeX1 + 3.5, eyeY - 7.5);
      ctx.moveTo(eyeX2 - 3.5, eyeY - 7.5);
      ctx.lineTo(eyeX2 + 3.5, eyeY - 5);
    } else {
      ctx.moveTo(eyeX1 - 3.5, eyeY - 6);
      ctx.lineTo(eyeX1 + 3.5, eyeY - 6.5);
      ctx.moveTo(eyeX2 - 3.5, eyeY - 6.5);
      ctx.lineTo(eyeX2 + 3.5, eyeY - 6);
    }
    ctx.stroke();
  }

  // Kính cận đặc trưng cho Hawking
  if (id === 'hawking') {
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2.1;
    ctx.fillStyle = expr === 'ulti' ? 'rgba(167, 139, 250, 0.45)' : 'rgba(224, 231, 255, 0.25)';
    ctx.beginPath();
    ctx.roundRect(eyeX1 - 5.2, eyeY - 5, 9.6, 8.8, 2.5);
    ctx.roundRect(eyeX2 - 4.4, eyeY - 5, 9.6, 8.8, 2.5);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(eyeX1 + 4.4, eyeY - 1);
    ctx.lineTo(eyeX2 - 4.4, eyeY - 1);
    ctx.moveTo(-16, eyeY - 2);
    ctx.lineTo(eyeX1 - 5.2, eyeY - 2);
    ctx.stroke();
  }

  // Ria mép đặc trưng Einstein
  if (id === 'einstein') {
    ctx.fillStyle = '#F1F5F9';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-3, 7);
    ctx.quadraticCurveTo(6, 2, 16, 8);
    ctx.quadraticCurveTo(11, 13, 6, 10);
    ctx.quadraticCurveTo(1, 13, -3, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Miệng
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (expr === 'ulti' || expr === 'fierce') {
    ctx.fillStyle = '#991B1B';
    ctx.ellipse(6, 12.5, 4.8, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (expr === 'victory') {
    ctx.arc(6, 9.5, 5, 0.15, Math.PI - 0.15);
    ctx.stroke();
  } else if (expr === 'hurt' || expr === 'ko') {
    ctx.ellipse(6, 12.5, 3.2, 4, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (id !== 'einstein') {
    ctx.moveTo(2, 11.5);
    ctx.quadraticCurveTo(6, 13.5, 11, 11.2);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Vẽ chân dung bán thân hoàn chỉnh vào canvas (dùng cho thẻ chọn nhân vật & HUD avatar)
 */
export function drawScientistPortraitCanvas(
  canvas: HTMLCanvasElement,
  id: ScientistId,
  expr: FaceExpression = 'normal',
  showFormula = false
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const def = SCIENTIST_MAP[id];

  ctx.clearRect(0, 0, w, h);

  // Nền hào quang lĩnh vực
  const grad = ctx.createRadialGradient(w * 0.5, h * 0.42, w * 0.08, w * 0.5, h * 0.5, w * 0.75);
  grad.addColorStop(0, def.color);
  grad.addColorStop(0.55, def.colorDark);
  grad.addColorStop(1, '#090D16');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Tia sáng phía sau
  ctx.save();
  ctx.translate(w * 0.5, h * 0.45);
  ctx.globalAlpha = 0.2;
  ctx.fillStyle = def.colorLight;
  for (let i = 0; i < 10; i++) {
    ctx.rotate((Math.PI * 2) / 10);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-10, -w * 0.7);
    ctx.lineTo(10, -w * 0.7);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Vai & trang phục
  const s = Math.min(w, h) / 100;
  ctx.save();
  ctx.translate(w * 0.5, h * 0.58);
  ctx.scale(s * 1.45, s * 1.45);

  const coatColors: Record<ScientistId, string> = {
    einstein: '#5C4D3C',
    newton: '#7F1D1D',
    galileo: '#1E3A8A',
    faraday: '#312E81',
    maxwell: '#0F172A',
    curie: '#F1F5F9',
    bohr: '#334155',
    feynman: '#9D174D',
    hawking: '#1E1B4B',
  };

  ctx.fillStyle = coatColors[id];
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-26, 36);
  ctx.quadraticCurveTo(-24, 6, 0, 6);
  ctx.quadraticCurveTo(24, 6, 26, 36);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Áo sơ mi / cravat / nơ
  ctx.fillStyle = id === 'curie' ? '#334155' : '#F8FAFC';
  ctx.beginPath();
  ctx.moveTo(-8, 7);
  ctx.lineTo(0, 22);
  ctx.lineTo(8, 7);
  ctx.closePath();
  ctx.fill();

  if (id === 'bohr') {
    ctx.fillStyle = '#EA580C';
    ctx.beginPath();
    ctx.moveTo(-6, 9);
    ctx.lineTo(0, 12);
    ctx.lineTo(6, 9);
    ctx.lineTo(6, 15);
    ctx.lineTo(0, 12);
    ctx.lineTo(-6, 15);
    ctx.closePath();
    ctx.fill();
  }

  // Đầu
  ctx.save();
  ctx.translate(0, -10);
  drawScientistHead(ctx, id, expr, 0);
  ctx.restore();

  // Đạo cụ đặc trưng nhỏ bên góc
  drawSignatureProp(ctx, id, 22, 10, 0.72, 0);

  ctx.restore();

  if (showFormula) {
    ctx.save();
    ctx.font = `700 ${Math.round(h * 0.11)}px "JetBrains Mono", monospace`;
    ctx.fillStyle = def.colorLight;
    ctx.globalAlpha = 0.85;
    ctx.textAlign = 'right';
    ctx.fillText(def.formula, w - 8, h - 8);
    ctx.restore();
  }
}

/**
 * Vẽ đạo cụ đặc trưng của từng nhà khoa học
 */
export function drawSignatureProp(
  ctx: CanvasRenderingContext2D,
  id: ScientistId,
  x: number,
  y: number,
  scale = 1,
  time = 0
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  switch (id) {
    case 'einstein': {
      // Quả cầu năng lượng E=mc² vàng rực
      const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 16);
      g.addColorStop(0, '#FFFFFF');
      g.addColorStop(0.5, '#FDE047');
      g.addColorStop(1, 'rgba(245,158,11,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 16 + Math.sin(time * 8) * 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 8px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('mc²', 0, 3);
      break;
    }
    case 'newton': {
      // Quả táo đỏ bóng loáng
      ctx.fillStyle = '#DC2626';
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 2, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FCA5A5';
      ctx.beginPath();
      ctx.arc(-3.5, -1.5, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#78350F';
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.lineTo(2, -13);
      ctx.stroke();
      ctx.fillStyle = '#22C55E';
      ctx.beginPath();
      ctx.ellipse(5, -11, 5, 2.4, -0.4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'galileo': {
      // Kính thiên văn đồng thau
      ctx.rotate(-0.35);
      ctx.fillStyle = '#D97706';
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-14, -5, 28, 10, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.ellipse(14, 0, 3.2, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'faraday': {
      // Cuộn dây cảm ứng đồng & tia sét tím
      ctx.fillStyle = '#B45309';
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-8, -11, 16, 22, 3);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#F59E0B';
      for (let i = -7; i <= 7; i += 4.5) {
        ctx.beginPath();
        ctx.moveTo(-8, i);
        ctx.lineTo(8, i);
        ctx.stroke();
      }
      ctx.strokeStyle = '#E879F9';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -11);
      ctx.lineTo(6, -18 + Math.sin(time * 25) * 2);
      ctx.lineTo(-4, -22);
      ctx.stroke();
      break;
    }
    case 'maxwell': {
      // Sách phương trình phát sáng xanh ngọc
      ctx.fillStyle = '#0891B2';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-11, -12, 22, 24, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#CFFAFE';
      ctx.fillRect(-7, -8, 14, 16);
      ctx.fillStyle = '#0E7490';
      ctx.font = '800 8px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('∇×E', 0, 3);
      break;
    }
    case 'curie': {
      // Ống nghiệm Radium xanh lục phát sáng
      const g = ctx.createRadialGradient(0, 2, 2, 0, 2, 18);
      g.addColorStop(0, 'rgba(74, 222, 128, 0.9)');
      g.addColorStop(1, 'rgba(34, 197, 94, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 2, 18, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#DCFCE7';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-5.5, -14, 11, 26, [2, 2, 6, 6]);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#22C55E';
      ctx.beginPath();
      ctx.roundRect(-4.2, -3, 8.4, 14, [1, 1, 5, 5]);
      ctx.fill();
      break;
    }
    case 'bohr': {
      // Mô hình nguyên tử Bohr
      ctx.strokeStyle = '#FDBA74';
      ctx.lineWidth = 1.8;
      for (let i = 0; i < 3; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 3 + time * 1.4);
        ctx.beginPath();
        ctx.ellipse(0, 0, 14, 5.5, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'feynman': {
      // Bảng giản đồ Feynman
      ctx.fillStyle = '#1E1B4B';
      ctx.strokeStyle = '#EC4899';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-12, -11, 24, 22, 3);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-8, -6);
      ctx.lineTo(-2, 0);
      ctx.lineTo(-8, 6);
      ctx.moveTo(8, -6);
      ctx.lineTo(2, 0);
      ctx.lineTo(8, 6);
      ctx.moveTo(-2, 0);
      ctx.lineTo(2, 0);
      ctx.stroke();
      break;
    }
    case 'hawking': {
      // Hố đen mini lơ lửng
      const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 16);
      g.addColorStop(0, '#000000');
      g.addColorStop(0.55, '#6366F1');
      g.addColorStop(1, 'rgba(99,102,241,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#030712';
      ctx.strokeStyle = '#C4B5FD';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
  }
  ctx.restore();
}
