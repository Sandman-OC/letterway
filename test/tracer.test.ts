// The tracing rules in PLAN.md, "How tracing works", rules 2 to 6.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { distance, type Point } from '../src/engine/geometry.ts';
import { Tracer, type OffPathRule, type TraceEvent, type TraceOptions } from '../src/engine/tracer.ts';
import { findLetter } from '../src/letters/victorian.ts';

const WIDE: TraceOptions = { pathWidth: 'wide', offPath: 'stay' };

function tracer(char: string, options: TraceOptions = WIDE): Tracer {
  const letter = findLetter(char);
  assert.ok(letter);
  return new Tracer(letter, options);
}

/**
 * A hand following the current stroke from its head: positions about 0.03
 * body units apart (a finger at 120 Hz on a letter 200 pixels tall) and up to
 * 0.04 off the centre line, the wobble of a careful child.
 */
function followStroke(t: Tracer, untilArc = Infinity): TraceEvent[] {
  const stroke = t.stroke!;
  const events: TraceEvent[] = [];
  const startIndex = Math.round(t.progress / 0.01);
  const head = stroke.points[startIndex]!;
  events.push(...t.down(head));
  for (let i = startIndex + 3; i < stroke.points.length; i += 3) {
    if (stroke.arc[i]! > untilArc) break;
    const p = stroke.points[i]!;
    const wobble = 0.04 * Math.sin(i / 7);
    events.push(...t.move({ x: p.x + wobble, y: p.y - wobble / 2 }));
    if (finished(events)) return events;
  }
  if (untilArc === Infinity) events.push(...t.move(stroke.points[stroke.points.length - 1]!));
  return events;
}

const finished = (events: TraceEvent[]) => events.some((e) => e.type === 'stroke-done');

test('touching anywhere but the green start dot does nothing', () => {
  const t = tracer('a');
  const events = t.down({ x: 0.0, y: 0.5 });
  assert.deepEqual(events, [{ type: 'missed' }]);
  assert.equal(t.phase, 'waiting');
  assert.deepEqual(t.move({ x: 0.2, y: 0.3 }), []);
  assert.equal(t.progress, 0);
});

test('following a from its start dot to its end dot finishes the letter', () => {
  const t = tracer('a');
  const events = followStroke(t);
  assert.equal(events[0]!.type, 'started');
  assert.ok(events.some((e) => e.type === 'stroke-done'));
  assert.ok(events.some((e) => e.type === 'letter-done'));
  assert.equal(t.done, true);
});

test('a cannot be short-cut from its start dot to the stem that lies beside it', () => {
  // a starts at 1 o'clock right next to the top of its stem. Without the
  // look-ahead limit, sliding from the start down the stem would finish it.
  const t = tracer('a');
  t.down({ x: 0.71, y: 0.93 });
  const events = [
    ...t.move({ x: 0.66, y: 0.97 }),
    ...t.move({ x: 0.6, y: 0.6 }),
    ...t.move({ x: 0.53, y: 0.2 }),
    ...t.move({ x: 0.95, y: 0.36 }),
  ];
  assert.ok(!events.some((e) => e.type === 'stroke-done'), 'stroke is not finished');
  assert.ok(events.some((e) => e.type === 'off-path'), 'leaving the round counts as off the path');
  assert.ok(t.progress < 0.4, `progress stays near the start, got ${t.progress}`);
});

test('a jump across empty space leaves the path instead of skipping ahead', () => {
  const t = tracer('b');
  t.down({ x: 0.3, y: 2.0 });
  const events = t.move({ x: 1.02, y: 1.0 });
  assert.equal(events.at(-1)?.type, 'off-path');
  assert.ok(!events.some((e) => e.type === 'stroke-done'), 'stroke is not finished');
  // Only the first stretch of the jump lies within the band round the start dot.
  assert.ok(t.progress < 0.25, `progress stays at the start, got ${t.progress}`);
});

// b's key points are the ends of its first three parts; the second ends at
// (0.24, 0.06), after the round at the bottom (src/letters/victorian.ts).
const B_START = { x: 0.3, y: 2.0 };
const B_KEY_AFTER_ROUND = { x: 0.24, y: 0.06 };

/** Traces b part way up its bowl, then slides off to the right. */
function leaveBPartWayUp(rule: OffPathRule): { tracer: Tracer; before: number; leftAt: Point } {
  const t = tracer('b', { pathWidth: 'medium', offPath: rule });
  followStroke(t, 2.5);
  const head = t.head!;
  assert.ok(head.y > 0.2 && head.y < 0.9, `child is part way up the bowl, at y=${head.y}`);
  const before = t.progress;
  const events = t.move({ x: 1.6, y: 0.2 });
  const off = events.find((e) => e.type === 'off-path');
  assert.ok(off, 'sliding away leaves the path');
  assert.ok(!events.some((e) => e.type === 'stroke-done'));
  return { tracer: t, before, leftAt: t.head! };
}

test('off-path rule "stay" keeps the progress made', () => {
  const { tracer: t, before } = leaveBPartWayUp('stay');
  assert.ok(t.progress >= before, `progress ${t.progress} kept from ${before}`);
});

test('off-path rule "last key point" goes back to the last key point passed', () => {
  const { tracer: t } = leaveBPartWayUp('last-key');
  assert.ok(distance(t.head!, B_KEY_AFTER_ROUND) < 0.02, `head at ${JSON.stringify(t.head)}`);
});

test('off-path rule "start" goes back to the start dot', () => {
  const { tracer: t } = leaveBPartWayUp('start');
  assert.ok(distance(t.head!, B_START) < 0.02);
  assert.equal(t.keysPassed, 0);
});

test('after leaving the path, coming back to where it stopped carries on without lifting', () => {
  const { tracer: t, leftAt } = leaveBPartWayUp('stay');
  assert.deepEqual(t.move({ x: 1.0, y: 0.5 }), [], 'still away from the path');
  assert.deepEqual(t.move(leftAt).map((e) => e.type), ['resumed']);
  followStroke(t);
  assert.equal(t.done, true);
});

test('lifting part way carries on only from where the trail stopped', () => {
  const t = tracer('b');
  followStroke(t, 1.0);
  const head = t.head!;
  t.up();
  assert.deepEqual(t.down(B_START), [{ type: 'missed' }], 'the start dot no longer restarts the stroke');
  assert.deepEqual(t.down(head), [{ type: 'resumed', stroke: 0 }]);
});

test('t: the crossbar starts only at its own start dot once the stem is done', () => {
  const t = tracer('t');
  const stem = followStroke(t);
  assert.ok(stem.some((e) => e.type === 'stroke-done' && e.stroke === 0));
  assert.ok(!stem.some((e) => e.type === 'letter-done'), 'one stroke is not the whole t');
  assert.equal(t.phase, 'waiting');
  assert.deepEqual(t.down({ x: 0.2, y: 1.4 }), [{ type: 'missed' }], 'the stem start dot is used up');
  const bar = followStroke(t);
  assert.equal(bar[0]!.type, 'started');
  assert.ok(bar.some((e) => e.type === 'letter-done'));
});

test('thin paths reject a hand that wide paths accept', () => {
  // A hand 0.12 units off the centre line: inside the wide band, outside the thin one.
  const drift = (t: Tracer) => {
    t.down({ x: 0.3, y: 2.0 });
    return t.move({ x: 0.27 + 0.12, y: 1.8 });
  };
  const offPath = (events: TraceEvent[]) => events.some((e) => e.type === 'off-path');
  assert.equal(offPath(drift(tracer('b', { pathWidth: 'wide', offPath: 'stay' }))), false);
  assert.equal(offPath(drift(tracer('b', { pathWidth: 'thin', offPath: 'stay' }))), true);
});
