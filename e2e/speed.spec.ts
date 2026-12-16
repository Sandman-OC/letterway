// The Pencil speed check reports handling time and input-to-drawn delay
// (PLAN.md, "Performance budget").
import { expect, test } from '@playwright/test';
import { drag, evidence } from './helpers.ts';

test('scribbling fills in the speed check readout', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Pencil speed check' }).click();
  const box = (await page.getByTestId('trace-host').boundingBox())!;
  const points = Array.from({ length: 120 }, (_, i) => ({
    x: box.x + box.width * (0.15 + 0.7 * (i / 119)),
    y: box.y + box.height * (0.5 + 0.25 * Math.sin(i / 8)),
  }));
  await drag(page, points);
  await expect(page.getByTestId('input-type')).toHaveText('mouse');
  await expect(page.getByTestId('handler')).toHaveText(/^\d+\.\d\d ms \(budget 2 ms\)$/);
  await expect(page.getByTestId('handler')).toHaveClass('ok');
  await expect(page.getByTestId('delay')).toHaveText(/^\d+\.\d ms/);
  await evidence(page, 'speed-check');
});
