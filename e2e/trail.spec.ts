// Journeys for the trail's pen line: a line drawn exactly where the hand went,
// so small wobbles show, and thicker where the Apple Pencil presses harder.
import { expect, test } from '@playwright/test';
import { chooseSetting, drag, evidence, layerColour, layerPixelsNear, openCharacter, penDrag, strokePath, trailWidthAt } from './helpers.ts';

// The pen's ink and its pale red off the path (src/ui/traceView.ts).
const INK: [number, number, number] = [0x3b, 0x35, 0x61];
const PALE_RED: [number, number, number] = [0xf4, 0xb6, 0xb0];

const near = (rgb: number[], want: number[]) => rgb.reduce((d, v, i) => d + Math.abs(v - want[i]!), 0) < 24;

test('the pen line draws a wobbly hand where it went, not on the model, about 4 pixels wide, and paints a slip off the path pale red until the next touch', async ({ page }) => {
  await page.goto('/');
  await chooseSetting(page, 'Trail', 'Pen line');
  // Draw only on the model stays on: the pen line follows the hand all the same.
  await openCharacter(page, 'l');
  const centre = await strokePath(page, 0);
  const unit = await page.evaluate(() => window.__traceView!.unitPx);
  // A hand wobbling up to 0.1 body units either side of l's centre line, inside the wide band.
  const wobble = (i: number) => Math.sin(i * 0.8) * 0.1 * unit;
  const hand = centre.map((p, i) => ({ x: p.x + wobble(i), y: p.y }));
  const half = Math.round(hand.length / 2);
  await drag(page, hand.slice(0, half));
  // The sample furthest from the model in the first half, away from the stroke's ends.
  let widest = 2;
  for (let i = 2; i < half - 2; i++) if (Math.abs(wobble(i)) > Math.abs(wobble(widest))) widest = i;
  const finger = hand[widest]!;
  const model = centre[widest]!;
  expect(near(await layerColour(page, 'trail', finger), INK)).toBe(true);
  expect(await trailWidthAt(page, model)).toBe(0);
  // A finger draws the line about 4 pixels wide; across a slanted line a row reads a little wider.
  const width = await trailWidthAt(page, finger);
  expect(width).toBeGreaterThan(3);
  expect(width).toBeLessThan(7);
  await evidence(page, 'pen-l-wobbly');

  // From where it stopped, the hand runs off the path to the right.
  const from = centre[half - 1]!;
  const away = [from, ...[1, 2, 3, 4, 5, 6].map((k) => ({ x: from.x + k * 0.1 * unit, y: from.y }))];
  await drag(page, away);
  expect(await layerPixelsNear(page, 'trail', PALE_RED)).toBeGreaterThan(50);
  await evidence(page, 'pen-l-off-path');
  // The next touch, back on the path, clears the slip and keeps the ink.
  await drag(page, centre.slice(half - 1));
  expect(await layerPixelsNear(page, 'trail', PALE_RED)).toBe(0);
  expect(near(await layerColour(page, 'trail', finger), INK)).toBe(true);
  await expect(page.getByRole('status')).toContainText('Well done');
});

test('two Pencil drags, one light and one hard, draw the pen line at two widths', async ({ page }) => {
  await page.goto('/');
  await chooseSetting(page, 'Trail', 'Pen line');
  await openCharacter(page, 'line down');
  const line = await strokePath(page, 0);
  const cut = Math.round(line.length / 2);
  await penDrag(page, line.slice(0, cut + 1), 0.1);
  await penDrag(page, line.slice(cut), 0.9);
  // Pressure 0.1 draws 0.6 of the line's width and 0.9 draws 1.4 of it (src/engine/trail.ts).
  const light = await trailWidthAt(page, line[Math.round(cut / 2)]!);
  const hard = await trailWidthAt(page, line[Math.round((cut + line.length) / 2)]!);
  expect(light).toBeGreaterThan(1);
  expect(hard / light).toBeGreaterThan(1.8);
  await evidence(page, 'pen-line-down-pressure');
});
