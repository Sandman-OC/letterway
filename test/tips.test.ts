// Stroke tips, asked for as "tips ... for kids (preferably audibly, can be
// written at the same time) to remember how to do the strokes of the letters":
// a phrase per stroke for every character, in each form and hand it is traced
// in, and for every pre-writing shape. A phrase for a stroke that is not there,
// or a stroke with no phrase, would be said and shown out of step with the demo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SHAPES } from '../src/letters/shapes.ts';
import { tipFor, tipPhrases } from '../src/letters/tips.ts';
import { findLetter, VICTORIAN_LETTERS, type LetterVariant } from '../src/letters/victorian.ts';
import { findWord } from '../src/letters/words.ts';

const VARIANTS: LetterVariant[] = [
  { form: 'unjoined', hand: 'right' },
  { form: 'unjoined', hand: 'left' },
  { form: 'joined', hand: 'right' },
  { form: 'joined', hand: 'left' },
];

test('every character in every form and hand, and every shape, has one phrase per stroke', () => {
  const shapes = SHAPES.map((s) => ({ letter: s, variant: VARIANTS[0]! }));
  const letters = VARIANTS.flatMap((variant) => VICTORIAN_LETTERS.map((l) => ({ letter: findLetter(l.char, variant)!, variant })));
  assert.equal(letters.length, 62 * 4);
  for (const { letter, variant } of [...letters, ...shapes]) {
    const where = `${letter.name}, ${variant.form} ${variant.hand}-handed`;
    const tip = tipFor(letter, variant);
    assert.ok(tip, `${where} has no tip`);
    assert.equal(tip.strokes.length, letter.strokes.length, where);
    assert.match(tip.start, /\.$/, `${where}: the start sentence is one whole sentence`);
    // Stroke 1 may be the start sentence alone (joined s); every later stroke has words.
    for (const [i, words] of tip.strokes.slice(1).entries()) assert.ok(words.length > 0, `${where}, stroke ${i + 2}`);
  }
});

test('stroke 1 opens with the start sentence; t reads as its plan words', () => {
  const t = tipFor(findLetter('t')!, VARIANTS[0]!)!;
  assert.deepEqual(tipPhrases(t), ['Start a little below the top. Down, and flick.', 'Then cross it, left to right.']);
  assert.equal(t.start, 'Start a little below the top.');
});

test('left-handers hear their crossbar from the right; joined letters start with their entry', () => {
  assert.equal(tipFor(findLetter('t', VARIANTS[1])!, VARIANTS[1]!)!.strokes[1], 'Then cross it, from the right.');
  // Letters with no left-handed formation keep the right-handed words.
  assert.equal(tipFor(findLetter('b', VARIANTS[1])!, VARIANTS[1]!)!.start, 'Start at the top.');
  assert.equal(tipFor(findLetter('a', VARIANTS[2])!, VARIANTS[2]!)!.start, "Run up to one o'clock.");
  // Capitals are never joined, so they keep their start.
  assert.equal(tipFor(findLetter('A', VARIANTS[2])!, VARIANTS[2]!)!.start, 'Start at the top.');
  assert.deepEqual(tipPhrases(tipFor(findLetter('s', VARIANTS[2])!, VARIANTS[2]!)!), ['Run up to the top, then round the bottom.']);
});

test('words get no tip', () => {
  assert.equal(tipFor(findWord('cat')!, VARIANTS[0]!), undefined);
});
