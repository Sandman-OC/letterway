import type { StrokeDef } from '../engine/geometry.ts';

export interface CharacterDef {
  char: string;
  /** Spoken and shown name. */
  name: string;
  strokes: StrokeDef[];
}

// Victorian Modern Cursive, unjoined (Foundation) form. Coordinates were
// measured from the Department of Education's charts in "The Teaching of
// Handwriting" (see docs/victoria-letters.md), enlarged so one body height is
// about 400 pixels, then expressed in body units with the slope left in.

const a: CharacterDef = {
  char: 'a',
  name: 'a',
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

export const VICTORIAN_LETTERS: readonly CharacterDef[] = [a, b, t];

export function findLetter(char: string): CharacterDef | undefined {
  return VICTORIAN_LETTERS.find((l) => l.char === char);
}
