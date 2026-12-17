// Journeys for Letter Garden, from the plan for new letter-writing games: a
// garden screen, opened from the Games list and from Well done, where each
// traced character grows a plant from the saved progress counts, the newest
// growth blooms in, and tapping a plant says its letter.
import { expect, test } from '@playwright/test';
import { addChild, evidence, openLetterShow, openOtArea, recordSpeech, spoken, traceOnce } from './helpers.ts';

const port = Number(process.env.E2E_PORT ?? 4173);

// Tracing with no child chosen, as its saved progress stands after a few weeks:
// a traced 12 times, b 3, c once, the capital A 10 times and the circle twice.
test.use({
  storageState: {
    cookies: [],
    origins: [
      {
        origin: `http://localhost:${port}`,
        localStorage: [
          { name: 'settings', value: '{"games":false}' },
          {
            name: 'progress',
            value: JSON.stringify({
              a: { traced: 12, best: 0, step: 0 },
              b: { traced: 3, best: 0, step: 0 },
              c: { traced: 1, best: 0, step: 0 },
              A: { traced: 10, best: 0, step: 0 },
              'shape-circle': { traced: 2, best: 0, step: 0 },
            }),
          },
        ],
      },
    ],
  },
});

test('with no child chosen, the garden grows a plant for each character in the shared progress, and a tap says its letter', async ({ page }) => {
  await recordSpeech(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Games', exact: true }).click();
  await page.getByRole('button', { name: 'Letter Garden' }).click();
  await expect(page.getByRole('heading', { name: 'My garden' })).toBeVisible();

  const garden = page.getByRole('region', { name: 'Garden' });
  await expect(garden.getByRole('button')).toHaveCount(5);
  for (const [name, stage] of [
    ['a, a big flower, traced 12 times', 'big-flower'],
    ['b, a flower, traced 3 times', 'flower'],
    ['c, a sprout, traced 1 time', 'sprout'],
    ['capital A, a big flower, traced 10 times', 'big-flower'],
    ['circle, a sprout, traced 2 times', 'sprout'],
  ]) {
    await expect(garden.getByRole('button', { name, exact: true })).toHaveAttribute('data-stage', stage!);
  }
  // Nothing was traced since the app opened and no tracing is saved, so nothing blooms in.
  await expect(garden.locator('[data-new]')).toHaveCount(0);
  await evidence(page, 'garden-guest');

  await garden.getByRole('button', { name: 'b, a flower, traced 3 times' }).click();
  await expect.poll(() => spoken(page)).toEqual(['B']);
  await garden.getByRole('button', { name: 'capital A, a big flower, traced 10 times' }).click();
  await expect.poll(() => spoken(page)).toEqual(['B', 'capital A']);

  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Games' })).toBeVisible();
});

test("a child's round of 3 grows a flower that blooms in, seen from Well done, and the garden keeps it after the app reopens", async ({ page }) => {
  await page.goto('/');
  await openOtArea(page);
  await addChild(page, 'Ivy');
  await page.getByRole('region', { name: 'Reward games' }).getByRole('group', { name: 'Letters a round', exact: true }).getByText('3 letters', { exact: true }).click();
  await page.getByRole('button', { name: 'Start tracing as Ivy' }).click();

  // A child's garden starts empty: the shared progress is not theirs.
  await page.getByRole('button', { name: 'Games', exact: true }).click();
  await page.getByRole('button', { name: 'Letter Garden' }).click();
  await expect(page.getByRole('heading', { name: "Ivy's garden" })).toBeVisible();
  await expect(page.getByText('Trace a letter to plant your first seed.')).toBeVisible();
  await evidence(page, 'garden-empty');
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('button', { name: 'Back', exact: true }).click();

  await openLetterShow(page, 'a');
  for (let n = 1; n <= 3; n++) {
    await traceOnce(page);
    await expect(page.getByRole('img', { name: `${n} of 3` })).toBeVisible();
    // A fresh tracing comes after a moment; the last stays.
    if (n < 3) await expect(page.getByTestId('trace-host')).toHaveAttribute('data-round', String(n));
  }
  await expect(page.getByRole('status')).toContainText('Well done', { timeout: 20_000 });
  await evidence(page, 'garden-well-done');
  await page.getByRole('status').getByRole('button', { name: 'See my garden' }).click();

  const garden = page.getByRole('region', { name: 'Garden' });
  const a = garden.getByRole('button', { name: 'a, a flower, traced 3 times', exact: true });
  await expect(a).toHaveAttribute('data-new', 'true');
  await expect(garden.getByRole('button')).toHaveCount(1);
  await evidence(page, 'garden-after-round');

  // Back returns to the game, ready for a new round of the same letter.
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page.getByRole('img', { name: '0 of 3' })).toBeVisible();

  // Reopened, the newest growth is read from the saved tracings.
  await page.reload();
  await page.getByRole('button', { name: 'Games', exact: true }).click();
  await page.getByRole('button', { name: 'Letter Garden' }).click();
  await expect(garden.getByRole('button', { name: 'a, a flower, traced 3 times', exact: true })).toHaveAttribute('data-new', 'true');
});
