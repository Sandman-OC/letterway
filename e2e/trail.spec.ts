// Journeys for the trail: a pen line drawn exactly where the hand went, so
// small wobbles show, and thicker where the Apple Pencil presses harder; then
// "keep spacing between images as it was. Make ... the pen thickness for the
// free drawing thicker. Feel free to make all this customisable": a Picture
// spacing and a Pen thickness setting.
import { expect, test, type Page } from '@playwright/test';
import { afterDraw, chooseSetting, drag, evidence, layerColour, layerPixelsNear, openCharacter, penDrag, strokePath, trailWidthAt } from './helpers.ts';

// The pen's ink and its pale red off the path (src/ui/traceView.ts).
const INK: [number, number, number] = [0x3b, 0x35, 0x61];
const PALE_RED: [number, number, number] = [0xf4, 0xb6, 0xb0];

const near = (rgb: number[], want: number[]) => rgb.reduce((d, v, i) => d + Math.abs(v - want[i]!), 0) < 24;

test('the pen line draws a wobbly hand where it went, not on the model, and paints a slip off the path pale red until the next touch', async ({ page }) => {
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

test('a finger draws the pen line about 8 pixels wide, and Pen thickness draws it about 4, 12 or 16', async ({ page }) => {
  await page.goto('/');
  await chooseSetting(page, 'Trail', 'Pen line');
  // Pixels across at the big size on this iPad. 4 was the pen line's first width, asked to be thicker.
  for (const [choice, px] of [[null, 8], ['Thin', 4], ['Thick', 12], ['Extra thick', 16]] as const) {
    if (choice) {
      await page.getByRole('button', { name: 'Back' }).click();
      await chooseSetting(page, 'Pen thickness', choice);
    }
    await openCharacter(page, 'line down');
    const line = await strokePath(page, 0);
    await drag(page, line.slice(0, Math.round(line.length * 0.8)));
    // Across an upright line a row of pixels reads the line's own width.
    const width = await trailWidthAt(page, line[Math.round(line.length * 0.4)]!);
    const name = choice ?? 'the default';
    expect(width, `${name}: ${width} pixels`).toBeGreaterThan(px - 1.5);
    expect(width, `${name}: ${width} pixels`).toBeLessThan(px + 1.5);
    await evidence(page, `pen-line-down-${choice?.replace(' ', '-').toLowerCase() ?? 'default'}`);
  }
});

/** Counts the pictures and stickers stamped on the trail layer, in `window.__stamps`. */
async function countStamps(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as { __stamps: number };
    w.__stamps = 0;
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (this: CanvasRenderingContext2D, ...args: unknown[]) {
      if (this.canvas.classList.contains('trace-trail')) w.__stamps++;
      return (draw as (...a: unknown[]) => void).apply(this, args);
    } as typeof draw;
  });
}

const stampsSoFar = (page: Page) => page.evaluate(() => (window as unknown as { __stamps: number }).__stamps);

test('Picture spacing stamps pictures under half a picture apart by default, or closer together, or spread out', async ({ page }) => {
  await countStamps(page);
  await page.goto('/');
  const stamps: Record<string, number> = {};
  for (const choice of ['Normal', 'Close together', 'Spread out']) {
    if (choice !== 'Normal') {
      await page.getByRole('button', { name: 'Back' }).click();
      await chooseSetting(page, 'Picture spacing', choice);
    }
    await openCharacter(page, 'line down');
    const line = await strokePath(page, 0);
    await afterDraw(page);
    const before = await stampsSoFar(page);
    // Short of the end dot, so the stroke never finishes and redraws its whole trail.
    await drag(page, line.slice(0, Math.round(line.length * 0.9)));
    await afterDraw(page);
    stamps[choice] = (await stampsSoFar(page)) - before;
    await evidence(page, `pictures-line-down-${choice.replace(' ', '-').toLowerCase()}`);
  }
  // Normal is 0.425 of a picture, Close together 0.12 and Spread out 1 (src/engine/trail.ts):
  // about 3.5 times as many pictures close together, and 2.35 times fewer spread out.
  const close = stamps['Close together']! / stamps.Normal!;
  const spread = stamps.Normal! / stamps['Spread out']!;
  expect(close, JSON.stringify(stamps)).toBeGreaterThan(3);
  expect(close, JSON.stringify(stamps)).toBeLessThan(4);
  expect(spread, JSON.stringify(stamps)).toBeGreaterThan(1.8);
  expect(spread, JSON.stringify(stamps)).toBeLessThan(2.8);
});
