// Sound Detective, from the plan for new letter-writing games: the app says a
// letter's sound and shows three cards, the letter and two of similar shape
// ("such as b d p, m n h, u n"); letters come from the child's task when set.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findCharacter } from '../src/letters/shapes.ts';
import { LOOK_ALIKES, nextPuzzle, soundPool } from '../src/detective/puzzle.ts';

const LOWER = [...'abcdefghijklmnopqrstuvwxyz'];
const CAPITALS = LOWER.map((c) => c.toUpperCase());

/** Gives `values` in turn, as Math.random would give numbers. */
function sequence(...values: number[]): () => number {
  let i = 0;
  return () => values[i++ % values.length]!;
}

test("the plan's look-alike sets: b with d and p, m with n and h, u with n", () => {
  assert.deepEqual([...LOOK_ALIKES.b!].sort(), ['d', 'p']);
  assert.deepEqual([...LOOK_ALIKES.d!].sort(), ['b', 'p']);
  assert.deepEqual([...LOOK_ALIKES.p!].sort(), ['b', 'd']);
  assert.deepEqual([...LOOK_ALIKES.m!].sort(), ['h', 'n']);
  assert.ok(LOOK_ALIKES.u!.includes('n'));
  assert.ok(LOOK_ALIKES.n!.includes('u'));
});

test('every letter, lower case and capital, has two other letters of its own case that the app can draw', () => {
  assert.deepEqual(Object.keys(LOOK_ALIKES).sort(), [...CAPITALS, ...LOWER].sort());
  for (const c of [...LOWER, ...CAPITALS]) {
    const [one, two] = LOOK_ALIKES[c]!;
    assert.notEqual(one, two, c);
    for (const other of [one, two]) {
      assert.notEqual(other, c, c);
      assert.equal(other === other.toLowerCase(), c === c.toLowerCase(), `${c} and ${other} are the same case`);
      assert.ok(findCharacter(other), `${other} is drawn`);
    }
  }
});

test("a puzzle shows the letter with its two look-alikes, and never the letter just played while the pool has another", () => {
  const puzzle = nextPuzzle(['b', 'm'], 'm', sequence(0.99, 0, 0.5));
  assert.equal(puzzle.target, 'b');
  assert.deepEqual([...puzzle.cards].sort(), ['b', 'd', 'p']);
  // A pool of one letter plays it again.
  assert.equal(nextPuzzle(['u'], 'u', sequence(0.4)).target, 'u');
});

test("the sounds come from the child's task letters, leaving out numerals and shapes, else from a to z", () => {
  assert.deepEqual(soundPool(['b', 'D', '7', 'b']), ['b', 'D']);
  assert.deepEqual(soundPool(['7']), LOWER);
  assert.deepEqual(soundPool([]), LOWER);
});
