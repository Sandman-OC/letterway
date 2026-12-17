// Sound Detective's puzzles: the app says a letter's sound and the child finds
// that letter among three cards, the letter and two that look like it, so the
// choice turns on knowing the sound rather than on telling shapes apart.

/**
 * Two letters that look like each letter in Victorian Modern Cursive: the
 * same parts (a round body, a stem, a bridge, a tail) turned or joined
 * another way. Capitals have capital look-alikes.
 */
export const LOOK_ALIKES: Readonly<Record<string, readonly [string, string]>> = {
  a: ['d', 'o'],
  b: ['d', 'p'],
  c: ['e', 'o'],
  d: ['b', 'p'],
  e: ['c', 'o'],
  f: ['t', 'l'],
  g: ['q', 'y'],
  h: ['n', 'm'],
  i: ['j', 'l'],
  j: ['i', 'y'],
  k: ['h', 'x'],
  l: ['t', 'i'],
  m: ['n', 'h'],
  n: ['m', 'u'],
  o: ['a', 'c'],
  p: ['b', 'd'],
  q: ['p', 'g'],
  r: ['n', 'v'],
  s: ['z', 'c'],
  t: ['f', 'l'],
  u: ['n', 'v'],
  v: ['u', 'w'],
  w: ['v', 'm'],
  x: ['k', 'y'],
  y: ['g', 'u'],
  z: ['s', 'x'],
  A: ['H', 'R'],
  B: ['D', 'P'],
  C: ['G', 'O'],
  D: ['B', 'O'],
  E: ['F', 'L'],
  F: ['E', 'P'],
  G: ['C', 'O'],
  H: ['N', 'A'],
  I: ['J', 'L'],
  J: ['I', 'U'],
  K: ['X', 'R'],
  L: ['T', 'I'],
  M: ['N', 'W'],
  N: ['M', 'H'],
  O: ['Q', 'C'],
  P: ['B', 'R'],
  Q: ['O', 'G'],
  R: ['P', 'K'],
  S: ['Z', 'C'],
  T: ['I', 'F'],
  U: ['V', 'J'],
  V: ['U', 'Y'],
  W: ['M', 'V'],
  X: ['K', 'Y'],
  Y: ['V', 'X'],
  Z: ['S', 'N'],
};

/** A number from 0 up to but not including 1, as Math.random gives. */
export type Random = () => number;

/** One puzzle: the letter whose sound is said, and the three cards in the order shown. */
export interface Puzzle {
  target: string;
  cards: string[];
}

/** The letters a round's sounds come from: the child's task letters when they have any, else a to z. */
export function soundPool(taskLetters: readonly string[]): string[] {
  const own = taskLetters.filter((c) => c in LOOK_ALIKES);
  return own.length > 0 ? [...new Set(own)] : Object.keys(LOOK_ALIKES).filter((c) => c === c.toLowerCase());
}

/**
 * The next puzzle: a letter from `pool`, not the one just played while the
 * pool has another, with its two look-alikes, shuffled.
 */
export function nextPuzzle(pool: readonly string[], previous: string | null, random: Random = Math.random): Puzzle {
  const choices = pool.length > 1 ? pool.filter((c) => c !== previous) : pool;
  const target = choices[Math.floor(random() * choices.length)]!;
  const cards = [target, ...LOOK_ALIKES[target]!];
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [cards[i], cards[j]] = [cards[j]!, cards[i]!];
  }
  return { target, cards };
}
