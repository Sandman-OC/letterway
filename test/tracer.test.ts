// The tracing rules in PLAN.md, "How tracing works", rules 2 to 6.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { distance, type Point } from '../src/engine/geometry.ts';
import { HALF_WIDTH, Tracer, type OffPathRule, type TraceEvent, type TraceOptions } from '../src/engine/tracer.ts';
import { findLetter, VICTORIAN_LETTERS } from '../src/letters/victorian.ts';
import { SHAPES } from '../src/letters/shapes.ts';
import { BOX_BOTTOM, BOX_TOP, thirdsWindow } from '../src/ui/writingLines.ts';

const WIDE: TraceOptions = { pathWidth: 'wide', offPath: 'stay' };

function tracer(char: string, options: TraceOptions = WIDE): Tracer {
  const letter = findLetter(char);
  assert.ok(letter);
  return new Tracer(letter, options);
}

/**
 * A hand following the current stroke from its head: positions about 0.03
 * body units apart (a finger at 120 Hz on a letter 200 pixels tall) and up to
 * `wobble` (0.04 unless given) off the centre line, the wobble of a careful child.
 */
function followStroke(t: Tracer, untilArc = Infinity, wobble = 0.04): TraceEvent[] {
  const stroke = t.stroke!;
  const events: TraceEvent[] = [];
  const startIndex = Math.round(t.progress / 0.01);
  const head = stroke.points[startIndex]!;
  events.push(...t.down(head));
  for (let i = startIndex + 3; i < stroke.points.length; i += 3) {
    if (stroke.arc[i]! > untilArc) break;
    const p = stroke.points[i]!;
    const off = wobble * Math.sin(i / 7);
    events.push(...t.move({ x: p.x + off, y: p.y - off / 2 }));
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

test("the dot on i is finished by a touch on its start dot, as a Pencil tap gives no movement", () => {
  const t = tracer('i');
  followStroke(t);
  assert.equal(t.strokeIndex, 1, 'the stem is done and the dot is next');
  const events = t.down(t.head!);
  assert.ok(events.some((e) => e.type === 'stroke-done'));
  assert.ok(events.some((e) => e.type === 'letter-done'));
  assert.equal(t.done, true);
});

// Every character the app offers must be traceable by following its strokes
// (PLAN.md, "How tracing works"): a stroke that doubles back or crosses itself
// must not stall the look-ahead or let it jump.
for (const variant of [
  { form: 'unjoined', hand: 'right' },
  { form: 'joined', hand: 'right' },
  { form: 'unjoined', hand: 'left' },
  { form: 'joined', hand: 'left' },
] as const) {
  test(`every ${variant.form} ${variant.hand}-handed character can be traced stroke by stroke on the thin path`, () => {
    for (const base of VICTORIAN_LETTERS) {
      const letter = findLetter(base.char, variant)!;
      const t = new Tracer(letter, { pathWidth: 'thin', offPath: 'stay' });
      for (let i = 0; i < letter.strokes.length; i++) {
        const events = followStroke(t);
        assert.ok(
          !events.some((e) => e.type === 'off-path'),
          `${base.char} stroke ${i + 1}: a careful hand left the path at ${t.progress.toFixed(2)} of ${t.stroke?.length.toFixed(2)}`,
        );
        assert.ok(finished(events), `${base.char} stroke ${i + 1} finishes`);
      }
      assert.equal(t.done, true, `${base.char} is done`);
    }
  });
}

// The path width in five steps, from the ask for "customisable thickness" of
// the guide: the narrowest and the widest band must both let a careful hand
// finish every character. A zoomed view narrows the band and the hand's wobble
// alike in body units, so the unzoomed case stands for every zoom. The hand
// wobbles the same share of the band as the usual careful hand does on the
// thin path: an OT picks the narrowest path for a steadier hand.
for (const pathWidth of ['extra-thin', 'extra-wide'] as const) {
  const wobble = 0.04 * Math.min(1, HALF_WIDTH[pathWidth] / HALF_WIDTH.thin);
  test(`every character can be traced stroke by stroke on the ${pathWidth} path`, () => {
    for (const base of VICTORIAN_LETTERS) {
      const t = new Tracer(base, { pathWidth, offPath: 'stay' });
      for (let i = 0; i < base.strokes.length; i++) {
        const events = followStroke(t, Infinity, wobble);
        assert.ok(!events.some((e) => e.type === 'off-path'), `${base.char} stroke ${i + 1} stays on the path`);
        assert.ok(finished(events), `${base.char} stroke ${i + 1} finishes`);
      }
      assert.equal(t.done, true, `${base.char} is done`);
    }
  });
}

// The trace view zooms each letter into the thirds it uses and narrows the band
// in body units to keep its width on screen. A careful hand's wobble shrinks the
// same way, but the letter's shape does not: where a stroke turns back along its
// own line (h, k, m, w, U, W, 9) the way back lay nearest the hand before the
// turn, and progress jumped past it. Each zoom here is the deepest the view gives.
test('every character can be traced on the thin path at its own zoom, with the wobble a careful hand has on screen', () => {
  for (const base of VICTORIAN_LETTERS) {
    const ys = new Tracer(base, WIDE).strokes.flatMap((s) => s.points.map((p) => p.y));
    const view = thirdsWindow(ys);
    const zoom = (BOX_TOP - BOX_BOTTOM) / (view.top - view.bottom);
    const t = new Tracer(base, { pathWidth: 'thin', offPath: 'stay' });
    t.bandScale = zoom;
    for (let i = 0; i < base.strokes.length; i++) {
      const events = followStroke(t, Infinity, 0.04 / zoom);
      assert.ok(!events.some((e) => e.type === 'off-path'), `${base.char} at ${zoom.toFixed(2)} times, stroke ${i + 1} stays on the path`);
      assert.ok(finished(events), `${base.char} stroke ${i + 1} finishes`);
    }
    assert.equal(t.done, true, `${base.char} is done`);
  }
});

test('the extra thin path rejects a hand the thin path accepts, and the extra wide path accepts one the wide path rejects', () => {
  // b's stem runs straight down x = 0.27 from y = 2.0 (see the drift test above).
  // Half widths: extra thin 0.055, thin 0.09, wide 0.22, extra wide 0.3.
  const drift = (pathWidth: TraceOptions['pathWidth'], off: number) => {
    const t = tracer('b', { pathWidth, offPath: 'stay' });
    t.down({ x: 0.3, y: 2.0 });
    return t.move({ x: 0.27 + off, y: 1.8 }).some((e) => e.type === 'off-path');
  };
  assert.equal(drift('thin', 0.07), false);
  assert.equal(drift('extra-thin', 0.07), true);
  assert.equal(drift('wide', 0.26), true);
  assert.equal(drift('extra-wide', 0.26), false);
});

test('easier key points let a corner be rounded off that the usual band refuses', () => {
  // PLAN.md lists "easier key points" among the OT's settings. The square's
  // first corner is at (-0.8, -0.1); (-0.57, 0.13) cuts inside it, 0.23 from
  // both sides: outside the wide band (0.22), inside it widened at a corner.
  const square = SHAPES.find((s) => s.char === 'shape-square')!;
  const cut = (easyKeys: boolean) => {
    const t = new Tracer(square, { ...WIDE, easyKeys });
    t.down({ x: -0.8, y: 1.5 });
    for (let y = 1.45; y >= 0.4; y -= 0.05) t.move({ x: -0.8, y });
    const events = [...t.move({ x: -0.57, y: 0.13 }), ...t.move({ x: -0.3, y: -0.1 })];
    return { events, progress: t.progress };
  };
  const usual = cut(false);
  assert.ok(usual.events.some((e) => e.type === 'off-path'), 'the usual band counts the cut as leaving the path');
  const easy = cut(true);
  assert.ok(!easy.events.some((e) => e.type === 'off-path'), 'easier key points accept it');
  // Down the side (1.6) and half way along the bottom (0.5).
  assert.ok(easy.progress > 2.0, `progress carries on along the bottom, got ${easy.progress}`);
});

// The zoomed trace view keeps the band its unzoomed width on screen (the plan's
// answer to "Should the path band, dots and pictures grow with the zoom?": keep
// today's size), so the off-path rule narrows in body units by the zoom.
test('zoomed 2.2 times, a hand 0.15 off l\'s stem is off the wide path, though it is inside unzoomed', () => {
  for (const [bandScale, leaves] of [[1, false], [2.2, true]] as const) {
    const t = tracer('l');
    t.bandScale = bandScale;
    const stroke = t.stroke!;
    const events = [...t.down(stroke.points[0]!)];
    // The wide band's half-width is 0.22; zoomed 2.2 times it is 0.1.
    for (let i = 3; i < stroke.points.length; i += 3) {
      const p = stroke.points[i]!;
      events.push(...t.move({ x: p.x + 0.15, y: p.y }));
    }
    assert.equal(events.some((e) => e.type === 'off-path'), leaves, `zoom ${bandScale}`);
  }
});
