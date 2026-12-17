// The trail of pictures while tracing. Asked for: pictures that appear closer
// together as the child draws, about half the gap they had, without piling up
// on tight turns or at the small letter size.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { distance, sampleStroke, type Point } from '../src/engine/geometry.ts';
import { trailSpacing, trailStamps } from '../src/engine/trail.ts';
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

test('at the big size, pictures come 30.6 pixels apart along a line, half the 61.2 they did', () => {
  // A picture on the wide path at the big size: 0.33 body units, 72 pixels across.
  const spacing = trailSpacing(72, BIG);
  const gaps = gapsPx(trailStamps(lineDown().points, spacing), BIG);
  assert.ok(gaps.length > 5, `${gaps.length} gaps`);
  for (const g of gaps) assert.ok(Math.abs(g - 30.6) < 1e-6, `a gap of ${g} pixels`);
});

test('at the small size on the thin path, pictures stay 20 pixels apart rather than 14, so each still shows', () => {
  // A picture on the thin path at the small size: 0.26 body units, 32.9 pixels
  // across, whose half-picture step would be 14 pixels.
  const spacing = trailSpacing(32.9, SMALL);
  const gaps = gapsPx(trailStamps(lineDown().points, spacing), SMALL);
  assert.ok(gaps.length > 5, `${gaps.length} gaps`);
  for (const g of gaps) assert.ok(Math.abs(g - 20) < 1e-6, `a gap of ${g} pixels`);
});

test('no picture lands closer to the one before it than the spacing, round any turn of any letter, numeral or shape', () => {
  // Where a stroke turns sharply or back on itself, as a's stem and n's do,
  // equal steps along the line land two pictures in a row nearer than a step.
  const spacing = trailSpacing(72, BIG);
  for (const c of [...VICTORIAN_LETTERS, ...SHAPES]) {
    for (const [i, def] of c.strokes.entries()) {
      const gaps = gapsPx(trailStamps(sampleStroke(def).points, spacing), BIG);
      for (const g of gaps) assert.ok(g >= 30.6 - 1e-6, `${c.name} stroke ${i + 1}: pictures ${g.toFixed(1)} pixels apart`);
    }
  }
});
