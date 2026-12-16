// Piece 7 of PLAN.md, reward games: "Four original games with the child's
// pictures, on or off per child, time limit", and its stack note "The tilt
// game asks for motion permission on the iPad".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeBackup, everythingBackup, parseBackup } from '../src/ot/backup.ts';
import { screenGravity } from '../src/games/tilt.ts';
import { DEFAULT_SETTINGS } from '../src/settings.ts';
import type { Profile } from '../src/ot/model.ts';

const SAVED = new Date('2026-12-17T03:00:00Z');
const near = (got: { x: number; y: number }, want: { x: number; y: number }) => {
  assert.ok(Math.abs(got.x - want.x) < 1e-9 && Math.abs(got.y - want.y) < 1e-9, `got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
};

test("each child's game switch and time limit go with them in a backup file", () => {
  const ivy: Profile = { id: 'civy01', name: 'Ivy', settings: { ...DEFAULT_SETTINGS, games: false, gameTime: 120 }, task: null, progress: {} };
  const leo: Profile = { id: 'cleo02', name: 'Leo', settings: { ...DEFAULT_SETTINGS, gameTime: null }, task: null, progress: {} };
  const read = parseBackup(encodeBackup(everythingBackup([ivy, leo], [], [], SAVED)));
  assert.deepEqual(
    read.profiles.map((p) => [p.name, p.settings.games, p.settings.gameTime]),
    [
      ['Ivy', false, 120],
      ['Leo', true, null],
    ],
  );
});

test('a file saved before the games existed gives its children games on, 30 seconds each', () => {
  const file = JSON.parse(encodeBackup(everythingBackup([{ id: 'cava03', name: 'Ava', settings: DEFAULT_SETTINGS, task: null }], [], [], SAVED)));
  delete file.profiles[0].settings.games;
  delete file.profiles[0].settings.gameTime;
  const [ava] = parseBackup(JSON.stringify(file)).profiles;
  assert.equal(ava!.settings.games, true);
  assert.equal(ava!.settings.gameTime, 30);
});

test('tilting the iPad pulls the pictures towards the lower edge of the screen, in either orientation', () => {
  // Held upright in portrait: down is the bottom of the screen.
  near(screenGravity(90, 0, 0), { x: 0, y: 1 });
  // Lying flat: nothing pulls.
  near(screenGravity(0, 0, 0), { x: 0, y: 0 });
  // Portrait, flat but with its right edge tipped fully down: things slide right.
  near(screenGravity(0, 90, 0), { x: 1, y: 0 });
  // Landscape, turned a quarter anticlockwise and held upright: the device's
  // left edge is now at the bottom, so gamma is -90 and down is the screen's bottom.
  near(screenGravity(0, -90, 90), { x: 0, y: 1 });
  // The same landscape, flat with the device's bottom edge (the screen's right) tipped down.
  near(screenGravity(90, 0, 90), { x: 1, y: 0 });
  // Turned the other way round: the device's right edge is at the bottom.
  near(screenGravity(0, 90, 270), { x: 0, y: 1 });
});
