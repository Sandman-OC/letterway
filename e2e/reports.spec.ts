// Journeys for PLAN.md's reports piece: "Every attempt saved, replay with a
// colour per stroke, progress grid, printable summary", and "one file holds a
// child's profile, pictures and history".
import { devices, expect, test, type Page } from '@playwright/test';
import { join } from 'node:path';
import { addChild, drag, evidence, gamesOff, openCharacter, openOtArea, strokePath, traceStroke } from './helpers.ts';

/**
 * Traces t as a child might: first a touch that misses the start dot, then
 * each of its two strokes in two moves, lifting half way. Five touches in all.
 */
async function traceT(page: Page): Promise<void> {
  await openCharacter(page, 't');
  await strokePath(page, 0);
  const box = (await page.getByTestId('trace-host').boundingBox())!;
  await drag(page, [
    { x: box.x + 40, y: box.y + box.height - 40 },
    { x: box.x + 120, y: box.y + box.height - 60 },
  ]);
  for (let i = 0; i < 2; i++) {
    await traceStroke(page, i, 0.55);
    const path = await strokePath(page, i);
    await drag(page, path.slice(Math.round(path.length * 0.55) - 1));
  }
  await expect(page.getByRole('status')).toContainText('Well done');
}

async function openReport(page: Page, name: string): Promise<void> {
  await openOtArea(page);
  await page.getByRole('button', { name: new RegExp(`^${name}`) }).click();
  await page.getByRole('button', { name: `${name}'s report` }).click();
  await expect(page.getByTestId('report-summary')).toBeVisible();
}

test('every tracing is saved, finished or not, and the report replays it with a colour per touch and prints a summary', async ({ page }) => {
  await page.goto('/');
  await openOtArea(page);
  await addChild(page, 'Ivy');
  await gamesOff(page);
  await page.getByRole('button', { name: 'Start tracing as Ivy' }).click();

  await traceT(page);
  // b left part way: half of its one stroke, then Back.
  await page.getByRole('button', { name: 'Back' }).click();
  await openCharacter(page, 'b');
  await traceStroke(page, 0, 0.4);
  await page.getByRole('button', { name: 'Back' }).click();

  await openReport(page, 'Ivy');
  await expect(page.getByTestId('report-summary')).toContainText('2 tracings of 2 characters');
  await expect(page.getByTestId('report-summary')).toContainText('1 finished');
  const lower = page.getByRole('group', { name: 'Lower case' });
  await expect(lower.getByRole('button', { name: 't: 1 finished of 1 try' })).toBeVisible();
  await expect(lower.getByRole('button', { name: 'b: 0 finished of 1 try' })).toBeVisible();
  await expect(lower.getByRole('button', { name: 'a: not traced yet' })).toBeVisible();
  await evidence(page, 'report-grid');

  await lower.getByRole('button', { name: 'b: 0 finished of 1 try' }).click();
  await expect(page.getByRole('region', { name: 'Tracings of b' })).toContainText('Left part way');

  await lower.getByRole('button', { name: 't: 1 finished of 1 try' }).click();
  const tracings = page.getByRole('region', { name: 'Tracings of t' });
  await expect(tracings).toContainText('Finished in');
  await expect(tracings).toContainText('missed the start 1 time');
  await tracings.getByRole('button', { name: 'Replay' }).click();
  const replay = page.getByTestId('replay');
  await expect(replay).toHaveAttribute('data-state', 'playing');
  await expect(replay).toHaveAttribute('data-state', 'ended', { timeout: 15_000 });
  await replay.scrollIntoViewIfNeeded();
  await evidence(page, 'report-replay');

  // Five touches, five lines, each its own colour, keyed in order.
  const colours = await replay.locator('[data-line]').evaluateAll((els) => els.map((e) => getComputedStyle(e).stroke));
  expect(colours).toHaveLength(5);
  expect(new Set(colours).size).toBe(5);
  // The touch that missed the start dot lies off the letter, and the replay still frames it.
  const frame = (await replay.locator('svg').boundingBox())!;
  const missed = (await replay.locator('[data-line="1"]').boundingBox())!;
  expect(missed.x).toBeGreaterThanOrEqual(frame.x);
  expect(missed.y + missed.height).toBeLessThanOrEqual(frame.y + frame.height);
  await expect(replay.locator('.line-key li')).toHaveText([
    'Missed the start of stroke 1',
    'Stroke 1',
    'Stroke 1',
    'Stroke 2',
    'Stroke 2',
  ]);

  await page.emulateMedia({ media: 'print' });
  const sheet = page.getByTestId('report-sheet');
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole('heading', { level: 1 })).toHaveText('Ivy: handwriting report');
  await expect(sheet.locator('tbody tr')).toHaveText([/^b\s*1\s*0/, /^t\s*1\s*1/]);
  await expect(page.getByRole('button', { name: 'Replay' })).toBeHidden();
  await page.setViewportSize({ width: 794, height: 1123 });
  await evidence(page, 'report-print');
});

test("a child's file carries their saved tracings to another device's report", async ({ page, browser }, info) => {
  await page.goto('/');
  await openOtArea(page);
  await addChild(page, 'Leo');
  await gamesOff(page);
  await page.getByRole('button', { name: 'Start tracing as Leo' }).click();
  await traceT(page);

  await openOtArea(page);
  await page.getByRole('button', { name: /^Leo/ }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: "Save this child's file" }).click();
  const file = await download;
  const saved = join(info.outputDir, file.suggestedFilename());
  await file.saveAs(saved);

  const { baseURL } = test.info().project.use;
  const context = await browser.newContext({ ...devices['iPad Pro 11 landscape'], baseURL, locale: 'en-AU' });
  const family = await context.newPage();
  await family.goto('/');
  await openOtArea(family, '1357');
  await family.getByRole('button', { name: 'Backup and sharing' }).click();
  await family.getByTestId('open-backup').setInputFiles(saved);
  await family.getByRole('button', { name: 'Add Leo' }).click();
  await family.getByRole('button', { name: 'Back' }).click();
  await family.getByRole('button', { name: /^Leo/ }).click();
  await family.getByRole('button', { name: "Leo's report" }).click();
  await expect(family.getByTestId('report-summary')).toContainText('1 tracing of 1 character');
  await family.getByRole('group', { name: 'Lower case' }).getByRole('button', { name: 't: 1 finished of 1 try' }).click();
  await family.getByRole('button', { name: 'Replay' }).click();
  await expect(family.getByTestId('replay').locator('[data-line]')).toHaveCount(5);
  await context.close();
});
