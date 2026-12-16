// Journeys for PLAN.md's worksheets piece: "A4 PDF worksheets with start dots,
// end dots and numbered arrows, optional pictures, print or share", with "each
// child's own picture for each letter".
import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { PDFDict, PDFDocument, PDFName } from 'pdf-lib';
import { addChild, evidence, openOtArea, PICTURES } from './helpers.ts';

/** How many pictures each page of a PDF draws. */
async function picturesPerPage(bytes: Uint8Array): Promise<number[]> {
  const doc = await PDFDocument.load(bytes);
  return doc.getPages().map((p) => {
    const xobjects = p.node.Resources()?.lookupMaybe(PDFName.of('XObject'), PDFDict);
    return xobjects ? xobjects.keys().length : 0;
  });
}

test("the OT makes a child's worksheet with their pictures, previews it and saves the A4 PDF", async ({ page }) => {
  await page.goto('/');
  await openOtArea(page);
  await page.getByRole('button', { name: 'Shared pictures' }).click();
  await page.getByTestId('choose-picture-t').setInputFiles(PICTURES.boat);
  await expect(page.getByTestId('picture-tile-t')).toContainText('Shared picture');
  await page.getByRole('button', { name: 'Back' }).click();

  await addChild(page, 'Ivy');
  await page.getByRole('button', { name: "Ivy's pictures" }).click();
  await page.getByTestId('choose-picture-a').setInputFiles(PICTURES.apple);
  await expect(page.getByTestId('picture-tile-a')).toContainText('Own picture');
  await page.getByRole('button', { name: 'Back' }).click();
  for (const c of ['a', 'b', 't']) await page.getByRole('group', { name: 'Letters' }).getByText(c, { exact: true }).click();
  await page.getByRole('button', { name: 'Set task' }).click();

  await page.getByRole('button', { name: 'Worksheet for Ivy' }).click();
  await expect(page.locator('.bar-title')).toHaveText('Worksheets');
  await expect(page.getByLabel('Name on the sheet')).toHaveValue('Ivy');
  await expect(page.getByTestId('sheet-summary')).toHaveText('1 page, A4. Ready.');
  const preview = page.getByRole('img', { name: 'Worksheet page 1 of 1' });
  // a shows Ivy's own picture and t the shared one; b has none, so it shows its star.
  await expect(preview.locator('image')).toHaveCount(2);
  await expect(preview).toContainText('Name: Ivy');
  await preview.scrollIntoViewIfNeeded();
  await evidence(page, 'worksheet-ivy-preview');

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Share or print the PDF' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('worksheet-ivy-abt.pdf');
  await expect(page.getByRole('status')).toHaveText('Saved worksheet-ivy-abt.pdf to Downloads.');
  const bytes = new Uint8Array(await readFile((await file.path())!));
  expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe('%PDF-');
  expect(await picturesPerPage(bytes)).toEqual([2]);
  if (process.env.E2E_EVIDENCE_DIR) await file.saveAs(join(process.env.E2E_EVIDENCE_DIR, 'worksheet-ivy.pdf'));

  // Joined, left-handed and small lines: every lower-case letter fits five a page.
  await page.getByRole('button', { name: 'Clear letters' }).click();
  await expect(page.getByTestId('sheet-summary')).toHaveText('Choose at least one letter.');
  await expect(page.getByRole('button', { name: 'Share or print the PDF' })).toBeDisabled();
  for (const c of 'abcdefghijklmnopqrstuvwxyz') await page.getByRole('group', { name: 'Lower case' }).getByText(c, { exact: true }).click();
  for (const choice of ['Joined', 'Left-handed', 'Small: 5 letters a page', 'No pictures']) {
    await page.getByText(choice, { exact: true }).click();
  }
  await page.getByLabel('Name on the sheet').fill('');
  await expect(page.getByTestId('sheet-summary')).toHaveText('6 pages, A4. Ready.');
  const first = page.getByRole('img', { name: 'Worksheet page 1 of 6' });
  await expect(first).toContainText('Name: ____');
  await expect(first).toContainText('Victorian Modern Cursive, joined, left-handed');
  await expect(first.locator('image')).toHaveCount(0);
  await first.scrollIntoViewIfNeeded();
  await evidence(page, 'worksheet-joined-left-small');

  const second = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Share or print the PDF' }).click();
  const joined = await second;
  expect(joined.suggestedFilename()).toBe('worksheet-letters-abcdefghijklmnopqrst.pdf');
  const joinedBytes = new Uint8Array(await readFile((await joined.path())!));
  expect(await picturesPerPage(joinedBytes)).toEqual([0, 0, 0, 0, 0, 0]);
  if (process.env.E2E_EVIDENCE_DIR) await joined.saveAs(join(process.env.E2E_EVIDENCE_DIR, 'worksheet-joined-left-small.pdf'));
});

test('worksheets open from the OT area with no child chosen, using the shared pictures', async ({ page }) => {
  await page.goto('/');
  await openOtArea(page);
  await page.getByRole('button', { name: 'Shared pictures' }).click();
  await page.getByTestId('choose-picture-a').setInputFiles(PICTURES.boat);
  await expect(page.getByTestId('picture-tile-a')).toContainText('Shared picture');
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByRole('button', { name: 'Worksheets' }).click();
  await expect(page.getByRole('radio', { name: 'No child: shared pictures' })).toBeChecked();
  await expect(page.getByTestId('sheet-summary')).toHaveText('1 page, A4. Ready.');
  await expect(page.getByRole('img', { name: 'Worksheet page 1 of 1' }).locator('image')).toHaveCount(1);
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByRole('heading', { name: 'Children' })).toBeVisible();
});
