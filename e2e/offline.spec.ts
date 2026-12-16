// The app is installable and opens with no network (PLAN.md, "Platform").
import { expect, test } from '@playwright/test';
import { traceStroke, openCharacter } from './helpers.ts';

test('after one visit the app opens and traces with the network off', async ({ page, context }) => {
  await page.goto('/');
  await expect(page.getByTestId('status')).toContainText('Works offline');
  const manifest = await page.request.get('/manifest.webmanifest');
  expect((await manifest.json()).display).toBe('standalone');
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Trace a letter' })).toBeVisible();
  await openCharacter(page, 'b');
  await traceStroke(page, 0);
  await expect(page.getByRole('status')).toContainText('Well done');
});
