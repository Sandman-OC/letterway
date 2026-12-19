// Journeys for the stroke directions and guide options asked for: "clearer
// directions for strokes (having the arrow direction of the line be the top
// layer, and have the end point of a particular stroke indicated clearly as
// well, potentially as a circle)", and "customisable thickness and options for
// formatting the guide for the letters. So we could turn on and off the opaque
// blue that surrounds the dotted line guide for a letter".
import { expect, test, type Page } from '@playwright/test';
import { chooseSetting, drag, evidence, layerPixelsNear, openCharacter, strokePath, traceStroke, trailPixels } from './helpers.ts';

const ARROW: [number, number, number] = [0x1d, 0x7a, 0x3a];
const RING: [number, number, number] = [0xe0, 0x44, 0x3a];
const BAND: [number, number, number] = [0xe9, 0xee, 0xf7];
const GUIDE_LINE: [number, number, number] = [0x9a, 0xa7, 0xbd];

/** Pixels of the arrows' green and the end ring's red on the tip layer, the top one. */
async function directions(page: Page): Promise<{ arrows: number; ring: number }> {
  return { arrows: await layerPixelsNear(page, 'tip', ARROW), ring: await layerPixelsNear(page, 'tip', RING) };
}

/** Waits for the demo hand to finish, so the arrows (hidden while it plays) are drawn. */
async function afterDemo(page: Page): Promise<void> {
  await strokePath(page, 0);
  await page.waitForFunction(() => !window.__traceView!.demoPlaying);
}

test('arrows lead along the stroke on the top layer and go as the child passes them; the end ring stays above the pictures', async ({ page }) => {
  await page.goto('/');
  await openCharacter(page, 'c');
  await afterDemo(page);
  const before = await directions(page);
  expect(before.arrows, 'arrows ahead of the start').toBeGreaterThan(0);
  expect(before.ring, 'a red ring on the end').toBeGreaterThan(0);
  await evidence(page, 'guide-c-arrows-start');

  // Part way round c, with the pictures trail drawn behind the finger.
  const path = await strokePath(page, 0);
  await drag(page, path.slice(0, Math.round(path.length * 0.45)));
  expect(await trailPixels(page)).toBeGreaterThan(0);
  const middle = await directions(page);
  expect(middle.arrows, 'arrows still lead along the rest of c').toBeGreaterThan(0);
  expect(middle.ring).toBe(before.ring);
  await evidence(page, 'guide-c-arrows-middle');

  // Nearly at the end: every arrow has been passed, and the ring is still drawn whole.
  await drag(page, path.slice(Math.round(path.length * 0.45) - 1, Math.round(path.length * 0.95)));
  const end = await directions(page);
  expect(end.arrows, 'no arrows left behind the finger').toBe(0);
  // The carry-on ring sits just beside it and may soften a pixel or two of its edge.
  expect(end.ring, 'the ring is still whole above the trail').toBeGreaterThan(before.ring * 0.98);
  await evidence(page, 'guide-c-arrows-end');
});

test('arrows and the end ring hide with the model', async ({ page }) => {
  await page.goto('/');
  await chooseSetting(page, 'Show the model', 'Off');
  await openCharacter(page, 'c');
  await afterDemo(page);
  expect(await directions(page)).toEqual({ arrows: 0, ring: 0 });
});

test('the blue band turns off, leaving the guide line, and going off the path still counts', async ({ page }) => {
  await page.goto('/');
  await openCharacter(page, 'n');
  await afterDemo(page);
  const shown = await layerPixelsNear(page, 'base', BAND, 8);
  expect(shown, 'the band is drawn by default').toBeGreaterThan(10000);
  await page.getByRole('button', { name: 'Back' }).click();

  await chooseSetting(page, 'Blue band', 'Off');
  await openCharacter(page, 'n');
  await afterDemo(page);
  // A few pixels where the guide line's soft edge meets the light green fill pass through near the band's colour.
  expect(await layerPixelsNear(page, 'base', BAND, 8), `no band colour on screen (${shown} with the band)`).toBeLessThan(50);
  expect(await layerPixelsNear(page, 'base', GUIDE_LINE, 8), 'the dotted guide line stays').toBeGreaterThan(0);
  await evidence(page, 'guide-n-band-off');

  // A short-cut straight from the start dot to the end leaves the hidden band: n is not finished.
  const path = await strokePath(page, 0);
  await drag(page, [path[0]!, path[path.length - 1]!]);
  await expect(page.getByRole('status')).toHaveCount(0);
  // Following n's line finishes it.
  await traceStroke(page, 0);
  await expect(page.getByRole('status')).toContainText('Well done');
});

/** Pixels of `rgb` on the base layer of n's trace screen with the setting `legend` at `option`. */
async function drawnWith(page: Page, legend: string, option: string, rgb: [number, number, number]): Promise<number> {
  await chooseSetting(page, legend, option);
  await openCharacter(page, 'n');
  await afterDemo(page);
  const n = await layerPixelsNear(page, 'base', rgb, 8);
  await page.getByRole('button', { name: 'Back' }).click();
  return n;
}

test('each Path width step draws a wider band than the one before', async ({ page }) => {
  await page.goto('/');
  const widths = [];
  for (const option of ['Extra thin', 'Thin', 'Medium', 'Wide', 'Extra wide']) widths.push(await drawnWith(page, 'Path width', option, BAND));
  for (let i = 1; i < widths.length; i++) expect(widths[i]!, `step ${i + 1} against step ${i}: ${widths.join(', ')}`).toBeGreaterThan(widths[i - 1]!);
});

test('each Guide line step draws a thicker dotted line than the one before', async ({ page }) => {
  await page.goto('/');
  const lines = [];
  for (const option of ['Thin', 'Medium', 'Thick', 'Extra thick']) lines.push(await drawnWith(page, 'Guide line', option, GUIDE_LINE));
  for (let i = 1; i < lines.length; i++) expect(lines[i]!, `step ${i + 1} against step ${i}: ${lines.join(', ')}`).toBeGreaterThan(lines[i - 1]!);
  await chooseSetting(page, 'Guide line', 'Extra thick');
  await openCharacter(page, 'n');
  await afterDemo(page);
  await evidence(page, 'guide-n-extra-thick');
});
