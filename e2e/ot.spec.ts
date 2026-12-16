// Journeys for PLAN.md's OT area: "An OT area behind a PIN: child profiles,
// picture sets, tasks ... backup and sharing a profile", and "Pictures per
// letter, per child ... with a shared default set behind it".
import { devices, expect, test, type Browser, type Page } from '@playwright/test';
import { join } from 'node:path';
import { addChild, drag, evidence, openOtArea, PICTURES, pressPin, strokePath, traceStroke } from './helpers.ts';

/** Traces a letter on the open trace screen, stroke by stroke, until "Well done". */
async function traceLetter(page: Page, strokes: number): Promise<void> {
  for (let i = 0; i < strokes; i++) {
    // Two moves per stroke, as a child lifts and carries on; a's stem runs
    // back over its own way, which one quick drag can short-cut.
    await traceStroke(page, i, 0.55);
    const path = await strokePath(page, i);
    await drag(page, path.slice(Math.round(path.length * 0.55) - 1));
  }
  await expect(page.getByRole('status')).toContainText('Well done');
}

const STROKES: Record<string, number> = { a: 1, b: 1, t: 2 };

async function trace(page: Page, char: string, times = 1): Promise<void> {
  await page.getByRole('button', { name: `Trace ${char}` }).click();
  for (let i = 0; i < times; i++) {
    if (i > 0) await page.getByRole('button', { name: 'Trace it again' }).click();
    await traceLetter(page, STROKES[char]!);
  }
}

/** A second iPad: a fresh browser profile with storage of its own. */
async function newDevice(browser: Browser): Promise<Page> {
  const { baseURL } = test.info().project.use;
  const context = await browser.newContext({ ...devices['iPad Pro 11 landscape'], baseURL, locale: 'en-AU' });
  const page = await context.newPage();
  await page.goto('/');
  return page;
}

test('the OT area is behind a PIN; a wrong PIN keeps it shut and a forgotten one is replaced after a grown-up sum', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'OT area' }).click();
  await expect(page.getByRole('heading', { name: 'Choose a 4-digit PIN for the OT area' })).toBeVisible();
  await evidence(page, 'pin-choose');
  await pressPin(page, '2580');
  await pressPin(page, '2581');
  await expect(page.getByRole('alert')).toHaveText('The two PINs were different. Choose one again.');
  await pressPin(page, '2580');
  await pressPin(page, '2580');
  await expect(page.getByRole('heading', { name: 'Children' })).toBeVisible();
  await page.getByRole('button', { name: 'Close' }).click();

  await page.getByRole('button', { name: 'OT area' }).click();
  await pressPin(page, '1111');
  await expect(page.getByRole('alert')).toHaveText('That PIN is not right.');
  await expect(page.getByRole('heading', { name: 'Children' })).toHaveCount(0);
  await evidence(page, 'pin-wrong');

  await page.getByRole('button', { name: 'Forgot the PIN?' }).click();
  const question = await page.getByText(/what is \d+ × \d+\?/).textContent();
  const [, a, b] = /(\d+) × (\d+)/.exec(question!)!;
  await page.getByRole('textbox').fill('1');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('alert')).toHaveText('That is not the answer.');
  await page.getByRole('textbox').fill(String(Number(a) * Number(b)));
  await page.getByRole('button', { name: 'Continue' }).click();
  await pressPin(page, '4321');
  await pressPin(page, '4321');
  await expect(page.getByRole('heading', { name: 'Children' })).toBeVisible();
  await page.getByRole('button', { name: 'Close' }).click();

  await page.reload();
  await page.getByRole('button', { name: 'OT area' }).click();
  await pressPin(page, '4321');
  await expect(page.getByRole('heading', { name: 'Children' })).toBeVisible();
});

test("each child traces with their own picture for a letter, and the shared picture behind it", async ({ page }) => {
  await page.goto('/');
  await openOtArea(page);
  await page.getByRole('button', { name: 'Shared pictures' }).click();
  await page.getByTestId('choose-picture-a').setInputFiles(PICTURES.boat);
  await page.getByTestId('choose-picture-t').setInputFiles(PICTURES.boat);
  await expect(page.getByTestId('picture-tile-t')).toContainText('Shared picture');
  await page.getByRole('button', { name: 'Back' }).click();

  await addChild(page, 'Ivy');
  await page.getByRole('button', { name: "Ivy's pictures" }).click();
  await page.getByTestId('choose-picture-a').setInputFiles(PICTURES.apple);
  await expect(page.getByTestId('picture-tile-a')).toContainText('Own picture');
  await expect(page.getByTestId('picture-tile-t')).toContainText('Shared picture');
  await expect(page.getByTestId('picture-tile-b')).toContainText('Star');
  await evidence(page, 'ivy-pictures');
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByRole('button', { name: 'Back' }).click();
  await addChild(page, 'Leo');
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByRole('button', { name: /^Ivy/ }).click();
  await page.getByRole('button', { name: 'Start tracing as Ivy' }).click();

  await expect(page.getByRole('heading', { name: "Ivy's letters" })).toBeVisible();
  await evidence(page, 'ivy-home');
  await page.getByRole('button', { name: 'Trace a' }).click();
  await expect(page.getByTestId('trace-host')).toHaveAttribute('data-picture', 'child');
  await traceLetter(page, 1);
  await evidence(page, 'ivy-traces-a');
  await page.getByRole('button', { name: 'Choose another letter' }).click();
  await page.getByRole('button', { name: 'Trace t' }).click();
  await expect(page.getByTestId('trace-host')).toHaveAttribute('data-picture', 'shared');
  await page.getByRole('button', { name: 'Back' }).click();

  await openOtArea(page);
  await expect(page.getByTestId('tracing-as')).toContainText('Ivy is tracing on this device.');
  await page.getByRole('button', { name: /^Leo/ }).click();
  await page.getByRole('button', { name: 'Start tracing as Leo' }).click();
  await page.getByRole('button', { name: 'Trace a' }).click();
  await expect(page.getByTestId('trace-host')).toHaveAttribute('data-picture', 'shared');
  await traceLetter(page, 1);
  await evidence(page, 'leo-traces-a');
  await page.getByRole('button', { name: 'Choose another letter' }).click();
  await page.getByRole('button', { name: 'Trace b' }).click();
  await expect(page.getByTestId('trace-host')).toHaveAttribute('data-picture', 'star');
});

test('the OT sets a task; the child sees only its letters and ticks each off', async ({ page }) => {
  await page.goto('/');
  await openOtArea(page);
  await addChild(page, 'Ivy');
  await page.getByText('a', { exact: true }).click();
  await page.getByText('t', { exact: true }).click();
  // The letter list has a numeral 2 too, so the times choice is found in its own group.
  await page.getByRole('group', { name: 'Times each' }).getByText('2', { exact: true }).click();
  await page.getByRole('button', { name: 'Set task' }).click();
  await expect(page.getByTestId('task-summary')).toHaveText('a t, 2 times each. 0 of 2 done');
  await evidence(page, 'task-set');
  await page.getByRole('button', { name: 'Start tracing as Ivy' }).click();

  await expect(page.getByRole('button', { name: /^Trace / })).toHaveCount(2);
  await expect(page.getByRole('button', { name: 'Trace b' })).toHaveCount(0);
  await trace(page, 'a', 2);
  await page.getByRole('button', { name: 'Choose another letter' }).click();
  await expect(page.getByRole('button', { name: 'Trace a, 2 of 2 done' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Trace t, 0 of 2 done' })).toBeVisible();
  await evidence(page, 'task-half');
  await trace(page, 't', 2);
  await page.getByRole('button', { name: 'Choose another letter' }).click();
  await expect(page.getByRole('status')).toHaveText('All done. Great tracing!');
  await evidence(page, 'task-done');

  await page.reload();
  await expect(page.getByRole('status')).toHaveText('All done. Great tracing!');
  await openOtArea(page);
  await expect(page.getByRole('button', { name: /^Ivy/ })).toContainText('2 of 2 done');
  await evidence(page, 'ot-children');
});

test("a child's file moves them, with their task, settings and pictures, to another device", async ({ page, browser }, info) => {
  await page.goto('/');
  await openOtArea(page);
  await page.getByRole('button', { name: 'Shared pictures' }).click();
  await page.getByTestId('choose-picture-t').setInputFiles(PICTURES.boat);
  await page.getByRole('button', { name: 'Back' }).click();
  await addChild(page, 'Ivy');
  await page.getByText('a', { exact: true }).click();
  await page.getByRole('button', { name: 'Set task' }).click();
  await page.getByText('Thin').click();
  await page.getByRole('button', { name: "Ivy's pictures" }).click();
  await page.getByTestId('choose-picture-a').setInputFiles(PICTURES.apple);
  await page.getByRole('button', { name: 'Back' }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: "Save this child's file" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^letter-tracing-ivy-\d{4}-\d{2}-\d{2}\.json$/);
  const saved = join(info.outputDir, file.suggestedFilename());
  await file.saveAs(saved);
  await expect(page.getByRole('status')).toContainText('Saved letter-tracing-ivy-');

  const family = await newDevice(browser);
  await openOtArea(family, '1357');
  await addChild(family, 'Sam');
  await family.getByRole('button', { name: 'Back' }).click();
  await family.getByRole('button', { name: 'Backup and sharing' }).click();
  await family.getByTestId('open-backup').setInputFiles(PICTURES.boat);
  await expect(family.getByRole('alert')).toHaveText('This file is not a letter tracing backup.');
  await family.getByTestId('open-backup').setInputFiles(saved);
  await expect(family.getByRole('group', { name: 'Restore this child' })).toContainText("This is Ivy's file, with 2 pictures");
  await evidence(family, 'restore-child-confirm');
  await family.getByRole('button', { name: 'Add Ivy' }).click();
  await expect(family.getByRole('status')).toHaveText('Added Ivy with 2 pictures.');
  await family.getByRole('button', { name: 'Back' }).click();
  await expect(family.getByRole('button', { name: /^Sam/ })).toBeVisible();
  await family.getByRole('button', { name: /^Ivy/ }).click();
  await expect(family.getByTestId('task-summary')).toHaveText('a, once each. 0 of 1 done');
  await expect(family.getByRole('radio', { name: 'Thin' })).toBeChecked();
  await family.getByRole('button', { name: "Ivy's pictures" }).click();
  await expect(family.getByTestId('picture-tile-a')).toContainText('Own picture');
  await expect(family.getByTestId('picture-tile-t')).toContainText('Own picture');
  await evidence(family, 'family-ivy-pictures');
  await family.getByRole('button', { name: 'Back' }).click();
  await family.getByRole('button', { name: 'Start tracing as Ivy' }).click();
  await family.getByRole('button', { name: 'Trace a' }).click();
  await expect(family.getByTestId('trace-host')).toHaveAttribute('data-picture', 'child');
  await family.context().close();
});

test('a whole backup brings every child and picture back after the storage is cleared', async ({ page, browser }, info) => {
  await page.goto('/');
  await openOtArea(page);
  await page.getByRole('button', { name: 'Shared pictures' }).click();
  await page.getByTestId('choose-picture-b').setInputFiles(PICTURES.boat);
  await page.getByRole('button', { name: 'Back' }).click();
  for (const name of ['Ivy', 'Leo']) {
    await addChild(page, name);
    await page.getByRole('button', { name: 'Back' }).click();
  }
  await page.getByRole('button', { name: 'Backup and sharing' }).click();
  await evidence(page, 'backup-page');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save everything to a file' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^letter-tracing-backup-\d{4}-\d{2}-\d{2}\.json$/);
  const saved = join(info.outputDir, file.suggestedFilename());
  await file.saveAs(saved);

  const cleared = await newDevice(browser);
  await openOtArea(cleared, '2468');
  await addChild(cleared, 'Ava');
  await cleared.getByRole('button', { name: 'Back' }).click();
  await cleared.getByRole('button', { name: 'Backup and sharing' }).click();
  await cleared.getByTestId('open-backup').setInputFiles(saved);
  await expect(cleared.getByRole('group', { name: 'Restore this backup' })).toContainText(
    'This backup holds 2 children and 1 picture',
  );
  await evidence(cleared, 'restore-everything-confirm');
  await cleared.getByRole('button', { name: 'Replace everything' }).click();
  await expect(cleared.getByRole('status')).toHaveText('Restored 2 children and 1 picture.');
  await cleared.getByRole('button', { name: 'Back' }).click();
  await expect(cleared.locator('.child-row strong')).toHaveText(['Ivy', 'Leo']);
  await cleared.getByRole('button', { name: 'Close' }).click();
  await cleared.getByRole('button', { name: 'Trace b' }).click();
  await expect(cleared.getByTestId('trace-host')).toHaveAttribute('data-picture', 'shared');
  // The restore keeps this device's own PIN.
  await cleared.getByRole('button', { name: 'Back' }).click();
  await cleared.getByRole('button', { name: 'OT area' }).click();
  await pressPin(cleared, '2468');
  await expect(cleared.getByRole('heading', { name: 'Children' })).toBeVisible();
  await cleared.context().close();
});

test("a picture chosen in the first build, before there were children, becomes the shared picture", async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Trace a letter' })).toBeVisible();
  // The first build kept the picture for t under the key picture:t.
  const bytes = [...(await (await page.request.get('/icon-192.png')).body())];
  await page.evaluate(
    (data) =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.open('writing-wizard-remake', 1);
        req.onsuccess = () => {
          const tx = req.result.transaction('kv', 'readwrite');
          tx.objectStore('kv').put({ type: 'image/png', bytes: new Uint8Array(data).buffer }, 'picture:t');
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        };
      }),
    bytes,
  );
  await page.reload();
  await page.getByRole('button', { name: 'Trace t' }).click();
  await expect(page.getByTestId('trace-host')).toHaveAttribute('data-picture', 'shared');
  await page.getByRole('button', { name: 'Back' }).click();
  await openOtArea(page);
  await page.getByRole('button', { name: 'Shared pictures' }).click();
  await expect(page.getByTestId('picture-tile-t')).toContainText('Shared picture');
});
