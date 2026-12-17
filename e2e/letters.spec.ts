// Journeys for piece 2 of PLAN.md: every Victorian character, its joined and
// left-handed forms, and the OT's check screen and check sheet.
import { expect, test } from '@playwright/test';
import { evidence, strokePath, traceStroke, openCharacter, chooseSetting } from './helpers.ts';

test('home offers shapes, a to z, A to Z and 0 to 9, each drawn in the chosen form', async ({ page }) => {
  await page.goto('/');
  for (const [activity, count] of [
    ['Shapes', 15],
    ['Lower case', 26],
    ['Capitals', 26],
    ['Numerals', 10],
  ] as const) {
    await page.getByRole('navigation', { name: 'Activities' }).getByRole('button', { name: activity }).click();
    await expect(page.getByRole('region', { name: activity }).getByRole('button')).toHaveCount(count);
    if (activity === 'Lower case') {
      await evidence(page, 'picker-lower');
      await chooseSetting(page, 'Letter form', 'Joined');
      await evidence(page, 'picker-joined');
      await chooseSetting(page, 'Letter form', 'Unjoined');
    }
    await page.getByRole('button', { name: 'Back' }).click();
  }
});

test('joined a starts on the baseline and finishes at its exit', async ({ page }) => {
  await page.goto('/');
  await chooseSetting(page, 'Letter form', 'Joined');
  await openCharacter(page, 'a');
  // Unjoined a first moves left over its top; joined a first rises up and to the right.
  const path = await strokePath(page, 0);
  await evidence(page, 'a-joined-before');
  expect(path[3]!.x).toBeGreaterThan(path[0]!.x);
  expect(path[3]!.y).toBeLessThan(path[0]!.y);
  await traceStroke(page, 0);
  await expect(page.getByRole('status')).toContainText('Well done');
  await evidence(page, 'a-joined-done');
});

test('left-handed capital E takes its top bar right to left and down the stem in one stroke', async ({ page }) => {
  await page.goto('/');
  await chooseSetting(page, 'Trail', 'Pencil line');
  await chooseSetting(page, 'Formations', 'Left-handed');
  await openCharacter(page, 'capital E');
  const first = await strokePath(page, 0);
  // The first stroke runs leftwards along the top before going down.
  expect(first[3]!.x).toBeLessThan(first[0]!.x);
  for (const i of [0, 1, 2]) await traceStroke(page, i);
  await expect(page.getByRole('status')).toContainText('Well done');
  await evidence(page, 'E-left-done');
});

test('the dot on i is placed with a tap', async ({ page }) => {
  await page.goto('/');
  await chooseSetting(page, 'Trail', 'Pencil line');
  await openCharacter(page, 'i');
  await traceStroke(page, 0);
  const [dot] = await strokePath(page, 1);
  await page.mouse.click(dot!.x, dot!.y);
  await expect(page.getByRole('status')).toContainText('Well done');
  await evidence(page, 'i-done');
});

test('the OT plays a character beside its facts, ticks it, and the tick stays', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Check the letters' }).click();
  await expect(page.getByTestId('check-count')).toHaveText('0 of 62 ticked');
  const a = page.getByRole('article', { name: 'Check a', exact: true });
  await expect(a).toContainText('Anticlockwise round, back up to the body top, down');
  // Play should look written by hand, one line growing from the start dot. A dash
  // animation does not: Apple's WebKit draws a line of over 256 segments (a has 422)
  // from a new place every 256 segments, so the letter grew from several places at once.
  const drawn = () =>
    a.locator('polyline').evaluateAll((els) =>
      els.map((el) => ({ points: el.getAttribute('points')!.trim(), dash: getComputedStyle(el).strokeDasharray })),
    );
  const [whole] = await drawn();
  await a.getByRole('button', { name: 'Play a' }).click();
  await page.waitForTimeout(600);
  const [part] = await drawn();
  await evidence(page, 'check-a-playing');
  expect(part!.dash).toBe('none');
  // Part way through, the line is the first part of the stroke and nothing more.
  expect(part!.points.length).toBeGreaterThan(0);
  expect(part!.points.length).toBeLessThan(whole!.points.length);
  expect(whole!.points.startsWith(part!.points)).toBe(true);
  await a.getByText('Not checked yet').click();
  await expect(page.getByTestId('check-count')).toHaveText('1 of 62 ticked');
  await expect.poll(async () => (await drawn())[0]!.points, { timeout: 6000 }).toBe(whole!.points);
  await evidence(page, 'check-lower');

  await page.reload();
  await page.getByRole('button', { name: 'Check the letters' }).click();
  await expect(page.getByTestId('check-count')).toHaveText('1 of 62 ticked');
  await expect(page.getByRole('article', { name: 'Check a', exact: true })).toContainText('Ticked: matches the guide');

  // Joined a is a different drawing, so it has its own tick.
  await page.getByText('Joined', { exact: true }).click();
  // Joined adds the 13 kinds of join between letters.
  await expect(page.getByTestId('check-count')).toHaveText('0 of 75 ticked');
  await expect(page.getByRole('article', { name: 'Check a', exact: true })).toContainText('Up to 1 o\'clock, then back over the top');
  await evidence(page, 'check-joined');
  await page.getByText('Joins', { exact: true }).click();
  await expect(page.getByRole('article', { name: /^Check . into .$/ })).toHaveCount(13);
  const oa = page.getByRole('article', { name: 'Check o into a' });
  await expect(oa).toContainText('Along the body top to 1 o\'clock');
  await oa.getByText('Not checked yet').click();
  await expect(page.getByTestId('check-count')).toHaveText('1 of 75 ticked');
  await evidence(page, 'check-joins');
  await oa.getByRole('button', { name: 'Play o into a' }).click();
  await page.waitForTimeout(2000);
  await evidence(page, 'check-joins-playing');

  await page.getByText('Joined', { exact: true }).click();
  await page.getByText('Unjoined', { exact: true }).click();
  await page.getByText('Left-handed', { exact: true }).click();
  await page.getByText('Capitals', { exact: true }).click();
  await expect(page.getByRole('article', { name: 'Check capital E' })).toContainText('top bar right to left, then down the stem');
  await evidence(page, 'check-capitals-left');
});

test('the check sheet prints every character with its facts', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Check the letters' }).click();
  await expect(page.getByTestId('check-sheet')).toBeHidden();
  await page.emulateMedia({ media: 'print' });
  const sheet = page.getByTestId('check-sheet');
  await expect(sheet).toBeVisible();
  await expect(sheet.locator('.sheet-item')).toHaveCount(62);
  await expect(page.getByRole('button', { name: 'Print check sheet' })).toBeHidden();
  await evidence(page, 'check-sheet-print');
  // The joined form's sheet adds a box for each kind of join.
  await page.emulateMedia({ media: 'screen' });
  await page.getByText('Joined', { exact: true }).click();
  await page.emulateMedia({ media: 'print' });
  await expect(sheet.locator('.sheet-item')).toHaveCount(75);
  await expect(sheet).toContainText('w into i');
  await evidence(page, 'check-sheet-joined');
});
