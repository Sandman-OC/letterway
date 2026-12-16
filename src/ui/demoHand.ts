import type { Point } from '../engine/geometry.ts';

const SKIN = '#f7c59f';
const OUTLINE = '#8d5a3b';
const SLEEVE = '#5b6ee1';

function capsule(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, width: number): void {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineWidth = width;
  ctx.stroke();
}

/**
 * The demo hand: a pointing hand whose fingertip rests on `tip`, reaching in
 * from the lower right, or the lower left for a left-handed child. `size` is
 * about the hand's length in pixels. Drawn with plain shapes; the final art
 * comes with the art piece of the plan.
 */
export function drawDemoHand(ctx: CanvasRenderingContext2D, tip: Point, size: number, left: boolean): void {
  const u = size;
  ctx.save();
  ctx.translate(tip.x, tip.y);
  if (left) ctx.scale(-1, 1);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Each part is drawn twice: a wider outline colour first, then the fill colour over it.
  const part = (draw: (extra: number) => void, fill: string) => {
    ctx.strokeStyle = OUTLINE;
    draw(u * 0.035);
    ctx.strokeStyle = fill;
    draw(0);
  };

  // Sleeve, off towards the corner.
  part((e) => capsule(ctx, u * 0.75, u * 0.95, u * 1.25, u * 1.5, u * 0.42 + e), SLEEVE);
  // Palm and folded fingers.
  part((e) => capsule(ctx, u * 0.5, u * 0.55, u * 0.72, u * 0.85, u * 0.42 + e), SKIN);
  for (const [x, y] of [
    [0.34, 0.62],
    [0.4, 0.74],
    [0.5, 0.84],
  ] as const) {
    part((e) => capsule(ctx, u * x, u * y, u * (x + 0.12), u * (y + 0.02), u * 0.13 + e), SKIN);
  }
  // Thumb, along the top of the hand.
  part((e) => capsule(ctx, u * 0.66, u * 0.42, u * 0.42, u * 0.36, u * 0.12 + e), SKIN);
  // Pointing finger, its tip on the pen point.
  part((e) => capsule(ctx, u * 0.04, u * 0.04, u * 0.4, u * 0.46, u * 0.13 + e), SKIN);
  // Fingernail.
  ctx.fillStyle = '#fde3d0';
  ctx.beginPath();
  ctx.ellipse(u * 0.07, u * 0.07, u * 0.035, u * 0.05, -Math.PI / 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
