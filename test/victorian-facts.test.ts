// The stroke data must match the Victorian facts table, docs/victoria-letters.md,
// read from the Department of Education's charts (PLAN.md, "Getting the strokes
// right", step 3: a wrong letter fails the build). Every expected value below is
// typed from that table, not from the stroke data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sampleStroke, type Point, type SampledStroke } from '../src/engine/geometry.ts';
import { findLetter } from '../src/letters/victorian.ts';

function strokesOf(char: string): SampledStroke[] {
  const letter = findLetter(char);
  assert.ok(letter, `letter ${char} exists`);
  return letter.strokes.map(sampleStroke);
}

function start(s: SampledStroke): Point {
  return s.points[0]!;
}

function end(s: SampledStroke): Point {
  return s.points[s.points.length - 1]!;
}

/** Direction of travel, in degrees anticlockwise from rightwards, over the last `span` units. */
function exitAngle(s: SampledStroke, span = 0.1): number {
  const back = s.points[Math.max(0, s.points.length - 1 - Math.round(span / 0.01))]!;
  const e = end(s);
  return (Math.atan2(e.y - back.y, e.x - back.x) * 180) / Math.PI;
}

/** Signed turning between arc lengths, in degrees; positive is anticlockwise. */
function turning(s: SampledStroke, from: number, to: number): number {
  let total = 0;
  const i0 = Math.max(1, Math.round(from / 0.01));
  const i1 = Math.min(s.points.length - 2, Math.round(to / 0.01));
  for (let i = i0; i <= i1; i++) {
    const a = s.points[i - 1]!;
    const b = s.points[i]!;
    const c = s.points[i + 1]!;
    const d1 = Math.atan2(b.y - a.y, b.x - a.x);
    const d2 = Math.atan2(c.y - b.y, c.x - b.x);
    let d = d2 - d1;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    total += d;
  }
  return (total * 180) / Math.PI;
}

/** The sharpest change of direction between neighbouring samples, in degrees. */
function sharpestTurn(s: SampledStroke): number {
  let worst = 0;
  for (let i = 1; i < s.points.length - 1; i++) {
    const t = Math.abs(turning(s, i * 0.01, i * 0.01));
    worst = Math.max(worst, t);
  }
  return worst;
}

const isDiagonalExit = (angle: number) => angle >= 25 && angle <= 65;
const isHorizontalExitAtBodyTop = (s: SampledStroke) =>
  Math.abs(exitAngle(s)) <= 15 && Math.abs(end(s).y - 1) <= 0.1;

test('a: one stroke from 1 o\'clock, anticlockwise round, back up, down, diagonal exit', () => {
  const [s, ...rest] = strokesOf('a');
  assert.equal(rest.length, 0, 'a is one stroke');
  const p = start(s!);
  assert.ok(p.y >= 0.75 && p.y <= 1.0, `starts just under the body top, got y=${p.y}`);
  const xs = s!.points.map((q) => q.x);
  const middle = (Math.min(...xs) + Math.max(...xs)) / 2;
  assert.ok(p.x > middle, '1 o\'clock is on the right of the body');
  // The first move goes left over the top, so the round is anticlockwise.
  assert.ok(s!.points[5]!.x < p.x, 'first movement is to the left');
  assert.ok(turning(s!, 0, s!.length / 2) > 180, 'goes anticlockwise round the bowl');
  // "Back up to the body top, down": the stroke reaches the body top a second time.
  const topTouches = s!.points.filter((q, i) => i > s!.points.length / 3 && q.y >= 0.95);
  assert.ok(topTouches.length > 0, 'goes back up to the body top');
  assert.ok(isDiagonalExit(exitAngle(s!)), `diagonal exit, got ${exitAngle(s!)} degrees`);
});

test('b: one stroke from the ascender top, down, round the bottom like u, open bowl, horizontal exit', () => {
  const [s, ...rest] = strokesOf('b');
  assert.equal(rest.length, 0, 'b is one stroke');
  assert.ok(start(s!).y >= 1.8, 'starts at the ascender top');
  const low = s!.points.reduce((m, q) => (q.y < m.y ? q : m));
  assert.ok(low.y <= 0.05, 'reaches the baseline');
  // The u family rounds the bottom anticlockwise; a printed b would turn
  // back up the stem (a reversal) and then go clockwise.
  assert.ok(turning(s!, 0, s!.length) > 45, 'turns anticlockwise overall');
  assert.ok(sharpestTurn(s!) < 90, 'never doubles back on itself');
  // Open bowl: the stroke ends away from the stem at the body top.
  const stemAtBodyTop = s!.points.find((q) => q.y <= 1.0)!;
  assert.ok(end(s!).x - stemAtBodyTop.x >= 0.5, 'the bowl does not close back to the stem');
  assert.ok(isHorizontalExitAtBodyTop(s!), `horizontal exit at the body top, got ${exitAngle(s!)} degrees`);
});

test('t: stem from above the body top with a diagonal exit, then a crossbar left to right', () => {
  const strokes = strokesOf('t');
  assert.equal(strokes.length, 2, 't is two strokes');
  const [stem, bar] = strokes as [SampledStroke, SampledStroke];
  const p = start(stem);
  assert.ok(p.y > 1.05 && p.y < 1.8, `starts above the body top and below the ascender top, got y=${p.y}`);
  assert.ok(stem.points[10]!.y < p.y, 'stem goes down');
  assert.ok(isDiagonalExit(exitAngle(stem)), `stem has a diagonal exit, got ${exitAngle(stem)} degrees`);
  const q = start(bar);
  const stemX = stem.points.find((r) => r.y <= 1.0)!.x;
  assert.ok(q.x < stemX, 'crossbar starts left of the stem');
  assert.ok(Math.abs(q.y - 1) <= 0.1, 'crossbar is at the body top');
  assert.ok(end(bar).x > stemX, 'crossbar is drawn left to right, across the stem');
  assert.ok(isHorizontalExitAtBodyTop(bar), 'crossbar ends with a horizontal exit');
});
