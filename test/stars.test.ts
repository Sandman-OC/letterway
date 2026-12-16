// Stars and the "5 stars" mode in PLAN.md, "How tracing works": five steps
// (wide path with model, medium, thin, start dots only, model hidden), a star
// for each.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { recordTracing, tracingRule, type Progress } from '../src/play/stars.ts';
import { DEFAULT_SETTINGS } from '../src/settings.ts';

test('the five steps get harder in the order the plan gives', () => {
  const five = { ...DEFAULT_SETTINGS, mode: 'five-stars' as const };
  assert.deepEqual(
    [0, 1, 2, 3, 4].map((step) => tracingRule(five, step)),
    [
      { pathWidth: 'wide', guide: 'model' },
      { pathWidth: 'medium', guide: 'model' },
      { pathWidth: 'thin', guide: 'model' },
      { pathWidth: 'medium', guide: 'dots' },
      { pathWidth: 'medium', guide: 'none' },
    ],
  );
});

test("normal mode traces with the child's own path width and model setting", () => {
  assert.deepEqual(tracingRule({ ...DEFAULT_SETTINGS, pathWidth: 'thin', showModel: false }, 3), { pathWidth: 'thin', guide: 'dots' });
});

test('each 5 stars tracing earns the next star; the fifth completes the run and the next run starts again', () => {
  let progress: Progress = {};
  const stars: (number | null)[] = [];
  const complete: boolean[] = [];
  for (let i = 0; i < 6; i++) {
    const f = recordTracing(progress, 'a', 'five-stars');
    progress = f.progress;
    stars.push(f.star);
    complete.push(f.complete);
  }
  assert.deepEqual(stars, [1, 2, 3, 4, 5, 1]);
  assert.deepEqual(complete, [false, false, false, false, true, false]);
  // The best run stays at five while the new run is under way.
  assert.deepEqual(progress.a, { traced: 6, best: 5, step: 1 });
});

test('leaving a run part way keeps the stars earned, and normal tracings earn none', () => {
  let progress = recordTracing({}, 'b', 'five-stars').progress;
  progress = recordTracing(progress, 'b', 'five-stars').progress;
  const normal = recordTracing(progress, 'b', 'normal');
  assert.equal(normal.star, null);
  assert.equal(normal.complete, true);
  assert.deepEqual(normal.progress.b, { traced: 3, best: 2, step: 2 });
});
