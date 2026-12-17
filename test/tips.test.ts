// Stroke tips, asked for as "tips ... for kids (preferably audibly, can be
// written at the same time) to remember how to do the strokes of the letters":
// a phrase per stroke for every character, in each form and hand it is traced
// in, and for every pre-writing shape. A phrase for a stroke that is not there,
// or a stroke with no phrase, would be said and shown out of step with the demo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SHAPES } from '../src/letters/shapes.ts';
import { cleanOwnTip, ownTipKey, tipFor, tipPhrases } from '../src/letters/tips.ts';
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

// The OT's own words for a tip (Voice recordings), from the approved plan's
// part "let the OT reword and record each stroke tip": where she teaches a
// letter differently, her words are shown and said instead.
const T_BELT = { start: 'Start under the top line.', strokes: ['Down, and flick.', 'Then give it a belt, left to right.'] };
const own = new Map([[ownTipKey('t', 'right'), T_BELT]]);

test("the OT's words replace t's built-in tip, and joined t keeps its entry start with her stroke words", () => {
  assert.deepEqual(tipPhrases(tipFor(findLetter('t')!, VARIANTS[0]!, own)!), ['Start under the top line. Down, and flick.', 'Then give it a belt, left to right.']);
  const joined = tipFor(findLetter('t', VARIANTS[2])!, VARIANTS[2]!, own)!;
  assert.equal(joined.start, 'Run up to the top.');
  assert.equal(joined.strokes[1], 'Then give it a belt, left to right.');
  // t has a left-handed formation with its own words; her right-handed words leave it alone.
  assert.equal(tipFor(findLetter('t', VARIANTS[1])!, VARIANTS[1]!, own)!.strokes[1], 'Then cross it, from the right.');
  // b has no left-handed formation, so one tip serves both hands.
  const ownB = new Map([[ownTipKey('b', 'right'), { start: 'Bat first.', strokes: ['Down, then the ball.'] }]]);
  assert.equal(tipFor(findLetter('b', VARIANTS[1])!, VARIANTS[1]!, ownB)!.start, 'Bat first.');
});

test('words for a different number of strokes than the character has are not used', () => {
  const wrong = new Map([[ownTipKey('t', 'right'), { start: 'Start.', strokes: ['Down.'] }]]);
  assert.equal(tipFor(findLetter('t')!, VARIANTS[0]!, wrong)!.start, 'Start a little below the top.');
});

test('her words need a start and words for every stroke after the first', () => {
  assert.deepEqual(cleanOwnTip({ start: ' Start here. ', strokes: ['', ' Then across. '] }, 2), { start: 'Start here.', strokes: ['', 'Then across.'] });
  assert.equal(cleanOwnTip({ start: '  ', strokes: ['Down.', 'Across.'] }, 2), null);
  assert.equal(cleanOwnTip({ start: 'Start.', strokes: ['Down.', ' '] }, 2), null);
  assert.equal(cleanOwnTip({ start: 'Start.', strokes: ['Down.'] }, 2), null);
});
