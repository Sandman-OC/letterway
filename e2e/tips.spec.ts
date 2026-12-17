// Stroke tips, asked for as "tips ... for kids (preferably audibly, can be
// written at the same time) to remember how to do the strokes of the letters":
// the device's voice says a tip as the demo hand draws, and a strip under the
// top bar shows it, phrase by phrase.
import { expect, test, type Page } from '@playwright/test';
import { chooseSetting, endSpeech, evidence, hushes, openCharacter, recordSpeech, spoken, traceStroke } from './helpers.ts';

const T_TIP = ['Start a little below the top.', 'Down, and flick.', 'Then cross it, left to right.'];
const T_STRIP = ['1Start a little below the top. Down, and flick.', '2Then cross it, left to right.'];

/**
 * A picture for the evidence folder while the page's clock is paused, when
 * evidence() would wait on animation frames that never come.
 */
async function pausedEvidence(page: Page, name: string): Promise<void> {
  const dir = process.env.E2E_EVIDENCE_DIR;
  if (dir) await page.screenshot({ path: `${dir}/${name}.png` });
}

const strip = (page: Page) => page.getByTestId('tip-strip').getByRole('listitem');
const currentTip = (page: Page) => page.getByTestId('tip-strip').locator('[aria-current="step"]');

test("t says its name, then its start while the hand waits on the green dot, then each stroke's words as it is drawn", async ({ page }) => {
  await recordSpeech(page, true);
  await page.clock.install();
  await page.goto('/');
  await openCharacter(page, 't');
  await expect(strip(page)).toHaveText(T_STRIP);
  await expect.poll(() => spoken(page)).toEqual(['T']);
  // From here the page's clock moves only when the journey moves it.
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 50);
  await endSpeech(page);
  await expect.poll(() => spoken(page)).toEqual(['T', ...T_TIP.slice(0, 1)]);
  // Without waiting, the hand would begin stroke 1 a third of a second in.
  await page.clock.runFor(3000);
  expect(await spoken(page)).toEqual(['T', ...T_TIP.slice(0, 1)]);
  await expect(page.getByTestId('trace-host')).toHaveAttribute('data-demo', 'playing');
  await expect(currentTip(page)).toHaveText(T_STRIP[0]!);
  await pausedEvidence(page, 'tip-t-waiting-on-start');

  await endSpeech(page);
  await page.clock.runFor(100);
  await expect.poll(() => spoken(page)).toEqual(['T', ...T_TIP.slice(0, 2)]);
  await endSpeech(page);
  await page.clock.runFor(3000);
  await expect.poll(() => spoken(page)).toEqual(['T', ...T_TIP]);
  await expect(currentTip(page)).toHaveText(T_STRIP[1]!);
  await pausedEvidence(page, 'tip-t-stroke-2');
  await endSpeech(page);
  await page.clock.runFor(3000);
  await expect(page.getByTestId('trace-host')).toHaveAttribute('data-demo', 'stopped');
});

test('a touch stops the demo and the voice', async ({ page }) => {
  await recordSpeech(page, true);
  await page.goto('/');
  await openCharacter(page, 't');
  await expect.poll(() => spoken(page)).toEqual(['T']);
  await endSpeech(page);
  await expect.poll(() => spoken(page)).toEqual(['T', T_TIP[0]]);
  const before = await hushes(page);
  const box = (await page.getByTestId('trace-host').boundingBox())!;
  await page.mouse.click(box.x + 40, box.y + 40);
  await expect(page.getByTestId('trace-host')).toHaveAttribute('data-demo', 'stopped');
  expect(await hushes(page)).toBeGreaterThan(before);
  // The cut-off start sentence ends nothing waiting on it: stroke 1's words are never said.
  await endSpeech(page);
  expect(await spoken(page)).toEqual(['T', T_TIP[0]]);
});

test('after the demo the strip follows the stroke the child is on', async ({ page }) => {
  await page.goto('/');
  await chooseSetting(page, 'Stroke tips', 'Show only');
  await openCharacter(page, 't');
  await expect(page.getByTestId('trace-host')).toHaveAttribute('data-demo', 'playing');
  await expect(page.getByTestId('trace-host')).toHaveAttribute('data-demo', 'stopped', { timeout: 10_000 });
  await expect(currentTip(page)).toHaveText(T_STRIP[0]!);
  await traceStroke(page, 0);
  await expect(currentTip(page)).toHaveText(T_STRIP[1]!);
});

test('Show only says just the name and keeps the strip; Off takes the strip away', async ({ page }) => {
  await recordSpeech(page);
  await page.goto('/');
  await chooseSetting(page, 'Stroke tips', 'Show only');
  await openCharacter(page, 't');
  await expect.poll(() => spoken(page)).toEqual(['T']);
  await expect(page.getByTestId('trace-host')).toHaveAttribute('data-demo', 'playing');
  await expect(page.getByTestId('trace-host')).toHaveAttribute('data-demo', 'stopped', { timeout: 10_000 });
  expect(await spoken(page)).toEqual(['T']);
  await expect(strip(page)).toHaveText(T_STRIP);
  await evidence(page, 'tip-show-only');

  await chooseSetting(page, 'Stroke tips', 'Off');
  await expect(page.getByTestId('tip-strip')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Say t' })).toBeVisible();
  await evidence(page, 'tip-off');
});

test('5 stars: the strip shows at stars 1 to 3 and hides at 4 and 5, where Show me still says the tip', async ({ page }) => {
  await recordSpeech(page);
  await page.goto('/');
  await chooseSetting(page, 'Mode', '5 stars');
  await openCharacter(page, 'l');
  const host = page.getByTestId('trace-host');
  for (let step = 1; step <= 4; step++) {
    await expect(host).toHaveAttribute('data-step', String(step));
    await expect(page.getByTestId('tip-strip')).toHaveCount(step <= 3 ? 1 : 0);
    if (step === 4) break;
    await traceStroke(page, 0);
    await expect(page.getByRole('status')).toContainText(`Star ${step} of 5`);
    await page.getByRole('button', { name: 'Next star' }).click();
  }
  await evidence(page, 'tip-five-stars-step-4');
  const said = (await spoken(page)).length;
  await page.getByRole('button', { name: 'Show me' }).click();
  await expect.poll(async () => (await spoken(page)).slice(said)).toEqual(['L', 'Start at the top.', 'Down, and flick.']);
});

test('the left-handed and joined forms have their own words', async ({ page }) => {
  await page.goto('/');
  await chooseSetting(page, 'Formations', 'Left-handed');
  await openCharacter(page, 't');
  await expect(strip(page)).toHaveText(['1Start a little below the top. Down, and flick.', '2Then cross it, from the right.']);
  await chooseSetting(page, 'Letter form', 'Joined');
  await expect(strip(page)).toHaveText(['1Run up to the top. Down, and flick.', '2Then cross it, from the right.']);
  await evidence(page, 'tip-t-joined-left');
});

test('Check the letters shows each tip, and Play says it with the strokes', async ({ page }) => {
  await recordSpeech(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Check the letters' }).click();
  const card = page.getByRole('article', { name: 'Check t' });
  await expect(card.getByRole('definition').filter({ has: page.getByRole('listitem') }).getByRole('listitem')).toHaveText([
    'Start a little below the top. Down, and flick.',
    'Then cross it, left to right.',
  ]);
  await card.getByRole('button', { name: 'Play t' }).click();
  await expect.poll(() => spoken(page)).toEqual(T_TIP);
  await card.scrollIntoViewIfNeeded();
  await evidence(page, 'tip-check-t');
});

test('a shape has a tip too', async ({ page }) => {
  await page.goto('/');
  await openCharacter(page, 'circle');
  await expect(strip(page)).toHaveText(["Start at one o'clock. Back round like c, and close it."]);
});
