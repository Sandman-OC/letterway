import type { StrokeDef } from '../engine/geometry.ts';
import { dot, stroke } from './path.ts';

export type CharacterKind = 'lower' | 'capital' | 'numeral';
/** Unjoined is the Foundation form; joined adds the entry each lower-case letter is joined by. */
export type LetterForm = 'unjoined' | 'joined';
export type Hand = 'right' | 'left';

export interface LetterVariant {
  form: LetterForm;
  hand: Hand;
}

export interface CharacterDef<K extends CharacterKind | 'shape' | 'word' = CharacterKind> {
  char: string;
  /** Spoken and shown name. */
  name: string;
  kind: K;
  strokes: StrokeDef[];
}

/**
 * Anything a child can trace: a Victorian character, a pre-writing shape
 * (letters/shapes.ts) or a word (letters/words.ts).
 */
export type Traceable = CharacterDef<CharacterKind | 'shape' | 'word'>;

export const RIGHT_UNJOINED: LetterVariant = { form: 'unjoined', hand: 'right' };

// Victorian Modern Cursive, from the Department of Education's charts in "The
// Teaching of Handwriting" (see docs/victoria-letters.md). Body units, y up:
// baseline 0, body top 1, ascender top 2, descender bottom -1. Capitals and
// numerals are CAP units tall.
//
// a, b and t were measured on the enlarged charts with the slope left in. The
// rest are written upright with `stroke` (which shears in the slope), each
// shaped against the same charts.

/** Capital and numeral height: a little under the ascender, as on the charts. */
export const CAP = 1.8;

const lower = (char: string, ...strokes: StrokeDef[]): CharacterDef => ({ char, name: char, kind: 'lower', strokes });
const capital = (char: string, ...strokes: StrokeDef[]): CharacterDef => ({
  char,
  name: `capital ${char}`,
  kind: 'capital',
  strokes,
});
const numeral = (char: string, ...strokes: StrokeDef[]): CharacterDef => ({ char, name: char, kind: 'numeral', strokes });

// ---- lower case ----

const a: CharacterDef = {
  char: 'a',
  name: 'a',
  kind: 'lower',
  strokes: [
    {
      // 1 o'clock, just under the body top on the right.
      start: { x: 0.71, y: 0.93 },
      segments: [
        // Anticlockwise over the top to the left shoulder.
        { kind: 'cubic', c1: { x: 0.6, y: 1.0 }, c2: { x: 0.35, y: 1.02 }, to: { x: 0.2, y: 0.88 } },
        // Down the left side.
        { kind: 'cubic', c1: { x: 0.02, y: 0.7 }, c2: { x: -0.1, y: 0.3 }, to: { x: -0.06, y: 0.12 } },
        // Round the bottom.
        { kind: 'cubic', c1: { x: -0.03, y: -0.02 }, c2: { x: 0.1, y: 0.0 }, to: { x: 0.18, y: 0.08 } },
        // Back up to the body top.
        { kind: 'line', to: { x: 0.66, y: 0.98 } },
        // Down the stem, over part of the way it came.
        { kind: 'line', to: { x: 0.52, y: 0.15 } },
        { kind: 'cubic', c1: { x: 0.5, y: 0.02 }, c2: { x: 0.6, y: -0.02 }, to: { x: 0.7, y: 0.06 } },
        // Diagonal exit.
        { kind: 'line', to: { x: 0.95, y: 0.36 } },
      ],
      keys: [0, 1, 2, 3, 4],
    },
  ],
};

const b: CharacterDef = {
  char: 'b',
  name: 'b',
  kind: 'lower',
  strokes: [
    {
      // Ascender top.
      start: { x: 0.3, y: 2.0 },
      segments: [
        // Down the ascender to the baseline.
        { kind: 'line', to: { x: 0.02, y: 0.25 } },
        // Round the bottom, as u does.
        { kind: 'cubic', c1: { x: -0.02, y: 0.05 }, c2: { x: 0.12, y: -0.03 }, to: { x: 0.24, y: 0.06 } },
        // Up to the body top; the bowl stays open.
        { kind: 'cubic', c1: { x: 0.45, y: 0.25 }, c2: { x: 0.68, y: 0.62 }, to: { x: 0.74, y: 0.97 } },
        // Horizontal exit at the body top.
        { kind: 'quad', c: { x: 0.7, y: 1.03 }, to: { x: 0.8, y: 1.0 } },
        { kind: 'line', to: { x: 1.02, y: 1.0 } },
      ],
      keys: [0, 1, 2],
    },
  ],
};

const t: CharacterDef = {
  char: 't',
  name: 't',
  kind: 'lower',
  strokes: [
    {
      // Above the body top, below the ascender top.
      start: { x: 0.2, y: 1.4 },
      segments: [
        { kind: 'line', to: { x: 0.02, y: 0.18 } },
        { kind: 'cubic', c1: { x: 0.0, y: 0.04 }, c2: { x: 0.1, y: -0.02 }, to: { x: 0.18, y: 0.05 } },
        // Diagonal exit.
        { kind: 'line', to: { x: 0.46, y: 0.44 } },
      ],
      keys: [0, 1],
    },
    {
      // Crossbar, left of the stem at the body top, drawn left to right.
      start: { x: -0.12, y: 0.98 },
      segments: [{ kind: 'line', to: { x: 0.42, y: 1.06 } }],
    },
  ],
};

// The anticlockwise bowl a, d, g and q share, from 1 o'clock round to the
// bottom of the bowl (a's measured bowl, upright).
const BOWL = 'M 0.56 0.93 C 0.44 1.0 0.19 1.02 0.06 0.88 C -0.09 0.7 -0.15 0.3 -0.08 0.12 C -0.03 -0.02 0.1 0 0.17 0.08';
// Down a stem to the baseline and out with a diagonal exit, from stem x.
const exitFrom = (x: number) => `L ${x} 0.15 C ${x} 0.02 ${x + 0.1} -0.02 ${x + 0.18} 0.05 L ${x + 0.36} 0.3`;
// The small rounded entry of m, n and r, ending at the top of the first downstroke.
const ROUNDED_ENTRY = 'M -0.14 0.7 C -0.08 0.92 0.04 1.02 0.06 0.92';
// Down from the body top, round the bottom and back up to the body top (u family).
const U_CUP = 'M 0.06 0.98 L 0.0 0.3 C -0.02 0.05 0.1 -0.02 0.22 0.0 C 0.38 0.03 0.5 0.4 0.56 0.98';
// Back up a downstroke, breaking away a third of the way up, and a clockwise arch to x.
const arch = (from: number, to: number) =>
  `L ${from + 0.07} 0.35 C ${from + 0.13} 0.85 ${to - 0.04} 1.06 ${to} 0.7`;

const c = lower('c', stroke('M 0.58 0.88 C 0.45 0.96 0.2 1.03 0.07 0.88 C -0.1 0.7 -0.15 0.3 -0.06 0.12 C 0.03 -0.03 0.25 -0.03 0.38 0.08 L 0.6 0.33'));
const d = lower('d', stroke(`${BOWL} L 0.56 2.0 L 0.5 0.98 ${exitFrom(0.5)}`, [0, 1, 2, 3]));
const e = lower('e', stroke('M 0.0 0.42 C 0.15 0.5 0.4 0.6 0.48 0.76 C 0.55 0.92 0.42 1.02 0.28 1.0 C 0.08 0.98 -0.08 0.75 -0.08 0.45 C -0.08 0.15 0.05 -0.01 0.22 0.0 C 0.3 0.0 0.36 0.04 0.4 0.08 L 0.6 0.33'));
const f = lower(
  'f',
  stroke('M 0.62 1.82 C 0.56 2.0 0.34 2.04 0.28 1.82 L 0.2 -0.95'),
  stroke('M -0.08 0.98 L 0.5 1.02'),
);
const g = lower('g', stroke(`${BOWL} L 0.5 0.98 L 0.44 -0.6 C 0.41 -0.95 0.2 -1.02 -0.05 -0.92`));
const h = lower('h', stroke(`M 0.08 2.0 L 0.0 0.0 ${arch(0, 0.5)} ${exitFrom(0.47)}`));
const i = lower('i', stroke(`M 0.06 0.98 ${exitFrom(0.02)}`), dot(0.1, 1.42));
const j = lower('j', stroke('M 0.2 0.98 L 0.12 -0.55 C 0.08 -0.95 -0.12 -1.02 -0.32 -0.9'), dot(0.25, 1.42));
const k = lower(
  'k',
  stroke('M 0.08 2.0 L 0.0 0.0 L 0.07 0.35 C 0.16 0.82 0.55 1.0 0.52 0.74 C 0.5 0.55 0.28 0.5 0.14 0.48 L 0.42 0.1 C 0.46 0.02 0.54 -0.01 0.6 0.05 L 0.78 0.3'),
);
const l = lower('l', stroke(`M 0.08 2.0 ${exitFrom(0.02)}`));
const m = lower('m', stroke(`${ROUNDED_ENTRY} L 0.02 0.0 ${arch(0.02, 0.44)} L 0.42 0.0 ${arch(0.42, 0.84)} ${exitFrom(0.8)}`));
const n = lower('n', stroke(`${ROUNDED_ENTRY} L 0.02 0.0 ${arch(0.02, 0.5)} ${exitFrom(0.46)}`));
const o = lower('o', stroke('M 0.3 1.0 C 0.1 1.0 -0.08 0.75 -0.08 0.45 C -0.08 0.12 0.08 -0.01 0.25 0.0 C 0.45 0.01 0.56 0.3 0.54 0.6 C 0.52 0.88 0.4 1.0 0.26 0.97 C 0.34 1.02 0.46 1.0 0.56 1.0 L 0.78 1.0'));
const p = lower('p', stroke(`M 0.08 0.98 L 0.0 -0.95 ${arch(0, 0.5)} ${exitFrom(0.46)}`));
const q = lower('q', stroke(`${BOWL} L 0.5 0.98 L 0.46 -0.82 C 0.45 -0.97 0.56 -1.0 0.64 -0.9 L 0.78 -0.7`));
const r = lower('r', stroke(`${ROUNDED_ENTRY} L 0.02 0.0 L 0.09 0.35 C 0.15 0.8 0.3 1.0 0.5 0.92`));
const s = lower('s', stroke('M 0.5 0.88 C 0.38 0.97 0.12 1.02 0.06 0.82 C 0.0 0.62 0.45 0.58 0.48 0.3 C 0.5 0.06 0.3 -0.02 0.15 0.0 C 0.06 0.01 0.0 0.04 -0.04 0.08'));
const u = lower('u', stroke(`${U_CUP} ${exitFrom(0.5)}`, [0, 1, 2, 3]));
const v = lower('v', stroke(`${U_CUP} Q 0.55 1.03 0.62 1.0 L 0.8 1.0`));
const w = lower('w', stroke('M 0.06 0.98 L 0.0 0.3 C -0.02 0.05 0.08 -0.02 0.18 0.0 C 0.3 0.02 0.38 0.4 0.4 0.8 C 0.42 0.4 0.5 0.0 0.6 0.0 C 0.72 0.02 0.82 0.4 0.84 0.96 Q 0.83 1.03 0.9 1.0 L 1.08 1.0'));
const x = lower(
  'x',
  stroke('M -0.12 0.55 C -0.06 0.9 0.15 1.02 0.28 0.95 C 0.42 0.88 0.4 0.5 0.3 0.25 C 0.2 0.02 0.0 -0.02 -0.12 0.06'),
  stroke('M 0.62 0.9 C 0.55 1.0 0.38 1.0 0.32 0.8 C 0.28 0.55 0.3 0.25 0.38 0.1 C 0.45 -0.02 0.58 -0.01 0.64 0.06 L 0.8 0.3'),
);
const y = lower('y', stroke(`${U_CUP} L 0.48 -0.55 C 0.44 -0.95 0.22 -1.02 0.0 -0.9`));
const z = lower('z', stroke('M -0.1 0.5 C -0.05 0.85 0.15 1.0 0.3 1.0 L 0.6 1.0 L 0.05 0.0 C 0.3 0.05 0.55 -0.05 0.56 -0.4 C 0.56 -0.85 0.3 -1.0 0.05 -0.92'));

// ---- capitals ----

const H = CAP;
const MID = 0.92;
const stem = (xx = 0) => stroke(`M ${xx} ${H} L ${xx} 0`);
const bar = (from: number, to: number, yy: number) => stroke(`M ${from} ${yy} L ${to} ${yy}`);
const O_PATH = `M 0.6 ${H} C 0.1 ${H} -0.05 1.25 -0.05 0.9 C -0.05 0.4 0.2 0.0 0.5 0.0 C 0.85 0.0 1.02 0.45 1.02 0.9 C 1.02 1.4 0.85 ${H} 0.6 ${H}`;

const A = capital('A', stroke(`M 0.5 ${H} L 0 0`), stroke(`M 0.5 ${H} L 1.0 0`), bar(0.2, 0.8, 0.65));
const B = capital('B', stem(), stroke(`M 0 ${H} C 0.85 1.85 0.85 0.95 0.05 0.92 C 0.95 0.92 0.95 -0.05 0 0`));
const C = capital('C', stroke(`M 0.95 1.45 C 0.8 1.85 0.2 1.9 0.05 1.2 C -0.05 0.6 0.2 0 0.55 0 C 0.75 0 0.9 0.15 0.98 0.3`));
const D = capital('D', stem(), stroke(`M 0 ${H} C 1.3 ${H} 1.3 0 0 0`));
const E = capital('E', stem(), bar(0, 0.8, H), bar(0, 0.65, MID), bar(0, 0.8, 0));
const F = capital('F', stem(), bar(0, 0.8, H), bar(0, 0.65, MID));
const G = capital('G', stroke(`M 0.95 1.5 C 0.8 1.85 0.2 1.9 0.05 1.2 C -0.05 0.6 0.2 0 0.55 0 C 0.8 0 0.92 0.3 0.92 0.75 L 0.94 0`));
const H_ = capital('H', stem(), stem(0.9), bar(0, 0.9, MID));
const I = capital('I', stem());
const J = capital('J', stroke(`M 0.6 ${H} L 0.6 0.4 C 0.6 0.05 0.4 -0.02 0.25 0 C 0.12 0.01 0.02 0.08 -0.05 0.18`));
const K = capital('K', stem(), stroke(`M 0.85 ${H} L 0.02 0.8 L 0.9 0`));
const L = capital('L', stroke(`M 0 ${H} L 0 0 L 0.8 0`));
const M = capital('M', stem(), stroke(`M 0 ${H} L 0.55 0.3 L 1.1 ${H} L 1.1 0`));
const N = capital('N', stem(), stroke(`M 0 ${H} L 0.95 0`), stem(0.95));
const O = capital('O', stroke(O_PATH));
const P = capital('P', stem(), stroke(`M 0 ${H} C 1.05 1.85 1.05 0.85 0 0.88`));
const Q = capital('Q', stroke(O_PATH), stroke('M 0.55 0.4 L 1.0 -0.1'));
const R = capital('R', stem(), stroke(`M 0 ${H} C 1.0 1.85 1.0 0.9 0.05 0.9 L 0.95 0`));
const S = capital('S', stroke('M 0.85 1.5 C 0.7 1.85 0.15 1.9 0.1 1.4 C 0.05 0.95 0.9 1.0 0.9 0.45 C 0.9 0 0.4 -0.05 0.05 0.15'));
const T = capital('T', stem(0.45), bar(0, 0.9, H));
const U = capital('U', stroke(`M 0 ${H} L 0 0.5 C 0 0.1 0.2 0 0.45 0 C 0.75 0 0.9 0.25 0.9 0.6 L 0.9 ${H} L 0.92 0`));
const V = capital('V', stroke(`M 0 ${H} L 0.5 0 L 1.0 ${H}`));
const W = capital('W', stroke(`M 0 ${H} L 0.3 0 L 0.6 1.6 L 0.9 0 L 1.2 ${H}`));
const X = capital('X', stroke(`M 0 ${H} L 0.9 0`), stroke(`M 0.9 ${H} L 0 0`));
const Y = capital('Y', stroke(`M 0 ${H} L 0.45 0.9 L 0.9 ${H}`), stroke('M 0.45 0.9 L 0.45 0'));
const Z = capital('Z', stroke(`M 0 ${H} L 0.9 ${H} L 0 0 L 0.95 0`));

// ---- numerals ----

const n0 = numeral('0', stroke(`M 0.42 ${H} C 0.1 ${H} -0.05 1.3 -0.05 0.9 C -0.05 0.4 0.12 0 0.35 0 C 0.6 0 0.75 0.45 0.75 0.9 C 0.75 1.4 0.62 ${H} 0.42 ${H}`));
const n1 = numeral('1', stroke(`M 0.2 ${H} L 0.2 0`));
const n2 = numeral('2', stroke(`M 0 1.4 C 0.05 1.75 0.3 1.82 0.42 ${H} C 0.65 1.76 0.75 1.5 0.6 1.15 L 0 0 L 0.75 0`));
const n3 = numeral('3', stroke('M 0 1.45 C 0.1 1.8 0.6 1.85 0.65 1.45 C 0.68 1.1 0.4 0.95 0.25 0.95 C 0.55 0.95 0.75 0.75 0.72 0.45 C 0.68 0.05 0.2 -0.05 -0.02 0.15'));
const n4 = numeral('4', stroke(`M 0.5 ${H} L -0.05 0.55 L 0.75 0.55`), stroke('M 0.55 1.65 L 0.55 0'));
const n5 = numeral('5', stroke(`M 0.1 ${H} L 0.05 1.0 C 0.3 1.15 0.75 1.1 0.75 0.55 C 0.75 0.05 0.3 -0.05 0 0.15`), bar(0.1, 0.75, H));
const n6 = numeral('6', stroke(`M 0.7 ${H} C 0.3 1.6 0 1.1 0 0.5 C 0 0.1 0.2 0 0.38 0 C 0.6 0 0.72 0.25 0.72 0.5 C 0.72 0.8 0.55 0.95 0.38 0.95 C 0.2 0.95 0.08 0.8 0.03 0.6`));
const n7 = numeral('7', stroke(`M 0 ${H} L 0.8 ${H} L 0.2 0`));
const n8 = numeral('8', stroke('M 0.62 1.6 C 0.5 1.82 0.12 1.85 0.08 1.5 C 0.05 1.15 0.6 1.0 0.66 0.55 C 0.7 0.1 0.4 -0.02 0.3 0 C 0.05 0 0 0.3 0.02 0.5 C 0.08 0.9 0.6 1.15 0.62 1.6'));
const n9 = numeral('9', stroke('M 0.62 1.6 C 0.5 1.82 0.1 1.85 0.05 1.4 C 0.02 1.05 0.3 0.95 0.45 1.0 C 0.55 1.03 0.62 1.2 0.66 1.75 L 0.62 0'));

/** Every character in its unjoined, right-handed form: a to z, A to Z, 0 to 9. */
export const VICTORIAN_LETTERS: readonly CharacterDef[] = [
  a, b, c, d, e, f, g, h, i, j, k, l, m, n, o, p, q, r, s, t, u, v, w, x, y, z,
  A, B, C, D, E, F, G, H_, I, J, K, L, M, N, O, P, Q, R, S, T, U, V, W, X, Y, Z,
  n0, n1, n2, n3, n4, n5, n6, n7, n8, n9,
];

// ---- left-handed formations the guide allows ----

const left = (base: CharacterDef, ...strokes: StrokeDef[]): CharacterDef => ({ ...base, strokes });

/**
 * The guide's left-handed formations, replacing the right-handed form. The
 * guide leaves 4, 5, 6 and 8 to the teacher, so they have no entry here.
 */
const LEFT_HANDED: Readonly<Record<string, CharacterDef>> = {
  // Clockwise, with a pen lift before the horizontal exit.
  o: left(o, stroke('M 0.26 1.0 C 0.45 1.0 0.54 0.8 0.54 0.55 C 0.54 0.2 0.4 0 0.24 0 C 0.05 0 -0.08 0.25 -0.08 0.5 C -0.08 0.8 0.08 1.0 0.26 1.0'), stroke('M 0.4 1.0 L 0.78 1.0')),
  f: left(f, f.strokes[0]!, stroke('M 0.5 1.02 L -0.08 0.98')),
  t: left(t, t.strokes[0]!, { start: { x: 0.42, y: 1.06 }, segments: [{ kind: 'line', to: { x: -0.12, y: 0.98 } }] }),
  A: left(A, A.strokes[0]!, A.strokes[1]!, bar(0.8, 0.2, 0.65)),
  // E and F: the top bar right to left and on down the stem in one stroke.
  E: left(E, stroke(`M 0.8 ${H} L 0 ${H} L 0 0`), bar(0.65, 0, MID), bar(0.8, 0, 0)),
  F: left(F, stroke(`M 0.8 ${H} L 0 ${H} L 0 0`), bar(0.65, 0, MID)),
  H: left(H_, H_.strokes[0]!, H_.strokes[1]!, bar(0.9, 0, MID)),
  T: left(T, T.strokes[0]!, bar(0.9, 0, H)),
  X: left(X, X.strokes[1]!, X.strokes[0]!),
  // The guide names Y's order as different for left-handers without drawing it:
  // the right arm runs on down the stem, then the left arm.
  Y: left(Y, stroke(`M 0.9 ${H} L 0.45 0.9 L 0.45 0`), stroke(`M 0 ${H} L 0.45 0.9`)),
};

export const LEFT_HANDED_CHARS: readonly string[] = Object.keys(LEFT_HANDED);

// ---- joined forms ----

/** Where a join comes up from: the height a diagonal exit leaves the line before it. */
const ENTRY_Y = 0.05;

/**
 * A lower-case letter as it is written inside joined writing: its first
 * stroke is entered by a diagonal upstroke from the baseline to its usual
 * start, then carries on unchanged. Capitals and numerals are not joined.
 */
function withEntry(letter: CharacterDef): CharacterDef {
  const own = JOINED_OWN_FORM[letter.char];
  if (own) return { ...letter, strokes: [own, ...letter.strokes.slice(1)] };
  const [first, ...rest] = letter.strokes;
  if (!first) return letter;
  const rise = first.start.y - ENTRY_Y;
  // Upstrokes rise at about 45 degrees on body-high letters; the climb to an
  // ascender is steeper so the entry stays within a letter's width.
  const run = Math.min(0.8, Math.max(0.3, rise));
  const entered: StrokeDef = {
    start: { x: first.start.x - run, y: ENTRY_Y },
    segments: [{ kind: 'line', to: first.start }, ...first.segments],
    keys: [0, ...(first.keys ?? first.segments.map((_, i) => i)).map((k) => k + 1)],
  };
  return { ...letter, strokes: [entered, ...rest] };
}

/**
 * Letters whose joined form is not their unjoined form with an entry. On the
 * guide's joined chart, the join into s rises to the top of the s and the s
 * runs on clockwise from there, without its own hook over the top.
 */
const JOINED_OWN_FORM: Readonly<Record<string, StrokeDef>> = {
  s: stroke('M -0.45 0.05 L 0.24 0.98 C 0.1 0.82 0.04 0.7 0.18 0.6 C 0.38 0.48 0.5 0.45 0.48 0.28 C 0.5 0.06 0.3 -0.02 0.15 0 C 0.06 0.01 0 0.04 -0.04 0.08'),
};

const cache = new Map<string, CharacterDef>();

export function hasJoinedForm(char: string): boolean {
  return findLetter(char)?.kind === 'lower';
}

export function hasLeftHandedForm(char: string): boolean {
  return char in LEFT_HANDED;
}

/**
 * The character in the chosen form and hand. Characters with no joined or
 * left-handed form come back in the form they have. The same object comes back
 * for the same choice, so screens can depend on it.
 */
export function findLetter(char: string, variant: LetterVariant = RIGHT_UNJOINED): CharacterDef | undefined {
  const base = VICTORIAN_LETTERS.find((ch) => ch.char === char);
  if (!base) return undefined;
  const key = `${variant.form}-${variant.hand}-${char}`;
  const hit = cache.get(key);
  if (hit) return hit;
  let letter = variant.hand === 'left' ? (LEFT_HANDED[char] ?? base) : base;
  if (variant.form === 'joined' && letter.kind === 'lower') letter = withEntry(letter);
  cache.set(key, letter);
  return letter;
}
