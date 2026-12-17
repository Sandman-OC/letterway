import type { Point, SampledStroke } from '../engine/geometry.ts';
import type { DemoCue } from './tipTalk.ts';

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

/**
 * A demo's clock that waits on its cue: `marks` are the times each stroke
 * begins, then the time the last one ends. Where the cue is not ready at a
 * mark, the clock stands still there, so the pen waits on that stroke's start
 * dot (or at the end), until a later advance finds it ready. The cue hears each
 * stroke begin as the clock passes its mark.
 */
export class CueClock {
  time = 0;
  private next = 0;
  private readonly marks: number[];
  private readonly cue: DemoCue | null;

  constructor(marks: number[], cue: DemoCue | null) {
    this.marks = marks;
    this.cue = cue;
  }

  /** Whether the clock has passed every mark, the end included. */
  get passed(): boolean {
    return this.next >= this.marks.length;
  }

  advance(dt: number): number {
    const strokes = this.marks.length - 1;
    let time = this.time + dt;
    while (this.next < this.marks.length && time >= this.marks[this.next]!) {
      if (this.cue?.ready && !this.cue.ready()) {
        time = this.marks[this.next]!;
        break;
      }
      if (this.next < strokes) this.cue?.strokeBegins?.(this.next);
      this.next++;
    }
    this.time = time;
    return time;
  }
}
