import type { Page } from '@playwright/test';
import { join } from 'node:path';

interface Point {
  x: number;
  y: number;
}

/** The centre line of stroke `index` of the letter on screen, in page coordinates. */
export async function strokePath(page: Page, index: number): Promise<Point[]> {
  // The surface appears once the letter's picture has been decoded.
  await page.waitForFunction(() => window.__traceView !== undefined);
  return page.evaluate((i) => window.__traceView!.clientPath(i), index);
}

/** Presses at the first point, moves through the rest and lifts, as one stroke of a hand. */
export async function drag(page: Page, points: Point[]): Promise<void> {
  const [first, ...rest] = points;
  if (!first) throw new Error('no points to drag through');
  await page.mouse.move(first.x, first.y);
  await page.mouse.down();
  for (const p of rest) await page.mouse.move(p.x, p.y);
  await page.mouse.up();
}

export async function traceStroke(page: Page, index: number, upTo = 1): Promise<void> {
  const path = await strokePath(page, index);
  await drag(page, path.slice(0, Math.max(2, Math.round(path.length * upTo))));
}

/** How many pixels of the trail layer have anything drawn on them. */
export function trailPixels(page: Page): Promise<number> {
  return page.evaluate(() => {
    const c = document.querySelector<HTMLCanvasElement>('canvas.trace-trail')!;
    const data = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i]! > 0) n++;
    return n;
  });
}

/** Saves a screenshot to the evidence folder when E2E_EVIDENCE_DIR is set. */
export async function evidence(page: Page, name: string): Promise<void> {
  const dir = process.env.E2E_EVIDENCE_DIR;
  if (!dir) return;
  // The canvases draw on the next animation frame; let two pass first.
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await page.screenshot({ path: join(dir, `${name}.png`) });
}

/** Presses a PIN on the OT area's keypad. */
export async function pressPin(page: Page, pin: string): Promise<void> {
  for (const d of pin) await page.getByRole('button', { name: d, exact: true }).click();
}

/** Opens the OT area from home, choosing `pin` on the first visit and entering it after. */
export async function openOtArea(page: Page, pin = '2580'): Promise<void> {
  await page.getByRole('button', { name: 'OT area' }).click();
  const choosing = page.getByRole('heading', { name: 'Choose a 4-digit PIN for the OT area' });
  await choosing.or(page.getByRole('heading', { name: 'Enter the OT PIN' })).waitFor();
  if (await choosing.isVisible()) {
    await pressPin(page, pin);
    await page.getByRole('heading', { name: 'Enter the same PIN again' }).waitFor();
  }
  await pressPin(page, pin);
  await page.getByRole('heading', { name: 'Children' }).waitFor();
}

/** Adds a child from the OT area's front page; leaves their page open. */
export async function addChild(page: Page, name: string): Promise<void> {
  await page.getByLabel("Child's name").fill(name);
  await page.getByRole('button', { name: 'Add child' }).click();
  await page.locator('.bar-title', { hasText: name }).waitFor();
}

/** Two 4:3 pictures, shaped like camera photos, that look nothing alike in a screenshot. */
export const PICTURES = {
  apple: join(import.meta.dirname, 'fixtures', 'apple.png'),
  boat: join(import.meta.dirname, 'fixtures', 'boat.png'),
};
