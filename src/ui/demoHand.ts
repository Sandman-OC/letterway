import type { Point } from '../engine/geometry.ts';

/** The demo hand's skin colour, chosen in the tracing settings so a child can see a hand like their own. */
export type HandTone = 'light' | 'medium' | 'tan' | 'brown' | 'dark';

export const HAND_TONES: Record<HandTone, { skin: string; outline: string; nail: string }> = {
  light: { skin: '#f9d7bd', outline: '#9a6446', nail: '#fde9dc' },
  medium: { skin: '#e8b48c', outline: '#8a5534', nail: '#f6d6bf' },
  tan: { skin: '#c88b5e', outline: '#6e3f20', nail: '#e6bc9b' },
  brown: { skin: '#94603c', outline: '#4c2a14', nail: '#c99a78' },
  dark: { skin: '#5f3b24', outline: '#2c170a', nail: '#9c7258' },
};

const SLEEVE = '#5b6ee1';
const SLEEVE_DARK = '#33409a';
const PENCIL = '#f6c343';
const WOOD = '#f3d9b1';
const LEAD = '#2b2540';
const ERASER = '#f08aa6';
const PENCIL_LINE = '#a5601b';

function capsule(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, width: number): void {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineWidth = width;
  ctx.stroke();
}

/**
 * The demo hand: a hand holding a pencil in a tripod grip, the pencil's point
 * on `tip`, reaching in from the lower right, or mirrored from the lower left
 * for a left-handed child. `size` is about the hand's length in pixels.
 *
 * Drawn in a frame where the pencil runs from the origin up and to the right,
 * as a right-handed writer holds it.
 */
export function drawDemoHand(ctx: CanvasRenderingContext2D, tip: Point, size: number, left: boolean, tone: HandTone = 'light'): void {
  const u = size;
  const skin = HAND_TONES[tone];
  ctx.save();
  ctx.translate(tip.x, tip.y);
  if (left) ctx.scale(-1, 1);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Each skin or sleeve part is drawn twice: a wider outline first, then its fill over it.
  const part = (draw: (extra: number) => void, fill: string, outline = skin.outline) => {
    ctx.strokeStyle = outline;
    draw(u * 0.04);
    ctx.strokeStyle = fill;
    draw(0);
  };

  // The pencil's axis, from the point to the eraser end.
  const ax = 0.5;
  const ay = -0.866;
  const along = (d: number, side = 0) => [u * (ax * d - ay * side), u * (ay * d + ax * side)] as const;

  // The hand grips the pencil a little way up from its point, so the point and its wood stay in view.
  const GRIP_X = u * 0.08;
  const GRIP_Y = u * -0.14;
  ctx.save();
  ctx.translate(GRIP_X, GRIP_Y);
  // Sleeve and wrist, off towards the corner.
  part((e) => capsule(ctx, u * 0.8, u * 0.55, u * 1.3, u * 1.0, u * 0.44 + e), SLEEVE, SLEEVE_DARK);
  part((e) => capsule(ctx, u * 0.45, u * 0.12, u * 0.78, u * 0.52, u * 0.34 + e), skin.skin);
  // Back of the hand, and the curled ring and little fingers under it.
  part((e) => capsule(ctx, u * 0.3, u * 0.02, u * 0.5, u * 0.2, u * 0.4 + e), skin.skin);
  part((e) => capsule(ctx, u * 0.2, u * 0.17, u * 0.34, u * 0.28, u * 0.15 + e), skin.skin);
  // The middle finger, under the pencil, supporting it.
  part((e) => capsule(ctx, u * 0.3, u * 0.0, u * 0.12, u * -0.07, u * 0.12 + e), skin.skin);
  ctx.restore();

  // The pencil: wood cone and lead at the point, painted body, metal band and eraser.
  const [cx, cy] = along(0.17);
  const [bx, by] = along(0.72);
  const [fx, fy] = along(0.8);
  const [ex, ey] = along(0.88);
  const w = u * 0.1;
  ctx.strokeStyle = PENCIL_LINE;
  capsule(ctx, bx, by, ex, ey, w + u * 0.03);
  ctx.strokeStyle = ERASER;
  capsule(ctx, fx, fy, ex, ey, w);
  ctx.strokeStyle = '#b8bcc8';
  capsule(ctx, bx, by, fx, fy, w);
  ctx.lineCap = 'butt';
  ctx.strokeStyle = PENCIL_LINE;
  capsule(ctx, cx, cy, bx, by, w + u * 0.03);
  ctx.strokeStyle = PENCIL;
  capsule(ctx, cx, cy, bx, by, w);
  ctx.lineCap = 'round';
  const [l1x, l1y] = along(0.17, -0.05);
  const [l2x, l2y] = along(0.17, 0.05);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(l1x, l1y);
  ctx.lineTo(l2x, l2y);
  ctx.closePath();
  ctx.fillStyle = WOOD;
  ctx.fill();
  ctx.lineWidth = u * 0.015;
  ctx.strokeStyle = PENCIL_LINE;
  ctx.stroke();
  const [m1x, m1y] = along(0.06, -0.018);
  const [m2x, m2y] = along(0.06, 0.018);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(m1x, m1y);
  ctx.lineTo(m2x, m2y);
  ctx.closePath();
  ctx.fillStyle = LEAD;
  ctx.fill();

  ctx.save();
  ctx.translate(GRIP_X, GRIP_Y);
  // Thumb on the near side and pointing finger on top, pinching the pencil above its point.
  part((e) => capsule(ctx, u * 0.3, u * 0.06, u * 0.09, u * -0.12, u * 0.12 + e), skin.skin);
  part((e) => capsule(ctx, u * 0.42, u * -0.12, u * 0.14, u * -0.25, u * 0.12 + e), skin.skin);
  // The pointing finger's nail.
  ctx.fillStyle = skin.nail;
  ctx.beginPath();
  ctx.ellipse(u * 0.17, u * -0.25, u * 0.04, u * 0.028, 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.restore();
}
