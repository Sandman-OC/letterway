// Journeys for PLAN.md "How tracing works" on an iPad-sized WebKit page.
import { expect, test } from '@playwright/test';
import { evidence, drag, openOtArea, PICTURES, strokePath, traceStroke, trailPixels } from './helpers.ts';

test('tracing a from its start dot to its end dot finishes it, with stars along the trail', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Trace a letter' })).toBeVisible();
  await evidence(page, 'home');
  await page.getByRole('button', { name: 'Trace a' }).click();
  await evidence(page, 'a-before');
  await traceStroke(page, 0, 0.55);
  expect(await trailPixels(page)).toBeGreaterThan(0);
  await evidence(page, 'a-part-way');
  // Carry on from where the trail stopped: the rest of the stroke.
  const path = await strokePath(page, 0);
  await drag(page, path.slice(Math.round(path.length * 0.55) - 1));
  await expect(page.getByRole('status')).toContainText('Well done');
  await evidence(page, 'a-done');
});

test('starting away from the green start dot draws nothing', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Trace a' }).click();
  const path = await strokePath(page, 0);
  // Begin half way down a's stem, which ends right beside its 1 o'clock start
  // dot, and go down it to the exit.
  await drag(page, path.slice(Math.round(path.length * 0.76)));
  expect(await trailPixels(page)).toBe(0);
  await expect(page.getByRole('status')).toHaveCount(0);
});

test("the OT's picture repeats along t's trail and stays after the app reopens", async ({ page }) => {
  await page.goto('/');
  await openOtArea(page);
  await page.getByRole('button', { name: 'Shared pictures' }).click();
  await page.getByTestId('choose-picture-t').setInputFiles(PICTURES.apple);
  await expect(page.getByTestId('picture-tile-t')).toContainText('Shared picture');
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByRole('button', { name: 'Close' }).click();
  await page.getByRole('button', { name: 'Trace t' }).click();
  await expect(page.getByTestId('trace-host')).toHaveAttribute('data-picture', 'shared');
  await traceStroke(page, 0);
  await evidence(page, 't-stem-done');
  await traceStroke(page, 1);
  await expect(page.getByRole('status')).toContainText('Well done');
  await evidence(page, 't-done-picture');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Trace t' }).locator('img')).toBeVisible();
  await evidence(page, 'home-with-picture');
});

test('b follows the Victorian form: down, round the bottom and up to an open top', async ({ page }) => {
  await page.goto('/');
  await page.getByText('Pencil line').click();
  await page.getByRole('button', { name: 'Trace b' }).click();
  await traceStroke(page, 0);
  await expect(page.getByRole('status')).toContainText('Well done');
  await evidence(page, 'b-done-pencil');
});
