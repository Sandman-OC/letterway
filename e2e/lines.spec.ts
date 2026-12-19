// Journeys for dotted thirds writing lines, as asked: "Top line will now be a
// blue staggered lines, filling underneath will be an incredibly light blue
// filling, the second line down will be a green staggered line with a
// incredibly light green filler underneath for that third, the line underneath
// that will be a dark green bold line, and underneath it will be a light brown
// filling underneath, and the bottom line will be brown staggered lines". They
// are a Writing lines setting per child, dotted thirds unless the OT picks
// plain lines, and worksheets start from the child's setting. The colours are
// owned by test/lines.test.ts. Later: "I want the colour fills darker, so
// there's more contrast and the path to write is clearer", with Colour fills
// to choose them: the trace screen draws them Dark unless the OT picks Light
// or Medium.
import { expect, test, type Page } from '@playwright/test';
import { DOTTED_THIRDS, THIRDS_GREY } from '../src/ui/writingLines.ts';
import { addChild, afterDraw, baseColour, chooseSetting, evidence, openCharacter, openOtArea, strokePath } from './helpers.ts';

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const [TOP, BODY, BASE, BOTTOM] = DOTTED_THIRDS.lines.map((l) => rgb(l.colour)) as [number[], number[], number[], number[]];
const FILLS = DOTTED_THIRDS.fills.map((f) => rgb(f.colour));
/** The trace screen's fills at the default Colour fills, Dark (test/lines.test.ts). */
const DARK_FILLS = ['#cce1f9', '#cceac6', '#dbb478'].map(rgb);
/** The plain lines' colours: the solid baseline and the faint dashed top line. */
const PLAIN_BASELINE = [0x9e, 0xc5, 0xea];
const PLAIN_FAINT = [0xd4, 0xe4, 0xf4];

/**
 * The base layer's colours along the writing line at height `y` (body units),
 * across the left 300 px of the screen, where no letter is drawn.
 */
async function alongLine(page: Page, y: number): Promise<number[][]> {
  await page.waitForFunction(() => window.__traceView !== undefined);
  await afterDraw(page);
  return page.evaluate((y) => {
    const c = document.querySelector<HTMLCanvasElement>('canvas.trace-base')!;
    const r = c.getBoundingClientRect();
    const k = c.width / r.width;
    const row = Math.round((window.__traceView!.clientLineY(y) - r.top) * k);
    const data = c.getContext('2d')!.getImageData(0, row, Math.round(300 * k), 1).data;
    const out: number[][] = [];
    for (let i = 0; i < data.length; i += 4) out.push([data[i]!, data[i + 1]!, data[i + 2]!]);
    return out;
  }, y);
}

const near = (a: number[], b: number[]) => a.every((v, i) => Math.abs(v - b[i]!) <= 10);

/** How many separate marks of `colour` the row holds. */
function runs(row: number[][], colour: number[]): number {
  let n = 0;
  row.forEach((px, i) => {
    if (near(px, colour) && !(i > 0 && near(row[i - 1]!, colour))) n++;
  });
  return n;
}

test('the trace screen draws the coloured thirds by default, and plain lines when the settings say so', async ({ page }) => {
  await page.goto('/');
  // f uses all three thirds, so the view shows every line.
  await openCharacter(page, 'f');
  const base = await alongLine(page, 0);
  expect(base.every((px) => near(px, BASE)), 'the baseline is solid dark green').toBe(true);
  for (const [y, colour, name] of [[2, TOP, 'blue top'], [1, BODY, 'green body'], [-1, BOTTOM, 'brown bottom']] as const) {
    // Dashes about 0.07 body units long with 0.05 gaps: some 10 in 300 px at f's size.
    const dashes = runs(await alongLine(page, y), colour);
    expect(dashes, `${name} line is dashed`).toBeGreaterThan(5);
    expect(dashes, `${name} line is dashed`).toBeLessThan(16);
  }
  for (const [y, colour, name] of [[1.5, DARK_FILLS[0]!, 'blue'], [0.5, DARK_FILLS[1]!, 'green'], [-0.5, DARK_FILLS[2]!, 'brown']] as const) {
    const row = await alongLine(page, y);
    expect(row.every((px) => near(px, colour)), `${name} fill at ${y}`).toBe(true);
  }
  const paper = [0xff, 0xfd, 0xf7];
  for (const y of [2.2, -1.15]) {
    expect((await alongLine(page, y)).every((px) => near(px, paper)), `paper beyond the lines at ${y}`).toBe(true);
  }
  await evidence(page, 'lines-trace-f-thirds');

  await page.getByRole('button', { name: 'Back' }).click();
  await chooseSetting(page, 'Writing lines', 'Plain lines');
  await openCharacter(page, 'f');
  const baseline = await alongLine(page, 0);
  expect(baseline.every((px) => near(px, PLAIN_BASELINE)), 'plain baseline is solid').toBe(true);
  const top = await alongLine(page, 2);
  expect(runs(top, PLAIN_FAINT)).toBeGreaterThan(5);
  expect(top.some((px) => near(px, TOP))).toBe(false);
  expect((await alongLine(page, 0.5)).some((px) => near(px, DARK_FILLS[1]!)), 'no fills').toBe(false);
  await evidence(page, 'lines-trace-f-plain');
});

// Asked of the coloured thirds: "Is there an option to turn colouring on and
// off? If not, please add it". Off keeps the thirds' lines, dashed and bold, in grey.
test('Colours on the thirds off draws the same lines in grey with no fills', async ({ page }) => {
  await page.goto('/');
  await chooseSetting(page, 'Colours on the thirds', 'Off');
  await openCharacter(page, 'f');
  const grey = rgb(THIRDS_GREY);
  expect((await alongLine(page, 0)).every((px) => near(px, grey)), 'the baseline is solid grey').toBe(true);
  for (const y of [2, 1, -1]) {
    const row = await alongLine(page, y);
    expect(runs(row, grey), `the line at ${y} is dashed`).toBeGreaterThan(5);
    for (const colour of [TOP, BODY, BOTTOM]) expect(row.some((px) => near(px, colour))).toBe(false);
  }
  const paper = [0xff, 0xfd, 0xf7];
  for (const y of [1.5, 0.5, -0.5]) expect((await alongLine(page, y)).every((px) => near(px, paper)), `no fill at ${y}`).toBe(true);
  await evidence(page, 'lines-trace-f-thirds-grey');
});

/** How far apart two colours are: the sum of their channels' differences. */
const apart = (a: number[], b: number[]) => a.reduce((d, v, i) => d + Math.abs(v - b[i]!), 0);

/**
 * How far the light path band's colour is from the fill beside it, in b's
 * blue third and its green third: a point just right of the stem's centre
 * line, on the band, against one near the screen's left edge, on the fill.
 */
async function bandAgainstFill(page: Page): Promise<{ blue: number; green: number }> {
  const stem = await strokePath(page, 0);
  await afterDraw(page);
  const out: Record<'blue' | 'green', number> = { blue: 0, green: 0 };
  for (const [third, y] of [['blue', 1.5], ['green', 0.5]] as const) {
    const sy = await page.evaluate((y) => window.__traceView!.clientLineY(y), y);
    // The stem's point at that height; 12 pixels right of it is band, clear of the dashed centre line.
    const on = stem.reduce((best, p) => (Math.abs(p.y - sy) < Math.abs(best.y - sy) ? p : best));
    const band = await baseColour(page, { x: on.x + 12, y: on.y });
    const fill = await baseColour(page, { x: 20, y: on.y });
    out[third] = apart(band, fill);
  }
  return out;
}

test('the default Dark fills set the path band apart from the thirds at least twice as clearly as the Light fills', async ({ page }) => {
  await page.goto('/');
  // b's stem runs from the top line down through the blue and green thirds.
  await openCharacter(page, 'b');
  const dark = await bandAgainstFill(page);
  await evidence(page, 'lines-trace-b-dark');

  await page.getByRole('button', { name: 'Back' }).click();
  await chooseSetting(page, 'Colour fills', 'Light');
  await openCharacter(page, 'b');
  await strokePath(page, 0);
  // b's view ends 0.3 below the baseline, so the brown third is read just under it.
  for (const [y, colour, name] of [[1.5, FILLS[0]!, 'light blue'], [0.5, FILLS[1]!, 'light green'], [-0.2, FILLS[2]!, 'light brown']] as const) {
    const row = await alongLine(page, y);
    expect(row.every((px) => near(px, colour)), `${name} fill at ${y}`).toBe(true);
  }
  const light = await bandAgainstFill(page);
  await evidence(page, 'lines-trace-b-light');
  expect(dark.blue / light.blue, `blue third: ${dark.blue} dark against ${light.blue} light`).toBeGreaterThanOrEqual(2);
  expect(dark.green / light.green, `green third: ${dark.green} dark against ${light.green} light`).toBeGreaterThanOrEqual(2);
});

/** The height on screen of the body third, from the baseline to the body line, in CSS pixels. */
const bodyThird = (page: Page) => page.evaluate(() => window.__traceView!.clientLineY(0) - window.__traceView!.clientLineY(1));

// "Want letter sizes to be much bigger. Happy to zoom into the lines ... (e.g.,
// n will only cover the light green space". f uses every third, so it keeps
// the size every letter had before the zoom.
test('n is zoomed into its body third, at least twice the size of f, which shows every third as before', async ({ page }) => {
  await page.goto('/');
  await openCharacter(page, 'f');
  await page.waitForFunction(() => window.__traceView !== undefined);
  const whole = await bodyThird(page);
  await page.getByRole('button', { name: 'Back' }).click();
  await openCharacter(page, 'n');
  await page.waitForFunction(() => window.__traceView !== undefined);
  await afterDraw(page);
  const n = await bodyThird(page);
  expect(n / whole, `n's body third ${n} px against f's ${whole} px`).toBeGreaterThanOrEqual(2);
  // The top and bottom lines are cropped out: above n's view and below it.
  const view = await page.locator('canvas.trace-base').boundingBox();
  const [top, bottom] = await page.evaluate(() => [window.__traceView!.clientLineY(2), window.__traceView!.clientLineY(-1)]);
  expect(top).toBeLessThan(view!.y);
  expect(bottom).toBeGreaterThan(view!.y + view!.height);
  await evidence(page, 'lines-trace-n-zoomed');
});

test("a child's worksheet starts with their writing lines, and its Lines choice changes the sheet", async ({ page }) => {
  await page.goto('/');
  await openOtArea(page);
  await addChild(page, 'Ivy');
  await page.getByRole('group', { name: 'Writing lines', exact: true }).getByText('Plain lines', { exact: true }).click();
  await page.getByRole('button', { name: 'Worksheet for Ivy' }).click();
  for (const c of ['a', 'g']) await page.getByRole('group', { name: 'Lower case' }).getByText(c, { exact: true }).click();
  await expect(page.getByTestId('sheet-summary')).toHaveText('1 page, A4. Ready.');

  const lines = page.getByRole('group', { name: 'Lines', exact: true });
  await expect(lines.getByLabel('Plain lines')).toBeChecked();
  const preview = page.getByRole('img', { name: 'Worksheet page 1 of 1' });
  const blue = preview.locator(`line[stroke="${DOTTED_THIRDS.lines[0]!.colour}"]`);
  const baseline = preview.locator(`line[stroke="${DOTTED_THIRDS.lines[2]!.colour}"]`);
  const thirdsFills = preview.locator(DOTTED_THIRDS.fills.map((f) => `rect[fill="${f.colour}"]`).join(', '));
  await expect(blue).toHaveCount(0);
  await expect(thirdsFills).toHaveCount(0);

  await lines.getByText('Dotted thirds', { exact: true }).click();
  await expect(page.getByTestId('sheet-summary')).toHaveText('1 page, A4. Ready.');
  // g alone: the model's lines and two writing rows, each with four lines over three fills.
  await expect(blue).toHaveCount(3);
  await expect(baseline).toHaveCount(3);
  await expect(thirdsFills).toHaveCount(9);
  await preview.scrollIntoViewIfNeeded();
  await evidence(page, 'lines-worksheet-thirds');
  if (process.env.E2E_EVIDENCE_DIR) await preview.screenshot({ path: `${process.env.E2E_EVIDENCE_DIR}/lines-sheet-g.png` });
});
