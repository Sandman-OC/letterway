import {
  distance,
  nearestInFirstRun,
  pointAt,
  sampleStroke,
  type Point,
  type SampledStroke,
} from './geometry.ts';
import type { Traceable } from '../letters/victorian.ts';
import type { AttemptRecorder } from '../reports/attempt.ts';
import type { Judgement } from './recognise.ts';

export type PathWidth = 'extra-wide' | 'wide' | 'medium' | 'thin' | 'extra-thin';
export const PATH_WIDTHS: readonly PathWidth[] = ['extra-wide', 'wide', 'medium', 'thin', 'extra-thin'];
/** What leaving the path band does (PLAN.md, "How tracing works", rule 5). */
export type OffPathRule = 'stay' | 'last-key' | 'start';

export interface TraceOptions {
  pathWidth: PathWidth;
  offPath: OffPathRule;
  /** "Easier key points": corners and the end dot accept a looser line. */
  easyKeys?: boolean;
}

/** Half the path band's width, in body units. */
export const HALF_WIDTH: Record<PathWidth, number> = {
  'extra-wide': 0.3,
  wide: 0.22,
  medium: 0.15,
  thin: 0.09,
  'extra-thin': 0.055,
};

/**
 * How far along the stroke the nearest point is searched beyond the current
 * progress. It must exceed the largest step between two checked pointer
 * positions (half the band width, see `move`) and stay well below the distance
 * along a stroke between two parts of it that lie side by side, such as a's
 * upstroke and the stem it comes back down.
 */
export const LOOK_AHEAD = 0.3;
const LOOK_BACK = 0.05;
/** Progress this close to the end counts as reaching the red end dot. */
const END_TOLERANCE = 0.03;
/**
 * With easier key points: within this arc length of a key point the band is
 * EASY_WIDEN times as wide, so a corner can be rounded off, and the end dot
 * counts as reached from EASY_END_TOLERANCE away.
 */
export const EASY_REACH = 0.25;
export const EASY_WIDEN = 1.6;
const EASY_END_TOLERANCE = 0.12;

export type TraceEvent =
  | { type: 'missed' }
  /** `joined`: carried on into a joined stroke without lifting. */
  | { type: 'started'; stroke: number; joined?: boolean }
  | { type: 'resumed'; stroke: number }
  | { type: 'progress'; stroke: number; progress: number }
  | { type: 'off-path'; stroke: number; rule: OffPathRule; progress: number }
  | { type: 'stroke-done'; stroke: number }
  | { type: 'letter-done' }
  /**
   * Free drawing: the drawing was judged (engine/recognise.ts). `attempt` holds
   * the touches judged; a miss leaves the next touch to start a fresh try, and
   * a match is followed by 'letter-done'.
   */
  | { type: 'judged'; judgement: Judgement; tip: string; attempt: AttemptRecorder };

type Phase = 'waiting' | 'drawing' | 'off' | 'done';

export class Tracer {
  readonly strokes: SampledStroke[];
  /** Strokes written on from the end of the one before without lifting (joins). */
  readonly joined: boolean[];
  readonly options: TraceOptions;
  strokeIndex = 0;
  /** Distance travelled along the current stroke, in body units. */
  progress = 0;
  /** How many of the current stroke's key points have been passed. */
  keysPassed = 0;
  phase: Phase = 'waiting';
  /**
   * The band's width in body units is divided by this. A view zoomed in on the
   * letter sets it to its zoom, so the band keeps its unzoomed width on screen
   * and the off-path rule matches the band drawn.
   */
  bandScale = 1;
  private last: Point | null = null;

  constructor(letter: Traceable, options: TraceOptions) {
    this.strokes = letter.strokes.map(sampleStroke);
    this.joined = letter.strokes.map((s) => s.joined === true);
    this.options = options;
  }

  get halfWidth(): number {
    return HALF_WIDTH[this.options.pathWidth] / this.bandScale;
  }

  get stroke(): SampledStroke | undefined {
    return this.strokes[this.strokeIndex];
  }

  /** The point the child must touch to start or carry on. */
  get head(): Point | undefined {
    const s = this.stroke;
    return s && pointAt(s, this.progress);
  }

  get done(): boolean {
    return this.phase === 'done';
  }

  private touchRadius(): number {
    return Math.max(this.halfWidth, 0.12 / this.bandScale);
  }

  down(p: Point): TraceEvent[] {
    const head = this.head;
    if (this.phase === 'done' || !head) return [{ type: 'missed' }];
    if (distance(p, head) > this.touchRadius()) return [{ type: 'missed' }];
    const fresh = this.progress === 0;
    this.phase = 'drawing';
    this.last = p;
    const events: TraceEvent[] = [{ type: fresh ? 'started' : 'resumed', stroke: this.strokeIndex }];
    // A dot (on i and j) is placed, not drawn: touching it finishes it, since
    // a Pencil tap may report no movement at all.
    if (this.stroke!.length <= END_TOLERANCE) {
      this.progress = this.stroke!.length;
      events.push(...this.finishStroke());
    }
    return events;
  }

  move(p: Point): TraceEvent[] {
    if (this.phase === 'off') {
      // Coming back to the head without lifting carries on from there.
      const head = this.head;
      if (head && distance(p, head) <= this.touchRadius()) {
        this.phase = 'drawing';
        this.last = p;
        return [{ type: 'resumed', stroke: this.strokeIndex }];
      }
      return [];
    }
    if (this.phase !== 'drawing' || !this.last) return [];
    // A fast finger can jump further between two events than the band is wide.
    // Checking the straight line between them in small steps means a jump
    // across empty space leaves the path instead of skipping ahead.
    const from = this.last;
    const gap = distance(from, p);
    const steps = Math.max(1, Math.ceil(gap / (this.halfWidth / 2)));
    const events: TraceEvent[] = [];
    for (let i = 1; i <= steps; i++) {
      const q = { x: from.x + ((p.x - from.x) * i) / steps, y: from.y + ((p.y - from.y) * i) / steps };
      const stepEvents = this.step(q);
      events.push(...stepEvents);
      if (this.phase !== 'drawing') break;
    }
    this.last = p;
    return events;
  }

  up(): TraceEvent[] {
    if (this.phase === 'drawing' || this.phase === 'off') this.phase = 'waiting';
    this.last = null;
    return [];
  }

  private step(q: Point): TraceEvent[] {
    const stroke = this.stroke!;
    const near = nearestInFirstRun(stroke, q, this.progress - LOOK_BACK, this.progress + LOOK_AHEAD, (i) => this.bandAt(stroke, stroke.arc[i]!));
    if (near.dist > this.bandAt(stroke, stroke.arc[near.index]!)) return [this.leavePath()];
    const carriesOn = this.joined[this.strokeIndex + 1] === true;
    const s = stroke.arc[near.index]!;
    if (s <= this.progress) return [];
    this.progress = s;
    while (this.keysPassed < stroke.keyArcs.length && this.progress >= stroke.keyArcs[this.keysPassed]! - 0.02) {
      this.keysPassed++;
    }
    const events: TraceEvent[] = [{ type: 'progress', stroke: this.strokeIndex, progress: this.progress }];
    // Before a join there is no end dot to lift at: the stroke must be followed
    // to its true end, so the hand is on the join's start when it carries on.
    const endTolerance = this.options.easyKeys && !carriesOn ? EASY_END_TOLERANCE : END_TOLERANCE;
    if (this.progress >= stroke.length - endTolerance) events.push(...this.finishStroke(carriesOn));
    return events;
  }

  /** Half the band's width at arc length `s` of `stroke`. */
  private bandAt(stroke: SampledStroke, s: number): number {
    if (!this.options.easyKeys) return this.halfWidth;
    // A join's start is the corner where the letter before turns into it.
    const nearJoin = this.joined[this.strokeIndex] === true && s <= EASY_REACH;
    const nearKey = nearJoin || stroke.keyArcs.some((k) => Math.abs(k - s) <= EASY_REACH);
    return nearKey ? this.halfWidth * EASY_WIDEN : this.halfWidth;
  }

  /** `carryOn`: the hand is still down and the next stroke is joined to this one. */
  private finishStroke(carryOn = false): TraceEvent[] {
    const events: TraceEvent[] = [{ type: 'stroke-done', stroke: this.strokeIndex }];
    this.strokeIndex++;
    this.progress = 0;
    this.keysPassed = 0;
    this.last = null;
    if (this.strokeIndex >= this.strokes.length) {
      this.phase = 'done';
      events.push({ type: 'letter-done' });
    } else if (carryOn) {
      this.phase = 'drawing';
      events.push({ type: 'started', stroke: this.strokeIndex, joined: true });
    } else {
      // The next stroke starts with a new touch on its own start dot.
      this.phase = 'waiting';
    }
    return events;
  }

  private leavePath(): TraceEvent {
    const stroke = this.stroke!;
    const rule = this.options.offPath;
    if (rule === 'start') {
      this.progress = 0;
      this.keysPassed = 0;
    } else if (rule === 'last-key') {
      const passed = stroke.keyArcs.slice(0, this.keysPassed).filter((k) => k <= this.progress);
      this.progress = passed.length > 0 ? passed[passed.length - 1]! : 0;
      this.keysPassed = passed.length;
    }
    this.phase = 'off';
    return { type: 'off-path', stroke: this.strokeIndex, rule, progress: this.progress };
  }
}
