// Where the child's picture (or sticker) repeats along the trail while tracing.
import { distance, type Point } from './geometry.ts';

/**
 * Distance from one picture's centre to the next, in picture widths. Under half
 * a picture, so each new one appears close behind the finger and the trail
 * reads as one unbroken line.
 */
export const TRAIL_SPACING = 0.425;

/**
 * The least distance between pictures, in CSS pixels. At the small letter size
 * a picture is about 30 pixels wide, and half-picture steps would leave slivers
 * of each one too thin to tell what it shows.
 */
export const MIN_TRAIL_SPACING_PX = 20;

/** The distance between pictures in body units, for pictures `size` pixels wide drawn `scale` pixels to the body unit. */
export function trailSpacing(size: number, scale: number): number {
  return Math.max(size * TRAIL_SPACING, MIN_TRAIL_SPACING_PX) / scale;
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
