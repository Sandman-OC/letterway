// The release piece of PLAN.md: "install guide for families". A family
// follows the guide's own words to bring in the child's file the OT sent.
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { addChild, evidence, newDevice, openOtArea } from './helpers.ts';

test('the install guide names the address it is opened from, and its steps bring a child onto a family iPad', async ({ page, browser }, info) => {
  await page.goto('/');
  await openOtArea(page);
  await addChild(page, 'Ivy');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: "Save this child's file" }).click();
  const file = await download;
  const saved = join(info.outputDir, file.suggestedFilename());
  await file.saveAs(saved);

  const family = await newDevice(browser);
  await family.getByRole('button', { name: 'Install guide' }).click();
  await expect(family.getByRole('heading', { name: 'Putting Owl Trails on your iPad' })).toBeVisible();
  await expect(family.getByTestId('guide-address')).toHaveText(new URL(family.url()).host);
  await evidence(family, 'install-guide');
  const section = family.locator('section', { has: family.getByRole('heading', { name: "Add your child's letters" }) });
  const steps = await section.getByRole('listitem').allTextContents();
  expect(steps).toHaveLength(4);
  expect(steps[1]).toContain('tap OT area and choose a 4-digit PIN');
  expect(steps[2]).toContain('Tap Backup and sharing, then Open a file. Choose the file and tap Add');
  expect(steps[3]).toContain("Tap Back, tap your child's name, then Start tracing as");

  await family.getByRole('button', { name: 'Back' }).click();
  await openOtArea(family, '1357');
  await family.getByRole('button', { name: 'Backup and sharing' }).click();
  await expect(family.getByText('Open a file')).toBeVisible();
  await family.getByTestId('open-backup').setInputFiles(saved);
  await family.getByRole('button', { name: 'Add Ivy' }).click();
  await family.getByRole('button', { name: 'Back' }).click();
  await family.getByRole('button', { name: /^Ivy/ }).click();
  await family.getByRole('button', { name: 'Start tracing as Ivy' }).click();
  await expect(family.getByRole('heading', { name: "Ivy's letters" })).toBeVisible();
});
