// Letter Garden, from the plan for new letter-writing games: each traced
// character grows one plant from the saved progress counts, a sprout at 1
// tracing, a flower at 3 and a big flower at 10, coloured by letter.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gardenPlants, plantColour } from '../src/garden/garden.ts';
import { readProgress } from '../src/play/stars.ts';

// Progress as a backup file carries it: a child part way through a term, with
// a 5 stars run under way on b, a shape, a numeral and a word traced too.
const PROGRESS = readProgress({
  a: { traced: 12, best: 5, step: 2 },
  b: { traced: 3, best: 3, step: 3 },
  c: { traced: 2, best: 0, step: 0 },
  d: { traced: 9, best: 0, step: 0 },
  e: { traced: 0, best: 0, step: 1 },
  A: { traced: 10, best: 0, step: 0 },
  X: { traced: 1, best: 0, step: 0 },
  '3': { traced: 4, best: 0, step: 0 },
  'shape-circle': { traced: 1, best: 0, step: 0 },
  'word:cat': { traced: 6, best: 0, step: 0 },
});

test('each traced character grows one plant, a sprout at 1 tracing, a flower at 3 and a big flower at 10', () => {
  assert.deepEqual(
    gardenPlants(PROGRESS).map((p) => [p.char, p.stage]),
    [
      ['a', 'big-flower'],
      ['b', 'flower'],
      ['c', 'sprout'],
      ['d', 'flower'],
      ['A', 'big-flower'],
      ['X', 'sprout'],
      ['3', 'flower'],
      ['shape-circle', 'sprout'],
    ],
  );
});

test('the garden is empty before the first tracing', () => {
  assert.deepEqual(gardenPlants({}), []);
});

test('a letter and its capital flower in the same colour, and the letters beside it in others', () => {
  assert.equal(plantColour('A'), plantColour('a'));
  assert.notEqual(plantColour('b'), plantColour('a'));
  assert.notEqual(plantColour('c'), plantColour('b'));
});
