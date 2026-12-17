import type { Point, SampledStroke } from '../engine/geometry.ts';

/** Pause before a stroke the pen lifts for, in ms; a joined stroke carries straight on. */
export const PLAY_PAUSE_MS = 300;

/** About one body height a second, in ms per body unit. */
const MS_PER_UNIT = 900;

/** When each stroke starts and how long it takes to draw, in ms from pressing Play. */
export function playPlan(strokes: SampledStroke[], joined: boolean[] = []): { starts: number[]; durations: number[]; end: number } {
  const starts: number[] = [];
  const durations: number[] = [];
  let t = 0;
  strokes.forEach((s, i) => {
    if (i > 0 && !joined[i]) t += PLAY_PAUSE_MS;
    starts.push(t);
    const d = Math.max(250, s.length * MS_PER_UNIT);
    durations.push(d);
    t += d;
  });
  return { starts, durations, end: t };
}

/** The stroke as drawn so far: its samples from the start up to arc length `along`. */
export function pointsUpTo(stroke: SampledStroke, along: number): Point[] {
  const out: Point[] = [];
  for (let i = 0; i < stroke.points.length && stroke.arc[i]! <= along; i++) out.push(stroke.points[i]!);
  return out;
}
