// PLAN.md's Words piece: "a recording per word", and its Voice row: "the OT
// can record her own voice for ... words". Runs in Chromium (see
// playwright.config.ts), whose stand-in microphone feeds a test tone to the
// app's real MediaRecorder.
import { devices, expect, test, type Page } from '@playwright/test';
import { join } from 'node:path';
import { evidence, openOtArea, recordSpeech, spoken } from './helpers.ts';

/** Notes each sound the app starts and whether it began playing, in `window.__played`. */
async function watchPlayback(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const played: { bytes: number; ok: boolean }[] = [];
    Object.assign(window, { __played: played });
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = async function (this: HTMLMediaElement) {
      const bytes = (await (await fetch(this.src)).blob()).size;
      try {
        await play.call(this);
        played.push({ bytes, ok: true });
      } catch (e) {
        played.push({ bytes, ok: false });
        throw e;
      }
    };
  });
}

const played = (page: Page) => page.evaluate(() => (window as unknown as { __played: { bytes: number; ok: boolean }[] }).__played);

test('the OT records a word; a child hears that recording when the word opens, and a backup carries it to another device', async ({ page, browser }, info) => {
  await recordSpeech(page);
  await watchPlayback(page);
  await page.goto('/');
  await openOtArea(page);
  await page.getByRole('button', { name: 'Word lists' }).click();
  await page.getByLabel('List name').fill('Animals');
  await page.getByLabel('Words', { exact: true }).fill('cat dog');
  await page.getByRole('button', { name: 'Make list of 2 words' }).click();

  await page.getByRole('button', { name: 'Record cat' }).click();
  await expect(page.getByTestId('word-cat')).toContainText('Recording…');
  await evidence(page, 'recording-cat');
  await page.waitForTimeout(1200);
  await page.getByRole('button', { name: 'Stop recording cat' }).click();
  await expect(page.getByTestId('word-cat')).toContainText('Recorded');
  await expect(page.getByTestId('word-dog')).toContainText('Device voice');
  await evidence(page, 'recorded-cat');
  await page.getByRole('button', { name: 'Play cat' }).click();
  await expect.poll(() => played(page)).toHaveLength(1);
  const [check] = await played(page);
  expect(check!.ok).toBe(true);
  // A second of sound is kilobytes, not the empty file a failed recording leaves.
  expect(check!.bytes).toBeGreaterThan(1000);

  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByRole('button', { name: 'Close' }).click();
  await page.getByRole('navigation', { name: 'Activities' }).getByRole('button', { name: 'Words' }).click();
  await page.getByRole('button', { name: 'Trace cat' }).click();
  await expect.poll(() => played(page)).toHaveLength(2);
  expect((await played(page))[1]!.ok).toBe(true);
  expect(await spoken(page)).toEqual([]);
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByRole('button', { name: 'Trace dog' }).click();
  await expect.poll(() => spoken(page)).toEqual(['dog']);
  await page.getByRole('button', { name: 'Back' }).click();

  await openOtArea(page);
  await page.getByRole('button', { name: 'Backup and sharing' }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save everything to a file' }).click();
  const file = await download;
  const saved = join(info.outputDir, file.suggestedFilename());
  await file.saveAs(saved);

  const { baseURL } = test.info().project.use;
  const context = await browser.newContext({ ...devices['iPad Pro 11 landscape'], baseURL, locale: 'en-AU', permissions: ['microphone'] });
  const other = await context.newPage();
  await other.goto('/');
  await openOtArea(other, '1357');
  await other.getByRole('button', { name: 'Backup and sharing' }).click();
  await other.getByTestId('open-backup').setInputFiles(saved);
  await expect(other.getByRole('group', { name: 'Restore this backup' })).toContainText('0 children, 0 pictures and 1 word list');
  await other.getByRole('button', { name: 'Replace everything' }).click();
  await expect(other.getByRole('status')).toHaveText('Restored 0 children, 0 pictures and 1 word list.');
  await other.getByRole('button', { name: 'Back' }).click();
  await other.getByRole('button', { name: 'Word lists' }).click();
  await other.getByRole('button', { name: /^Animals/ }).click();
  await expect(other.getByTestId('word-cat')).toContainText('Recorded');
  await expect(other.getByTestId('word-dog')).toContainText('Device voice');
  await evidence(other, 'restored-recording');
  await context.close();
});
