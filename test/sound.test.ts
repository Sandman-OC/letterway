// Voice and sound in PLAN.md (piece 8): "The device's Australian English voice
// for letter names; the OT can record her own voice for letters, sounds and
// words; original sound effects", and the off-path rule "with or without a sound".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chooseClip, type ClipKind } from '../src/sound/clips.ts';
import { effectFor, roadEffectFor } from '../src/sound/effects.ts';
import { DEFAULT_SETTINGS } from '../src/settings.ts';
import { findCharacter } from '../src/letters/shapes.ts';
import { VICTORIAN_LETTERS } from '../src/letters/victorian.ts';
import { spokenName } from '../src/ui/speech.ts';

const kept = (...kinds: ClipKind[]) => new Set(kinds);

test("a letter plays the OT's recording of its name, else the device's voice", () => {
  assert.equal(chooseClip('name', kept('name', 'sound')), 'name');
  assert.equal(chooseClip('name', kept('sound')), 'device');
  assert.equal(chooseClip('name', kept()), 'device');
});

test('with Say set to its sound, a letter plays the recorded sound, falling back to its name', () => {
  assert.equal(chooseClip('sound', kept('name', 'sound')), 'sound');
  assert.equal(chooseClip('sound', kept('name')), 'name');
  // The device's voice cannot make a letter's sound, so it says the name.
  assert.equal(chooseClip('sound', kept()), 'device');
});

// Asked for: the voice says just the letter, such as "x", never "capital x".
test('the device voice says a letter, lower case or capital, as the letter alone', () => {
  assert.equal(spokenName(findCharacter('x')!), 'x.');
  assert.equal(spokenName(findCharacter('X')!), 'x.');
  assert.equal(spokenName(findCharacter('a')!), 'a.');
  assert.equal(spokenName(findCharacter('A')!), 'a.');
  for (const l of VICTORIAN_LETTERS.filter((l) => l.kind !== 'numeral')) assert.match(spokenName(l), /^[a-z]\.$/, l.name);
});

test('tracing milestones play effects; dragging along the path and a missed start play none', () => {
  const on = DEFAULT_SETTINGS;
  assert.equal(effectFor({ type: 'started', stroke: 0 }, on), 'start');
  assert.equal(effectFor({ type: 'stroke-done', stroke: 0 }, on), 'stroke');
  assert.equal(effectFor({ type: 'letter-done' }, on), 'finish');
  assert.equal(effectFor({ type: 'off-path', stroke: 0, rule: 'stay', progress: 0.4 }, on), 'off-path');
  assert.equal(effectFor({ type: 'progress', stroke: 0, progress: 0.4 }, on), null);
  assert.equal(effectFor({ type: 'missed' }, on), null);
  assert.equal(effectFor({ type: 'resumed', stroke: 0 }, on), null);
  // Joined writing carries straight on into the next letter, so no new start sound plays there.
  assert.equal(effectFor({ type: 'started', stroke: 2, joined: true }, on), null);
});

test('the off-path sound has its own switch, apart from the other effects', () => {
  const off = { type: 'off-path', stroke: 0, rule: 'start', progress: 0.4 } as const;
  assert.equal(effectFor(off, { effects: false, offPathSound: true }), 'off-path');
  assert.equal(effectFor(off, { effects: true, offPathSound: false }), null);
  assert.equal(effectFor({ type: 'letter-done' }, { effects: false, offPathSound: true }), null);
});

// Road Trip, from the plan for new writing games: "Leaving the road stops the car
// with a bump, under the child's off-path rule and sound. Finishing a stroke honks."
test("Road Trip honks for a finished stroke and bumps off the road, under the same switches", () => {
  const off = { type: 'off-path', stroke: 0, rule: 'stay', progress: 0.4 } as const;
  assert.equal(roadEffectFor({ type: 'stroke-done', stroke: 0 }, DEFAULT_SETTINGS), 'honk');
  assert.equal(roadEffectFor(off, DEFAULT_SETTINGS), 'bump');
  assert.equal(roadEffectFor({ type: 'started', stroke: 0 }, DEFAULT_SETTINGS), 'start');
  assert.equal(roadEffectFor({ type: 'letter-done' }, DEFAULT_SETTINGS), 'finish');
  assert.equal(roadEffectFor(off, { effects: true, offPathSound: false }), null);
  assert.equal(roadEffectFor({ type: 'stroke-done', stroke: 0 }, { effects: false, offPathSound: true }), null);
});
