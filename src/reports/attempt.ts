import type { Judgement, Problem, ProblemKind } from '../engine/recognise.ts';
import { PATH_WIDTHS, type PathWidth } from '../engine/tracer.ts';
import type { Hand, LetterForm } from '../letters/victorian.ts';
import type { Guide } from '../play/stars.ts';

/** Who an attempt belongs to: a child's profile id, or tracing with no child chosen. */
export type AttemptOwner = string;
export const GUEST: AttemptOwner = 'guest';

/**
 * One touch of the finger or Pencil, from the moment it lands to the moment it
 * lifts, or to a join it runs on through into the next stroke: what the child's hand did, wherever it went, so a replay shows it as
 * it happened. Points are body units, y up, as the stroke data is; `t` is
 * milliseconds since the attempt's first touch.
 */
export interface PenLine {
  /** The letter's stroke (0-based) being traced when the touch landed or ran on into it. */
  stroke: number;
  /**
   * The touch landed on the start dot or the carry-on point, so the tracing
   * counted it. In free drawing every touch counts but a resting palm set aside.
   */
  counted: boolean;
  /** x, y, t triples, flattened so a saved attempt stays small. */
  points: number[];
}

/** Everything one tracing of one character left behind. */
export interface Attempt {
  id: string;
  owner: AttemptOwner;
  char: string;
  /** When the first touch landed, as an ISO time. */
  startedAt: string;
  /** From the first touch to the last lift, or to the end dot when finished. */
  seconds: number;
  /** Reached the end dot of every stroke; otherwise the child left part way. */
  finished: boolean;
  form: LetterForm;
  hand: Hand;
  /** The 5 stars step this tracing was (1 to 5), or null in normal mode. */
  star: number | null;
  pathWidth: PathWidth;
  guide: Guide;
  /** Times the hand left the path band. */
  offPath: number;
  /** Touches that missed the start dot. */
  missedStarts: number;
  lines: PenLine[];
  /** Drawn freely rather than traced (engine/recognise.ts); absent on a traced attempt. */
  free?: FreeResult;
}

/** How a free drawing was judged: its first problem, or null when it matched or was left before it was judged. */
export interface FreeResult {
  problem: Problem | null;
  /** A look-alike or mirror letter the drawing matched better. */
  looksLike: string | null;
  /** The letter's strokes, joined strokes counted as one, so a report can say which stroke. */
  strokes: number;
}

/** A judged free drawing, as an attempt keeps it. */
export function freeResult(j: Judgement): FreeResult {
  return { problem: j.problem, looksLike: j.looksLike, strokes: j.strokes };
}

/**
 * Pencil samples arrive up to 240 times a second. Points closer than this to
 * the last kept one (in body units, about 3 px on a big letter) add nothing a
 * replay can show, and would make a year of attempts too big for a backup file.
 */
const MIN_GAP = 0.01;

const round3 = (v: number) => Math.round(v * 1000) / 1000;

/**
 * Collects an attempt's pen lines as the child traces. It only appends to
 * arrays, so it costs nothing measurable inside a pointer event.
 */
export class AttemptRecorder {
  readonly lines: PenLine[] = [];
  offPath = 0;
  missedStarts = 0;
  /** Wall-clock time of the first touch, in ms. */
  private origin: number | null = null;
  private lastT = 0;
  private current: PenLine | null = null;

  get started(): boolean {
    return this.origin !== null;
  }

  get startedAt(): Date | null {
    return this.origin === null ? null : new Date(this.origin);
  }

  /** Milliseconds from the first touch to the last point recorded. */
  get duration(): number {
    return this.lastT;
  }

  /** `now` is wall-clock ms (Date.now()); events carry their own times in a browser. */
  down(x: number, y: number, now: number, stroke: number, counted: boolean): void {
    this.origin ??= now;
    this.current = { stroke, counted, points: [] };
    this.lines.push(this.current);
    this.add(x, y, now, true);
  }

  move(x: number, y: number, now: number): void {
    if (this.current) this.add(x, y, now, false);
  }

  /**
   * The touch ran on through a join into `stroke`. Its line is split there,
   * starting the new one at the last point kept, so each line still names
   * the one stroke it traced.
   */
  carryOn(stroke: number): void {
    const from = this.current;
    if (!from) return;
    const n = from.points.length;
    this.current = { stroke, counted: true, points: from.points.slice(n - 3) };
    this.lines.push(this.current);
  }

  /** The touch in progress was a resting palm, not part of the letter: kept, but not counted. */
  setAside(): void {
    if (this.current) this.current.counted = false;
  }

  up(x: number | null, y: number | null, now: number): void {
    if (!this.current) return;
    if (x !== null && y !== null) this.add(x, y, now, true);
    this.current = null;
  }

  private add(x: number, y: number, now: number, keep: boolean): void {
    const pts = this.current!.points;
    const t = Math.max(0, Math.round(now - this.origin!));
    const n = pts.length;
    if (!keep && n >= 3 && Math.hypot(x - pts[n - 3]!, y - pts[n - 2]!) < MIN_GAP) return;
    pts.push(round3(x), round3(y), t);
    this.lastT = Math.max(this.lastT, t);
  }
}

// Keys sort by owner, then by start time, so one owner's attempts come back
// oldest first from a single cursor.
export function attemptKey(a: Pick<Attempt, 'owner' | 'startedAt' | 'id'>): string {
  return `${attemptPrefix(a.owner)}${a.startedAt}:${a.id}`;
}

export function attemptPrefix(owner: AttemptOwner): string {
  return `attempt:${owner}:`;
}

export function newAttemptId(): string {
  return `a${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

/** A pen line's points as objects, up to `until` ms after the attempt's first touch. */
export function linePoints(line: PenLine, until = Infinity): { x: number; y: number; t: number }[] {
  const out: { x: number; y: number; t: number }[] = [];
  for (let i = 0; i + 2 < line.points.length; i += 3) {
    const t = line.points[i + 2]!;
    if (t > until) break;
    out.push({ x: line.points[i]!, y: line.points[i + 1]!, t });
  }
  return out;
}

/**
 * The longest pause a replay keeps between two touches, in ms. A child who
 * stopped to chat for half a minute would otherwise leave the OT watching an
 * empty screen; the pause is still visible, just shorter.
 */
export const REPLAY_MAX_PAUSE = 1000;

/** The attempt's pen lines on a replay clock: each pause between touches cut to REPLAY_MAX_PAUSE. */
export function replayLines(attempt: Attempt): PenLine[] {
  let cut = 0;
  let lastEnd = 0;
  return attempt.lines.map((line) => {
    const first = line.points[2] ?? lastEnd;
    const pause = first - cut - lastEnd;
    if (pause > REPLAY_MAX_PAUSE) cut += pause - REPLAY_MAX_PAUSE;
    const points = line.points.map((v, i) => (i % 3 === 2 ? v - cut : v));
    if (points.length >= 3) lastEnd = points[points.length - 1]!;
    return { ...line, points };
  });
}

/** How long a replay of the attempt runs, in ms. */
export function replayLength(lines: PenLine[]): number {
  return Math.max(0, ...lines.map((l) => l.points[l.points.length - 1] ?? 0));
}

/**
 * The colour each pen line is drawn in, in order of the touches. None is the
 * green or red of the start and end dots, and neighbours differ in lightness
 * as well as hue, so they stay apart on a black and white print too.
 */
export const LINE_COLOURS = ['#1f6fd1', '#f08a24', '#8e44ad', '#12a39a', '#d6336c', '#7a5230', '#2c3e75', '#b58b00'] as const;

export function lineColour(index: number): string {
  return LINE_COLOURS[index % LINE_COLOURS.length]!;
}

/** One character's attempts, summed up for the progress grid. */
export interface CharacterSummary {
  char: string;
  attempts: number;
  finished: number;
  /** Seconds of the quickest finished attempt, or null when none finished. */
  quickest: number | null;
  /** Start of the newest attempt, as an ISO time. */
  last: string;
}

/** Per-character totals, for each character with at least one attempt. */
export function summarise(attempts: Attempt[]): Map<string, CharacterSummary> {
  const out = new Map<string, CharacterSummary>();
  for (const a of attempts) {
    const s = out.get(a.char) ?? { char: a.char, attempts: 0, finished: 0, quickest: null, last: a.startedAt };
    s.attempts++;
    if (a.finished) {
      s.finished++;
      s.quickest = s.quickest === null ? a.seconds : Math.min(s.quickest, a.seconds);
    }
    if (a.startedAt > s.last) s.last = a.startedAt;
    out.set(a.char, s);
  }
  return out;
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const oneOf = <T extends string>(v: unknown, allowed: readonly T[], fallback: T): T => (allowed.includes(v as T) ? (v as T) : fallback);
const count = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);

/**
 * Reads attempts from a backup file. An attempt that is not well formed is
 * left out rather than failing the whole restore: history is the least
 * important thing in a file, and a child's settings and pictures still come
 * back. `owners` are the owners the file may hold attempts for.
 */
export function readAttempts(raw: unknown, owners: Set<string>): Attempt[] {
  if (!Array.isArray(raw)) return [];
  const out: Attempt[] = [];
  for (const r of raw) {
    if (!isRecord(r) || typeof r.id !== 'string' || typeof r.char !== 'string' || typeof r.owner !== 'string') continue;
    if (!owners.has(r.owner) || typeof r.startedAt !== 'string' || Number.isNaN(Date.parse(r.startedAt))) continue;
    if (!Array.isArray(r.lines)) continue;
    const lines: PenLine[] = [];
    for (const l of r.lines) {
      if (!isRecord(l) || !Array.isArray(l.points) || l.points.length % 3 !== 0) continue;
      if (!l.points.every((v) => typeof v === 'number' && Number.isFinite(v))) continue;
      lines.push({ stroke: count(l.stroke), counted: l.counted === true, points: l.points as number[] });
    }
    const star = typeof r.star === 'number' && r.star >= 1 && r.star <= 5 ? Math.floor(r.star) : null;
    out.push({
      id: r.id,
      owner: r.owner,
      char: r.char,
      startedAt: r.startedAt,
      seconds: typeof r.seconds === 'number' && r.seconds >= 0 ? r.seconds : 0,
      finished: r.finished === true,
      form: oneOf(r.form, ['unjoined', 'joined'], 'unjoined'),
      hand: oneOf(r.hand, ['right', 'left'], 'right'),
      star,
      pathWidth: oneOf(r.pathWidth, PATH_WIDTHS, 'wide'),
      guide: oneOf(r.guide, ['model', 'dots', 'none'], 'model'),
      offPath: count(r.offPath),
      missedStarts: count(r.missedStarts),
      lines,
      ...(isRecord(r.free) ? { free: readFree(r.free) } : {}),
    });
  }
  return out;
}

const PROBLEMS: readonly ProblemKind[] = ['count', 'start', 'direction', 'shape', 'end', 'order', 'thirds'];
const DETAILS: readonly NonNullable<Problem['detail']>[] = ['few', 'many', 'tall', 'tail', 'body'];

function readFree(r: Record<string, unknown>): FreeResult {
  const p = isRecord(r.problem) && PROBLEMS.includes(r.problem.kind as ProblemKind) ? r.problem : null;
  const detail = p && DETAILS.includes(p.detail as NonNullable<Problem['detail']>) ? (p.detail as Problem['detail']) : undefined;
  return {
    problem: p ? { kind: p.kind as ProblemKind, stroke: count(p.stroke), ...(detail ? { detail } : {}) } : null,
    looksLike: typeof r.looksLike === 'string' && r.looksLike.length > 0 ? r.looksLike : null,
    strokes: Math.max(1, count(r.strokes)),
  };
}

/** "2.4 s", "12 s" or "1 min 5 s". */
export function formatSeconds(seconds: number): string {
  if (seconds < 10) return `${Math.round(seconds * 10) / 10} s`;
  const s = Math.round(seconds);
  if (s < 60) return `${s} s`;
  return `${Math.floor(s / 60)} min ${s % 60} s`;
}
