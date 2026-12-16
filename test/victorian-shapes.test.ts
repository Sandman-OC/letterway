// Every character's stroke data against the Victorian facts document,
// docs/victoria-letters.md (PLAN.md, "Getting the strokes right", step 3: a
// wrong letter fails the build). Stroke counts are read from the document's
// tables; every start, direction, rotation and ending in SPECS below is typed
// from the same rows, never from the stroke data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { sampleStroke, type Point, type SampledStroke } from '../src/engine/geometry.ts';
import { parseFacts } from '../src/letters/facts.ts';
import {
  findLetter,
  LEFT_HANDED_CHARS,
  VICTORIAN_LETTERS,
  type LetterVariant,
} from '../src/letters/victorian.ts';

const FACTS = parseFacts(readFileSync(join(import.meta.dirname, '..', 'docs', 'victoria-letters.md'), 'utf8'));
const RIGHT: LetterVariant = { form: 'unjoined', hand: 'right' };
const LEFT: LetterVariant = { form: 'unjoined', hand: 'left' };
const JOINED: LetterVariant = { form: 'joined', hand: 'right' };

// ---- measuring a stroke ----

const first = (s: SampledStroke) => s.points[0]!;
const last = (s: SampledStroke) => s.points[s.points.length - 1]!;
const deg = (a: Point, b: Point) => (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
const angleGap = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);

/** Direction of the first 0.12 body units of travel. */
const firstMove = (s: SampledStroke) => deg(first(s), s.points[Math.min(12, s.points.length - 1)]!);
/** Direction of the last 0.1 body units of travel. */
const exitMove = (s: SampledStroke) => deg(s.points[Math.max(0, s.points.length - 11)]!, last(s));

/** Signed turning between two fractions of the stroke's length, in degrees; positive is anticlockwise. */
function turning(s: SampledStroke, from: number, to: number): number {
  let total = 0;
  const i0 = Math.max(1, Math.round(from * (s.points.length - 1)));
  const i1 = Math.min(s.points.length - 2, Math.round(to * (s.points.length - 1)));
  for (let i = i0; i <= i1; i++) {
    const a = s.points[i - 1]!;
    const b = s.points[i]!;
    const c = s.points[i + 1]!;
    let d = Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(b.y - a.y, b.x - a.x);
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    total += d;
  }
  return (total * 180) / Math.PI;
}

interface Box {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

function boxOf(points: Point[]): Box {
  return {
    minX: Math.min(...points.map((p) => p.x)),
    maxX: Math.max(...points.map((p) => p.x)),
    minY: Math.min(...points.map((p) => p.y)),
    maxY: Math.max(...points.map((p) => p.y)),
  };
}

// ---- the words of the document, as checks ----

/** Movement words: "down", "across to the right" and so on, as an angle with room for the slope. */
const DIRECTIONS = {
  right: 0,
  'up-right': 45,
  up: 90,
  'up-left': 135,
  left: 180,
  'down-left': -125,
  down: -95,
  'down-right': -60,
} as const;
type Direction = keyof typeof DIRECTIONS;

/**
 * Lower-case positions, in body units: baseline 0, body top 1, ascender top 2.
 * Left and right are across the letter's body (the part between baseline and body top).
 */
const LOWER_PLACES = {
  'ascender top': (p: Point) => p.y >= 1.75,
  'above the body top, below the ascender top': (p: Point) => p.y > 1.05 && p.y < 1.95,
  'body top': (p: Point) => p.y >= 0.85 && p.y <= 1.1,
  'body top, left': (p: Point, rx: number) => p.y >= 0.85 && p.y <= 1.1 && rx <= 0.35,
  'body top, right': (p: Point, rx: number) => p.y >= 0.8 && p.y <= 1.1 && rx >= 0.5,
  "1 o'clock": (p: Point, rx: number) => p.y >= 0.75 && p.y <= 1.0 && rx >= 0.5,
  "12 o'clock": (p: Point, rx: number) => p.y >= 0.9 && rx >= 0.2 && rx <= 0.7,
  "9 o'clock": (p: Point, rx: number) => p.y >= 0.3 && p.y <= 0.65 && rx <= 0.35,
  'rounded entry from the left': (p: Point, rx: number) => p.y >= 0.4 && p.y <= 0.85 && rx <= 0.15,
  'above the stem': (p: Point) => p.y >= 1.25,
} as const;
type LowerPlace = keyof typeof LOWER_PLACES;

/** Lower-case endings, as the "Ends" column names them. */
const LOWER_ENDS = {
  'diagonal exit': (s: SampledStroke) => {
    const a = exitMove(s);
    return a >= 25 && a <= 65 && last(s).y >= 0.15 && last(s).y <= 0.6;
  },
  'diagonal exit at the bottom of the descender': (s: SampledStroke) => {
    const a = exitMove(s);
    return a >= 25 && a <= 65 && last(s).y <= -0.5;
  },
  'horizontal exit at the body top': (s: SampledStroke) =>
    angleGap(exitMove(s), 0) <= 15 && Math.abs(last(s).y - 1) <= 0.1,
  // "The tail flattens as it moves and is no wider than the body of the letter."
  'tail to the left': (s: SampledStroke) => {
    const tail = s.points.filter((p) => p.y < -0.3);
    return last(s).y <= -0.6 && angleGap(exitMove(s), 180) <= 40 && boxOf(tail).maxX - last(s).x <= 0.8;
  },
  'bottom of the descender': (s: SampledStroke) => last(s).y <= -0.85,
  'bottom left': (s: SampledStroke, body: Box) => last(s).y <= 0.2 && (last(s).x - body.minX) / (body.maxX - body.minX) <= 0.3,
  'the shoulder, top right of the body': (s: SampledStroke, body: Box) =>
    last(s).y >= 0.8 && (last(s).x - body.minX) / (body.maxX - body.minX) >= 0.6,
  dot: (s: SampledStroke) => s.length <= 0.03,
  // A left-handed crossbar drawn right to left stops at the bar's left end.
  'body top, left of the stem': (s: SampledStroke, body: Box) =>
    Math.abs(last(s).y - 1) <= 0.1 && (last(s).x - body.minX) / (body.maxX - body.minX) <= 0.35,
} as const;
type LowerEnd = keyof typeof LOWER_ENDS;

/** Capital and numeral positions, across and up the character's own box. */
type Across = 'left' | 'centre' | 'right';
type Up = 'top' | 'upper' | 'middle' | 'bottom';
interface Place {
  x?: Across;
  y?: Up;
}
const ACROSS: Record<Across, (r: number) => boolean> = {
  left: (r) => r <= 0.3,
  centre: (r) => r >= 0.25 && r <= 0.75,
  right: (r) => r >= 0.7,
};
const UP: Record<Up, (r: number) => boolean> = {
  top: (r) => r >= 0.85,
  upper: (r) => r >= 0.55 && r <= 0.92,
  middle: (r) => r >= 0.25 && r <= 0.7,
  bottom: (r) => r <= 0.2,
};

type Turn = ['anticlockwise' | 'clockwise', number, number];

interface LowerStrokeSpec {
  start: LowerPlace;
  first?: Direction;
  turns?: Turn[];
  reaches?: 'ascender top' | 'descender';
  end: LowerEnd;
}

interface BoxStrokeSpec {
  start: Place;
  first?: Direction;
  turns?: Turn[];
  end: Place;
}

const ACW = (from = 0, to = 1): Turn => ['anticlockwise', from, to];
const CW = (from = 0, to = 1): Turn => ['clockwise', from, to];

// ---- the document's rows, typed ----

/** "Lower case, unjoined": Start, Movement and Ends of each stroke. */
const LOWER: Record<string, LowerStrokeSpec[]> = {
  a: [{ start: "1 o'clock", first: 'left', turns: [ACW(0, 0.5)], end: 'diagonal exit' }],
  b: [{ start: 'ascender top', first: 'down', turns: [ACW(0.5, 0.9)], end: 'horizontal exit at the body top' }],
  c: [{ start: "1 o'clock", first: 'up-left', turns: [ACW(0, 0.8)], end: 'diagonal exit' }],
  d: [{ start: "1 o'clock", first: 'left', turns: [ACW(0, 0.4)], reaches: 'ascender top', end: 'diagonal exit' }],
  e: [{ start: "9 o'clock", first: 'up-right', turns: [ACW(0.2, 0.9)], end: 'diagonal exit' }],
  f: [
    { start: 'above the body top, below the ascender top', turns: [ACW(0, 0.2)], end: 'bottom of the descender' },
    { start: 'body top, left', first: 'right', end: 'horizontal exit at the body top' },
  ],
  g: [{ start: "1 o'clock", first: 'left', turns: [ACW(0, 0.4)], reaches: 'descender', end: 'tail to the left' }],
  h: [{ start: 'ascender top', first: 'down', turns: [CW(0.5, 0.8)], end: 'diagonal exit' }],
  i: [
    { start: 'body top', first: 'down', end: 'diagonal exit' },
    { start: 'above the stem', end: 'dot' },
  ],
  j: [
    { start: 'body top', first: 'down', end: 'tail to the left' },
    { start: 'above the stem', end: 'dot' },
  ],
  k: [{ start: 'ascender top', first: 'down', turns: [CW(0.5, 0.75)], end: 'diagonal exit' }],
  l: [{ start: 'ascender top', first: 'down', end: 'diagonal exit' }],
  m: [{ start: 'rounded entry from the left', first: 'up-right', turns: [CW(0.3, 0.5), CW(0.65, 0.85)], end: 'diagonal exit' }],
  n: [{ start: 'rounded entry from the left', first: 'up-right', turns: [CW(0.4, 0.7)], end: 'diagonal exit' }],
  o: [{ start: "12 o'clock", first: 'left', turns: [ACW(0, 0.8)], end: 'horizontal exit at the body top' }],
  p: [{ start: 'body top', first: 'down', turns: [CW(0.55, 0.8)], reaches: 'descender', end: 'diagonal exit' }],
  q: [{ start: "1 o'clock", first: 'left', turns: [ACW(0, 0.4)], end: 'diagonal exit at the bottom of the descender' }],
  r: [{ start: 'rounded entry from the left', first: 'up-right', turns: [CW(0.7, 1)], end: 'the shoulder, top right of the body' }],
  s: [{ start: "1 o'clock", first: 'up-left', turns: [ACW(0, 0.3), CW(0.35, 0.8)], end: 'bottom left' }],
  t: [
    { start: 'above the body top, below the ascender top', first: 'down', end: 'diagonal exit' },
    { start: 'body top, left', first: 'right', end: 'horizontal exit at the body top' },
  ],
  u: [{ start: 'body top, left', first: 'down', turns: [ACW(0.15, 0.5)], end: 'diagonal exit' }],
  v: [{ start: 'body top, left', first: 'down', turns: [ACW(0.15, 0.6)], end: 'horizontal exit at the body top' }],
  w: [{ start: 'body top, left', first: 'down', end: 'horizontal exit at the body top' }],
  x: [
    { start: 'rounded entry from the left', first: 'up-right', turns: [CW(0, 1)], end: 'bottom left' },
    { start: 'body top, right', first: 'left', turns: [ACW(0, 0.8)], end: 'diagonal exit' },
  ],
  y: [{ start: 'body top, left', first: 'down', turns: [ACW(0.15, 0.4)], reaches: 'descender', end: 'tail to the left' }],
  z: [{ start: 'rounded entry from the left', first: 'up-right', turns: [CW(0.6, 0.95)], reaches: 'descender', end: 'tail to the left' }],
};

const TL: Place = { x: 'left', y: 'top' };
const TR: Place = { x: 'right', y: 'top' };
const TC: Place = { x: 'centre', y: 'top' };
const BL: Place = { x: 'left', y: 'bottom' };
const BR: Place = { x: 'right', y: 'bottom' };
const BC: Place = { x: 'centre', y: 'bottom' };
const ML: Place = { x: 'left', y: 'middle' };
const MR: Place = { x: 'right', y: 'middle' };
const STEM: BoxStrokeSpec = { start: TL, first: 'down', end: BL };

/** "Capitals": each stroke's "In order" entry. */
const CAPITALS: Record<string, BoxStrokeSpec[]> = {
  A: [
    { start: { y: 'top' }, first: 'down-left', end: BL },
    { start: { y: 'top' }, first: 'down-right', end: BR },
    { start: { y: 'middle' }, first: 'right', end: { y: 'middle' } },
  ],
  B: [STEM, { start: TL, first: 'right', turns: [CW(0, 0.45), CW(0.55, 1)], end: BL }],
  C: [{ start: { x: 'right', y: 'upper' }, turns: [ACW(0, 1)], end: BR }],
  D: [STEM, { start: TL, first: 'right', turns: [CW(0, 1)], end: BL }],
  E: [STEM, { start: TL, first: 'right', end: TR }, { start: ML, first: 'right', end: { y: 'middle' } }, { start: BL, first: 'right', end: BR }],
  F: [STEM, { start: TL, first: 'right', end: TR }, { start: ML, first: 'right', end: { y: 'middle' } }],
  G: [{ start: { x: 'right', y: 'upper' }, turns: [ACW(0, 0.8)], end: BR }],
  H: [STEM, { start: TR, first: 'down', end: BR }, { start: ML, first: 'right', end: MR }],
  I: [{ start: { y: 'top' }, first: 'down', end: { y: 'bottom' } }],
  J: [{ start: TR, first: 'down', turns: [CW(0.6, 1)], end: BL }],
  K: [STEM, { start: TR, first: 'down-left', end: BR }],
  L: [{ start: TL, first: 'down', end: BR }],
  M: [STEM, { start: TL, first: 'down-right', end: BR }],
  N: [STEM, { start: TL, first: 'down-right', end: BR }, { start: TR, first: 'down', end: BR }],
  O: [{ start: TC, first: 'left', turns: [ACW(0, 1)], end: TC }],
  P: [STEM, { start: TL, first: 'right', turns: [CW(0, 1)], end: ML }],
  Q: [
    { start: TC, first: 'left', turns: [ACW(0, 1)], end: TC },
    { start: { x: 'centre' }, first: 'down-right', end: BR },
  ],
  R: [STEM, { start: TL, first: 'right', turns: [CW(0, 0.6)], end: BR }],
  S: [{ start: { x: 'right', y: 'upper' }, turns: [ACW(0, 0.35), CW(0.4, 0.9)], end: BL }],
  T: [{ start: TC, first: 'down', end: BC }, { start: TL, first: 'right', end: TR }],
  U: [{ start: TL, first: 'down', turns: [ACW(0.2, 0.6)], end: BR }],
  V: [{ start: TL, first: 'down-right', end: TR }],
  W: [{ start: TL, first: 'down-right', end: TR }],
  X: [{ start: TL, first: 'down-right', end: BR }, { start: TR, first: 'down-left', end: BL }],
  Y: [{ start: TL, first: 'down-right', end: TR }, { start: { x: 'centre', y: 'middle' }, first: 'down', end: BC }],
  Z: [{ start: TL, first: 'right', end: BR }],
};

/** "Numerals": each stroke's "In order" entry. */
const NUMERALS: Record<string, BoxStrokeSpec[]> = {
  '0': [{ start: TC, first: 'left', turns: [ACW(0, 1)], end: TC }],
  '1': [{ start: { y: 'top' }, first: 'down', end: { y: 'bottom' } }],
  '2': [{ start: { x: 'left', y: 'upper' }, first: 'up-right', turns: [CW(0, 0.5)], end: BR }],
  '3': [{ start: { x: 'left', y: 'upper' }, turns: [CW(0, 0.4), CW(0.5, 1)], end: BL }],
  '4': [
    { start: { y: 'top' }, first: 'down-left', end: MR },
    { start: { y: 'top' }, first: 'down', end: { y: 'bottom' } },
  ],
  '5': [
    { start: TL, first: 'down', turns: [CW(0.3, 1)], end: BL },
    { start: TL, first: 'right', end: TR },
  ],
  '6': [{ start: TR, turns: [ACW(0, 1)], end: { x: 'left', y: 'middle' } }],
  '7': [{ start: TL, first: 'right', end: BC }],
  '8': [{ start: TR, first: 'up-left', turns: [ACW(0, 0.25), CW(0.4, 0.75)], end: TR }],
  '9': [{ start: TR, first: 'up-left', turns: [ACW(0, 0.5)], end: { y: 'bottom' } }],
};

/** "Left-handed formations the guide allows": the rows that replace the right-handed ones. */
const LEFT_HANDED: Record<string, (LowerStrokeSpec | BoxStrokeSpec)[]> = {
  o: [
    { start: "12 o'clock", first: 'right', turns: [CW(0, 1)], end: 'horizontal exit at the body top' } as LowerStrokeSpec,
    { start: 'body top', first: 'right', end: 'horizontal exit at the body top' } as LowerStrokeSpec,
  ],
  f: [LOWER.f![0]!, { start: 'body top', first: 'left', end: 'body top, left of the stem' }],
  t: [LOWER.t![0]!, { start: 'body top', first: 'left', end: 'body top, left of the stem' }],
  A: [CAPITALS.A![0]!, CAPITALS.A![1]!, { start: { y: 'middle' }, first: 'left', end: { y: 'middle' } }],
  E: [{ start: TR, first: 'left', end: BL }, { start: MR, first: 'left', end: ML }, { start: BR, first: 'left', end: BL }],
  F: [{ start: TR, first: 'left', end: BL }, { start: MR, first: 'left', end: ML }],
  H: [CAPITALS.H![0]!, CAPITALS.H![1]!, { start: MR, first: 'left', end: ML }],
  T: [CAPITALS.T![0]!, { start: TR, first: 'left', end: TL }],
  X: [{ start: TR, first: 'down-left', end: BL }, { start: TL, first: 'down-right', end: BR }],
  Y: [
    { start: TR, first: 'down-left', end: BC },
    { start: TL, first: 'down-right', end: { x: 'centre', y: 'middle' } },
  ],
};

// ---- applying them ----

function checkTurns(s: SampledStroke, turns: Turn[] | undefined, where: string) {
  for (const [dir, from, to] of turns ?? []) {
    const t = turning(s, from, to);
    assert.ok(dir === 'anticlockwise' ? t > 90 : t < -90, `${where}: goes ${dir} between ${from} and ${to} of its length, turned ${t.toFixed(0)} degrees`);
  }
}

function checkFirst(s: SampledStroke, dir: Direction | undefined, where: string) {
  if (!dir) return;
  const a = firstMove(s);
  assert.ok(angleGap(a, DIRECTIONS[dir]) <= 35, `${where}: first moves ${dir}, moved at ${a.toFixed(0)} degrees`);
}

function checkLower(char: string, strokes: SampledStroke[], specs: LowerStrokeSpec[]) {
  const body = boxOf(strokes.flatMap((s) => s.points).filter((p) => p.y >= -0.05 && p.y <= 1.05));
  const rx = (p: Point) => (p.x - body.minX) / (body.maxX - body.minX);
  specs.forEach((spec, i) => {
    const s = strokes[i]!;
    const where = `${char} stroke ${i + 1}`;
    const p = first(s);
    assert.ok(LOWER_PLACES[spec.start](p, rx(p)), `${where}: starts at ${spec.start}, started at (${p.x.toFixed(2)}, ${p.y.toFixed(2)})`);
    checkFirst(s, spec.first, where);
    checkTurns(s, spec.turns, where);
    if (spec.reaches === 'ascender top') assert.ok(Math.max(...s.points.map((q) => q.y)) >= 1.85, `${where}: reaches the ascender top`);
    if (spec.reaches === 'descender') assert.ok(Math.min(...s.points.map((q) => q.y)) <= -0.75, `${where}: goes down into the descender`);
    assert.ok(LOWER_ENDS[spec.end](s, body), `${where}: ends with ${spec.end}, ended at (${last(s).x.toFixed(2)}, ${last(s).y.toFixed(2)}) moving at ${exitMove(s).toFixed(0)} degrees`);
  });
}

/**
 * Victorian letters slope: "Measurements" gives 0.16 body units across for
 * each body unit up. Left and right are judged along the slope, so the top of
 * a sloping stem is still its top left.
 */
const upright = (p: Point): Point => ({ x: p.x - 0.16 * p.y, y: p.y });

function checkBox(char: string, strokes: SampledStroke[], specs: BoxStrokeSpec[]) {
  const box = boxOf(strokes.flatMap((s) => s.points.map(upright)));
  const at = (q: Point, place: Place) => {
    const p = upright(q);
    const rx = (p.x - box.minX) / (box.maxX - box.minX);
    const ry = (p.y - box.minY) / (box.maxY - box.minY);
    return (!place.x || ACROSS[place.x](rx)) && (!place.y || UP[place.y](ry));
  };
  const show = (p: Place) => [p.y, p.x].filter(Boolean).join(' ');
  specs.forEach((spec, i) => {
    const s = strokes[i]!;
    const where = `${char} stroke ${i + 1}`;
    assert.ok(at(first(s), spec.start), `${where}: starts ${show(spec.start)}`);
    checkFirst(s, spec.first, where);
    checkTurns(s, spec.turns, where);
    assert.ok(at(last(s), spec.end), `${where}: ends ${show(spec.end)}`);
  });
}

const sampled = (char: string, variant: LetterVariant) => {
  const letter = findLetter(char, variant);
  assert.ok(letter, `${char} exists`);
  return letter.strokes.map(sampleStroke);
};

// ---- tests ----

test('every character in the document has stroke data with the stroke count its row gives', () => {
  const chars = VICTORIAN_LETTERS.map((l) => l.char).join('');
  assert.equal(chars, 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789');
  for (const kind of ['lower', 'capital', 'numeral'] as const) {
    const rows = FACTS[kind];
    const ours = VICTORIAN_LETTERS.filter((l) => l.kind === kind);
    assert.deepEqual([...rows.keys()], ours.map((l) => l.char), `the ${kind} table and the data list the same characters`);
    for (const letter of ours) {
      assert.equal(letter.strokes.length, rows.get(letter.char)!.strokes, `${letter.char} has ${rows.get(letter.char)!.strokes} strokes`);
    }
  }
});

test('the left-handed rows and the left-handed data cover the same characters, with the same stroke counts', () => {
  assert.deepEqual([...FACTS.left.keys()].sort(), [...LEFT_HANDED_CHARS].sort());
  for (const [char, row] of FACTS.left) {
    assert.equal(findLetter(char, LEFT)!.strokes.length, row.strokes, `left-handed ${char} has ${row.strokes} strokes`);
  }
});

test('the joined table lists a to z with the stroke counts of their joined forms', () => {
  assert.deepEqual([...FACTS.joined.keys()].join(''), 'abcdefghijklmnopqrstuvwxyz');
  for (const [char, row] of FACTS.joined) {
    assert.equal(findLetter(char, JOINED)!.strokes.length, row.strokes, `joined ${char} has ${row.strokes} strokes`);
  }
});

for (const [char, specs] of Object.entries(LOWER)) {
  test(`lower-case ${char} starts, moves and ends as its row says`, () => checkLower(char, sampled(char, RIGHT), specs));
}

for (const [char, specs] of Object.entries(CAPITALS)) {
  test(`capital ${char} draws its strokes in the order and directions its row gives`, () => checkBox(char, sampled(char, RIGHT), specs));
}

for (const [char, specs] of Object.entries(NUMERALS)) {
  test(`numeral ${char} draws its strokes in the order and directions its row gives`, () => checkBox(char, sampled(char, RIGHT), specs));
}

for (const [char, specs] of Object.entries(LEFT_HANDED)) {
  test(`left-handed ${char} follows its left-handed row`, () => {
    const strokes = sampled(char, LEFT);
    if (char === char.toLowerCase() && Number.isNaN(Number(char))) checkLower(char, strokes, specs as LowerStrokeSpec[]);
    else checkBox(char, strokes, specs as BoxStrokeSpec[]);
  });
}

test('left-handed forms leave every other character as it is', () => {
  for (const letter of VICTORIAN_LETTERS) {
    if (LEFT_HANDED_CHARS.includes(letter.char)) continue;
    assert.equal(findLetter(letter.char, LEFT), letter, `${letter.char} has no left-handed row`);
  }
});

test('capitals and numerals are not joined', () => {
  for (const letter of VICTORIAN_LETTERS.filter((l) => l.kind !== 'lower')) {
    assert.equal(findLetter(letter.char, JOINED), letter, `${letter.char} has no joined form`);
  }
});

for (const char of 'abcdefghijklmnopqrstuvwxyz') {
  test(`joined ${char} rises from the baseline to its usual start and goes on as unjoined`, () => {
    const joined = sampled(char, JOINED);
    const plain = sampled(char, RIGHT);
    const entry = first(joined[0]!);
    const usual = first(plain[0]!);
    assert.ok(entry.y <= 0.15, `the entry starts on the baseline, started at y=${entry.y.toFixed(2)}`);
    assert.ok(entry.x < usual.x, 'the entry comes from the left');
    const rise = firstMove(joined[0]!);
    assert.ok(rise >= 25 && rise <= 80, `the entry rises to the right, at ${rise.toFixed(0)} degrees`);
    if (char === 's') {
      // The joined s rises to its top and runs on clockwise, with no hook over the top.
      assert.ok(Math.max(...joined[0]!.points.map((p) => p.y)) >= 0.9, 'reaches the top of the s');
      assert.ok(turning(joined[0]!, 0.6, 1) < -90, 'runs on clockwise round the bottom');
    } else {
      const passes = joined[0]!.points.some((p) => Math.hypot(p.x - usual.x, p.y - usual.y) <= 0.02);
      assert.ok(passes, 'the entry reaches the unjoined start');
    }
    const [a, b] = [last(joined[0]!), last(plain[0]!)];
    assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < 1e-9, 'ends where the unjoined letter ends');
    assert.deepEqual(joined.slice(1), plain.slice(1), 'dots and crossbars are unchanged');
  });
}
