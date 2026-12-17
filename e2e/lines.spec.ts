// Journeys for dotted thirds writing lines, as asked: "two bold lines at the
// top and bottom and within those lines, dotted horizontal lines around each
// third". They are a Writing lines setting per child, dotted thirds unless the
// OT picks plain lines, and worksheets start from the child's setting.
import { expect, test, type Page } from '@playwright/test';
import { addChild, afterDraw, chooseSetting, evidence, openCharacter, openOtArea } from './helpers.ts';

const BOLD = [0x5b, 0x8f, 0xc7];
const DOTS = [0x8f, 0xb8, 0xe3];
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

test('the trace screen draws dotted thirds by default, and plain lines when the settings say so', async ({ page }) => {
  await page.goto('/');
  await openCharacter(page, 'g');
  for (const y of [2, -1]) {
    const row = await alongLine(page, y);
    expect(row.every((px) => near(px, BOLD)), `bold line at ${y} is solid`).toBe(true);
  }
  for (const y of [1, 0]) {
    // About 12 px from dot to dot on this iPad at the big letter size: some 25 dots in 300 px.
    const dots = runs(await alongLine(page, y), DOTS);
    expect(dots, `dots at ${y}`).toBeGreaterThan(18);
    expect(dots, `dots at ${y}`).toBeLessThan(32);
  }
  await evidence(page, 'lines-trace-g-thirds');

  await page.getByRole('button', { name: 'Back' }).click();
  await chooseSetting(page, 'Writing lines', 'Plain lines');
  await openCharacter(page, 'g');
  const baseline = await alongLine(page, 0);
  expect(baseline.every((px) => near(px, PLAIN_BASELINE)), 'plain baseline is solid').toBe(true);
  const top = await alongLine(page, 2);
  expect(runs(top, PLAIN_FAINT)).toBeGreaterThan(5);
  expect(top.some((px) => near(px, BOLD))).toBe(false);
  await evidence(page, 'lines-trace-g-plain');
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
  const bold = preview.locator('line[stroke="#5b8fc7"]');
  const dots = preview.locator('line[stroke="#8fb8e3"][stroke-linecap="round"]');
  await expect(bold).toHaveCount(0);
  await expect(dots).toHaveCount(0);

  await lines.getByText('Dotted thirds', { exact: true }).click();
  await expect(page.getByTestId('sheet-summary')).toHaveText('1 page, A4. Ready.');
  // g alone: the model's lines and two writing rows, each with two bold lines and two dotted.
  await expect(bold).toHaveCount(6);
  await expect(dots).toHaveCount(6);
  await preview.scrollIntoViewIfNeeded();
  await evidence(page, 'lines-worksheet-thirds');
  if (process.env.E2E_EVIDENCE_DIR) await preview.screenshot({ path: `${process.env.E2E_EVIDENCE_DIR}/lines-sheet-g.png` });
});
