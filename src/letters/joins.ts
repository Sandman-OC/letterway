import type { Hand } from './victorian.ts';

// How Victorian joined writing joins two lower-case letters, from the guide's
// joined charts (docs/victoria-letters.md, "Joins between letters"). A join
// depends only on how the first letter ends and how the second one starts.

/**
 * How a letter leaves for the next one: up from a diagonal exit near the
 * baseline, along the body top from a horizontal exit, or not at all (a pen
 * lift after a tail).
 */
export type ExitKind = 'diagonal' | 'horizontal' | 'lift';

/**
 * Where a join arrives: 1 o'clock or 12 o'clock and back over the top, the
 * body top and straight down, the ascender (or f's start below it), e's
 * 9 o'clock, the rounded entry of m, n, r, x and z, or the top of s.
 */
export type EntryKind = 'over' | 'down' | 'tall' | 'e' | 'rounded' | 's';

const EXITS: Record<string, ExitKind> = {
  ...Object.fromEntries([...'acdehiklmnpsux'].map((c) => [c, 'diagonal'])),
  ...Object.fromEntries([...'bfortvw'].map((c) => [c, 'horizontal'])),
  ...Object.fromEntries([...'gjqyz'].map((c) => [c, 'lift'])),
};

const ENTRIES: Record<string, EntryKind> = {
  ...Object.fromEntries([...'acdgoq'].map((c) => [c, 'over'])),
  ...Object.fromEntries([...'ijptuvwy'].map((c) => [c, 'down'])),
  ...Object.fromEntries([...'bfhkl'].map((c) => [c, 'tall'])),
  e: 'e',
  ...Object.fromEntries([...'mnrxz'].map((c) => [c, 'rounded'])),
  s: 's',
};

export interface LetterExit {
  kind: ExitKind;
  /** The stroke whose end the join leaves from. */
  stroke: number;
}

/**
 * How lower-case `char` joins on to the next letter, or undefined for a
 * character that is never joined (capitals and numerals). The join leaves
 * from the end of the last stroke, except on i, whose dot comes after the
 * stem the join leaves from. Left-handers draw the crossbars of f and t right
 * to left, so those cannot lead on: t joins from its stem and f does not join.
 */
export function exitOf(char: string, hand: Hand, strokes: number): LetterExit | undefined {
  const kind = EXITS[char];
  if (!kind) return undefined;
  if (hand === 'left' && char === 't') return { kind: 'diagonal', stroke: 0 };
  if (hand === 'left' && char === 'f') return { kind: 'lift', stroke: strokes - 1 };
  return { kind, stroke: char === 'i' ? 0 : strokes - 1 };
}

export function entryOf(char: string): EntryKind | undefined {
  return ENTRIES[char];
}

/** The letters with a given exit (right-handed) or entry, in alphabetical order. */
export function lettersWithExit(kind: ExitKind): string[] {
  return Object.keys(EXITS).filter((c) => EXITS[c] === kind).sort();
}

export function lettersWithEntry(kind: EntryKind): string[] {
  return Object.keys(ENTRIES).filter((c) => ENTRIES[c] === kind).sort();
}
