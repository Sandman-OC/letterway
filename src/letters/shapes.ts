import type { Point, Segment, StrokeDef } from '../engine/geometry.ts';
import { upright } from './path.ts';
import { findLetter, type CharacterDef, type LetterVariant, type Traceable } from './victorian.ts';
import { findWord, WORD_PREFIX } from './words.ts';

// Pre-writing shapes, traced before letters. They follow the directions the
// Victorian letters are built on (docs/victoria-letters.md): lines go top to
// bottom and left to right, and round shapes go anticlockwise from the top
// right, as c, a, d and o do. Closed shapes start at their top. Body units, y
// up, upright (no slope); shapes sit between y -0.3 and 1.7, inside the
// letters' descender to ascender box.

const shape = (id: string, name: string, ...strokes: StrokeDef[]): CharacterDef<'shape'> => ({
  char: `shape-${id}`,
  name,
  kind: 'shape',
  strokes,
});

/** A curve sampled into short lines, with key points at `keyCount` even places along it. */
function curve(f: (t: number) => Point, steps: number, keyCount: number): StrokeDef {
  const segments: Segment[] = [];
  for (let i = 1; i <= steps; i++) segments.push({ kind: 'line', to: f(i / steps) });
  const keys = Array.from({ length: keyCount }, (_, k) => Math.round(((k + 1) * steps) / (keyCount + 1)) - 1);
  return { start: f(0), segments, keys };
}

/** Anticlockwise round a centre, from angle `from` (radians from 3 o'clock) through `turn` radians. */
function round(cx: number, cy: number, r: (t: number) => number, from: number, turn: number, steps: number, keyCount: number): StrokeDef {
  return curve((t) => ({ x: cx + r(t) * Math.cos(from + turn * t), y: cy + r(t) * Math.sin(from + turn * t) }), steps, keyCount);
}

const ONE_O_CLOCK = Math.PI / 3;

const down = upright('M 0 1.7 L 0 -0.3');
const across = upright('M -0.9 0.7 L 0.9 0.7');
const slantRight = upright('M -0.7 1.7 L 0.7 -0.3');
const slantLeft = upright('M 0.7 1.7 L -0.7 -0.3');

/** Four humps 0.6 wide from x = -1.2, each a cubic from `y0` through `y1` and back. */
function humps(y0: number, y1: number): StrokeDef {
  let path = `M -1.2 ${y0}`;
  for (let i = 0; i < 4; i++) {
    const x = -1.2 + 0.6 * i;
    path += ` C ${x.toFixed(2)} ${y1} ${(x + 0.6).toFixed(2)} ${y1} ${(x + 0.6).toFixed(2)} ${y0}`;
  }
  return upright(path);
}

function waves(): StrokeDef {
  let path = 'M -1.2 0.7';
  for (let i = 0; i < 4; i++) {
    const x = -1.2 + 0.6 * i;
    const y = i % 2 === 0 ? 1.5 : -0.1;
    path += ` C ${(x + 0.2).toFixed(2)} ${y} ${(x + 0.4).toFixed(2)} ${y} ${(x + 0.6).toFixed(2)} 0.7`;
  }
  return upright(path);
}

export const SHAPES: readonly CharacterDef<'shape'>[] = [
  shape('down', 'line down', down),
  shape('across', 'line across', across),
  shape('circle', 'circle', round(0, 0.7, () => 0.85, ONE_O_CLOCK, 2 * Math.PI, 72, 3)),
  shape('cross', 'cross', down, across),
  shape('slant-right', 'slant down to the right', slantRight),
  shape('slant-left', 'slant down to the left', slantLeft),
  shape('square', 'square', upright('M -0.8 1.5 L -0.8 -0.1 L 0.8 -0.1 L 0.8 1.5 L -0.8 1.5')),
  shape('x', 'cross on a slant', slantRight, slantLeft),
  shape('triangle', 'triangle', upright('M 0 1.6 L -0.9 -0.1 L 0.9 -0.1 L 0 1.6')),
  shape('zigzag', 'zigzag', upright('M -1.2 1.3 L -0.6 0.1 L 0 1.3 L 0.6 0.1 L 1.2 1.3')),
  shape('waves', 'waves', waves()),
  // Up-and-over arches, as n and m are built.
  shape('bridges', 'bridges', humps(0, 1.1)),
  // Down-and-round cups, as u and y are built.
  shape('cups', 'cups', humps(1.2, 0.1)),
  // Loops rolling to the right along the baseline: a prolate cycloid, three turns.
  shape(
    'loops',
    'loops',
    curve(
      (t) => {
        const a = t * 3 * 2 * Math.PI;
        return { x: -1.3 + 0.13 * a - 0.45 * Math.sin(a), y: 0.55 - 0.55 * Math.cos(a) };
      },
      150,
      5,
    ),
  ),
  shape('spiral', 'spiral', round(0, 0.7, (t) => 0.12 + 0.78 * t, ONE_O_CLOCK, 4 * Math.PI, 120, 4)),
];

/** A letter, numeral, shape or word by its id, in the chosen form and hand where it has them. */
export function findCharacter(char: string, variant?: LetterVariant): Traceable | undefined {
  if (char.startsWith(WORD_PREFIX)) return findWord(char.slice(WORD_PREFIX.length), variant);
  return SHAPES.find((s) => s.char === char) ?? findLetter(char, variant);
}
