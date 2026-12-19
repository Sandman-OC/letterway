// The trail while tracing. Asked for first: "images when drawing to spawn
// closer together, and be significantly less staggered" (an eighth of a
// picture apart), then: "keep spacing between images as it was ... Feel free
// to make all this customisable". So pictures come under half a picture apart
// as they first did, and Picture spacing chooses Close together (an eighth) or
// Spread out (a whole picture) instead. Also a pen line whose width follows the
// Apple Pencil's pressure.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { distance, sampleStroke, type Point } from '../src/engine/geometry.ts';
import { penWidthFactor, trailSpacing, trailStamps } from '../src/engine/trail.ts';
import { VICTORIAN_LETTERS } from '../src/letters/victorian.ts';
import { SHAPES } from '../src/letters/shapes.ts';

// Pixels to the body unit on an iPad Pro 11 in landscape (the end-to-end
// tests' device), read from the trace view's unitPx at each letter size.
const BIG = 218.29;
const SMALL = 126.61;

/** The gaps between one picture and the next, in pixels. */
function gapsPx(at: Point[], scale: number): number[] {
  return at.slice(1).map((p, k) => distance(at[k]!, p) * scale);
}

/** The pre-writing line down: one straight stroke, so steps along it and straight across it agree. */
function lineDown() {
  const shape = SHAPES.find((s) => s.char === 'shape-down');
  assert.ok(shape);
  return sampleStroke(shape.strokes[0]!);
}

test('at the big size, pictures come 30.6 pixels apart along a line, as they did before they came closer', () => {
  // A picture on the wide path at the big size: 0.33 body units, 72 pixels across.
  const spacing = trailSpacing(72, BIG, 'normal');
  const gaps = gapsPx(trailStamps(lineDown().points, spacing), BIG);
  assert.ok(gaps.length > 5, `${gaps.length} gaps`);
  for (const g of gaps) assert.ok(Math.abs(g - 30.6) < 1e-6, `a gap of ${g} pixels`);
});

test('at the small size on the thin path, pictures stay 20 pixels apart rather than 14, so each still shows', () => {
  // A picture on the thin path at the small size: 0.26 body units, 32.9 pixels
  // across, whose under-half-picture step would be 14 pixels.
  const spacing = trailSpacing(32.9, SMALL, 'normal');
  const gaps = gapsPx(trailStamps(lineDown().points, spacing), SMALL);
  assert.ok(gaps.length > 5, `${gaps.length} gaps`);
  for (const g of gaps) assert.ok(Math.abs(g - 20) < 1e-6, `a gap of ${g} pixels`);
});

test('Close together stamps pictures an eighth of a picture apart, 8.64 pixels at the big size and at least 6 at the small', () => {
  const big = gapsPx(trailStamps(lineDown().points, trailSpacing(72, BIG, 'close')), BIG);
  assert.ok(big.length > 20, `${big.length} gaps`);
  for (const g of big) assert.ok(Math.abs(g - 8.64) < 1e-6, `a gap of ${g} pixels`);
  // At the small size on the thin path an eighth of a picture would be 3.9 pixels.
  const small = gapsPx(trailStamps(lineDown().points, trailSpacing(32.9, SMALL, 'close')), SMALL);
  for (const g of small) assert.ok(Math.abs(g - 6) < 1e-6, `a gap of ${g} pixels`);
});

test('Spread out stamps pictures a whole picture apart, 72 pixels at the big size, so each shows whole', () => {
  const gaps = gapsPx(trailStamps(lineDown().points, trailSpacing(72, BIG, 'spread')), BIG);
  assert.ok(gaps.length > 2, `${gaps.length} gaps`);
  for (const g of gaps) assert.ok(Math.abs(g - 72) < 1e-6, `a gap of ${g} pixels`);
});

test('no picture lands closer to the one before it than the spacing, round any turn of any letter, numeral or shape', () => {
  // Where a stroke turns sharply or back on itself, as a's stem and n's do,
  // equal steps along the line land two pictures in a row nearer than a step.
  const spacing = trailSpacing(72, BIG, 'normal');
  for (const c of [...VICTORIAN_LETTERS, ...SHAPES]) {
    for (const [i, def] of c.strokes.entries()) {
      const gaps = gapsPx(trailStamps(sampleStroke(def).points, spacing), BIG);
      for (const g of gaps) assert.ok(g >= 30.6 - 1e-6, `${c.name} stroke ${i + 1}: pictures ${g.toFixed(1)} pixels apart`);
    }
  }
});

test('the pen line runs from half to one and a half times its width with Pencil pressure, and a finger draws it steady', () => {
  // Pressure as the Pencil reports it: 0 at the lightest touch, 0.5 for a usual press, 1 at full.
  assert.equal(penWidthFactor('pen', 0), 0.5);
  assert.equal(penWidthFactor('pen', 0.5), 1);
  assert.equal(penWidthFactor('pen', 1), 1.5);
  // A finger on an iPad reports pressure 0 while it moves, and a mouse 0.5; neither changes the width.
  assert.equal(penWidthFactor('touch', 0), 1);
  assert.equal(penWidthFactor('mouse', 0.5), 1);
});
