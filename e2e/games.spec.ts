// Journeys for piece 7 of PLAN.md, reward games: "Four original games with
// the child's pictures, on or off per child, time limit".
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { addChild, drag, evidence, openCharacter, openOtArea, PICTURES, strokePath, traceStroke } from './helpers.ts';

// A device as it comes, with the games on as they ship.
test.use({ storageState: { cookies: [], origins: [] } });

/** Traces a in two moves, as a child lifts and carries on; one quick drag can short-cut its stem. */
async function traceA(page: Page): Promise<void> {
  await traceStroke(page, 0, 0.55);
  const path = await strokePath(page, 0);
  await drag(page, path.slice(Math.round(path.length * 0.55) - 1));
  await expect(page.getByRole('status')).toContainText('Well done');
}

/** Adds Ivy with her own apple picture for a, then starts tracing as her; leaves her page's settings open first for `setUp`. */
async function ivyWithApple(page: Page, setUp: () => Promise<void> = async () => undefined): Promise<void> {
  await page.goto('/');
  await openOtArea(page);
  await addChild(page, 'Ivy');
  await setUp();
  await page.getByRole('button', { name: "Ivy's pictures" }).click();
  await page.getByTestId('choose-picture-a').setInputFiles(PICTURES.apple);
  await expect(page.getByTestId('picture-tile-a')).toContainText('Own picture');
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByRole('button', { name: 'Start tracing as Ivy' }).click();
}

function gameGroup(page: Page, legend: string) {
  return page.getByRole('region', { name: 'Reward games' }).getByRole('group', { name: legend, exact: true });
}

/**
 * How many pixels of the game area are the apple picture's red, and how many
 * its grass green. Both colours are read from the picture file itself, so the
 * count finds the child's picture, not the built-in star.
 */
async function appleColours(page: Page): Promise<{ red: number; green: number }> {
  const shot = (await page.getByTestId('game-host').screenshot()).toString('base64');
  const apple = readFileSync(PICTURES.apple).toString('base64');
  return page.evaluate(
    async ({ shot, apple }) => {
      const pixels = async (b64: string) => {
        const img = new Image();
        img.src = `data:image/png;base64,${b64}`;
        await img.decode();
        const c = document.createElement('canvas');
        c.width = img.width;
        c.height = img.height;
        const ctx = c.getContext('2d')!;
        ctx.drawImage(img, 0, 0);
        return ctx.getImageData(0, 0, c.width, c.height);
      };
      const a = await pixels(apple);
      const at = (x: number, y: number) => [...a.data.slice((y * a.width + x) * 4, (y * a.width + x) * 4 + 3)];
      // The apple's body is at the middle of the picture; the grass runs along its bottom.
      const red = at(Math.round(a.width / 2), Math.round(a.height * 0.6));
      const green = at(4, a.height - 4);
      const s = await pixels(shot);
      let r = 0;
      let g = 0;
      const close = (i: number, c: number[]) => Math.abs(s.data[i]! - c[0]!) < 14 && Math.abs(s.data[i + 1]! - c[1]!) < 14 && Math.abs(s.data[i + 2]! - c[2]!) < 14;
      for (let i = 0; i < s.data.length; i += 4) {
        if (close(i, red)) r++;
        else if (close(i, green)) g++;
      }
      return { red: r, green: g };
    },
    { shot, apple },
  );
}

test("the OT sets a child's game time; the game plays with her picture and closes when the time is up", async ({ page }) => {
  await ivyWithApple(page, async () => {
    await expect(gameGroup(page, 'After each tracing').getByLabel('Play a game')).toBeChecked();
    await expect(gameGroup(page, 'Game time').getByLabel('30 seconds')).toBeChecked();
    await gameGroup(page, 'Game time').getByText('15 seconds', { exact: true }).click();
    await page.getByRole('heading', { name: 'Reward games' }).scrollIntoViewIfNeeded();
    await evidence(page, 'ot-reward-games');
  });
  await openCharacter(page, 'a');
  await traceA(page);
  const game = page.getByRole('dialog');
  await expect(game).toHaveAttribute('data-state', 'playing');
  const opened = Date.now();
  await page.waitForTimeout(1500);
  const colours = await appleColours(page);
  expect(colours.red).toBeGreaterThan(500);
  expect(colours.green).toBeGreaterThan(100);
  await evidence(page, `game-${await game.getAttribute('data-game')}`);
  await expect(game).toBeHidden({ timeout: 20_000 });
  const lasted = Date.now() - opened;
  expect(lasted).toBeGreaterThan(14_000);
  expect(lasted).toBeLessThan(17_500);
  // The tracing's own panel is still there underneath.
  await expect(page.getByRole('status')).toContainText('Well done');
});

test('with games off for a child, a finished letter shows only Well done', async ({ page }) => {
  await ivyWithApple(page, async () => {
    await gameGroup(page, 'After each tracing').getByText('No games', { exact: true }).click();
    await expect(gameGroup(page, 'Game time')).toHaveCount(0);
  });
  await openCharacter(page, 'a');
  await traceA(page);
  await page.waitForTimeout(2000);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('status').getByRole('button', { name: 'Choose another' }).click();
  await expect(page.getByRole('button', { name: 'Trace a' })).toBeVisible();
});

test("the four games take turns, each with the child's picture, until she taps All done", async ({ page }) => {
  await ivyWithApple(page, async () => {
    await gameGroup(page, 'Game time').getByText('No limit', { exact: true }).click();
  });
  const seen: string[] = [];
  for (let i = 0; i < 5; i++) {
    await openCharacter(page, 'a');
    await traceA(page);
    const game = page.getByRole('dialog');
    await expect(game).toHaveAttribute('data-state', 'playing');
    const id = (await game.getAttribute('data-game'))!;
    seen.push(id);
    // Pictures fly, drop or march in first.
    await page.waitForTimeout(2500);
    const colours = await appleColours(page);
    expect(colours.red, id).toBeGreaterThan(500);
    expect(colours.green, id).toBeGreaterThan(100);
    await evidence(page, `turn-${i + 1}-${id}`);
    // With no limit the game waits for the child.
    await expect(game).toBeVisible();
    await page.getByRole('button', { name: 'All done' }).click();
    await expect(game).toBeHidden();
    await page.getByRole('status').getByRole('button', { name: 'Choose another' }).click();
  }
  expect(seen).toEqual(['bubbles', 'tumble', 'parade', 'home-again', 'bubbles']);
});

test('a tap pops a bubble', async ({ page }) => {
  await page.goto('/');
  await openCharacter(page, 'a');
  await traceA(page);
  const game = page.getByRole('dialog', { name: 'Bubbles' });
  await expect(game).toHaveAttribute('data-state', 'playing');
  await expect(page.getByTestId('game-score')).toHaveText('Popped 0');
  // Bubbles are at least 75 pixels across the radius here, so a grid of taps
  // 100 pixels apart lands inside any bubble wholly on screen.
  const box = (await page.getByTestId('game-host').boundingBox())!;
  for (let y = box.y + 50; y < box.y + box.height && (await page.getByTestId('game-score').textContent()) === 'Popped 0'; y += 100) {
    for (let x = box.x + 50; x < box.x + box.width; x += 100) await page.mouse.click(x, y);
  }
  await expect(page.getByTestId('game-score')).not.toHaveText('Popped 0');
  await evidence(page, 'bubbles-popped');
});

test('tilting the iPad tips the Tumble pictures to the low side', async ({ page }) => {
  await page.goto('/');
  // Bubbles comes first in turn; this journey starts at Tumble.
  await page.evaluate(() => localStorage.setItem('last-game', 'bubbles'));
  await openCharacter(page, 'a');
  await traceA(page);
  const game = page.getByRole('dialog', { name: 'Tumble' });
  await expect(game).toHaveAttribute('data-state', 'playing');
  const side = async () => {
    const shot = (await page.getByTestId('game-host').screenshot()).toString('base64');
    return page.evaluate(async (b64) => {
      const img = new Image();
      img.src = `data:image/png;base64,${b64}`;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const ctx = c.getContext('2d')!;
      ctx.drawImage(img, 0, 0);
      const d = ctx.getImageData(0, 0, c.width, c.height).data;
      // The background is the top-left pixel; anything else is a picture.
      const bg = [d[0]!, d[1]!, d[2]!];
      let left = 0;
      let right = 0;
      for (let i = 0; i < d.length; i += 4) {
        if (Math.abs(d[i]! - bg[0]!) + Math.abs(d[i + 1]! - bg[1]!) + Math.abs(d[i + 2]! - bg[2]!) < 30) continue;
        const x = (i / 4) % c.width;
        if (x < c.width / 3) left++;
        else if (x > (c.width * 2) / 3) right++;
      }
      return { left, right };
    }, shot);
  };
  // The iPad is held in landscape here, flat on the table, with the screen's left side lowered.
  const tilt = (beta: number, gamma: number) =>
    page.evaluate(
      // WebKit on a computer will not construct a DeviceOrientationEvent, so a
      // plain event carries the same readings an iPad's would.
      ({ beta, gamma }) => window.dispatchEvent(Object.assign(new Event('deviceorientation'), { alpha: 0, beta, gamma })),
      { beta, gamma },
    );
  const angle = await page.evaluate(() => screen.orientation?.angle ?? 0);
  // Down on the screen's left: in portrait that is the device's left edge
  // (gamma below 0); turned a quarter anticlockwise it is the device's top edge.
  await (angle === 90 ? tilt(-60, 0) : angle === 270 ? tilt(60, 0) : tilt(0, -60));
  await page.waitForTimeout(3000);
  const tippedLeft = await side();
  await evidence(page, 'tumble-tilted-left');
  expect(tippedLeft.left).toBeGreaterThan(tippedLeft.right * 3);
});
