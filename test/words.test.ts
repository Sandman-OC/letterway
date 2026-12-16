// PLAN.md's Words piece: "Word lists the OT types or imports, a recording per
// word, tracing words with spacing", and the backup that "holds a child's
// profile ... or everything".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { sampleStroke, type Point } from '../src/engine/geometry.ts';
import { findCharacter } from '../src/letters/shapes.ts';
import { findLetter } from '../src/letters/victorian.ts';
import { findWord, wordId } from '../src/letters/words.ts';
import { childBackup, encodeBackup, everythingBackup, parseBackup, planRestore, type RecordingRecord } from '../src/ot/backup.ts';
import type { Profile } from '../src/ot/model.ts';
import { DEFAULT_SETTINGS } from '../src/settings.ts';
import { parseWords, recordingKey, type WordList } from '../src/words/model.ts';

test('typed words are split on lines, spaces and commas; repeats are kept once', () => {
  assert.deepEqual(parseWords('cat dog,\nfish;  cat\n\nSam'), { words: ['cat', 'dog', 'fish', 'Sam'], rejected: [] });
});

test('an imported spreadsheet column keeps its words and leaves out what cannot be traced', () => {
  const file = readFileSync(join(import.meta.dirname, '..', 'e2e', 'fixtures', 'words.csv'), 'utf8');
  assert.deepEqual(parseWords(file), { words: ['was', 'said', 'they', 'come'], rejected: [{ word: "don't", reason: "' cannot be traced" }] });
  assert.deepEqual(parseWords('ice-cream').rejected, [{ word: 'ice-cream', reason: '- cannot be traced' }]);
});

test('a word over 12 letters is left out as too long to trace', () => {
  assert.deepEqual(parseWords('hippopotamus hippopotamuses'), {
    words: ['hippopotamus'],
    rejected: [{ word: 'hippopotamuses', reason: 'longer than 12 letters' }],
  });
});

/** The word's strokes grouped by letter, as findLetter gives each letter. */
function letterInk(text: string, hand: 'right' | 'left' = 'right'): Point[][][] {
  const word = findWord(text, { form: 'unjoined', hand })!;
  const out: Point[][][] = [];
  let at = 0;
  for (const c of text) {
    const n = findLetter(c, { form: 'unjoined', hand })!.strokes.length;
    out.push(word.strokes.slice(at, at + n).map((s) => sampleStroke(s).points));
    at += n;
  }
  return out;
}

test("a word is each letter's own strokes, in writing order, moved sideways and not reshaped", () => {
  for (const text of ['cat', 'jump', 'Tom', 'fix']) {
    const word = findWord(text)!;
    const letters = [...text].map((c) => findLetter(c)!);
    assert.equal(word.strokes.length, letters.reduce((n, l) => n + l.strokes.length, 0), text);
    assert.deepEqual(word.strokeLetters, letters.flatMap((l) => l.strokes.map(() => l.char)), text);
    let at = 0;
    for (const l of letters) {
      for (const own of l.strokes) {
        const placed = word.strokes[at++]!;
        const dx = placed.start.x - own.start.x;
        assert.equal(placed.start.y, own.start.y);
        assert.deepEqual(
          sampleStroke(placed).points.map((p) => [+(p.x - dx).toFixed(6), +p.y.toFixed(6)]),
          sampleStroke(own).points.map((p) => [+p.x.toFixed(6), +p.y.toFixed(6)]),
          `${text}: ${l.char}`,
        );
      }
    }
  }
});

test('letters in a word never touch and are evenly spaced', () => {
  for (const text of ['cat', 'dog', 'jump', 'Sam', 'Tom', 'wave', 'quiz', 'river', 'fly', 'hill']) {
    const ink = letterInk(text).map((strokes) => strokes.flat());
    for (let i = 0; i + 1 < ink.length; i++) {
      let closest = Infinity;
      for (const p of ink[i]!) for (const q of ink[i + 1]!) closest = Math.min(closest, Math.hypot(p.x - q.x, p.y - q.y));
      // Clear of each other, and never drifting apart into two words.
      assert.ok(closest >= 0.2 && closest <= 0.4, `${text}: ${text[i]}${text[i + 1]} come ${closest.toFixed(2)} apart`);
    }
  }
});

test("a word follows the child's hand but keeps the unjoined form", () => {
  // Left-handed t draws its bar right to left, so the bar starts right of its stem.
  const left = findWord('at', { form: 'joined', hand: 'left' })!;
  const leftT = findLetter('t', { form: 'unjoined', hand: 'left' })!;
  const a = findLetter('a', { form: 'unjoined', hand: 'left' })!;
  assert.equal(left.strokes.length, a.strokes.length + leftT.strokes.length);
  const bar = left.strokes[2]!;
  const stem = left.strokes[1]!;
  assert.equal(+(bar.start.x - stem.start.x).toFixed(6), +(leftT.strokes[1]!.start.x - leftT.strokes[0]!.start.x).toFixed(6));
  // No joined entry: a starts where the unjoined a starts, not on the baseline.
  assert.equal(left.strokes[0]!.start.y, a.strokes[0]!.start.y);
});

test('a word opens through the same lookup as a letter, and an untraceable one does not', () => {
  assert.equal(findCharacter(wordId('cat'))?.name, 'cat');
  assert.equal(findCharacter(wordId("don't")), undefined);
});

const animals: WordList = { id: 'lanimals', name: 'Animals', words: ['cat', 'dog'] };
const sight: WordList = { id: 'lsight', name: 'Sight words', words: ['was', 'said'] };
const voice = (word: string, n: number): RecordingRecord => ({ word, type: 'audio/mp4', bytes: new Uint8Array(n).fill(7) });
const recordings = [voice('cat', 900), voice('said', 700)];
const ivy: Profile = { id: 'civy01', name: 'Ivy', settings: { ...DEFAULT_SETTINGS }, task: null, progress: {}, wordLists: ['lanimals'] };

test("a child's file carries only the lists given to them, with those words' recordings", () => {
  const read = parseBackup(encodeBackup(childBackup(ivy, [], [], new Date('2026-12-17T03:00:00Z'), { wordLists: [animals, sight], recordings })));
  assert.deepEqual(read.wordLists, [animals]);
  assert.deepEqual(read.recordings, [voice('cat', 900)]);
  assert.deepEqual(read.profiles[0]!.wordLists, ['lanimals']);
});

test("restoring a child's file adds their lists beside the device's and replaces the same list", () => {
  const pets: WordList = { id: 'lpets', name: 'Pets', words: ['pup'] };
  const given = { ...ivy, wordLists: ['lanimals', 'lpets'] };
  const backup = parseBackup(encodeBackup(childBackup(given, [], [], new Date(), { wordLists: [{ ...animals, words: ['cat', 'dog', 'hen'] }, pets], recordings })));
  const plan = planRestore(backup, [], [recordingKey('said')], [sight, animals]);
  assert.deepEqual(plan.wordLists, [sight, { ...animals, words: ['cat', 'dog', 'hen'] }, pets]);
  assert.deepEqual(plan.recordings, [voice('cat', 900)]);
  assert.deepEqual(plan.deleteKeys, []);
});

test('restoring a whole backup replaces every word list and recording', () => {
  const backup = parseBackup(encodeBackup(everythingBackup([ivy], [], [], new Date(), { wordLists: [animals], recordings: [voice('cat', 900)] })));
  const plan = planRestore(backup, [], [recordingKey('said')], [sight]);
  assert.deepEqual(plan.wordLists, [animals]);
  assert.deepEqual(plan.recordings, [voice('cat', 900)]);
  assert.deepEqual(plan.deleteKeys, [recordingKey('said')]);
});

test('a backup saved before word lists existed restores with none', () => {
  const old = JSON.parse(encodeBackup(everythingBackup([{ ...ivy, wordLists: undefined }], [], [], new Date())));
  delete old.wordLists;
  delete old.recordings;
  const read = parseBackup(JSON.stringify(old));
  assert.deepEqual([read.wordLists, read.recordings, read.profiles[0]!.wordLists], [[], [], undefined]);
});
