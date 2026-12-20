// =========================================================
// COMPONENT HIỂN THỊ CHÂN DUNG NHÀ KHOA HỌC BẰNG CANVAS 2D
// =========================================================

import { useEffect, useRef } from 'react';
import { drawScientistPortraitCanvas, FaceExpression } from '../game/portraits';
import { ScientistId } from '../game/types';

interface ScientistPortraitProps {
  id: ScientistId;
  expr?: FaceExpression;
  size?: number;
  showFormula?: boolean;
  className?: string;
}

export function ScientistPortrait({
  id,
  expr = 'normal',
  size = 120,
  showFormula = false,
  className = '',
}: ScientistPortraitProps) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    canvas.width = size * 2;
    canvas.height = size * 2;
    drawScientistPortraitCanvas(canvas, id, expr, showFormula);
  }, [id, expr, size, showFormula]);

  return (
    <canvas
      ref={ref}
      className={className}
      style={{ width: '100%', height: '100%', display: 'block' }}
      aria-label={id}
    />
  );
}
