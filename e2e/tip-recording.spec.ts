// From the approved plan's part "let the OT reword and record each stroke
// tip", answering "tips ... for kids (preferably audibly, can be written at the
// same time)": the OT records a tip in her own voice; it plays with the demo in
// place of the device's voice, the hand waits at the end until it finishes, and
// her words and recordings travel in backup files.
//
// These run in Chromium with a stand-in microphone, as sound.spec.ts does.
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { addChild, chooseSetting, evidence, newDevice, openCharacter, openOtArea, recordSounds, recordSpeech, sounds, spoken } from './helpers.ts';

const recordings = (page: Page) => sounds(page).then((all) => all.flatMap((s) => (s.kind === 'recording' ? [s] : [])));
const T_BUILT_IN = ['Start a little below the top.', 'Down, and flick.', 'Then cross it, left to right.'];

/**
 * When the demo stopped, and when each recording started, in ms on the page's
 * clock, so a journey can tell whether the hand waited for a recording.
 */
async function recordTimes(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const times = { recordings: [] as number[], stopped: [] as number[] };
    Object.assign(window, { __times: times });
    window.addEventListener('app-sound', (e) => {
      if ((e as CustomEvent).detail.kind === 'recording') times.recordings.push(performance.now());
    });
    new MutationObserver(() => {
      if (document.querySelector('[data-demo="stopped"]')) times.stopped.push(performance.now());
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-demo'] });
  });
}

const times = (page: Page) => page.evaluate(() => (window as unknown as { __times: { recordings: number[]; stopped: number[] } }).__times);

/** Records a tip from the stand-in microphone; with no `ms`, waits for the recording to stop by itself. */
async function recordTip(page: Page, char: string, ms?: number): Promise<void> {
  const slot = page.getByTestId(`recording-row-${char}`).getByRole('group', { name: `${char}'s tip` });
  await slot.getByRole('button', { name: 'Record', exact: true }).click();
  await expect(slot.getByRole('button', { name: '● Stop' })).toBeVisible();
  if (ms !== undefined) {
    await page.waitForTimeout(ms);
    await slot.getByRole('button', { name: '● Stop' }).click();
  }
  await expect(slot.getByRole('button', { name: 'Play' })).toBeVisible({ timeout: 15_000 });
}

test("the OT's recording of t's tip plays with the demo in place of the device's voice, and the hand waits for it to end", async ({ page }) => {
  await recordSpeech(page);
  await recordSounds(page);
  await recordTimes(page);
  await page.goto('/');
  await openOtArea(page);
  await page.getByRole('button', { name: 'Voice recordings' }).click();
  // Left running, the recording stops itself at 12 seconds, longer than t's demo of about 4.
  await recordTip(page, 't');
  const slot = page.getByTestId('recording-row-t').getByRole('group', { name: "t's tip" });
  await slot.getByRole('button', { name: 'Play' }).click();
  await expect.poll(() => recordings(page)).toHaveLength(1);
  const [made] = await recordings(page);
  expect(made!.key).toBe('recording:tip:t');
  expect(made!.seconds).toBeGreaterThan(11);
  expect(made!.seconds).toBeLessThan(13);
  await page.getByTestId('recording-row-t').scrollIntoViewIfNeeded();
  await evidence(page, 'tip-recorded');
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByRole('button', { name: 'Close' }).click();

  await openCharacter(page, 't');
  await expect.poll(() => recordings(page).then((r) => r.map((s) => s.key))).toEqual(['recording:tip:t', 'recording:tip:t']);
  const host = page.getByTestId('trace-host');
  await expect(host).toHaveAttribute('data-demo', 'stopped', { timeout: 20_000 });
  const t = await times(page);
  const started = t.recordings[1]!;
  const stopped = t.stopped.find((s) => s > started)!;
  // The demo ends no sooner than her recording does.
  expect(stopped - started).toBeGreaterThanOrEqual(made!.seconds * 1000 - 100);
  // The device's voice said t's name, and none of the tip.
  expect(await spoken(page)).toEqual(['t.']);

  // Show only shows the words and plays no recording.
  await chooseSetting(page, 'Stroke tips', 'Show only');
  await page.getByRole('button', { name: 'Show me' }).click();
  await expect(host).toHaveAttribute('data-demo', 'stopped', { timeout: 10_000 });
  expect(await recordings(page)).toHaveLength(2);
  await chooseSetting(page, 'Stroke tips', 'Say and show');

  // Deleted, the device's voice says the words again.
  await page.getByRole('button', { name: 'Back' }).click();
  await openOtArea(page);
  await page.getByRole('button', { name: 'Voice recordings' }).click();
  await slot.getByRole('button', { name: 'Delete' }).click();
  await expect(slot.getByRole('button', { name: 'Play' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByRole('button', { name: 'Close' }).click();
  const said = (await spoken(page)).length;
  await openCharacter(page, 't');
  await expect.poll(async () => (await spoken(page)).slice(said)).toEqual(['t.', ...T_BUILT_IN]);
  expect(await recordings(page)).toHaveLength(2);
});

test("the OT's tip words and recording go to another device in a whole backup, and a child's file adds only what that device lacks", async ({ page, browser }, info) => {
  await page.goto('/');
  await openOtArea(page);
  await page.getByRole('button', { name: 'Voice recordings' }).click();
  await recordTip(page, 't', 900);
  const row = page.getByTestId('recording-row-t');
  await row.getByRole('group', { name: "t's tip" }).getByRole('button', { name: 'Words' }).click();
  await row.getByLabel('Stroke 2').fill('Then give it a belt, left to right.');
  await row.getByRole('button', { name: 'Save words' }).click();
  await page.getByRole('button', { name: 'Back' }).click();
  await addChild(page, 'Ivy');
  const childFile = page.waitForEvent('download');
  await page.getByRole('button', { name: "Save this child's file" }).click();
  const ivyFile = join(info.outputDir, 'ivy.json');
  await (await childFile).saveAs(ivyFile);
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByRole('button', { name: 'Backup and sharing' }).click();
  const whole = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save everything to a file' }).click();
  const wholeFile = join(info.outputDir, 'everything.json');
  await (await whole).saveAs(wholeFile);

  // A cleared device restores everything: her words and her recording.
  const cleared = await newDevice(browser);
  await recordSounds(cleared);
  await cleared.reload();
  await openOtArea(cleared, '2468');
  await cleared.getByRole('button', { name: 'Backup and sharing' }).click();
  await cleared.getByTestId('open-backup').setInputFiles(wholeFile);
  await cleared.getByRole('button', { name: 'Replace everything' }).click();
  await expect(cleared.getByRole('status')).toHaveText('Restored 1 child, 0 pictures, 1 voice recording and 1 reworded stroke tip.');
  await evidence(cleared, 'tip-restore-everything');
  await cleared.getByRole('button', { name: 'Back' }).click();
  await cleared.getByRole('button', { name: 'Close' }).click();
  await openCharacter(cleared, 't');
  await expect(cleared.getByTestId('tip-strip').getByRole('listitem')).toHaveText(['1Start a little below the top. Down, and flick.', '2Then give it a belt, left to right.']);
  await expect.poll(() => sounds(cleared).then((all) => all.map((s) => (s.kind === 'recording' ? s.key : s.effect)))).toContain('recording:tip:t');

  // A family's device with its own words for t keeps them, and gains the recording it lacked.
  const family = await newDevice(browser);
  await recordSounds(family);
  await family.reload();
  await openOtArea(family, '1357');
  await family.getByRole('button', { name: 'Voice recordings' }).click();
  const familyRow = family.getByTestId('recording-row-t');
  await familyRow.getByRole('group', { name: "t's tip" }).getByRole('button', { name: 'Words' }).click();
  await familyRow.getByLabel('Stroke 2').fill('Then the crossbar.');
  await familyRow.getByRole('button', { name: 'Save words' }).click();
  await family.getByRole('button', { name: 'Back' }).click();
  await family.getByRole('button', { name: 'Backup and sharing' }).click();
  await family.getByTestId('open-backup').setInputFiles(ivyFile);
  await family.getByRole('button', { name: 'Add Ivy' }).click();
  // The message counts what was added: the recording, and none of the words.
  await expect(family.getByRole('status')).toHaveText('Added Ivy with 0 pictures and 1 voice recording.');
  await family.getByRole('button', { name: 'Back' }).click();
  await family.getByRole('button', { name: 'Voice recordings' }).click();
  await expect(familyRow.getByTestId('tip-words').first()).toHaveText('Start a little below the top. Down, and flick.Then the crossbar.Your words');
  await expect(familyRow.getByRole('group', { name: "t's tip" }).getByRole('button', { name: 'Play' })).toBeVisible();
  await familyRow.scrollIntoViewIfNeeded();
  await evidence(family, 'tip-child-file-kept-words');
});
