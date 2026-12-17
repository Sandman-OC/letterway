// Journeys for Letter Show, the writing game the plan for new letter-writing
// games asked for: "write a letter repeatedly and there will be an animation
// and action above associated with a word starting with that letter".
import { expect, test, type Page } from '@playwright/test';
import { addChild, drag, evidence, openOtArea, recordSpeech, spoken, strokePath, traceStroke } from './helpers.ts';

// A device as it comes, with the reward games on as they ship: a round must not play one.
test.use({ storageState: { cookies: [], origins: [] } });

/** Traces the letter on screen once, each stroke in two moves, as a child lifts and carries on. */
async function traceOnce(page: Page): Promise<void> {
  await strokePath(page, 0);
  const strokes = await page.evaluate(() => [0, 1, 2, 3].filter((i) => window.__traceView!.clientPath(i).length > 0).length);
  for (let i = 0; i < strokes; i++) {
    await traceStroke(page, i, 0.55);
    const path = await strokePath(page, i);
    await drag(page, path.slice(Math.round(path.length * 0.55) - 1));
  }
}

function gameGroup(page: Page, legend: string) {
  return page.getByRole('region', { name: 'Reward games' }).getByRole('group', { name: legend, exact: true });
}

async function openLetterShow(page: Page, letter: string): Promise<void> {
  await page.getByRole('button', { name: 'Games', exact: true }).click();
  await page.getByRole('button', { name: 'Letter Show' }).click();
  await page.getByRole('button', { name: `Play ${letter}`, exact: true }).click();
}

test('tracing a five times plays five apple scenes, the finale and Well done, and saves five tracings', async ({ page }) => {
  await recordSpeech(page);
  await page.goto('/');
  await openOtArea(page);
  await addChild(page, 'Ivy');
  await expect(gameGroup(page, 'Writing games').getByLabel('On')).toBeChecked();
  await expect(gameGroup(page, 'Letters a round').getByLabel('5 letters')).toBeChecked();
  await page.getByRole('button', { name: 'Start tracing as Ivy' }).click();

  await openLetterShow(page, 'a');
  const scene = page.getByTestId('show-scene');
  const host = page.getByTestId('trace-host');
  await expect(scene).toHaveAttribute('data-scene', 'apple');
  await expect(page.getByRole('button', { name: 'Say a is for apple' })).toBeVisible();
  // a is spoken as its capital, which voices read as the letter's name.
  await expect.poll(() => spoken(page)).toEqual(['A is for apple']);
  await expect(page.getByRole('img', { name: '0 of 5' })).toBeVisible();

  for (let n = 1; n <= 5; n++) {
    await traceOnce(page);
    await expect(page.getByRole('img', { name: `${n} of 5` })).toBeVisible();
    // A fresh tracing comes after a moment, while the scene plays on; the last stays.
    if (n < 5) await expect(host).toHaveAttribute('data-round', String(n));
    if (n === 1) await evidence(page, 'show-apple-first');
  }
  await expect(scene).toHaveAttribute('data-finale', 'playing');
  await evidence(page, 'show-apple-finale');
  await expect(page.getByRole('status')).toContainText('Well done', { timeout: 20_000 });
  await expect(scene).toHaveAttribute('data-acted', '5');
  await expect(scene).toHaveAttribute('data-finale', 'played');
  for (const name of ['Play again', 'Next letter', 'Choose another']) await expect(page.getByRole('status').getByRole('button', { name })).toBeVisible();
  // The scenes are the reward: no reward game follows a round.
  await page.waitForTimeout(1500);
  await expect(page.getByTestId('game-host')).toHaveCount(0);
  await evidence(page, 'show-apple-done');

  await page.getByRole('button', { name: 'Play again' }).click();
  await expect(page.getByRole('img', { name: '0 of 5' })).toBeVisible();
  await expect(scene).toHaveAttribute('data-acted', '0');

  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await openOtArea(page);
  await page.getByRole('button', { name: /^Ivy/ }).click();
  await page.getByRole('button', { name: "Ivy's report" }).click();
  await expect(page.getByRole('group', { name: 'Lower case' }).getByRole('button', { name: 'a: 5 finished of 5 tries' })).toBeVisible();
});

test("the OT sets a child's round length and can turn the writing games off", async ({ page }) => {
  await page.goto('/');
  await openOtArea(page);
  await addChild(page, 'Leo');
  await gameGroup(page, 'Letters a round').getByText('3 letters', { exact: true }).click();
  await page.getByRole('heading', { name: 'Reward games' }).scrollIntoViewIfNeeded();
  await evidence(page, 'show-ot-settings');
  await page.getByRole('button', { name: 'Start tracing as Leo' }).click();

  await expect(page.getByRole('navigation', { name: 'Activities' }).getByRole('button', { name: 'Games' })).toBeVisible();
  await page.getByRole('button', { name: 'Games', exact: true }).click();
  await evidence(page, 'show-games-list');
  await page.getByRole('button', { name: 'Letter Show' }).click();
  await expect(page.getByRole('region', { name: 'Lower case' }).getByRole('button')).toHaveCount(26);
  await expect(page.getByRole('region', { name: 'Capitals' }).getByRole('button')).toHaveCount(26);
  await evidence(page, 'show-picker');
  await page.getByRole('button', { name: 'Play capital X', exact: true }).click();
  await expect(page.getByTestId('show-scene')).toHaveAttribute('data-scene', 'xray');
  await expect(page.getByRole('img', { name: '0 of 3' })).toBeVisible();

  await openOtArea(page);
  await page.getByRole('button', { name: /^Leo/ }).click();
  await gameGroup(page, 'Writing games').getByText('Off', { exact: true }).click();
  await expect(gameGroup(page, 'Letters a round')).toHaveCount(0);
  await page.getByRole('button', { name: "Back to Leo's tracing" }).click();
  await expect(page.getByRole('navigation', { name: 'Activities' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Games', exact: true })).toHaveCount(0);
});
