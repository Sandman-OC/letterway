// Journeys for Road Trip, one of the writing games the plan for new
// letter-writing games picked: the path is a road, a car drives it under the
// finger, and every tracing rule, setting and saved attempt stays the same.
import { expect, test, type Page } from '@playwright/test';
import { drag, evidence, openOtArea, strokePath } from './helpers.ts';

// A device as it comes, with the reward games on as they ship: a drive must not play one.
test.use({ storageState: { cookies: [], origins: [] } });

async function openRoadTrip(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Games', exact: true }).click();
  await page.getByRole('button', { name: 'Road Trip' }).click();
}

/** Drives half of stroke `index`, then swerves straight across, well off the road, and lifts. Returns where the road was left. */
async function driveOff(page: Page, index: number): Promise<number> {
  const path = await strokePath(page, index);
  const k = Math.round(path.length * 0.5);
  const at = path[k - 1]!;
  await drag(page, [...path.slice(0, k), { x: at.x + 220, y: at.y }]);
  return k - 1;
}

test('a shape driven in Road Trip bumps off the road, parks at the house, and its tracing is saved for the report', async ({ page }) => {
  await page.goto('/');
  await openRoadTrip(page);
  await expect(page.getByRole('heading', { name: 'Road Trip' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Road Trip activities' }).getByRole('button')).toHaveText(['○△Shapes', 'abcLower case', 'ABCCapitals', '123Numerals']);
  await evidence(page, 'road-activities');
  await page.getByRole('button', { name: 'Shapes' }).click();
  await page.getByRole('button', { name: 'Drive cross', exact: true }).click();

  const host = page.getByTestId('trace-host');
  // The hand shows the strokes first; the car waits at the Go flag once it has gone.
  await expect(host).toHaveAttribute('data-demo', 'playing');
  await expect(host).toHaveAttribute('data-demo', 'stopped', { timeout: 15_000 });
  await expect(host).toHaveAttribute('data-car', 'waiting');
  await evidence(page, 'road-start');

  // Leaving the road stops the car where it was (the "stay" rule, as the device comes).
  const left = await driveOff(page, 0);
  await expect(host).toHaveAttribute('data-car', 'stopped');
  await page.mouse.move(0, 0);
  const path = await strokePath(page, 0);
  await evidence(page, 'road-bumped');
  // Carrying on from where the car stopped finishes the stroke.
  await drag(page, path.slice(left));
  await expect(host).toHaveAttribute('data-car', 'waiting');
  await evidence(page, 'road-second-stroke');

  await drag(page, await strokePath(page, 1));
  await expect(host).toHaveAttribute('data-car', 'parked');
  await page.waitForTimeout(900);
  await evidence(page, 'road-parked');
  // Well done waits for the car to park and the confetti to fall.
  await expect(page.getByRole('status')).toContainText('Well done');
  await evidence(page, 'road-done');
  // The drive is the game: no reward game follows, even with reward games on.
  await page.waitForTimeout(1500);
  await expect(page.getByTestId('game-host')).toHaveCount(0);

  await page.getByRole('button', { name: 'Choose another' }).click();
  await expect(page.getByRole('button', { name: 'Drive cross', exact: true })).toBeVisible();
  await openOtArea(page);
  await page.getByRole('button', { name: 'Report for tracing with no child chosen' }).click();
  const shapes = page.getByRole('group', { name: 'Shapes' });
  await shapes.getByRole('button', { name: 'cross: 1 finished of 1 try' }).click();
  const tracings = page.getByRole('region', { name: 'Tracings of cross' });
  await expect(tracings).toContainText('Finished in');
  await expect(tracings).toContainText('left the path 1 time');
  await tracings.getByRole('button', { name: 'Replay' }).click();
  const replay = page.getByTestId('replay');
  await expect(replay).toHaveAttribute('data-state', 'ended', { timeout: 15_000 });
  await expect(replay.locator('.line-key li')).toHaveText(['Stroke 1', 'Stroke 1', 'Stroke 2']);
  await replay.scrollIntoViewIfNeeded();
  await evidence(page, 'road-report-replay');
});
