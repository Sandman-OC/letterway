// PLAN.md's reports piece: "Every attempt saved, replay with a colour per
// stroke, progress grid, printable summary", and its backup rule: "one file
// holds a child's profile, pictures and history, or everything".
// The fixture is a real tracing of t recorded by the app in WebKit: a touch
// that missed the start dot, then two touches for each of t's two strokes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { childBackup, encodeBackup, everythingBackup, parseBackup, planRestore } from '../src/ot/backup.ts';
import type { Profile } from '../src/ot/model.ts';
import { attemptKey, GUEST, summarise, type Attempt } from '../src/reports/attempt.ts';
import { DEFAULT_SETTINGS } from '../src/settings.ts';

const recorded = JSON.parse(readFileSync(join(import.meta.dirname, 'fixtures', 'attempt-t.json'), 'utf8')) as Attempt;
const SAVED = new Date('2026-12-17T03:00:00Z');

const ivy: Profile = { id: 'civy01', name: 'Ivy', settings: DEFAULT_SETTINGS, task: null, progress: {} };
const leo: Profile = { id: 'cleo02', name: 'Leo', settings: DEFAULT_SETTINGS, task: null, progress: {} };

const ivyT: Attempt = { ...recorded, id: 'a1', owner: ivy.id };
// The same child leaving b part way, a day later.
const ivyB: Attempt = { ...recorded, id: 'a2', owner: ivy.id, char: 'b', finished: false, startedAt: '2026-12-18T00:10:00.000Z', lines: recorded.lines.slice(1, 2) };
const leoT: Attempt = { ...recorded, id: 'a3', owner: leo.id };
const guestT: Attempt = { ...recorded, id: 'a4', owner: GUEST };
const all = [ivyT, ivyB, leoT, guestT];

test("a child's file carries their own saved tracings, pen lines and all, and no one else's", () => {
  const read = parseBackup(encodeBackup(childBackup(ivy, [], all, SAVED)));
  assert.deepEqual(read.attempts, [ivyT, ivyB]);
  assert.deepEqual(
    read.attempts[0]!.lines.map((l) => [l.stroke, l.counted, l.points.length / 3]),
    [
      [0, false, 3],
      [0, true, 30],
      [0, true, 24],
      [1, true, 9],
      [1, true, 7],
    ],
  );
});

test("restoring a child's file replaces that child's history and leaves other children's alone", () => {
  const older: Attempt = { ...ivyT, id: 'old', startedAt: '2026-12-01T00:00:00.000Z' };
  const keys = [attemptKey(older), attemptKey(leoT), attemptKey(guestT)];
  const plan = planRestore(parseBackup(encodeBackup(childBackup(ivy, [], all, SAVED))), [ivy, leo], keys);
  assert.deepEqual(plan.deleteKeys, ['attempt:civy01:2026-12-01T00:00:00.000Z:old']);
  assert.deepEqual(
    plan.attempts.map((a) => a.id),
    ['a1', 'a2'],
  );
});

test('a whole backup brings back every history, including tracing with no child chosen, in place of the old', () => {
  const gone: Attempt = { ...ivyT, id: 'gone', owner: 'cgone9' };
  const backup = parseBackup(encodeBackup(everythingBackup([ivy, leo], [], all, SAVED)));
  const plan = planRestore(backup, [], [attemptKey(gone)]);
  assert.deepEqual(plan.deleteKeys, ['attempt:cgone9:' + gone.startedAt + ':gone']);
  assert.deepEqual(
    plan.attempts.map((a) => a.id),
    ['a1', 'a2', 'a3', 'a4'],
  );
});

test('a backup saved before tracings were kept still opens, with no history', () => {
  const file = JSON.parse(encodeBackup(everythingBackup([ivy], [], [], SAVED)));
  delete file.attempts;
  const read = parseBackup(JSON.stringify(file));
  assert.deepEqual(read.profiles.map((p) => p.name), ['Ivy']);
  assert.deepEqual(read.attempts, []);
});

test('the progress grid counts each character’s tries and finished tracings', () => {
  const again: Attempt = { ...ivyT, id: 'a5', seconds: 0.1, startedAt: '2026-12-19T00:00:00.000Z' };
  const grid = summarise([ivyT, ivyB, again]);
  assert.deepEqual(grid.get('t'), { char: 't', attempts: 2, finished: 2, quickest: 0.1, last: '2026-12-19T00:00:00.000Z' });
  assert.deepEqual(grid.get('b'), { char: 'b', attempts: 1, finished: 0, quickest: null, last: '2026-12-18T00:10:00.000Z' });
  assert.equal(grid.has('a'), false);
});

// Free drawing's plan: "reports keep that the attempt was free drawing and its
// first problem".
test("a free drawing's first problem travels in the child's file, and a damaged one reads as no problem named", () => {
  const free: Attempt = { ...ivyB, id: 'a5', free: { problem: { kind: 'direction', stroke: 0 }, looksLike: null, strokes: 1 } };
  const read = parseBackup(encodeBackup(childBackup(ivy, [], [free], SAVED)));
  assert.deepEqual(read.attempts[0]!.free, { problem: { kind: 'direction', stroke: 0 }, looksLike: null, strokes: 1 });
  const file = JSON.parse(encodeBackup(childBackup(ivy, [], [free], SAVED)));
  file.attempts[0].free.problem.kind = 'wobbly';
  assert.deepEqual(parseBackup(JSON.stringify(file)).attempts[0]!.free, { problem: null, looksLike: null, strokes: 1 });
});
