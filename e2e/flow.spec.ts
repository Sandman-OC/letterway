// Journeys for piece 3 of PLAN.md, the child tracing flow: "Home, pickers,
// trace screen, demo hand, spoken names, stars, 5 stars mode, settings panel
// and lock, pre-writing shapes".
import { expect, test, type Page } from '@playwright/test';
import {
  baseColour,
  chooseSetting,
  drag,
  evidence,
  layerAlpha,
  openCharacter,
  openOtArea,
  pressPin,
  recordSpeech,
  spoken,
  strokePath,
  traceStroke,
} from './helpers.ts';

/** Traces a's one stroke in two moves, as a child lifts and carries on; one quick drag can short-cut its stem. */
async function traceA(page: Page): Promise<void> {
  await traceStroke(page, 0, 0.55);
  const path = await strokePath(page, 0);
  await drag(page, path.slice(Math.round(path.length * 0.55) - 1));
}

test('home has four activities and the Games tile; a letter opens by saying its name and showing the demo hand', async ({ page }) => {
  await recordSpeech(page);
  await page.goto('/');
  const activities = page.getByRole('navigation', { name: 'Activities' }).getByRole('button');
  await expect(activities).toHaveText(['○△Shapes', 'abcLower case', 'ABCCapitals', '123Numerals', '★Games']);
  await evidence(page, 'home');
  await activities.filter({ hasText: 'Shapes' }).click();
  await evidence(page, 'picker-shapes');
  await page.getByRole('button', { name: 'Back' }).click();

  await openCharacter(page, 'a');
  await expect(page.getByTestId('trace-host')).toHaveAttribute('data-demo', 'playing');
  // A letter is said as the letter alone, never "capital" (speech.ts, spokenName).
  // The name is said once the app has looked for the OT's own recording of it, so it is waited for.
  // Its stroke tip follows, as the demo hand draws (tips.spec.ts).
  const A = ['a.', "Start at one o'clock.", 'Back round like c, up, down, and flick.'];
  await expect.poll(() => spoken(page)).toEqual(A);
  await page.waitForTimeout(1500);
  await evidence(page, 'a-demo');
  await expect(page.getByTestId('trace-host')).toHaveAttribute('data-demo', 'stopped', { timeout: 10_000 });
  await page.getByRole('button', { name: 'Say a' }).click();
  await expect.poll(() => spoken(page)).toEqual([...A, 'a.']);
  await page.getByRole('button', { name: 'Show me' }).click();
  await expect(page.getByTestId('trace-host')).toHaveAttribute('data-demo', 'playing');

  await page.getByRole('button', { name: 'Back' }).click();
  await openCharacter(page, 'capital E');
  const fromE = async () => {
    const said = await spoken(page);
    return said.slice(said.indexOf('e.'), said.indexOf('e.') + 2);
  };
  await expect.poll(fromE).toEqual(['e.', 'Start at the top.']);
});

test('names stay quiet when the OT turns them off', async ({ page }) => {
  await recordSpeech(page);
  await page.goto('/');
  await chooseSetting(page, 'Say letter names', 'Off');
  await openCharacter(page, 'b');
  await expect(page.getByTestId('trace-host')).toHaveAttribute('data-demo', 'playing');
  // The stroke tip is still said, without the name ahead of it.
  await expect.poll(() => spoken(page)).toEqual(['Start at the top.', 'Down the bat, round the ball, and out along the top.']);
});

test('a touch stops the demo; finishing earns a star, the picker shows it, and Next opens the following letter', async ({ page }) => {
  await page.goto('/');
  await openCharacter(page, 'a');
  await expect(page.getByTestId('trace-host')).toHaveAttribute('data-demo', 'playing');
  await traceA(page);
  await expect(page.getByTestId('trace-host')).toHaveAttribute('data-demo', 'stopped');
  await expect(page.getByRole('status')).toContainText('Well done');
  await evidence(page, 'a-done-star');
  await page.getByRole('status').getByRole('button', { name: 'Next', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Say b' })).toBeVisible();
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByTestId('traced-a')).toHaveText('★ 1');
  await expect(page.getByTestId('traced-b')).toHaveCount(0);
  await evidence(page, 'picker-traced');
});

test('5 stars: five tracings in a row, each harder, a star for each', async ({ page }) => {
  await page.goto('/');
  await chooseSetting(page, 'Mode', '5 stars');
  await openCharacter(page, 'a');
  const host = page.getByTestId('trace-host');
  for (let step = 1; step <= 5; step++) {
    await expect(host).toHaveAttribute('data-step', String(step));
    await expect(page.getByRole('img', { name: `${step - 1} of 5 stars` })).toBeVisible();
    const path = await strokePath(page, 0);
    const middle = path[Math.round(path.length / 2)]!;
    // Steps 1 to 3 draw the path band under the model; 4 and 5 hide it, so the
    // middle of the stroke shows the writing lines' own colour at that height.
    const lines = (p: { y: number }) => baseColour(page, { x: 10, y: p.y });
    const band = await baseColour(page, middle);
    if (step <= 3) expect(band).not.toEqual(await lines(middle));
    else expect(band).toEqual(await lines(middle));
    if (step === 5) {
      // Nothing shows where to start until a touch misses it.
      expect(await baseColour(page, path[0]!)).toEqual(await lines(path[0]!));
      await page.mouse.click(middle.x + 200, middle.y);
      expect(await baseColour(page, path[0]!)).not.toEqual(await lines(path[0]!));
    }
    await evidence(page, `five-stars-step-${step}`);
    await traceA(page);
    await expect(page.getByRole('status')).toContainText(step < 5 ? `Star ${step} of 5` : '5 stars!');
    if (step < 5) await page.getByRole('button', { name: 'Next star' }).click();
  }
  await expect(page.getByRole('img', { name: '5 of 5 stars' })).toBeVisible();
  await evidence(page, 'five-stars-done');
  await page.getByRole('status').getByRole('button', { name: 'Choose another' }).click();
  await expect(page.getByRole('button', { name: 'Trace a' }).getByRole('img', { name: '5 of 5 stars' })).toBeAttached();
  await expect(page.getByRole('button', { name: 'Trace b' }).getByRole('img', { name: '0 of 5 stars' })).toBeAttached();
  await evidence(page, 'picker-five-stars');
});

test('a 5 stars run left part way carries on at the next star', async ({ page }) => {
  await page.goto('/');
  await chooseSetting(page, 'Mode', '5 stars');
  await openCharacter(page, 'a');
  await traceA(page);
  await page.getByRole('status').getByRole('button', { name: 'Choose another' }).click();
  await openCharacter(page, 'a');
  await expect(page.getByTestId('trace-host')).toHaveAttribute('data-step', '2');
  await expect(page.getByRole('img', { name: '1 of 5 stars' })).toBeVisible();
});

test('the OT locks the settings panel; the gear then asks for the OT PIN', async ({ page }) => {
  await page.goto('/');
  await openOtArea(page, '2580');
  await page.getByRole('group', { name: 'Settings panel' }).getByText('Locked with the OT PIN').click();
  await page.getByRole('button', { name: 'Close' }).click();
  await openCharacter(page, 'a');
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  const sheet = page.getByRole('dialog', { name: 'Tracing settings' });
  await expect(sheet.getByRole('heading', { name: 'Enter the OT PIN to change the settings' })).toBeVisible();
  await expect(sheet.getByRole('group', { name: 'Mode', exact: true })).toHaveCount(0);
  await pressPin(page, '1111');
  await expect(sheet.getByRole('alert')).toHaveText('That PIN is not right.');
  await evidence(page, 'settings-locked');
  await pressPin(page, '2580');
  await expect(sheet.getByRole('group', { name: 'Mode', exact: true })).toBeVisible();
  // The lock itself is the OT area's; the child's panel does not offer it.
  await expect(sheet.getByRole('group', { name: 'Settings panel' })).toHaveCount(0);
  await evidence(page, 'settings-open');
});

test('shapes open from their activity and trace like letters: the circle in three moves, the cross in two strokes', async ({ page }) => {
  await page.goto('/');
  await openCharacter(page, 'circle');
  const circle = await strokePath(page, 0);
  await evidence(page, 'circle-before');
  // Round in three moves, so the end (back at the start) is reached last.
  const third = Math.round(circle.length / 3);
  await drag(page, circle.slice(0, third + 1));
  await drag(page, circle.slice(third, 2 * third + 1));
  await drag(page, circle.slice(2 * third));
  await expect(page.getByRole('status')).toContainText('Well done');
  await evidence(page, 'circle-done');
  await page.getByRole('status').getByRole('button', { name: 'Choose another' }).click();
  await openCharacter(page, 'cross');
  await traceStroke(page, 0);
  await traceStroke(page, 1);
  await expect(page.getByRole('status')).toContainText('Well done');
  await evidence(page, 'cross-done');
});

test('with Draw only on the model off, the pencil line follows the finger instead of the model', async ({ page }) => {
  await page.goto('/');
  await chooseSetting(page, 'Trail', 'Pencil line');
  for (const [choice, onFinger] of [
    ['On', false],
    ['Off', true],
  ] as const) {
    await chooseSetting(page, 'Draw only on the model', choice);
    await openCharacter(page, 'l');
    const centre = await strokePath(page, 0);
    const unit = await page.evaluate(() => window.__traceView!.unitPx);
    // A hand 0.12 body units to the right of l's centre line: inside the wide band.
    const path = centre.map((p) => ({ x: p.x + 0.12 * unit, y: p.y }));
    await drag(page, path.slice(0, Math.round(path.length / 2)));
    const finger = path[Math.round(path.length / 4)]!;
    const model = { x: finger.x - 0.12 * unit, y: finger.y };
    expect(await layerAlpha(page, 'trail', finger) > 0).toBe(onFinger);
    expect(await layerAlpha(page, 'trail', model) > 0).toBe(!onFinger);
    await evidence(page, `l-draw-on-model-${choice.toLowerCase()}`);
    await page.getByRole('button', { name: 'Back' }).click();
  }
});

test('a smaller letter size draws the letter smaller, and a slow demo takes longer than a fast one', async ({ page }) => {
  await page.goto('/');
  const height = async () => {
    const path = await strokePath(page, 0);
    return Math.max(...path.map((p) => p.y)) - Math.min(...path.map((p) => p.y));
  };
  const demoSeconds = async () => {
    const host = page.getByTestId('trace-host');
    await expect(host).toHaveAttribute('data-demo', 'playing');
    const start = Date.now();
    await expect(host).toHaveAttribute('data-demo', 'stopped', { timeout: 20_000 });
    return (Date.now() - start) / 1000;
  };
  await chooseSetting(page, 'Demo speed', 'Fast');
  await openCharacter(page, 'b');
  const big = await height();
  const fast = await demoSeconds();
  await page.getByRole('button', { name: 'Back' }).click();
  await chooseSetting(page, 'Letter size', 'Small');
  await chooseSetting(page, 'Demo speed', 'Slow');
  await openCharacter(page, 'b');
  const small = await height();
  await page.waitForTimeout(1200);
  await evidence(page, 'b-small-slow-demo');
  const slow = await demoSeconds();
  expect(small / big).toBeLessThan(0.7);
  // b is about 2.9 body units long: 5.3 s at the slow 0.55 units a second, 1.9 s at the fast 1.5.
  expect(slow - fast).toBeGreaterThan(2);
});
