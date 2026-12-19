// Free drawing's recogniser (src/engine/recognise.ts), from the ask for "free
// drawing, not committed to line path, especially in the 4 and 5 star
// sections" with the app recognising the linework, and its approved plan: the
// Victorian formation (start, direction, shape, end, order, thirds) must be
// right to earn the star; a look-alike or mirror letter is named on a miss.
//
// The handwriting is real: adult pen samples from UJI Pen Characters (see
// fixtures/uji-pen-characters.json for its credit and CC BY 4.0 licence), and
// tracings recorded by the app in WebKit (recorded-b.json, recorded-i.json and
// attempt-t.json, whose t was lifted part way through each stroke). The UJI
// samples were chosen by eye: most as formed the Victorian way (one stroke,
// a, c and d from about one o'clock anticlockwise, e from the middle, s from
// the top right), and a few as started somewhere else.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Point } from '../src/engine/geometry.ts';
import { sampleStroke } from '../src/engine/geometry.ts';
import { alikeChars, freeTip, recognise } from '../src/engine/recognise.ts';
import { findLetter, type CharacterDef } from '../src/letters/victorian.ts';
import type { PenLine } from '../src/reports/attempt.ts';

interface UjiSample {
  char: string;
  writer: number;
  take: number;
  strokes: [number, number][][];
}

const fixture = (name: string) => JSON.parse(readFileSync(join(import.meta.dirname, 'fixtures', name), 'utf8'));
const uji = fixture('uji-pen-characters.json').samples as UjiSample[];
const letter = (c: string) => findLetter(c)!;
const alikes = (c: string) => alikeChars(c).map(letter);

/**
 * A UJI sample written on the thirds as a child would write the letter: its
 * height spanning the letter's own thirds (b from the baseline to the top
 * line, a in the body third), in body units with y up.
 */
function onTheLines(s: UjiSample, as: CharacterDef = letter(s.char)): Point[][] {
  const model = as.strokes.flatMap((d) => sampleStroke(d).points);
  const top = Math.max(...model.map((p) => p.y));
  const bottom = Math.min(...model.map((p) => p.y));
  const mid = (Math.min(...model.map((p) => p.x)) + Math.max(...model.map((p) => p.x))) / 2;
  const all = s.strokes.flat();
  const ys = all.map(([, y]) => -y);
  const xs = all.map(([x]) => x);
  const k = (top - bottom) / (Math.max(...ys) - Math.min(...ys));
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  return s.strokes.map((st) => st.map(([x, y]) => ({ x: mid + (x - cx) * k, y: bottom + (-y - Math.min(...ys)) * k })));
}

/** A recorded tracing's touches; `counted` only leaves out touches that missed the start dot. */
function touches(lines: PenLine[], counted = true): Point[][] {
  return lines
    .filter((l) => !counted || l.counted)
    .map((l) => {
      const out: Point[] = [];
      for (let i = 0; i + 2 < l.points.length; i += 3) out.push({ x: l.points[i]!, y: l.points[i + 1]! });
      return out;
    });
}

const reversed = (t: Point[][]) => t.map((s) => [...s].reverse()).reverse();
const name = (s: UjiSample) => `${s.char} by writer ${s.writer} (take ${s.take})`;
const victorianWay = uji.filter((s) => !['a:8:1', 'a:8:2', 's:10:1', 'd:2:1'].includes(`${s.char}:${s.writer}:${s.take}`));
const otherStart = uji.filter((s) => ['a:8:1', 'a:8:2', 's:10:1', 'd:2:1'].includes(`${s.char}:${s.writer}:${s.take}`));

const recordedB = touches(fixture('recorded-b.json').lines);
const recordedI = touches(fixture('recorded-i.json').lines);
const recordedT = fixture('attempt-t.json').lines as PenLine[];

test('adult pen letters formed the Victorian way earn the star at stars 4 and 5', () => {
  assert.equal(victorianWay.length, 27);
  for (const s of victorianWay) {
    const j = recognise(letter(s.char), onTheLines(s), 'medium', alikes(s.char));
    assert.equal(j.ok, true, `${name(s)}: ${JSON.stringify(j.problem)}`);
  }
});

test('the same letters drawn backwards are refused as going the wrong way, with the tip to go the other way', () => {
  for (const s of victorianWay) {
    const j = recognise(letter(s.char), reversed(onTheLines(s)), 'medium', alikes(s.char));
    assert.deepEqual(j.problem, { kind: 'direction', stroke: 0 }, name(s));
    assert.equal(freeTip(j, letter(s.char)), 'Go the other way. Follow the arrows. Start again at the green dot.');
  }
});

test('letters started somewhere other than the start dot are refused at the start', () => {
  assert.equal(otherStart.length, 4);
  for (const s of otherStart) {
    const j = recognise(letter(s.char), onTheLines(s), 'medium', alikes(s.char));
    assert.deepEqual(j.problem, { kind: 'start', stroke: 0 }, name(s));
  }
});

test('a d drawn when b was asked for is named: "That looks like d"', () => {
  const ds = victorianWay.filter((s) => s.char === 'd');
  assert.equal(ds.length, 6);
  for (const s of ds) {
    const j = recognise(letter('b'), onTheLines(s, letter('b')), 'medium', alikes('b'));
    assert.equal(j.ok, false, name(s));
    assert.equal(j.looksLike, 'd', name(s));
    assert.equal(freeTip(j, letter('b')), 'That looks like d. Start again at the green dot.');
  }
});

test('a b drawn upward is told to go the other way, never that it looks like another letter', () => {
  const j = recognise(letter('b'), reversed(recordedB), 'medium', alikes('b'));
  assert.deepEqual(j.problem, { kind: 'direction', stroke: 0 });
  assert.equal(j.looksLike, null);
});

test('tracings recorded in the app pass, a stroke lifted part way and carried on from where it lifted counting as one', () => {
  // The recorded t has four touches for its two strokes, b two for its one.
  assert.equal(touches(recordedT).length, 4);
  assert.equal(recordedB.length, 2);
  for (const [c, t] of [['t', touches(recordedT)], ['b', recordedB], ['i', recordedI]] as const) {
    assert.deepEqual(recognise(letter(c), t, 'medium').problem, null, c);
  }
});

test('a stray touch far from where the last one lifted is a stroke too many', () => {
  // The recorded t's first touch landed well away from the letter.
  const j = recognise(letter('t'), touches(recordedT, false), 'medium');
  assert.deepEqual(j.problem, { kind: 'count', stroke: 0, detail: 'many' });
  assert.equal(freeTip(j, letter('t')), 't has 2 strokes. Start again at the green dot.');
});

test("t's crossbar drawn before its stem is refused as the wrong order", () => {
  const [stemA, stemB, barA, barB] = touches(recordedT);
  const j = recognise(letter('t'), [barA!, barB!, stemA!, stemB!], 'medium');
  assert.deepEqual(j.problem, { kind: 'order', stroke: 0 });
  assert.equal(freeTip(j, letter('t')), 'Do stroke 1 first. Start again at the green dot.');
});

// A miss on a later stroke names that stroke's problem, and the tip ends by
// sending the child back to stroke 1's green dot to draw the whole letter again.
test("t's crossbar drawn the wrong way, or started in the wrong place, after a good stem is refused on stroke 2, and the tip sends the child back to the green dot", () => {
  const [stemA, stemB, barA, barB] = touches(recordedT);
  const j = recognise(letter('t'), [stemA!, stemB!, ...reversed([barA!, barB!])], 'medium');
  assert.deepEqual(j.problem, { kind: 'direction', stroke: 1 });
  assert.equal(freeTip(j, letter('t')), 'Go the other way. Follow the arrows. Start again at the green dot.');
  // The crossbar drawn the right way but 0.7 body units to the right of its start.
  const moved = recognise(letter('t'), [stemA!, stemB!, ...[barA!, barB!].map((s) => s.map((p) => ({ x: p.x + 0.7, y: p.y })))], 'medium');
  assert.deepEqual(moved.problem, { kind: 'start', stroke: 1 });
  assert.equal(freeTip(moved, letter('t')), 'Start stroke 2 where its arrows begin. Start again at the green dot.');
});

test("i's dot is judged by where it is placed, and a missing dot is a stroke missing", () => {
  const [stemA, stemB, dot] = recordedI;
  assert.deepEqual(recognise(letter('i'), [stemA!, stemB!], 'medium').problem, { kind: 'count', stroke: 0, detail: 'few' });
  // The dot placed beside the top of the stem, a body unit to the right of its place.
  const aside = dot!.map((p) => ({ x: p.x + 1, y: p.y }));
  const j = recognise(letter('i'), [stemA!, stemB!, aside], 'medium');
  assert.deepEqual(j.problem, { kind: 'start', stroke: 1 });
  assert.equal(freeTip(j, letter('i')), 'Put the dot where the model shows it. Start again at the green dot.');
});

test('a b slid sideways and drawn a little bigger still passes; with its stem short of the top third it is refused on the thirds', () => {
  const moved = recordedB.map((s) => s.map((p) => ({ x: p.x * 1.2 + 1.5, y: p.y * 1.2 })));
  assert.equal(recognise(letter('b'), moved, 'medium').ok, true);
  // At 0.7 of its height the stem tops out at 1.4 body units, under the middle of the top third.
  const short = recordedB.map((s) => s.map((p) => ({ x: p.x * 0.7, y: p.y * 0.7 })));
  const j = recognise(letter('b'), short, 'medium');
  assert.deepEqual(j.problem, { kind: 'thirds', stroke: 0, detail: 'tall' });
  assert.equal(freeTip(j, letter('b')), 'Reach up to the top line. Start again at the green dot.');
});

test('the start is judged more loosely on a wider path and more strictly on a thinner one', () => {
  // b begun a third of a body unit down its stem: the first touch's points above y = 1.67 left out.
  const late = [recordedB[0]!.filter((p) => p.y <= 1.67), recordedB[1]!];
  assert.equal(recognise(letter('b'), late, 'wide').ok, true);
  assert.deepEqual(recognise(letter('b'), late, 'extra-thin').problem, { kind: 'start', stroke: 0 });
});
