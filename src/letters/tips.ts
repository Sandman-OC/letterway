import { hasLeftHandedForm, type LetterVariant, type Traceable } from './victorian.ts';

// Stroke tips: short words for how each character is formed, one phrase per
// stroke, said as the demo hand draws that stroke and shown in a strip on the
// trace screen. The words follow the movements in docs/victoria-letters.md and
// the guide's "Letter formation" handout: where to start (one o'clock for the
// anticlockwise letters), which way to go, how many strokes. A picture word
// helps on letters children mix up (b's bat and ball, d's drum and stick, N's
// three lines, 5's tummy and hat). They were written for this app and borrow
// no commercial programme's rhymes.
//
// Written as "Start sentence. The rest of stroke 1. / Stroke 2. / ...": the
// first sentence is said while the hand waits on the green dot, then each
// stroke's words as the hand draws it.

/** A character's tip: the start sentence, then the words for each stroke. */
export interface StrokeTip {
  /** Said while the demo hand waits on the first green dot; shown at the head of stroke 1. */
  start: string;
  /** One entry per stroke; stroke 1's leaves out the start sentence and may be empty. */
  strokes: string[];
  /** The OT's own words, not the built-in ones. */
  own?: boolean;
}

/**
 * Which of a character's tips: the right-handed one, or the left-handed one
 * of a character with a left-handed formation. Every other character has one
 * tip for both hands, kept as 'right'.
 */
export type TipSlot = 'right' | 'left';

export function tipSlot(char: string, hand: LetterVariant['hand']): TipSlot {
  return hand === 'left' && hasLeftHandedForm(char) ? 'left' : 'right';
}

/** The OT's own words for one tip, as she typed them on Voice recordings. */
export interface OwnTip {
  start: string;
  strokes: string[];
}

/** The OT's words by tip, keyed by ownTipKey. */
export type OwnTips = ReadonlyMap<string, OwnTip>;

/** The storage key of the OT's words for `char`'s tip in `slot`. */
export function ownTipKey(char: string, slot: TipSlot): string {
  return `tipwords:${slot}:${char}`;
}

/** The character and slot a tip words key names, or null for any other key. */
export function readOwnTipKey(key: string): { char: string; slot: TipSlot } | null {
  const m = /^tipwords:(right|left):(.+)$/.exec(key);
  return m ? { slot: m[1] as TipSlot, char: m[2]! } : null;
}

/**
 * Her words as a tip can use them, or null when they cannot be: a start
 * sentence, then words for every stroke after the first (stroke 1's may be
 * empty, as it is for joined s), and no more or fewer strokes than `count`.
 */
export function cleanOwnTip(raw: { start: string; strokes: readonly string[] }, count: number): OwnTip | null {
  const start = raw.start.trim();
  const strokes = raw.strokes.map((s) => s.trim());
  if (!start || strokes.length !== count || strokes.slice(1).some((s) => !s)) return null;
  return { start, strokes };
}

const LOWER: Record<string, string> = {
  a: "Start at one o'clock. Back round like c, up, down, and flick.",
  b: 'Start at the top. Down the bat, round the ball, and out along the top.',
  c: "Start at one o'clock. Back round, and flick.",
  d: "Drum first, at one o'clock. Round the drum, up the stick, down, and flick.",
  e: "Start at nine o'clock, in the middle. Up to the right, back round, and flick.",
  f: 'Start near the top. Hook back over, and down under the line. / Then cross it, left to right.',
  g: "Start at one o'clock. Back round like c, up, down under the line, and hook back.",
  h: 'Start at the top. Down, back up, over the hill, down, and flick.',
  i: 'Start at the top. Down, and flick. / Then the dot.',
  j: 'Start at the top. Down under the line, and hook back. / Then the dot.',
  k: 'Start at the top. Down, back up, a little loop, kick out, and flick.',
  l: 'Start at the top. Down, and flick.',
  m: 'Start with a curve in. Down, up and over, down, up and over, down, and flick.',
  n: 'Start with a curve in. Down, up and over, down, and flick.',
  o: 'Start at the top. Back round to the top, and out along the top.',
  p: 'Start at the top. Down first, under the line. Back up, over and round, and flick.',
  q: "Start at one o'clock. Back round like c, up, down under the line, and flick.",
  r: 'Start with a curve in. Down, back up, and over a little shoulder.',
  s: "Start at one o'clock. Back over the top, then round the other way.",
  t: 'Start a little below the top. Down, and flick. / Then cross it, left to right.',
  u: 'Start at the top. Down, round, up, down, and flick.',
  v: 'Start at the top. Down, round, up, and out along the top.',
  w: 'Start at the top. Down, round, up, down, round, up, and out along the top.',
  x: 'Start with a curve in. Over, and down. / Then from the top, back round like c, and flick.',
  y: 'Start at the top. Down, round, up, down under the line, and hook back.',
  z: 'Start with a curve in. Over, slide down, round under the line, and hook back.',
};

const CAPITALS: Record<string, string> = {
  A: 'Start at the top. Slide down. / Back to the top. Slide down the other way. / Then cross it, left to right.',
  B: 'Start at the top. Down. / Back to the top. Round to the middle, round to the bottom.',
  C: 'Start near the top. Back round, and stop at the bottom.',
  D: 'Start at the top. Down. / Back to the top, and round to the bottom.',
  E: 'Start at the top. Down. / Across the top. / Across the middle. / Across the bottom.',
  F: 'Start at the top. Down. / Across the top. / Across the middle.',
  G: 'Start near the top. Back round like C, up to the middle, and down.',
  H: 'Start at the top. Down. / Then down again. / Then across the middle.',
  I: 'Start at the top. Down.',
  J: 'Start at the top. Down, and curl back.',
  K: 'Start at the top. Down. / Then from the top, slide in, and kick out.',
  L: 'Start at the top. Down, and along the line.',
  M: 'Start at the top. Down. / Back to the top. Slide down to the middle, up, and down.',
  N: 'N is three lines, all going down. Down from the top. / Back to the top, and slide down. / Back to the top, and down.',
  O: 'Start at the top. Back round, and close it at the top.',
  P: 'Start at the top. Down. / Back to the top, and round to the middle.',
  Q: 'Start at the top. Back round, and close it at the top. / Then a little tail, out to the right.',
  R: 'Start at the top. Down. / Back to the top, round to the middle, and kick out a leg.',
  S: 'Start near the top. Back over the top, then round the other way.',
  T: 'Start at the top. Down first. / Then the hat across the top.',
  U: 'Start at the top. Down, round, up, and down.',
  V: 'Start at the top. Slide down, and up.',
  W: 'Start at the top. Down, up, down, up.',
  X: 'Start at the top left. Slide down to the right. / Then from the top right, slide down to the left.',
  Y: 'Start at the top left. Slide down to the middle, and up. / Then from the middle, down.',
  Z: 'Start at the top. Across, slide down, and across the line.',
};

const NUMERALS: Record<string, string> = {
  '0': 'Start at the top. Back round, and close it at the top.',
  '1': 'Start at the top. Down.',
  '2': 'Start just below the top. Up and over, slide down, and along the line.',
  '3': 'Start just below the top. Over to the middle, and round the bottom.',
  '4': 'Start at the top. Slide down, and across. / Then from the top, down.',
  '5': 'Start at the top. Down, and round his tummy. / Then give him a hat.',
  '6': 'Start at the top. Curve down, round, and close the loop.',
  '7': 'Start at the top. Across, and slide down.',
  '8': "Start at one o'clock. Back over the top, down through the middle, round the bottom, and up to the start.",
  '9': "Start at one o'clock. Back round like c, up, and straight down.",
};

/**
 * The guide says the words differ for left-handers on some letters; these
 * replace the rows above for the left-handed formations in victorian.ts.
 */
const LEFT_HANDED: Record<string, string> = {
  o: 'Start at the top. Round the other way, back to the top. / Then a little line out along the top.',
  f: 'Start near the top. Hook back over, and down under the line. / Then cross it, from the right.',
  t: 'Start a little below the top. Down, and flick. / Then cross it, from the right.',
  A: 'Start at the top. Slide down. / Back to the top. Slide down the other way. / Then cross it, from the right.',
  E: 'Start at the top right. Across the top, and down. / Then across the middle, from the right. / Then across the bottom, from the right.',
  F: 'Start at the top right. Across the top, and down. / Then across the middle, from the right.',
  H: 'Start at the top. Down. / Then down again. / Then across the middle, from the right.',
  T: 'Start at the top. Down first. / Then the hat, from the right.',
  X: 'Start at the top right. Slide down to the left. / Then from the top left, slide down to the right.',
  Y: 'Start at the top right. Slide down to the middle, and straight down. / Then from the top left, slide in to the middle.',
};

/** In joined writing the start sentence becomes the entry stroke's words. */
const JOINED_ENTRY: Record<string, string> = {
  ...Object.fromEntries([...'acdgq'].map((c) => [c, "Run up to one o'clock."])),
  ...Object.fromEntries([...'oijptuvwybhkl'].map((c) => [c, 'Run up to the top.'])),
  f: 'Run up near the top.',
  e: "Run up to nine o'clock.",
  ...Object.fromEntries([...'mnrxz'].map((c) => [c, 'Run up into the curve.'])),
};

/** Joined s rises to its top and runs on round the bottom, without its own hook over (victorian.ts). */
const JOINED_WHOLE: Record<string, string> = {
  s: 'Run up to the top, then round the bottom.',
};

/** Pre-writing shapes (shapes.ts), in the same words as the letters. */
const SHAPES: Record<string, string> = {
  'shape-down': 'Start at the top. Straight down.',
  'shape-across': 'Start on the left. Straight across.',
  'shape-circle': "Start at one o'clock. Back round like c, and close it.",
  'shape-cross': 'Start at the top. Straight down. / Then across, left to right.',
  'shape-slant-right': 'Start at the top left. Slide down to the right.',
  'shape-slant-left': 'Start at the top right. Slide down to the left.',
  'shape-square': 'Start at the top left. Down, across, up, and back across the top.',
  'shape-x': 'Start at the top left. Slide down to the right. / Then from the top right, slide down to the left.',
  'shape-triangle': 'Start at the top. Slide down, across the bottom, and back up to the top.',
  'shape-zigzag': 'Start at the top left. Down, up, down, up.',
  'shape-waves': 'Start on the left. Up and over, down and under, up and over, down and under.',
  'shape-bridges': 'Start on the line. Up and over, four bridges in a row.',
  'shape-cups': 'Start at the top left. Down, round and up, four cups in a row.',
  'shape-loops': 'Start on the line. Up, over and round, three loops along the line.',
  'shape-spiral': "Start in the middle, at one o'clock. Back round and round, getting bigger.",
};

/** "Start here. Then this. / Stroke 2." as a tip: the first sentence is the start sentence. */
export function parseTip(words: string): StrokeTip {
  const [first = '', ...rest] = words.split(' / ');
  const cut = first.indexOf('. ');
  const start = cut < 0 ? first : first.slice(0, cut + 1);
  const firstRest = cut < 0 ? '' : first.slice(cut + 2);
  return { start, strokes: [firstRest, ...rest] };
}

/**
 * The words for `letter` in the chosen form and hand; words (letters/words.ts)
 * have none. Where the OT wrote her own words for its tip (`own`), hers are
 * used. In joined writing the start sentence is still the entry stroke's
 * words, and joined s keeps its own words, since its one stroke is not the
 * unjoined s.
 */
export function tipFor(letter: Traceable, variant: LetterVariant, own?: OwnTips): StrokeTip | undefined {
  const c = letter.char;
  if (letter.kind === 'word') return undefined;
  const mine = own?.get(ownTipKey(c, tipSlot(c, variant.hand)));
  if (mine && mine.strokes.length === letter.strokes.length && !(variant.form === 'joined' && letter.kind === 'lower' && JOINED_WHOLE[c])) {
    const tip: StrokeTip = { start: mine.start, strokes: [...mine.strokes], own: true };
    if (variant.form === 'joined' && letter.kind === 'lower') tip.start = JOINED_ENTRY[c] ?? tip.start;
    return tip;
  }
  if (letter.kind === 'shape') return SHAPES[c] ? parseTip(SHAPES[c]) : undefined;
  const words = (variant.hand === 'left' ? LEFT_HANDED[c] : undefined) ?? LOWER[c] ?? CAPITALS[c] ?? NUMERALS[c];
  if (!words) return undefined;
  if (variant.form !== 'joined' || letter.kind !== 'lower') return parseTip(words);
  if (JOINED_WHOLE[c]) return parseTip(JOINED_WHOLE[c]);
  const tip = parseTip(words);
  return { ...tip, start: JOINED_ENTRY[c] ?? tip.start };
}

/**
 * The OT's recording that plays for `letter`'s tip: the one for its slot, or
 * none in joined writing, where her recording's start sentence would not
 * match the entry stroke.
 */
export function tipRecordingSlot(letter: Traceable, variant: LetterVariant): TipSlot | null {
  if (letter.kind === 'word' || (variant.form === 'joined' && letter.kind === 'lower')) return null;
  return tipSlot(letter.char, variant.hand);
}

/** Each stroke's phrase as the strip shows it: stroke 1 leads with the start sentence. */
export function tipPhrases(tip: StrokeTip): string[] {
  return tip.strokes.map((s, i) => (i === 0 ? (s ? `${tip.start} ${s}` : tip.start) : s));
}
