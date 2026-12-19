// Journeys for Sound Detective, from the plan for new letter-writing games:
// the app says a letter's sound and shows three look-alike letters (b d p);
// the child taps one and traces it. The right letter plays its Letter Show
// scene; a wrong one says the sound again and shows the right letter's start
// dot. Rounds of 5, letters from the child's task, each tracing saved.
import { expect, test } from '@playwright/test';
import { addChild, evidence, openOtArea, recordSpeech, spoken, traceOnce } from './helpers.ts';

// A device as it comes, with the reward games on as they ship: a game must not play one.
test.use({ storageState: { cookies: [], origins: [] } });

test('a wrong pick is traced and saved, then the sound comes again with the right start dot; the right pick plays its scene', async ({ page }) => {
  await recordSpeech(page);
  await page.goto('/');
  await openOtArea(page);
  await addChild(page, 'Ivy');
  // A task of b alone makes b the sound every time, with its look-alikes d and p.
  await page.getByText('b', { exact: true }).click();
  await page.getByRole('button', { name: 'Set task' }).click();
  await page.getByRole('button', { name: 'Start tracing as Ivy' }).click();

  await page.getByRole('button', { name: 'Games', exact: true }).click();
  await evidence(page, 'detective-games-list');
  await page.getByRole('button', { name: 'Sound Detective' }).click();
  const cards = page.getByRole('region', { name: 'Which letter makes this sound?' });
  await expect(cards.getByRole('button')).toHaveCount(3);
  for (const c of ['b', 'd', 'p']) await expect(cards.getByRole('button', { name: `Pick ${c}`, exact: true })).toBeVisible();
  // b has no sound recorded, so the device's voice says its name.
  await expect.poll(() => spoken(page)).toEqual(['b.']);
  await expect(page.getByRole('img', { name: '0 of 5' })).toBeVisible();
  await expect(page.getByTestId('detective-clue')).toBeVisible();
  await expect(page.getByTestId('card-start-dot')).toHaveCount(0);
  await evidence(page, 'detective-cards');

  // The wrong card: d is traced with the usual rules, then the cards come back.
  await cards.getByRole('button', { name: 'Pick d', exact: true }).click();
  await expect(page.getByTestId('trace-host')).toHaveAttribute('data-char', 'd');
  await traceOnce(page);
  await expect(cards).toHaveAttribute('data-hint', 'shown');
  await expect.poll(() => spoken(page)).toEqual(['b.', 'b.']);
  await expect(cards.getByRole('button', { name: 'Pick b', exact: true }).getByTestId('card-start-dot')).toBeVisible();
  await expect(page.getByTestId('card-start-dot')).toHaveCount(1);
  await expect(page.getByRole('img', { name: '0 of 5' })).toBeVisible();
  await expect(page.getByTestId('show-scene')).toHaveCount(0);
  await evidence(page, 'detective-hint');

  // The right card: b's Letter Show scene plays one action, then the next sound comes.
  await cards.getByRole('button', { name: 'Pick b', exact: true }).click();
  await expect(page.getByTestId('trace-host')).toHaveAttribute('data-char', 'b');
  await evidence(page, 'detective-tracing');
  await traceOnce(page);
  const scene = page.getByTestId('show-scene');
  await expect(scene).toHaveAttribute('data-letter', 'b');
  await expect(scene).toHaveAttribute('data-acted', '1');
  await expect(page.getByRole('img', { name: '1 of 5' })).toBeVisible();
  await evidence(page, 'detective-scene');
  await expect(cards.getByRole('button')).toHaveCount(3, { timeout: 10_000 });
  await expect(cards).not.toHaveAttribute('data-hint', 'shown');
  await expect.poll(() => spoken(page)).toEqual(['b.', 'b.', 'b.']);
  // The scenes are the reward: no reward game follows.
  await expect(page.getByTestId('game-host')).toHaveCount(0);

  // Both tracings are saved like any other: in the report, and b ticks the task.
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Trace b, 1 of 1 done' })).toBeVisible();
  await openOtArea(page);
  await page.getByRole('button', { name: /^Ivy/ }).click();
  await page.getByRole('button', { name: "Ivy's report" }).click();
  const lower = page.getByRole('group', { name: 'Lower case' });
  await expect(lower.getByRole('button', { name: 'b: 1 finished of 1 try' })).toBeVisible();
  await expect(lower.getByRole('button', { name: 'd: 1 finished of 1 try' })).toBeVisible();
});
