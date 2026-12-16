// Pre-writing shapes (PLAN.md, piece 3) follow the directions the Victorian
// letters are built on: lines top to bottom and left to right, round and
// closed shapes anticlockwise, as c, a, d and o are.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sampleStroke } from '../src/engine/geometry.ts';
import { Tracer } from '../src/engine/tracer.ts';
import { SHAPES } from '../src/letters/shapes.ts';

const byName = (id: string) => {
  const s = SHAPES.find((x) => x.char === `shape-${id}`);
  assert.ok(s, id);
  return s;
};

test('every line, zigzag, wave, bridge, cup and loop runs downwards or, level, to the right', () => {
  // Round shapes go anticlockwise instead (next test); a spiral winds outwards.
  for (const shape of SHAPES.filter((s) => s.char !== 'shape-spiral')) {
    for (const [i, def] of shape.strokes.entries()) {
      const s = sampleStroke(def);
      const a = s.points[0]!;
      const b = s.points[s.points.length - 1]!;
      if (Math.hypot(a.x - b.x, a.y - b.y) < 0.05) continue;
      const down = b.y < a.y - 0.05;
      const right = Math.abs(b.y - a.y) <= 0.05 && b.x > a.x;
      assert.ok(down || right, `${shape.name} stroke ${i + 1} goes from (${a.x}, ${a.y}) to (${b.x}, ${b.y})`);
    }
  }
});

test('circle, spiral, square and triangle go anticlockwise', () => {
  for (const id of ['circle', 'spiral', 'square', 'triangle']) {
    const s = sampleStroke(byName(id).strokes[0]!);
    // Shoelace area with y up: positive means anticlockwise.
    let area = 0;
    for (let i = 1; i < s.points.length; i++) {
      const p = s.points[i - 1]!;
      const q = s.points[i]!;
      area += p.x * q.y - q.x * p.y;
    }
    assert.ok(area > 0, `${id} turns anticlockwise`);
  }
});

test('the circle starts at 1 o\'clock and the square and triangle at their top', () => {
  const start = (id: string) => byName(id).strokes[0]!.start;
  const circle = start('circle');
  // Centre (0, 0.7): 1 o'clock is up and to the right of it.
  assert.ok(circle.x > 0.3 && circle.y > 1.3, `circle starts at (${circle.x}, ${circle.y})`);
  for (const id of ['square', 'triangle']) {
    const s = sampleStroke(byName(id).strokes[0]!);
    const top = Math.max(...s.points.map((p) => p.y));
    assert.ok(Math.abs(s.points[0]!.y - top) < 1e-9, `${id} starts at its top`);
  }
});

test('the cross is drawn down first, then across; the slanted cross right-down first', () => {
  const [down, across] = byName('cross').strokes.map(sampleStroke);
  assert.ok(down!.points[0]!.y > down!.points.at(-1)!.y);
  assert.ok(across!.points[0]!.x < across!.points.at(-1)!.x);
  const [first] = byName('x').strokes.map(sampleStroke);
  assert.ok(first!.points[0]!.x < first!.points.at(-1)!.x, 'first slant goes to the right');
});

test('every shape can be traced from its start dot to its end dot', () => {
  for (const shape of SHAPES) {
    const t = new Tracer(shape, { pathWidth: 'medium', offPath: 'stay' });
    for (const def of shape.strokes) {
      const s = sampleStroke(def);
      t.down(s.points[0]!);
      for (let i = 3; i < s.points.length; i += 3) t.move(s.points[i]!);
      t.move(s.points.at(-1)!);
    }
    assert.equal(t.done, true, `${shape.name} finishes`);
  }
});
