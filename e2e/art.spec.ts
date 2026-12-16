// Journeys for piece 8 of PLAN.md, art: "Original mascot, sticker sets, demo
// hand and icons".
import { expect, test, type Page } from '@playwright/test';
import { chooseSetting, drag, evidence, layerPixelsNear, openCharacter, strokePath, traceStroke } from './helpers.ts';

async function traceA(page: Page): Promise<void> {
  await traceStroke(page, 0, 0.55);
  const path = await strokePath(page, 0);
  await drag(page, path.slice(Math.round(path.length * 0.55) - 1));
}

// The sea set's blue fish (src/art/stickers.ts). Nothing else on a's trail is this blue.
const FISH_BLUE: [number, number, number] = [0x46, 0xa9, 0xc4];

test('home shows the mascot, and it cheers on the panel of a finished letter', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.home-mascot svg')).toBeVisible();
  await evidence(page, 'home');
  await openCharacter(page, 'a');
  await traceA(page);
  await expect(page.getByRole('status')).toContainText('Well done');
  await expect(page.getByRole('status').locator('.done-mascot svg')).toBeVisible();
  await evidence(page, 'a-done-mascot');
});

test('the stickers trail stamps the chosen sticker set along the path, in place of the picture', async ({ page }) => {
  await page.goto('/');
  await openCharacter(page, 'a');
  await traceA(page);
  expect(await layerPixelsNear(page, 'trail', FISH_BLUE)).toBe(0);

  await chooseSetting(page, 'Trail', 'Stickers');
  await chooseSetting(page, 'Stickers', 'Sea');
  await page.getByRole('button', { name: 'Again', exact: true }).click();
  await traceA(page);
  await expect(page.getByRole('status')).toContainText('Well done');
  expect(await layerPixelsNear(page, 'trail', FISH_BLUE)).toBeGreaterThan(200);
  await evidence(page, 'a-done-stickers-sea');

  await chooseSetting(page, 'Stickers', 'Flowers');
  await page.getByRole('button', { name: 'Again', exact: true }).click();
  await traceA(page);
  await expect(page.getByRole('status')).toContainText('Well done');
  expect(await layerPixelsNear(page, 'trail', FISH_BLUE)).toBe(0);
  await evidence(page, 'a-done-stickers-flowers');
});

test('the demo hand holds a pencil on the stroke, in the skin tone chosen', async ({ page }) => {
  // HAND_TONES in src/ui/demoHand.ts.
  const LIGHT: [number, number, number] = [0xf9, 0xd7, 0xbd];
  const DARK: [number, number, number] = [0x5f, 0x3b, 0x24];
  await page.goto('/');
  await chooseSetting(page, 'Demo speed', 'Slow');
  await openCharacter(page, 'a');
  await expect(page.getByTestId('trace-host')).toHaveAttribute('data-demo', 'playing');
  await page.waitForTimeout(1200);
  // The pencil's wood is close to the light skin, so colours are matched tightly.
  const near = (rgb: [number, number, number]) => layerPixelsNear(page, 'tip', rgb, 8);
  expect(await near(LIGHT)).toBeGreaterThan(500);
  expect(await near(DARK)).toBe(0);
  await evidence(page, 'a-demo-hand-light');

  await chooseSetting(page, 'Demo hand', 'Dark');
  await page.getByRole('button', { name: 'Show me' }).click();
  await page.waitForTimeout(1200);
  expect(await near(DARK)).toBeGreaterThan(500);
  expect(await near(LIGHT)).toBe(0);
  await evidence(page, 'a-demo-hand-dark');
});

test('the settings sheet offers the sticker sets, demo hand, Say and sound switches', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  const sheet = page.getByRole('dialog', { name: 'Tracing settings' });
  await sheet.getByRole('group', { name: 'Trail', exact: true }).getByText('Stickers', { exact: true }).click();
  for (const legend of ['Stickers', 'Demo hand', 'Say', 'Sound effects', 'Sound when going off the path']) {
    await expect(sheet.getByRole('group', { name: legend, exact: true })).toBeVisible();
  }
  await sheet.getByRole('group', { name: 'Stickers', exact: true }).scrollIntoViewIfNeeded();
  await evidence(page, 'settings-art-sound');
});
