// Free drawing: the child draws the letter anywhere, with no path to follow,
// and this module judges the drawing against the Victorian strokes of the
// letter that was asked for. It never guesses which letter was meant: it only
// says whether the asked-for letter was formed right, and what went wrong
// first. Open recognisers such as $P ignore stroke order and direction, which
// formation teaching needs, so each stroke is compared with its own model.
//
// Everything is in body units, y up (engine/geometry.ts): the baseline is 0,
// the body top 1, the ascender top 2 and the descender bottom -1.

import { LOOK_ALIKES } from '../detective/puzzle.ts';
import type { Traceable } from '../letters/victorian.ts';
import { distance, sampleStroke, type Point } from './geometry.ts';
import { HALF_WIDTH, type PathWidth } from './tracer.ts';

/** What went wrong first, in the order the checks run. */
export type ProblemKind = 'count' | 'start' | 'direction' | 'shape' | 'end' | 'order' | 'thirds';

export interface Problem {
  kind: ProblemKind;
  /** The model stroke (0-based, joined strokes counted as one) the problem is on; for 'count', 0. */
  stroke: number;
  /** 'count': too 'few' or too 'many' touches. 'thirds': a 'tall' part too short, a 'tail' too short, or a 'body' part too big. */
  detail?: 'few' | 'many' | 'tall' | 'tail' | 'body';
}

export interface Judgement {
  ok: boolean;
  problem: Problem | null;
  /** On a miss, a look-alike or mirror letter the drawing matches better, such as d for b. */
  looksLike: string | null;
  /** How many strokes the letter has, joined strokes counted as one. */
  strokes: number;
}

/** A touch resumed this close to where the one before it lifted carries that stroke on (see rejoinWithin). */
export const REJOIN = 0.15;

/** The drawn letter may be this much smaller or bigger than the model; it is scaled about the baseline, so it stays on its thirds. */
export const MIN_SIZE = 0.75;
export const MAX_SIZE = 1.3;

/**
 * Tolerances in body units at the medium path width (5 stars steps 4 and 5).
 * They grow and shrink with the path width (see `tolerances`). Worked out on
 * the UJI Pen Characters samples in test/recognise.test.ts: a stroke started
 * within 0.4 of a body height of its start dot, ending within 0.45 of its end,
 * and on average within a fifth of a body height of the model along the way.
 */
const BASE = { start: 0.4, end: 0.45, shape: 0.2, dot: 0.4 };
const BASE_HALF_WIDTH = HALF_WIDTH.medium;

/** A reversed stroke must fit this much better than the stroke as drawn to count as drawn the wrong way. */
const REVERSED_BETTER = 0.75;

/** A look-alike must fit this much better than the asked-for letter to be named. */
const LOOKS_LIKE_BETTER = 0.7;

/** The two letters each mirror letter is a flipped copy of. */
export const MIRRORS: Readonly<Record<string, string>> = { b: 'd', d: 'b', p: 'q', q: 'p' };

/** Points every stroke is resampled to before it is compared. */
const N = 32;

export interface Tolerances {
  start: number;
  end: number;
  shape: number;
  dot: number;
}

export function tolerances(pathWidth: PathWidth): Tolerances {
  const k = Math.min(1.6, Math.max(0.7, HALF_WIDTH[pathWidth] / BASE_HALF_WIDTH));
  return { start: BASE.start * k, end: BASE.end * k, shape: BASE.shape * k, dot: BASE.dot * k };
}

interface ModelStroke {
  points: Point[];
  dot: boolean;
}

/**
 * The letter's strokes as the child writes them: a stroke joined on from the
 * one before (a join in joined writing) is written in the same touch, so it is
 * one stroke here. A stroke this short is the dot on i or j.
 */
function modelStrokes(letter: Traceable): ModelStroke[] {
  const out: ModelStroke[] = [];
  letter.strokes.forEach((def) => {
    const s = sampleStroke(def);
    const last = out[out.length - 1];
    if (def.joined && last) last.points = last.points.concat(s.points.slice(1));
    else out.push({ points: s.points, dot: s.length <= 0.03 });
  });
  return out;
}

/**
 * How close to where a touch lifted the next must land to carry that stroke
 * on: REJOIN, or less where two of the letter's own strokes are closer than
 * that. No Victorian character has two such strokes (the nearest, t's stem
 * end and crossbar, are 0.79 apart), but two letters of a word can be.
 */
function rejoinWithin(model: readonly ModelStroke[]): number {
  let gap = Infinity;
  for (let i = 1; i < model.length; i++) gap = Math.min(gap, distance(model[i - 1]!.points[model[i - 1]!.points.length - 1]!, model[i]!.points[0]!));
  return Math.min(REJOIN, gap * 0.8);
}

/** The touches as the child's strokes: a touch landing within `within` of where the one before lifted carries it on. */
function joinTouches(touches: readonly Point[][], within: number): Point[][] {
  const out: Point[][] = [];
  for (const t of touches) {
    if (t.length === 0) continue;
    const last = out[out.length - 1];
    if (last && distance(last[last.length - 1]!, t[0]!) <= within) out[out.length - 1] = last.concat(t);
    else out.push(t.slice());
  }
  return out;
}

/** The touches drawn so far as the letter's strokes, a stroke lifted part way and carried on counting as one. */
export function drawnStrokes(letter: Traceable, touches: readonly Point[][]): Point[][] {
  return joinTouches(touches, rejoinWithin(modelStrokes(letter)));
}

/** How many strokes the letter has as the child writes it. */
export function strokeCount(letter: Traceable): number {
  return modelStrokes(letter).length;
}

function pathLength(points: readonly Point[]): number {
  let len = 0;
  for (let i = 1; i < points.length; i++) len += distance(points[i - 1]!, points[i]!);
  return len;
}

/** `n` points evenly spaced along `points` by arc length. */
export function resample(points: readonly Point[], n: number): Point[] {
  const total = pathLength(points);
  if (points.length < 2 || total === 0) return Array.from({ length: n }, () => ({ ...points[0]! }));
  const out: Point[] = [{ ...points[0]! }];
  const step = total / (n - 1);
  let want = step;
  let walked = 0;
  for (let i = 1; i < points.length && out.length < n - 1; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    const d = distance(a, b);
    while (d > 0 && walked + d >= want && out.length < n - 1) {
      const t = (want - walked) / d;
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
      want += step;
    }
    walked += d;
  }
  out.push({ ...points[points.length - 1]! });
  return out;
}

/** Dynamic time warping distance between two equally long point lists, as the mean distance of matched points. */
export function dtw(a: readonly Point[], b: readonly Point[]): number {
  const n = a.length;
  const m = b.length;
  // cost[i][j] and the length of the warping path reaching it, rolling two rows.
  let prev = new Float64Array(m + 1).fill(Infinity);
  let prevLen = new Float64Array(m + 1);
  prev[0] = 0;
  for (let i = 1; i <= n; i++) {
    const cur = new Float64Array(m + 1).fill(Infinity);
    const curLen = new Float64Array(m + 1);
    for (let j = 1; j <= m; j++) {
      const d = distance(a[i - 1]!, b[j - 1]!);
      let best = prev[j - 1]!;
      let len = prevLen[j - 1]!;
      if (prev[j]! < best) {
        best = prev[j]!;
        len = prevLen[j]!;
      }
      if (cur[j - 1]! < best) {
        best = cur[j - 1]!;
        len = curLen[j - 1]!;
      }
      cur[j] = best + d;
      curLen[j] = len + 1;
    }
    prev = cur;
    prevLen = curLen;
  }
  return prev[m]! / prevLen[m]!;
}

/** Mean distance from each point of `a` to the nearest of `b`, both ways: how alike two drawings are, whatever their order or direction. */
function chamfer(a: readonly Point[], b: readonly Point[]): number {
  const one = (p: readonly Point[], q: readonly Point[]) => {
    let sum = 0;
    for (const x of p) {
      let near = Infinity;
      for (const y of q) {
        const d = (x.x - y.x) ** 2 + (x.y - y.y) ** 2;
        if (d < near) near = d;
      }
      sum += Math.sqrt(near);
    }
    return sum / p.length;
  };
  return (one(a, b) + one(b, a)) / 2;
}

/** Points along every stroke about `step` apart, for chamfer. */
function spread(strokes: readonly Point[][], step: number): Point[] {
  const out: Point[] = [];
  for (const s of strokes) out.push(...resample(s, Math.max(2, Math.round(pathLength(s) / step) + 1)));
  return out;
}

interface Fit {
  size: number;
  shift: number;
  cost: number;
}

/**
 * Slides the drawing sideways and scales it about the baseline (so a letter
 * keeps its place on the thirds) between MIN_SIZE and MAX_SIZE, to lie best on
 * the model. A drawn point p fits to (p.x / size - shift, p.y / size).
 */
function fit(drawn: readonly Point[][], model: readonly Point[][]): Fit {
  const d = spread(drawn, 0.06);
  const m = spread(model, 0.06);
  const centre = (pts: Point[]) => (Math.min(...pts.map((p) => p.x)) + Math.max(...pts.map((p) => p.x))) / 2;
  const mc = centre(m);
  const dc = centre(d);
  const cost = (size: number, shift: number) => chamfer(
    d.map((p) => ({ x: p.x / size - shift, y: p.y / size })),
    m,
  );
  let best: Fit = { size: 1, shift: dc - mc, cost: Infinity };
  const consider = (size: number, shift: number) => {
    const s = Math.min(MAX_SIZE, Math.max(MIN_SIZE, size));
    const c = cost(s, shift);
    if (c < best.cost) best = { size: s, shift, cost: c };
  };
  // Coarse, from the centres lined up, then finer around the best: a few dozen tries rather than a full grid.
  for (let size = MIN_SIZE; size <= MAX_SIZE + 1e-9; size += 0.11) {
    for (let k = -3; k <= 3; k++) consider(size, dc / size - mc + k * 0.1);
  }
  const coarse = best;
  for (const ds of [-0.05, 0, 0.05]) for (const dx of [-0.05, 0, 0.05]) consider(coarse.size + ds, coarse.shift + dx);
  return best;
}

function apply(f: Fit, strokes: readonly Point[][]): Point[][] {
  return strokes.map((s) => s.map((p) => ({ x: p.x / f.size - f.shift, y: p.y / f.size })));
}

function permutations(n: number): number[][] {
  if (n === 0) return [[]];
  const out: number[][] = [];
  for (const rest of permutations(n - 1)) {
    for (let i = 0; i <= rest.length; i++) out.push([...rest.slice(0, i), n - 1, ...rest.slice(i)]);
  }
  return out;
}

/** How alike drawn stroke `d` is to model stroke `m`, drawn either way. */
function pairCost(d: Point[], m: ModelStroke): number {
  if (m.dot) return distance(centroid(d), m.points[0]!);
  const a = resample(d, N);
  const b = resample(m.points, N);
  return Math.min(dtw(a, b), dtw([...a].reverse(), b));
}

function centroid(points: readonly Point[]): Point {
  const sum = points.reduce((s, p) => ({ x: s.x + p.x, y: s.y + p.y }), { x: 0, y: 0 });
  return { x: sum.x / points.length, y: sum.y / points.length };
}

/**
 * Which drawn stroke each model stroke is: `pairs[i]` is the drawn stroke for
 * model stroke i. Every order is tried up to five strokes, a short word such
 * as "it" included; past that there are too many orders, so each stroke in
 * turn takes its best match.
 */
function pairUp(drawn: Point[][], model: ModelStroke[]): number[] {
  const cost = model.map((m) => drawn.map((d) => pairCost(d, m)));
  if (model.length <= 5) {
    const total = (order: number[]) => order.reduce((s, d, i) => s + cost[i]![d]!, 0);
    // Starting from the order drawn, a tie keeps it: equal strokes never count as out of order.
    let best: number[] = model.map((_, i) => i);
    let bestCost = total(best);
    for (const order of permutations(model.length)) {
      const c = total(order);
      if (c < bestCost - 1e-9) {
        bestCost = c;
        best = order;
      }
    }
    return best;
  }
  const used = new Set<number>();
  return model.map((_, i) => {
    let pick = -1;
    for (let d = 0; d < drawn.length; d++) if (!used.has(d) && (pick < 0 || cost[i]![d]! < cost[i]![pick]!)) pick = d;
    used.add(pick);
    return pick;
  });
}

/** The first problem with one stroke, or null when it is formed right. */
function strokeProblem(d: Point[], m: ModelStroke, index: number, tol: Tolerances): Problem | null {
  if (m.dot) return distance(centroid(d), m.points[0]!) <= tol.dot ? null : { kind: 'start', stroke: index };
  const a = resample(d, N);
  const b = resample(m.points, N);
  const forward = dtw(a, b);
  const reversed = dtw([...a].reverse(), b);
  const wrongWay = reversed < forward * REVERSED_BETTER;
  if (distance(a[0]!, b[0]!) > tol.start) return { kind: wrongWay ? 'direction' : 'start', stroke: index };
  // Started in the right place but went round the other way, as an o drawn clockwise.
  if (wrongWay) return { kind: 'direction', stroke: index };
  if (forward > tol.shape) return { kind: 'shape', stroke: index };
  if (distance(a[N - 1]!, b[N - 1]!) > tol.end) return { kind: 'end', stroke: index };
  return null;
}

/**
 * The tall parts reach into the top third, tails into the bottom third, and a
 * part that stays in the body third does not stray far out of it. Judged on
 * the drawing as drawn, since the fit's scaling would hide a short stem.
 */
function thirdsProblem(d: Point[], m: ModelStroke, index: number): Problem | null {
  if (m.dot) return null;
  const top = Math.max(...m.points.map((p) => p.y));
  const bottom = Math.min(...m.points.map((p) => p.y));
  const drawnTop = Math.max(...d.map((p) => p.y));
  const drawnBottom = Math.min(...d.map((p) => p.y));
  if (top >= 1.6 && drawnTop < 1.45) return { kind: 'thirds', stroke: index, detail: 'tall' };
  if (bottom <= -0.6 && drawnBottom > -0.45) return { kind: 'thirds', stroke: index, detail: 'tail' };
  if (top <= 1.2 && bottom >= -0.2 && (drawnTop > 1.5 || drawnBottom < -0.5)) return { kind: 'thirds', stroke: index, detail: 'body' };
  return null;
}

/** How alike the drawing is to the letter, order and direction aside: used to name a look-alike. */
function likeness(letter: Traceable, touches: readonly Point[][]): number {
  const model = modelStrokes(letter);
  const drawn = joinTouches(touches, rejoinWithin(model));
  if (drawn.length === 0) return Infinity;
  return fit(drawn, model.map((m) => m.points)).cost;
}

/**
 * Judges `touches` (each touch's points in the order drawn, body units) as
 * the letter `letter`. Checks run in this order, and the first problem found
 * is the one named: the number of strokes; then each stroke in the letter's
 * order: its start, its direction, its shape and its end; then the order the
 * strokes were drawn in; then the thirds. The formation must be right to pass.
 * `alikes` are the letters to name on a miss when the drawing looks more like
 * one of them (see `alikesFor`).
 */
export function recognise(letter: Traceable, touches: readonly Point[][], pathWidth: PathWidth, alikes: readonly Traceable[] = []): Judgement {
  const model = modelStrokes(letter);
  const drawn = joinTouches(touches, rejoinWithin(model));
  const tol = tolerances(pathWidth);
  const result = (problem: Problem | null): Judgement => ({
    ok: problem === null,
    problem,
    looksLike: problem ? looksLike(letter, touches, alikes) : null,
    strokes: model.length,
  });
  if (drawn.length !== model.length) return result({ kind: 'count', stroke: 0, detail: drawn.length < model.length ? 'few' : 'many' });
  const f = fit(drawn, model.map((m) => m.points));
  const fitted = apply(f, drawn);
  const pairs = pairUp(fitted, model);
  for (let i = 0; i < model.length; i++) {
    const p = strokeProblem(fitted[pairs[i]!]!, model[i]!, i, tol);
    if (p) return result(p);
  }
  const outOfOrder = pairs.findIndex((d, i) => d !== i);
  if (outOfOrder >= 0) return result({ kind: 'order', stroke: outOfOrder });
  for (let i = 0; i < model.length; i++) {
    const p = thirdsProblem(drawn[i]!, model[i]!, i);
    if (p) return result(p);
  }
  return result(null);
}

function looksLike(letter: Traceable, touches: readonly Point[][], alikes: readonly Traceable[]): string | null {
  if (alikes.length === 0) return null;
  const own = likeness(letter, touches);
  let best: { name: string; cost: number } | null = null;
  for (const other of alikes) {
    const cost = likeness(other, touches);
    if (cost < own * LOOKS_LIKE_BETTER && cost <= BASE.shape && (!best || cost < best.cost)) best = { name: other.char, cost };
  }
  return best?.name ?? null;
}

/** The characters to try naming when `char` is missed: its look-alikes and its mirror letter. */
export function alikeChars(char: string): string[] {
  const out = [...(LOOK_ALIKES[char] ?? [])];
  const mirror = MIRRORS[char];
  if (mirror && !out.includes(mirror)) out.push(mirror);
  return out;
}

/**
 * A short tip for the child after a miss, said and shown. It names the thirds
 * by place (top line, bottom line), not colour, as the lines can be drawn in
 * grey or plain; the start dot and end ring keep their colours either way.
 * The next touch starts the whole letter again from stroke 1's green dot, so
 * each tip but the one that already says so ends by sending the child there.
 */
export function freeTip(j: Judgement, letter: Traceable): string {
  if (j.ok || !j.problem) return '';
  const what = problemTip(j, letter);
  return what === START_HERE ? what : `${what} ${START_AGAIN}`;
}

const START_HERE = 'Start at the green dot.';
const START_AGAIN = 'Start again at the green dot.';

function problemTip(j: Judgement, letter: Traceable): string {
  if (j.looksLike) return `That looks like ${j.looksLike}.`;
  const p = j.problem!;
  const many = j.strokes > 1;
  switch (p.kind) {
    case 'count':
      if (p.detail === 'many') return many ? `${letter.name} has ${j.strokes} strokes.` : 'Do it in one stroke, without lifting.';
      return `Draw all ${j.strokes} strokes.`;
    case 'start':
      // The green dot is on stroke 1; a later stroke's start is shown by its arrows, a dot by the model.
      if (p.stroke === 0) return START_HERE;
      return modelStrokes(letter)[p.stroke]?.dot ? 'Put the dot where the model shows it.' : `Start stroke ${p.stroke + 1} where its arrows begin.`;
    case 'direction':
      return 'Go the other way. Follow the arrows.';
    case 'shape':
      return 'Watch the shape, then try again.';
    case 'end':
      return `Keep going to the red ring.`;
    case 'order':
      return `Do stroke ${p.stroke + 1} ${p.stroke === 0 ? 'first' : 'next'}.`;
    case 'thirds':
      if (p.detail === 'tall') return 'Reach up to the top line.';
      if (p.detail === 'tail') return 'Take the tail down to the bottom line.';
      return 'Keep it in the middle space.';
  }
}

/** The first problem in a few words, for the OT's report. */
export function problemLabel(p: Problem, looks: string | null, strokes: number): string {
  if (looks) return `looked like ${looks}`;
  const on = strokes > 1 ? `, stroke ${p.stroke + 1}` : '';
  switch (p.kind) {
    case 'count':
      return p.detail === 'many' ? 'too many strokes' : 'strokes missing';
    case 'start':
      return `started in the wrong place${on}`;
    case 'direction':
      return `went the wrong way${on}`;
    case 'shape':
      return `shape not right${on}`;
    case 'end':
      return `stopped short${on}`;
    case 'order':
      return 'strokes in the wrong order';
    case 'thirds':
      return p.detail === 'tall' ? `tall part too short${on}` : p.detail === 'tail' ? `tail too short${on}` : `too big for the middle${on}`;
  }
}
