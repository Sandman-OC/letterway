import type { PathWidth } from '../engine/tracer.ts';
import type { Settings } from '../settings.ts';

/**
 * How much of the letter is drawn for the child: the path band and dotted
 * model with the start and end dots, the start dot only, or nothing until a
 * touch misses the start (then the start dot shows as a hint).
 */
export type Guide = 'model' | 'dots' | 'none';

export interface StepRule {
  pathWidth: PathWidth;
  guide: Guide;
}

/**
 * The five steps of "5 stars" mode, easiest first (PLAN.md, "How tracing
 * works"): wide path with the model, medium, thin, start dots only, model
 * hidden. Steps 4 and 5 go back to the medium path: hiding the model is the
 * step up there, and a thin band on top of it would be guessing, not writing.
 */
export const FIVE_STAR_STEPS: readonly StepRule[] = [
  { pathWidth: 'wide', guide: 'model' },
  { pathWidth: 'medium', guide: 'model' },
  { pathWidth: 'thin', guide: 'model' },
  { pathWidth: 'medium', guide: 'dots' },
  { pathWidth: 'medium', guide: 'none' },
];

export const STAR_COUNT = FIVE_STAR_STEPS.length;

/** The path width and guide one tracing uses: the child's settings, or the 5 stars step's. */
export function tracingRule(settings: Settings, step: number | null): StepRule {
  if (settings.mode === 'five-stars' && step !== null) return FIVE_STAR_STEPS[Math.min(step, STAR_COUNT - 1)]!;
  return { pathWidth: settings.pathWidth, guide: settings.showModel ? 'model' : 'dots' };
}

/**
 * Whether this tracing is drawn freely and judged when done (engine/recognise.ts)
 * rather than traced along the path: on every tracing, or at stars 4 and 5 of
 * 5 stars mode, as the child's Free drawing setting says. `step` is the 5 stars
 * step (0-based), or null in normal mode. Road Trip never asks: it keeps its road.
 */
export function drawsFreely(settings: Settings, step: number | null): boolean {
  if (settings.freeDrawing === 'always') return true;
  return settings.freeDrawing === 'stars-4-5' && settings.mode === 'five-stars' && step !== null && step >= 3;
}

/** A child's stars for one character. */
export interface StarRecord {
  /** Finished tracings in either mode. */
  traced: number;
  /** The most stars earned in one 5 stars run, 0 to 5. */
  best: number;
  /** Steps finished in the run under way; the next tracing is this step. */
  step: number;
}

export type Progress = Record<string, StarRecord>;

export const NO_STARS: StarRecord = { traced: 0, best: 0, step: 0 };

export function starsFor(progress: Progress | undefined, char: string): StarRecord {
  return progress?.[char] ?? NO_STARS;
}

export interface Finish {
  progress: Progress;
  /** The star this tracing earned in 5 stars mode (1 to 5), or null in normal mode. */
  star: number | null;
  /** A whole tracing is done: in normal mode every finish, in 5 stars mode the fifth star. */
  complete: boolean;
}

/** Records one finished tracing of `char` in `mode`. A finished run starts again at the first step. */
export function recordTracing(progress: Progress, char: string, mode: Settings['mode']): Finish {
  const was = starsFor(progress, char);
  if (mode !== 'five-stars') {
    return { progress: { ...progress, [char]: { ...was, traced: was.traced + 1 } }, star: null, complete: true };
  }
  const star = was.step + 1;
  const complete = star >= STAR_COUNT;
  const next: StarRecord = { traced: was.traced + 1, best: Math.max(was.best, star), step: complete ? 0 : star };
  return { progress: { ...progress, [char]: next }, star, complete };
}

/** Reads stars from a backup file, keeping only well-formed counts. */
export function readProgress(raw: unknown): Progress {
  const out: Progress = {};
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return out;
  const count = (v: unknown, max: number) => (typeof v === 'number' && v >= 0 ? Math.min(max, Math.floor(v)) : 0);
  for (const [char, rec] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof rec !== 'object' || rec === null) continue;
    const r = rec as Record<string, unknown>;
    out[char] = { traced: count(r.traced, Number.MAX_SAFE_INTEGER), best: count(r.best, STAR_COUNT), step: count(r.step, STAR_COUNT - 1) };
  }
  return out;
}

const KEY = 'progress';

/** Stars with no child chosen, kept on this device only. */
export function loadGuestProgress(): Progress {
  try {
    return readProgress(JSON.parse(localStorage.getItem(KEY) ?? '{}'));
  } catch {
    return {};
  }
}

export function saveGuestProgress(p: Progress): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    // Private browsing can refuse storage; stars then last until the app closes.
  }
}
