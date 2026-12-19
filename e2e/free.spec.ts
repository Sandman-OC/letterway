// Journeys for free drawing, from the ask for "free drawing, not committed to
// line path, especially in the 4 and 5 star sections of the 5 star mode" with
// the app recognising the linework, and its approved plan: a Free drawing
// setting (Off, Stars 4 and 5, Every tracing); the drawing is judged once the
// letter's strokes are drawn and the hand rests; a miss shows the model, the
// start dot and the arrows, with a short tip; the report keeps the first problem.
//
// The b drawn here is a tracing of b recorded by the app (test/fixtures), drawn
// again slid sideways off the path and a little bigger, as a child writing the
// letter beside the model would; the t is the reports' recorded t, drawn the
// same way. The d is an adult's pen d from UJI Pen
// Characters (CC BY 4.0, credited in test/fixtures/uji-pen-characters.json).
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterDraw, baseColour, chooseSetting, drag, evidence, openCharacter, openLetterShow, openOtArea, penDrag, strokePath, traceLetter, trailPixels, trailWidthAt } from './helpers.ts';

interface Point {
  x: number;
  y: number;
}

const fixture = (name: string) => JSON.parse(readFileSync(join(import.meta.dirname, '..', 'test', 'fixtures', name), 'utf8'));

/** The recorded b's two touches, in body units with y up. */
const recordedB: Point[][] = (fixture('recorded-b.json').lines as { points: number[] }[]).map((l) => {
  const out: Point[] = [];
  for (let i = 0; i + 2 < l.points.length; i += 3) out.push({ x: l.points[i]!, y: l.points[i + 1]! });
  return out;
});

/** The recorded t's four counted touches, two for each stroke, from the reports' fixture. */
const recordedT: Point[][] = (fixture('attempt-t.json').lines as { counted: boolean; points: number[] }[])
  .filter((l) => l.counted)
  .map((l) => {
    const out: Point[] = [];
    for (let i = 0; i + 2 < l.points.length; i += 3) out.push({ x: l.points[i]!, y: l.points[i + 1]! });
    return out;
  });

/** b beside the model: slid 1.2 body units right and drawn at 1.1 times its size, well off the path band. */
const besideModel = (touches: Point[][]) => touches.map((t) => t.map((p) => ({ x: p.x * 1.1 + 1.2, y: p.y * 1.1 })));
const backwards = (touches: Point[][]) => touches.map((t) => [...t].reverse()).reverse();

/** Draws touches given in body units on the open surface, each as one press, move and lift. */
async function drawFreely(page: Page, touches: Point[][]): Promise<void> {
  // The surface appears once the letter's picture has been decoded.
  await page.waitForFunction(() => window.__traceView !== undefined);
  for (const t of touches) {
    const onPage = await page.evaluate((pts) => pts.map((p) => window.__traceView!.clientPoint(p)), t);
    await drag(page, onPage);
  }
}

/** A UJI pen sample written on b's thirds, from the baseline to the top line, its middle at x. */
function onBsLines(strokes: [number, number][][], midX: number): Point[][] {
  const all = strokes.flat();
  const ys = all.map(([, y]) => -y);
  const xs = all.map(([x]) => x);
  const k = 2 / (Math.max(...ys) - Math.min(...ys));
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  return strokes.map((s) => s.map(([x, y]) => ({ x: midX + (x - cx) * k, y: (-y - Math.min(...ys)) * k })));
}

test('in 5 stars mode with free drawing at stars 4 and 5, a b drawn upward at star 4 is refused with the model and a tip, a b drawn beside the model earns star 4, and the report keeps both', async ({ page }) => {
  await page.goto('/');
  await chooseSetting(page, 'Mode', '5 stars');
  // Free drawing starts off; it has three choices, and says what it does once on.
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  const free = page.getByRole('dialog', { name: 'Tracing settings' }).getByRole('group', { name: 'Free drawing', exact: true });
  await expect(free.getByRole('radio')).toHaveCount(3);
  await expect(free.getByLabel('Off', { exact: true })).toBeChecked();
  await free.getByText('Stars 4 and 5', { exact: true }).click();
  await expect(page.getByText(/^Free drawing: no path to stay on/)).toBeVisible();
  await evidence(page, 'free-setting');
  await page.getByRole('button', { name: 'Done', exact: true }).click();
  await openCharacter(page, 'b');
  const host = page.getByTestId('trace-host');
  for (let star = 1; star <= 3; star++) {
    await traceLetter(page, 1);
    await expect(page.getByRole('status')).toContainText(`Star ${star} of 5`);
    await page.getByRole('button', { name: 'Next star' }).click();
  }
  await expect(host).toHaveAttribute('data-step', '4');
  await expect(page.getByTestId('free-tip')).toBeHidden();
  await evidence(page, 'free-star-4-start');

  // Upward, from the exit back to the top of the stem: off the path, and the wrong way.
  await drawFreely(page, besideModel(backwards(recordedB)));
  await expect(host).toHaveAttribute('data-judged', 'miss');
  await expect(host).toHaveAttribute('data-problem', 'direction');
  await expect(page.getByTestId('free-tip')).toHaveText('Go the other way. Follow the arrows. Start again at the green dot.');
  await expect(page.getByRole('img', { name: '3 of 5 stars' })).toBeVisible();
  await expect(page.getByRole('status')).toHaveCount(0);
  // The miss shows the model on the start-dots-only step: the band lies under the stroke's middle.
  const middle = (await strokePath(page, 0))[30]!;
  expect(await bandAt(page, middle)).toBe(true);
  // The tip sends the child to the green dot at the top of b's stem, so it must not cover it.
  await expectTipClearOf(page, (await strokePath(page, 0))[0]!);
  await evidence(page, 'free-star-4-reversed-refused');

  // The next touch starts a fresh try, and b drawn the right way beside the model earns the star.
  await drawFreely(page, besideModel(recordedB));
  await expect(page.getByTestId('free-tip')).toBeHidden();
  await expect(page.getByRole('status')).toContainText('Star 4 of 5');
  await expect(host).toHaveAttribute('data-judged', 'match');
  await evidence(page, 'free-star-4-earned');

  await page.getByRole('status').getByRole('button', { name: 'Choose another' }).click();
  await openOtArea(page);
  await page.getByRole('button', { name: 'Report for tracing with no child chosen' }).click();
  await page.getByRole('group', { name: 'Lower case' }).getByRole('button', { name: 'b: 4 finished of 5 tries' }).click();
  const tracings = page.getByRole('region', { name: 'Tracings of b' });
  await expect(tracings).toContainText('5 stars, star 4, free drawing, formed right');
  await expect(tracings).toContainText('Not yet, after');
  await expect(tracings).toContainText('5 stars, star 4, free drawing, first problem: went the wrong way');
  await evidence(page, 'free-report');
});

test('with free drawing on every tracing, a d drawn for b is named, and Again clears a drawing before it is judged', async ({ page }) => {
  await page.goto('/');
  await chooseSetting(page, 'Free drawing', 'Every tracing');
  await openCharacter(page, 'b');
  const host = page.getByTestId('trace-host');

  const d = (fixture('uji-pen-characters.json').samples as { char: string; writer: number; take: number; strokes: [number, number][][] }[]).find(
    (s) => s.char === 'd' && s.writer === 3 && s.take === 1,
  )!;
  await drawFreely(page, onBsLines(d.strokes, 1.9));
  await expect(page.getByTestId('free-tip')).toHaveText('That looks like d. Start again at the green dot.');
  await expect(host).toHaveAttribute('data-judged', 'miss');
  await evidence(page, 'free-looks-like-d');

  // Half a b, then Again before the hand has rested long enough to be judged.
  await drawFreely(page, besideModel(recordedB).slice(0, 1));
  expect(await trailPixels(page)).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Again', exact: true }).click();
  await page.waitForTimeout(3000);
  expect(await trailPixels(page)).toBe(0);
  await expect(host).not.toHaveAttribute('data-judged');
  await expect(page.getByTestId('free-tip')).toBeHidden();
});

test('with free drawing on every tracing, Letter Show counts a b drawn beside the model, a word drawn off its path is finished, and Road Trip keeps its road', async ({ page }) => {
  await page.goto('/');
  await chooseSetting(page, 'Free drawing', 'Every tracing');
  await openLetterShow(page, 'b');
  const host = page.getByTestId('trace-host');
  await drawFreely(page, besideModel(recordedB));
  await expect(page.getByRole('img', { name: '1 of 5' })).toBeVisible();
  await evidence(page, 'free-letter-show');

  // A word drawn freely, each stroke slid off its path, is judged as a whole and finished.
  await page.goto('/');
  await openOtArea(page);
  await page.getByRole('button', { name: 'Word lists' }).click();
  await page.getByLabel('List name').fill('Short');
  await page.getByLabel('Words', { exact: true }).fill('it');
  await page.getByRole('button', { name: 'Make list of 1 word' }).click();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await page.getByRole('navigation', { name: 'Activities' }).getByRole('button', { name: 'Words' }).click();
  await page.getByRole('button', { name: 'Trace it' }).click();
  const word = await Promise.all([0, 1, 2, 3].map((i) => strokePath(page, i)));
  for (const stroke of word) await drag(page, stroke.map((p) => ({ x: p.x + 90, y: p.y })));
  await expect(page.getByRole('status')).toContainText('Well done');
  await expect(host).toHaveAttribute('data-judged', 'match');
  await evidence(page, 'free-word');

  await page.goto('/');
  await page.getByRole('button', { name: 'Games', exact: true }).click();
  await page.getByRole('button', { name: 'Road Trip' }).click();
  await page.getByRole('button', { name: 'Shapes' }).click();
  await page.getByRole('button', { name: 'Drive cross', exact: true }).click();
  await expect(host).toHaveAttribute('data-demo', 'stopped', { timeout: 15_000 });
  const path = await strokePath(page, 0);
  const at = path[Math.round(path.length / 2)]!;
  await drag(page, [...path.slice(0, Math.round(path.length / 2)), { x: at.x + 220, y: at.y }]);
  await expect(host).toHaveAttribute('data-car', 'stopped');
});

// On an iPad a resting palm often lands before the Pencil; on the path it is a
// missed start and the Pencil takes over. Free drawing sets it aside the same
// way, and each stroke of a t lifted part way and carried on keeps its own number.
test('with free drawing on every tracing, a palm resting before the Pencil is set aside, and a t whose strokes are lifted and carried on is keyed stroke by stroke', async ({ page }) => {
  await page.goto('/');
  await chooseSetting(page, 'Free drawing', 'Every tracing');
  await openCharacter(page, 't');
  await page.waitForFunction(() => window.__traceView !== undefined);
  const palm = await page.evaluate(() => window.__traceView!.clientPoint({ x: -1.5, y: -0.5 }));
  await page.evaluate((p) => {
    const tip = document.querySelector<HTMLCanvasElement>('canvas.trace-tip')!;
    // A sent pointer is not one the browser tracks, so capturing it throws NotFoundError.
    tip.setPointerCapture = () => undefined;
    tip.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 3, pointerType: 'touch', isPrimary: true, clientX: p.x, clientY: p.y, bubbles: true, cancelable: true }));
  }, palm);
  for (const t of besideModel(recordedT)) {
    await penDrag(page, await page.evaluate((pts) => pts.map((p) => window.__traceView!.clientPoint(p)), t), 0.5);
  }
  await expect(page.getByRole('status')).toContainText('Well done');
  await expect(page.getByTestId('trace-host')).toHaveAttribute('data-judged', 'match');

  await page.getByRole('status').getByRole('button', { name: 'Choose another' }).click();
  await openOtArea(page);
  await page.getByRole('button', { name: 'Report for tracing with no child chosen' }).click();
  await page.getByRole('group', { name: 'Lower case' }).getByRole('button', { name: /^t: / }).click();
  const tracings = page.getByRole('region', { name: 'Tracings of t' });
  await tracings.getByRole('button', { name: 'Replay' }).first().click();
  await expect(tracings.locator('.line-key li')).toHaveText(['Missed the start of stroke 1', 'Stroke 1', 'Stroke 1', 'Stroke 2', 'Stroke 2']);
  await evidence(page, 'free-palm-report');
});

// The answer on a miss on a later stroke: the child draws the whole letter
// again from stroke 1's green dot, the arrows still on the stroke that went
// wrong, and the tip says so.
test('with free drawing on every tracing, a t whose crossbar goes the wrong way is refused on that stroke with the green dot on stroke 1, and the whole t drawn again earns the star', async ({ page }) => {
  await page.goto('/');
  await chooseSetting(page, 'Free drawing', 'Every tracing');
  await openCharacter(page, 't');
  const host = page.getByTestId('trace-host');
  const [stemA, stemB, barA, barB] = besideModel(recordedT);
  await drawFreely(page, [stemA!, stemB!, ...backwards([barA!, barB!])]);
  await expect(host).toHaveAttribute('data-judged', 'miss');
  await expect(host).toHaveAttribute('data-problem', 'direction');
  await expect(page.getByTestId('free-tip')).toHaveText('Go the other way. Follow the arrows. Start again at the green dot.');
  // The start dot (#2fa84f) is on stroke 1's start, not on the crossbar's.
  const green = (rgb: number[]) => Math.abs(rgb[0]! - 0x2f) + Math.abs(rgb[1]! - 0xa8) + Math.abs(rgb[2]! - 0x4f) < 24;
  expect(green(await baseColour(page, (await strokePath(page, 0))[0]!))).toBe(true);
  expect(green(await baseColour(page, (await strokePath(page, 1))[0]!))).toBe(false);
  await evidence(page, 'free-t-crossbar-refused');

  await drawFreely(page, besideModel(recordedT));
  await expect(page.getByRole('status')).toContainText('Well done');
  await expect(host).toHaveAttribute('data-judged', 'match');
  await evidence(page, 'free-t-redrawn');
});

// f reaches from the top line to the bottom line, so its tail and end ring sit
// where a tip moved off the green dot would go: the tip keeps clear of both.
test('with free drawing on every tracing, an f whose first stroke goes the wrong way is refused with its green dot and its tail both clear of the tip', async ({ page }) => {
  await page.goto('/');
  await chooseSetting(page, 'Free drawing', 'Every tracing');
  await openCharacter(page, 'f');
  const host = page.getByTestId('trace-host');
  await page.waitForFunction(() => window.__traceView !== undefined);
  const hook = await strokePath(page, 0);
  const bar = await strokePath(page, 1);
  const beside = (s: Point[]) => s.map((p) => ({ x: p.x + 120, y: p.y }));
  await drag(page, beside([...hook].reverse()));
  await drag(page, beside(bar));
  await expect(host).toHaveAttribute('data-judged', 'miss');
  await expect(host).toHaveAttribute('data-problem', 'direction');
  await expectTipClearOf(page, hook[0]!);
  await expectTipClearOf(page, hook[hook.length - 1]!);
  await evidence(page, 'free-f-refused');
});

// Free drawing's pen asked to be thicker and customisable: it draws at the
// child's Pen thickness, like the pen line on the path.
test('with free drawing on every tracing, the pen line drawn beside the model takes the Pen thickness setting', async ({ page }) => {
  await page.goto('/');
  await chooseSetting(page, 'Free drawing', 'Every tracing');
  await chooseSetting(page, 'Trail', 'Pen line');
  await chooseSetting(page, 'Pen thickness', 'Extra thick');
  await openCharacter(page, 'line down');
  const line = (await strokePath(page, 0)).map((p) => ({ x: p.x + 120, y: p.y }));
  await drag(page, line);
  await expect(page.getByTestId('trace-host')).toHaveAttribute('data-judged', 'match');
  // Extra thick is 16 pixels across at the big size on this iPad (e2e/trail.spec.ts).
  const width = await trailWidthAt(page, line[Math.round(line.length * 0.4)]!);
  expect(width, `${width} pixels`).toBeGreaterThan(14.5);
  expect(width, `${width} pixels`).toBeLessThan(17.5);
  await evidence(page, 'free-pen-extra-thick');
});

/** The miss tip's box keeps 30 px clear of page point `p`: at this size a start dot's radius is about 18 px, and the top of its number sits about 28 px above its centre. */
async function expectTipClearOf(page: Page, p: Point): Promise<void> {
  const box = (await page.getByTestId('free-tip').boundingBox())!;
  const covers = p.x + 30 > box.x && p.x - 30 < box.x + box.width && p.y + 30 > box.y && p.y - 30 < box.y + box.height;
  expect(covers, `tip ${JSON.stringify(box)} over the dot at ${JSON.stringify(p)}`).toBe(false);
}

/** Whether the base layer under page point `p` is the path band's light blue. */
async function bandAt(page: Page, p: Point): Promise<boolean> {
  await afterDraw(page);
  return page.evaluate((p) => {
    const c = document.querySelector<HTMLCanvasElement>('canvas.trace-base')!;
    const r = c.getBoundingClientRect();
    const k = c.width / r.width;
    const [red, green, blue] = c.getContext('2d')!.getImageData(Math.round((p.x - r.left) * k) + 6, Math.round((p.y - r.top) * k), 1, 1).data;
    // The band (#e9eef7) beside the dotted line, not the thirds' fills.
    return Math.abs(red! - 0xe9) < 6 && Math.abs(green! - 0xee) < 6 && Math.abs(blue! - 0xf7) < 6;
  }, p);
}
