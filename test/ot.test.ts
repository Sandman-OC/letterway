// The OT area in PLAN.md: "Pictures per letter, per child ... with a shared
// default set behind it", tasks the OT sets, and "a backup file ... is also
// how a profile moves to a family's iPad".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BackupError, childBackup, encodeBackup, everythingBackup, parseBackup, planRestore, type PictureRecord } from '../src/ot/backup.ts';
import { DEFAULT_SETTINGS } from '../src/settings.ts';
import { clipKey, type ClipRecord } from '../src/sound/clips.ts';
import { ownTipKey } from '../src/letters/tips.ts';
import type { TipWordsRecord } from '../src/ot/backup.ts';
import { letterDone, pictureKey, recordFinish, setTask, taskDone, type Profile } from '../src/ot/model.ts';

const png = (name: string) => new Uint8Array(readFileSync(join(import.meta.dirname, '..', 'public', name)));
const DOG = png('icon-192.png');
const CAT = png('apple-touch-icon.png');
const SAVED = new Date('2026-12-17T03:00:00Z');
// Speech recorded as WAV, as a stand-in for the OT saying a letter's name and sound.
const wav = (name: string) => new Uint8Array(readFileSync(join(import.meta.dirname, '..', 'e2e', 'fixtures', name)));
const SAY_A = wav('say-a.wav');
const SOUND_A = wav('sound-a.wav');

const ivy: Profile = {
  id: 'civy01',
  name: 'Ivy',
  settings: {
    ...DEFAULT_SETTINGS,
    pathWidth: 'medium',
    offPath: 'last-key',
    form: 'joined',
    hand: 'left',
    size: 'small',
    writingLines: 'plain',
    mode: 'five-stars',
    locked: true,
    trail: 'stickers',
    stickers: 'sea',
    handTone: 'brown',
    spoken: 'sound',
    effects: false,
    offPathSound: false,
  },
  task: { letters: ['a', 't'], times: 2, done: { a: 1 } },
  // PLAN.md: a child's file holds their history; their stars go with them.
  progress: { a: { traced: 7, best: 5, step: 2 } },
};
const leo: Profile = { id: 'cleo02', name: 'Leo', settings: { ...DEFAULT_SETTINGS, trail: 'pencil' }, task: null, progress: {} };

const pictures: PictureRecord[] = [
  { owner: 'shared', char: 'a', type: 'image/png', bytes: CAT },
  { owner: 'shared', char: 't', type: 'image/png', bytes: CAT },
  { owner: { child: ivy.id }, char: 'a', type: 'image/png', bytes: DOG },
  { owner: { child: leo.id }, char: 'b', type: 'image/png', bytes: DOG },
];

test("a child's file carries their own pictures and, as theirs, the shared ones they see", () => {
  const backup = childBackup(ivy, pictures, [], SAVED);
  const byChar = new Map(backup.pictures.map((p) => [p.char, p]));
  assert.equal(backup.pictures.length, 2);
  // Ivy's own a wins over the shared a; t comes from the shared set.
  assert.deepEqual(byChar.get('a')!.bytes, DOG);
  assert.deepEqual(byChar.get('t')!.bytes, CAT);
  for (const p of backup.pictures) assert.deepEqual(p.owner, { child: 'civy01' });
});

test("a child's file read back gives the same child, task, settings and picture bytes", () => {
  const read = parseBackup(encodeBackup(childBackup(ivy, pictures, [], SAVED)));
  assert.equal(read.kind, 'child');
  assert.deepEqual(read.profiles, [ivy]);
  assert.deepEqual(
    read.pictures.map((p) => [p.char, p.bytes.length]),
    [
      ['a', DOG.length],
      ['t', CAT.length],
    ],
  );
  assert.deepEqual(read.pictures[0]!.bytes, DOG);
  assert.equal(read.savedAt, '2026-12-17T03:00:00.000Z');
});

test('a file that is not a backup, or is from a newer app, is refused with a reason the OT can read', () => {
  assert.throws(() => parseBackup('{"name":"holiday photos"}'), new BackupError('This file is not a backup from Letterway.'));
  assert.throws(() => parseBackup('PK\u0003\u0004'), new BackupError('This file is not a backup from Letterway.'));
  const newer = JSON.parse(encodeBackup(everythingBackup([leo], [], [], SAVED)));
  newer.version = 2;
  assert.throws(() => parseBackup(JSON.stringify(newer)), /newer version of the app/);
});

test("restoring a child's file adds them beside the children already on the device", () => {
  const sam: Profile = { ...leo, id: 'csam03', name: 'Sam' };
  const plan = planRestore(parseBackup(encodeBackup(childBackup(ivy, pictures, [], SAVED))), [leo, sam], [pictureKey({ child: leo.id }, 'b')]);
  assert.deepEqual(
    plan.profiles.map((p) => p.name),
    ['Leo', 'Sam', 'Ivy'],
  );
  assert.deepEqual(plan.deleteKeys, []);
});

test("restoring the same child's file again replaces only that child and their own pictures", () => {
  const older: Profile = { ...ivy, name: 'Ivy B', task: null };
  const keys = [pictureKey('shared', 'a'), pictureKey({ child: ivy.id }, 'a'), pictureKey({ child: ivy.id }, 'b'), pictureKey({ child: leo.id }, 'b')];
  const plan = planRestore(parseBackup(encodeBackup(childBackup(ivy, pictures, [], SAVED))), [older, leo], keys);
  assert.deepEqual(
    plan.profiles.map((p) => [p.name, p.task?.letters ?? null]),
    [
      ['Ivy', ['a', 't']],
      ['Leo', null],
    ],
  );
  assert.deepEqual(plan.deleteKeys, ['picture:child:civy01:a', 'picture:child:civy01:b']);
});

test('restoring a whole backup replaces every child and every picture', () => {
  const backup = parseBackup(encodeBackup(everythingBackup([ivy, leo], pictures, [], SAVED)));
  const keys = [pictureKey('shared', 'b'), pictureKey({ child: 'cgone9' }, 'a')];
  const plan = planRestore(backup, [{ ...leo, id: 'cgone9', name: 'Ava' }], keys);
  assert.deepEqual(
    plan.profiles.map((p) => p.name),
    ['Ivy', 'Leo'],
  );
  assert.deepEqual(plan.deleteKeys, keys);
  assert.equal(plan.pictures.length, 4);
});

// PLAN.md: "the OT can record her own voice for letters, sounds and words";
// her recordings of each character are kept with everything else the backup file carries.
const clips: ClipRecord[] = [
  { kind: 'name', char: 'a', type: 'audio/wav', bytes: SAY_A },
  { kind: 'sound', char: 'a', type: 'audio/wav', bytes: SOUND_A },
];

test("a whole backup carries the OT's voice recordings, and restoring it replaces the device's", () => {
  const backup = parseBackup(encodeBackup(everythingBackup([ivy], [], [], SAVED, undefined, clips)));
  assert.deepEqual(
    backup.clips.map((r) => [r.kind, r.char, r.type]),
    [
      ['name', 'a', 'audio/wav'],
      ['sound', 'a', 'audio/wav'],
    ],
  );
  assert.deepEqual(backup.clips[0]!.bytes, SAY_A);
  assert.deepEqual(backup.clips[1]!.bytes, SOUND_A);
  const onDevice = [clipKey('name', 'b'), clipKey('name', 'a')];
  const plan = planRestore(backup, [], onDevice);
  assert.deepEqual(plan.deleteKeys, ['recording:name:b', 'recording:name:a']);
  assert.equal(plan.clips.length, 2);
});

test("a child's file brings the OT's recordings, adding only those the device does not have", () => {
  const backup = parseBackup(encodeBackup(childBackup(ivy, [], [], SAVED, undefined, clips)));
  assert.equal(backup.clips.length, 2);
  const plan = planRestore(backup, [leo], [clipKey('name', 'a')]);
  assert.deepEqual(
    plan.clips.map((r) => [r.kind, r.char]),
    [['sound', 'a']],
  );
  assert.deepEqual(plan.deleteKeys, []);
});

// Writing lines are set per child, dotted thirds unless the OT chose plain lines.
test('a backup saved before writing lines existed reads with dotted thirds', () => {
  const older = JSON.parse(encodeBackup(childBackup(ivy, pictures, [], SAVED)));
  delete older.profiles[0].settings.writingLines;
  assert.equal(parseBackup(JSON.stringify(older)).profiles[0]!.settings.writingLines, 'dotted-thirds');
});

// The guide options asked for: "customisable thickness and options for
// formatting the guide for the letters. So we could turn on and off the opaque
// blue that surrounds the dotted line guide", and the coloured thirds turned
// on and off. They are kept per child and travel in the child's file.
test("a child's file carries the blue band, path width, guide line and thirds colour settings", () => {
  const sam: Profile = {
    ...leo,
    settings: { ...DEFAULT_SETTINGS, showBand: false, pathWidth: 'extra-thin', guideLine: 'extra-thick', thirdsColour: false },
  };
  const read = parseBackup(encodeBackup(childBackup(sam, [], [], SAVED))).profiles[0]!.settings;
  assert.equal(read.showBand, false);
  assert.equal(read.pathWidth, 'extra-thin');
  assert.equal(read.guideLine, 'extra-thick');
  assert.equal(read.thirdsColour, false);
});

test('a backup saved before the guide options existed reads with the band shown, a thin guide line and coloured thirds', () => {
  const older = JSON.parse(encodeBackup(childBackup(ivy, pictures, [], SAVED)));
  for (const key of ['showBand', 'guideLine', 'thirdsColour']) delete older.profiles[0].settings[key];
  older.profiles[0].settings.guideLine = 'enormous';
  const read = parseBackup(JSON.stringify(older)).profiles[0]!.settings;
  assert.equal(read.showBand, true);
  assert.equal(read.guideLine, 'thin');
  assert.equal(read.thirdsColour, true);
});

// "keep spacing between images as it was. Make the background colours ...
// and the pen thickness for the free drawing thicker. Feel free to make all
// this customisable": Picture spacing, Colour fills and Pen thickness are kept
// per child and travel in the child's file.
test("a child's file carries the picture spacing, colour fills and pen thickness settings", () => {
  const sam: Profile = { ...leo, settings: { ...DEFAULT_SETTINGS, pictureSpacing: 'spread', fillStrength: 'light', penThickness: 'extra-thick' } };
  const read = parseBackup(encodeBackup(childBackup(sam, [], [], SAVED))).profiles[0]!.settings;
  assert.equal(read.pictureSpacing, 'spread');
  assert.equal(read.fillStrength, 'light');
  assert.equal(read.penThickness, 'extra-thick');
});

test('a backup saved before those settings existed reads with normal spacing, dark fills and a medium pen', () => {
  const older = JSON.parse(encodeBackup(childBackup(ivy, pictures, [], SAVED)));
  for (const key of ['pictureSpacing', 'fillStrength', 'penThickness']) delete older.profiles[0].settings[key];
  older.profiles[0].settings.penThickness = 'enormous';
  const read = parseBackup(JSON.stringify(older)).profiles[0]!.settings;
  assert.equal(read.pictureSpacing, 'normal');
  assert.equal(read.fillStrength, 'dark');
  assert.equal(read.penThickness, 'medium');
});

test('a backup saved before voice recordings existed reads with none', () => {
  const older = JSON.parse(encodeBackup(everythingBackup([leo], [], [], SAVED, undefined, clips)));
  delete older.clips;
  assert.deepEqual(parseBackup(JSON.stringify(older)).clips, []);
});

// From the approved plan's part "let the OT reword and record each stroke
// tip": her words and her recordings of tips go in whole backups and children's
// files, and older files without them still restore.
const tipWords: TipWordsRecord[] = [
  { char: 't', slot: 'right', start: 'Start under the top line.', strokes: ['Down, and flick.', 'Then give it a belt, left to right.'] },
  { char: 't', slot: 'left', start: 'Start under the top line.', strokes: ['Down, and flick.', 'Then a belt, from the right.'] },
];
const tipClip: ClipRecord = { kind: 'tip', char: 't', type: 'audio/wav', bytes: SAY_A };

test("a whole backup carries the OT's tip words and tip recordings, and restoring it replaces the device's", () => {
  const backup = parseBackup(encodeBackup(everythingBackup([ivy], [], [], SAVED, undefined, [tipClip], tipWords)));
  assert.deepEqual(backup.tipWords, tipWords);
  assert.deepEqual(
    backup.clips.map((r) => [r.kind, r.char]),
    [['tip', 't']],
  );
  assert.deepEqual(backup.clips[0]!.bytes, SAY_A);
  const onDevice = [ownTipKey('a', 'right'), clipKey('tip-left', 'X')];
  const plan = planRestore(backup, [], onDevice);
  assert.deepEqual(plan.deleteKeys, onDevice);
  assert.deepEqual(plan.tipWords, tipWords);
});

test("a child's file brings the OT's tip words and recordings, adding only those the device does not have", () => {
  const backup = parseBackup(encodeBackup(childBackup(ivy, [], [], SAVED, undefined, [tipClip], tipWords)));
  assert.equal(backup.tipWords.length, 2);
  const plan = planRestore(backup, [leo], [ownTipKey('t', 'right'), clipKey('tip', 't')]);
  assert.deepEqual(plan.tipWords, [tipWords[1]]);
  assert.deepEqual(plan.clips, []);
  assert.deepEqual(plan.deleteKeys, []);
});

test('a backup saved before tip words existed reads with none', () => {
  const older = JSON.parse(encodeBackup(everythingBackup([leo], [], [], SAVED, undefined, clips, tipWords)));
  delete older.tipWords;
  const read = parseBackup(JSON.stringify(older));
  assert.deepEqual(read.tipWords, []);
  assert.equal(read.clips.length, 2);
});

test('damaged tip words are refused with a message for the OT', () => {
  const file = JSON.parse(encodeBackup(everythingBackup([leo], [], [], SAVED, undefined, [], tipWords)));
  file.tipWords[0].slot = 'middle';
  assert.throws(() => parseBackup(JSON.stringify(file)), { message: "A stroke tip's words in this file are damaged." });
});

test('a task is done once each of its letters is traced the set number of times', () => {
  let task = setTask(['a', 't'], 2)!;
  task = recordFinish(task, 'a');
  task = recordFinish(task, 'b');
  assert.equal(letterDone(task, 'a'), false);
  task = recordFinish(task, 'a');
  task = recordFinish(task, 'a');
  assert.equal(task.done.a, 2);
  assert.equal(task.done.b, undefined);
  assert.equal(taskDone(task), false);
  task = recordFinish(recordFinish(task, 't'), 't');
  assert.equal(taskDone(task), true);
});

// The free drawing setting from the ask for "free drawing, not committed to
// line path, especially in the 4 and 5 star sections of the 5 star mode": set
// per child (Off, Stars 4 and 5, Every tracing) and carried in their file.
test("a child's file carries their free drawing setting, and one saved before it existed, or damaged, reads as off", () => {
  const sam: Profile = { ...leo, settings: { ...DEFAULT_SETTINGS, freeDrawing: 'stars-4-5' } };
  assert.equal(parseBackup(encodeBackup(childBackup(sam, [], [], SAVED))).profiles[0]!.settings.freeDrawing, 'stars-4-5');
  const older = JSON.parse(encodeBackup(childBackup(sam, [], [], SAVED)));
  delete older.profiles[0].settings.freeDrawing;
  assert.equal(parseBackup(JSON.stringify(older)).profiles[0]!.settings.freeDrawing, 'off');
  older.profiles[0].settings.freeDrawing = 'sometimes';
  assert.equal(parseBackup(JSON.stringify(older)).profiles[0]!.settings.freeDrawing, 'off');
});
