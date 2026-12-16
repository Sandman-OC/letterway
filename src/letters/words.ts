import { sampleStroke, type Point, type Segment, type StrokeDef } from '../engine/geometry.ts';
import { findLetter, type CharacterDef, type LetterVariant } from './victorian.ts';

/** A word's id among traceable characters: `word:` and the word as the OT typed it. */
export const WORD_PREFIX = 'word:';

/** Longer words shrink on screen until their letters are too small to trace. */
export const WORD_MAX_LETTERS = 12;

/**
 * Closest the ink of two neighbouring letters comes, in body units. Chosen so
 * the letters read as one word while their medium-width path bands (0.15 each
 * side) only meet, never overlap.
 */
export const LETTER_GAP = 0.3;

/** Height of one slice of the letter profiles compared when spacing letters. */
const BAND = 0.1;

export interface WordDef extends CharacterDef<'word'> {
  /** The letter each stroke belongs to, so the trail shows that letter's picture. */
  strokeLetters: string[];
}

export const wordId = (text: string) => `${WORD_PREFIX}${text}`;

/** The characters of `text` that have no Victorian letter or numeral, in order of first use. */
export function unknownLetters(text: string): string[] {
  return [...new Set([...text].filter((c) => !findLetter(c)))];
}

function shift(p: Point, dx: number): Point {
  return { x: p.x + dx, y: p.y };
}

function shiftStroke(s: StrokeDef, dx: number): StrokeDef {
  const segments = s.segments.map((seg): Segment => {
    switch (seg.kind) {
      case 'line':
        return { kind: 'line', to: shift(seg.to, dx) };
      case 'quad':
        return { kind: 'quad', c: shift(seg.c, dx), to: shift(seg.to, dx) };
      case 'cubic':
        return { kind: 'cubic', c1: shift(seg.c1, dx), c2: shift(seg.c2, dx), to: shift(seg.to, dx) };
    }
  });
  return { ...s, start: shift(s.start, dx), segments };
}

/** For each height band the letter's ink crosses, the leftmost and rightmost x there. */
function profile(strokes: StrokeDef[]): Map<number, { min: number; max: number }> {
  const out = new Map<number, { min: number; max: number }>();
  for (const s of strokes) {
    for (const p of sampleStroke(s).points) {
      const band = Math.floor(p.y / BAND);
      const at = out.get(band);
      if (!at) out.set(band, { min: p.x, max: p.x });
      else {
        at.min = Math.min(at.min, p.x);
        at.max = Math.max(at.max, p.x);
      }
    }
  }
  return out;
}

/**
 * How far right to move a letter so that, at every height, its ink stays
 * LETTER_GAP clear of the ink already placed. Bands next to each other are
 * compared too, so a slanting exit does not run into the next letter's
 * shoulder just above or below it. Letters whose ink shares no height (a
 * capital's bar over a short letter cannot) fall back to their outlines.
 */
function placement(placed: Map<number, { min: number; max: number }>, next: Map<number, { min: number; max: number }>): number {
  let dx = -Infinity;
  for (const [band, here] of next) {
    for (const near of [band - 1, band, band + 1]) {
      const there = placed.get(near);
      if (there) dx = Math.max(dx, there.max - here.min + LETTER_GAP);
    }
  }
  if (dx > -Infinity) return dx;
  const placedMax = Math.max(...[...placed.values()].map((b) => b.max));
  const nextMin = Math.min(...[...next.values()].map((b) => b.min));
  return placedMax - nextMin + LETTER_GAP;
}

const cache = new Map<string, WordDef>();

/**
 * `text` as one traceable: each letter's own Victorian strokes, in the order
 * they are written, set side by side with even spacing. Words are traced in
 * the unjoined form, whatever the letter form setting, because the joins
 * between two letters are not built yet; the hand is followed. Returns
 * undefined for an empty word or one with characters the style lacks.
 */
export function findWord(text: string, variant?: LetterVariant): WordDef | undefined {
  const hand = variant?.hand ?? 'right';
  const key = `${hand}:${text}`;
  const hit = cache.get(key);
  if (hit) return hit;
  if (text.length === 0 || [...text].length > WORD_MAX_LETTERS || unknownLetters(text).length > 0) return undefined;
  const strokes: StrokeDef[] = [];
  const strokeLetters: string[] = [];
  const placed = new Map<number, { min: number; max: number }>();
  for (const c of text) {
    const letter = findLetter(c, { form: 'unjoined', hand })!;
    const own = profile(letter.strokes);
    const dx = placed.size === 0 ? -Math.min(...[...own.values()].map((b) => b.min)) : placement(placed, own);
    for (const s of letter.strokes) {
      strokes.push(shiftStroke(s, dx));
      strokeLetters.push(c);
    }
    for (const [band, b] of own) {
      const at = placed.get(band);
      const moved = { min: b.min + dx, max: b.max + dx };
      placed.set(band, at ? { min: Math.min(at.min, moved.min), max: Math.max(at.max, moved.max) } : moved);
    }
  }
  const word: WordDef = { char: wordId(text), name: text, kind: 'word', strokes, strokeLetters };
  cache.set(key, word);
  return word;
}
