// Where the child's picture (or sticker) repeats along the trail while tracing.
import { distance, type Point } from './geometry.ts';

/** How far apart the trail's pictures or stickers are stamped: a tracing setting. */
export type PictureSpacing = 'close' | 'normal' | 'spread';

/**
 * Distance from one picture's centre to the next, in picture widths, and the
 * least distance in CSS pixels, which keeps small pictures at the small letter
 * size from stamping in slivers or for every few pixels the finger moves.
 * - normal: under half a picture, so each new one appears close behind the
 *   finger and the trail reads as one unbroken line.
 * - close: an eighth of a picture, so the trail grows as one smooth ribbon
 *   right under the finger.
 * - spread: a whole picture, so each one shows whole beside the last.
 */
export const PICTURE_SPACING: Record<PictureSpacing, { widths: number; minPx: number }> = {
  close: { widths: 0.12, minPx: 6 },
  normal: { widths: 0.425, minPx: 20 },
  spread: { widths: 1, minPx: 20 },
};

/** How thick the pen line draws: a tracing setting. */
export type PenThickness = 'thin' | 'medium' | 'thick' | 'extra-thick';

/**
 * The pen line's width in body units of the unzoomed view (the trace view's
 * `ui`). At the big size on an iPad Pro 11, 218 pixels to the unit, they are
 * about 4, 8, 12 and 16 pixels.
 */
export const PEN_WIDTHS: Record<PenThickness, number> = { thin: 0.0183, medium: 0.0367, thick: 0.055, 'extra-thick': 0.0733 };

/**
 * How much wider or thinner the pen line draws for one pointer sample: Apple
 * Pencil pressure (0 to 1) runs it from half to one and a half times its
 * width. A finger or mouse reports no real pressure, so it draws steady.
 */
export function penWidthFactor(pointerType: string, pressure: number): number {
  if (pointerType !== 'pen') return 1;
  return 0.5 + Math.min(1, Math.max(0, pressure));
}

/** The distance between pictures in body units, for pictures `size` pixels wide drawn `scale` pixels to the body unit. */
export function trailSpacing(size: number, scale: number, choice: PictureSpacing): number {
  const { widths, minPx } = PICTURE_SPACING[choice];
  return Math.max(size * widths, minPx) / scale;
}

/**
 * Where pictures go along a line: on its first point, then each time the line
 * is `spacing` away, in a straight line, from the picture before. Measured
 * straight across rather than along the line, pictures cannot bunch where the
 * line turns sharply, runs back over itself, or wobbles under a resting finger.
 * A longer line keeps the same pictures and adds to them, so a growing trail
 * only draws its new ones.
 */
export function trailStamps(points: Point[], spacing: number): Point[] {
  const first = points[0];
  if (!first) return [];
  const out = [first];
  let last = first;
  for (let i = 1; i < points.length; i++) {
    // `a` lies within `spacing` of `last`, so a-b leaves the circle round `last` once.
    let a = points[i - 1]!;
    const b = points[i]!;
    while (distance(last, b) >= spacing) {
      const p = leaveCircle(a, b, last, spacing);
      out.push(p);
      last = p;
      a = p;
    }
  }
  return out;
}

/**
 * Pictures along a finished stroke: as `trailStamps`, plus one on the end dot
 * when the last falls well short of it, so the trail reaches the end of every
 * stroke.
 */
export function finishedTrailStamps(points: Point[], spacing: number): Point[] {
  const out = trailStamps(points, spacing);
  const end = points[points.length - 1];
  if (end && distance(out[out.length - 1]!, end) > spacing / 2) out.push(end);
  return out;
}

/** Where segment a-b, starting inside the circle of radius `r` round `c` and ending outside it, crosses the circle. */
function leaveCircle(a: Point, b: Point, c: Point, r: number): Point {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const fx = a.x - c.x;
  const fy = a.y - c.y;
  const qa = dx * dx + dy * dy;
  const qb = 2 * (fx * dx + fy * dy);
  const qc = fx * fx + fy * fy - r * r;
  const t = Math.min(1, Math.max(0, (-qb + Math.sqrt(Math.max(0, qb * qb - 4 * qa * qc))) / (2 * qa)));
  return { x: a.x + dx * t, y: a.y + dy * t };
}
