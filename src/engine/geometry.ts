// Letter geometry is in body units with y pointing up: the baseline is y = 0, the
// body top (x-height) is y = 1, the ascender top y = 2 and the descender bottom
// y = -1. The style's slope is drawn into the coordinates, not applied later.

export interface Point {
  x: number;
  y: number;
}

export type Segment =
  | { kind: 'line'; to: Point }
  | { kind: 'quad'; c: Point; to: Point }
  | { kind: 'cubic'; c1: Point; c2: Point; to: Point };

export interface StrokeDef {
  start: Point;
  segments: Segment[];
  /**
   * Indices of segments whose end is a key point the tracer must pass. Defaults
   * to every segment end. The stroke's own end is always a key point.
   */
  keys?: number[];
  /**
   * Starts where the stroke before it ended and is written on from there
   * without lifting, as a join in joined writing is.
   */
  joined?: boolean;
}

export interface SampledStroke {
  points: Point[];
  /** Arc length from the stroke's start to each point. */
  arc: number[];
  length: number;
  /** Arc lengths of the key points, ascending, ending with `length`. */
  keyArcs: number[];
}

/** Spacing of the sampled centre line, in body units. */
export const SAMPLE_STEP = 0.01;

function lerp(a: Point, b: Point, t: number): Point {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

function pointOn(from: Point, seg: Segment, t: number): Point {
  switch (seg.kind) {
    case 'line':
      return lerp(from, seg.to, t);
    case 'quad': {
      const u = 1 - t;
      return {
        x: u * u * from.x + 2 * u * t * seg.c.x + t * t * seg.to.x,
        y: u * u * from.y + 2 * u * t * seg.c.y + t * t * seg.to.y,
      };
    }
    case 'cubic': {
      const u = 1 - t;
      const a = u * u * u;
      const b = 3 * u * u * t;
      const c = 3 * u * t * t;
      const d = t * t * t;
      return {
        x: a * from.x + b * seg.c1.x + c * seg.c2.x + d * seg.to.x,
        y: a * from.y + b * seg.c1.y + c * seg.c2.y + d * seg.to.y,
      };
    }
  }
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/**
 * Turns a stroke into an evenly spaced polyline. Curves are first cut finely,
 * then resampled by arc length so every point is SAMPLE_STEP apart and the
 * tracer's look-ahead window covers the same distance on every letter.
 */
export function sampleStroke(def: StrokeDef): SampledStroke {
  const fine: Point[] = [def.start];
  const segEndIndex: number[] = [];
  let from = def.start;
  for (const seg of def.segments) {
    const steps = 200;
    for (let i = 1; i <= steps; i++) fine.push(pointOn(from, seg, i / steps));
    segEndIndex.push(fine.length - 1);
    from = seg.to;
  }
  const fineArc = [0];
  for (let i = 1; i < fine.length; i++) {
    fineArc.push(fineArc[i - 1]! + distance(fine[i - 1]!, fine[i]!));
  }
  const length = fineArc[fineArc.length - 1]!;
  const points: Point[] = [];
  const arc: number[] = [];
  const count = Math.max(1, Math.round(length / SAMPLE_STEP));
  let j = 1;
  for (let i = 0; i <= count; i++) {
    const s = (length * i) / count;
    while (j < fineArc.length - 1 && fineArc[j]! < s) j++;
    const a = fineArc[j - 1]!;
    const b = fineArc[j]!;
    const t = b > a ? (s - a) / (b - a) : 0;
    points.push(lerp(fine[j - 1]!, fine[j]!, Math.min(1, Math.max(0, t))));
    arc.push(s);
  }
  const keySegs = def.keys ?? def.segments.map((_, i) => i);
  const keyArcs = keySegs.map((i) => fineArc[segEndIndex[i]!]!).filter((s) => s < length - 1e-9);
  keyArcs.push(length);
  keyArcs.sort((a, b) => a - b);
  return { points, arc, length, keyArcs };
}

/** Index of the sample at or before arc length `s`. */
export function indexAt(stroke: SampledStroke, s: number): number {
  const clamped = Math.min(stroke.length, Math.max(0, s));
  let lo = 0;
  let hi = stroke.arc.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (stroke.arc[mid]! <= clamped) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

export function pointAt(stroke: SampledStroke, s: number): Point {
  return stroke.points[indexAt(stroke, s)]!;
}

/**
 * The sample nearest to `p` among those with arc length in [from, to]. Searching
 * only this window is what stops a child short-cutting a stroke that goes back
 * over itself: the far part of the stroke is not a candidate until progress
 * reaches it.
 */
export function nearestInWindow(
  stroke: SampledStroke,
  p: Point,
  from: number,
  to: number,
): { index: number; dist: number } {
  const i0 = indexAt(stroke, from);
  const i1 = indexAt(stroke, to);
  let best = i0;
  let bestDist = Infinity;
  for (let i = i0; i <= i1; i++) {
    const d = distance(stroke.points[i]!, p);
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  return { index: best, dist: bestDist };
}

/**
 * Like nearestInWindow, but where the window holds samples within `reach(i)`
 * of `p`, the nearest of the first unbroken run of them along the stroke. Where
 * a stroke goes back up or down its own line (h's stem into its arch, m, w, d),
 * both ways lie close to the hand near the turn; the overall nearest can be on
 * the way back, which would jump progress past the turn and leave the hand
 * behind it, off the path. The first run is the part the hand is on.
 */
export function nearestInFirstRun(
  stroke: SampledStroke,
  p: Point,
  from: number,
  to: number,
  reach: (index: number) => number,
): { index: number; dist: number } {
  const i0 = indexAt(stroke, from);
  const i1 = indexAt(stroke, to);
  let best = -1;
  let bestDist = Infinity;
  for (let i = i0; i <= i1; i++) {
    const d = distance(stroke.points[i]!, p);
    if (d <= reach(i)) {
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    } else if (best >= 0) {
      break;
    }
  }
  return best >= 0 ? { index: best, dist: bestDist } : nearestInWindow(stroke, p, from, to);
}
