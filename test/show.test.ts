// Letter Show, from the plan for new letter-writing games: "each successful
// writing of a" plays one action of a scene for a word starting with that
// letter; a round of 5 by default, which the OT can set per child to 3, 5, 10
// or no end, and switch the writing games off, both carried in backups.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeBackup, everythingBackup, parseBackup } from '../src/ot/backup.ts';
import type { Profile } from '../src/ot/model.ts';
import { DEFAULT_SETTINGS } from '../src/settings.ts';
import { countTracing, newRound, roundLabel, roundOver } from '../src/show/round.ts';
import { sceneFor, showWord } from '../src/show/words.ts';

const SAVED = new Date('2026-12-17T03:00:00Z');

test('a round of 5 counts each finished tracing, and the fifth is the last, which plays the finale', () => {
  let round = newRound(5);
  const lasts: boolean[] = [];
  for (let i = 0; i < 5; i++) {
    const next = countTracing(round);
    round = next.round;
    lasts.push(next.last);
  }
  assert.deepEqual(lasts, [false, false, false, false, true]);
  assert.equal(roundLabel(round), '5 of 5');
  assert.equal(roundOver(round), true);
  // A tracing after the round is over neither counts nor plays another finale.
  assert.deepEqual(countTracing(round), { round, last: false });
});

test('a round with no end never has a last tracing and counts on', () => {
  let round = newRound(null);
  for (let i = 0; i < 12; i++) {
    const next = countTracing(round);
    assert.equal(next.last, false);
    round = next.round;
  }
  assert.equal(roundLabel(round), '12');
  assert.equal(roundOver(round), false);
});

test("every letter's scene word starts with that letter, lower case and capital alike", () => {
  const letters = 'abcdefghijklmnopqrstuvwxyz';
  for (const c of [...letters, ...letters.toUpperCase()]) {
    assert.equal(showWord(c)[0], c.toLowerCase(), `${c} is for ${showWord(c)}`);
  }
});

// The planned scene table for b to m, with b as a baseball batter's bat rather than a ball.
test('a to m and x play their own scenes, lower case and capital alike', () => {
  const table = [
    ['a', 'apple', 'apple'],
    ['b', 'bat', 'bat'],
    ['c', 'cake', 'cake'],
    ['d', 'drum', 'drum'],
    ['e', 'egg', 'egg'],
    ['f', 'frog', 'frog'],
    ['g', 'goal', 'goal'],
    ['h', 'helicopter', 'helicopter'],
    ['i', 'igloo', 'igloo'],
    ['j', 'jelly', 'jelly'],
    ['k', 'kangaroo', 'kangaroo'],
    ['l', 'lion', 'lion'],
    ['m', 'monkey', 'monkey'],
    ['x', 'x-ray', 'xray'],
  ];
  for (const [letter, word, scene] of table) {
    for (const c of [letter!, letter!.toUpperCase()]) assert.deepEqual([c, showWord(c), sceneFor(c)], [c, word, scene]);
  }
});

// The plan's scenes for n to z: "each replaces the stand-in for its lower-case and capital letter".
test('n to z, except x, each play their own scene, the lower case letter and its capital alike', () => {
  const expected = [
    ['n', 'nest'],
    ['o', 'octopus'],
    ['p', 'penguin'],
    ['q', 'queen'],
    ['r', 'rocket'],
    ['s', 'snake'],
    ['t', 'train'],
    ['u', 'umbrella'],
    ['v', 'volcano'],
    ['w', 'whale'],
    ['y', 'yoyo'],
    ['z', 'zebra'],
  ];
  for (const [letter, scene] of expected) {
    assert.equal(sceneFor(letter!), scene, letter);
    assert.equal(sceneFor(letter!.toUpperCase()), scene, letter!.toUpperCase());
  }
});

test("each child's writing games switch and round length go with them in a backup file", () => {
  const ivy: Profile = { id: 'civy01', name: 'Ivy', settings: { ...DEFAULT_SETTINGS, writingGames: false, roundLength: 10 }, task: null, progress: {} };
  const leo: Profile = { id: 'cleo02', name: 'Leo', settings: { ...DEFAULT_SETTINGS, roundLength: null }, task: null, progress: {} };
  const read = parseBackup(encodeBackup(everythingBackup([ivy, leo], [], [], SAVED)));
  assert.deepEqual(
    read.profiles.map((p) => [p.name, p.settings.writingGames, p.settings.roundLength]),
    [
      ['Ivy', false, 10],
      ['Leo', true, null],
    ],
  );
});

test('a file saved before the writing games existed gives its children writing games on, 5 letters a round', () => {
  const file = JSON.parse(encodeBackup(everythingBackup([{ id: 'cava03', name: 'Ava', settings: DEFAULT_SETTINGS, task: null }], [], [], SAVED)));
  delete file.profiles[0].settings.writingGames;
  delete file.profiles[0].settings.roundLength;
  const [ava] = parseBackup(JSON.stringify(file)).profiles;
  assert.equal(ava!.settings.writingGames, true);
  assert.equal(ava!.settings.roundLength, 5);
});
