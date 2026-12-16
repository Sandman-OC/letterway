// The Pencil speed check reports handling time and input-to-drawn delay
// (PLAN.md, "Performance budget").
import { expect, test, type Page } from '@playwright/test';
import { drag, evidence } from './helpers.ts';

declare global {
  interface Window {
    /** What the page had selected each time it asked the browser to copy. */
    __copyRequests?: string[];
  }
}

async function scribble(page: Page): Promise<void> {
  const box = (await page.getByTestId('trace-host').boundingBox())!;
  const points = Array.from({ length: 120 }, (_, i) => ({
    x: box.x + box.width * (0.15 + 0.7 * (i / 119)),
    y: box.y + box.height * (0.5 + 0.25 * Math.sin(i / 8)),
  }));
  await drag(page, points);
}

test('scribbling fills in the speed check readout', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Pencil speed check' }).click();
  await scribble(page);
  await expect(page.getByTestId('input-type')).toHaveText('mouse');
  await expect(page.getByTestId('handler')).toHaveText(/^\d+\.\d\d ms \(budget 2 ms\)$/);
  await expect(page.getByTestId('handler')).toHaveClass('ok');
  await expect(page.getByTestId('delay')).toHaveText(/^\d+\.\d ms/);
  await evidence(page, 'speed-check');
});

// The iPad trial opens the app at the computer's plain http:// address on the
// home network and pastes the speed check's results into a message (README,
// "Trying it on an iPad"). Such an address is not a secure context, so the
// browser offers no navigator.clipboard there. 192.0.2.10 is reserved for
// documentation and never reached: the route answers it from the preview
// server these journeys run against.
const HOME_NETWORK = 'http://192.0.2.10:4173';

/**
 * Opens the app at HOME_NETWORK. WebKit on Windows copies to the computer's own
 * clipboard, so the copy command is recorded rather than run: the page's
 * selection when it asks, answered with `browserCopies`.
 */
async function openOnHomeNetwork(page: Page, baseURL: string, browserCopies: boolean): Promise<void> {
  await page.route(`${HOME_NETWORK}/**`, async (route) => {
    const url = route.request().url().replace(HOME_NETWORK, baseURL);
    await route.fulfill({ response: await route.fetch({ url }) });
  });
  await page.addInitScript((answer) => {
    window.__copyRequests = [];
    const run = document.execCommand.bind(document);
    document.execCommand = (command, ...rest) => {
      if (command !== 'copy') return run(command, ...rest);
      window.__copyRequests!.push(String(getSelection()));
      return answer;
    };
  }, browserCopies);
  await page.goto(`${HOME_NETWORK}/`);
  expect(await page.evaluate(() => [window.isSecureContext, typeof navigator.clipboard])).toEqual([
    false,
    'undefined',
  ]);
  await page.getByRole('button', { name: 'Pencil speed check' }).click();
}

test('on a plain http address, Copy results copies the whole results text', async ({ page, baseURL }) => {
  await openOnHomeNetwork(page, baseURL!, true);
  await scribble(page);
  await expect(page.getByTestId('input-type')).toHaveText('mouse');
  await page.getByRole('button', { name: 'Copy results' }).click();
  await expect(page.locator('.readout button')).toHaveText('Copied');
  const copies = await page.evaluate(() => window.__copyRequests!);
  const userAgent = await page.evaluate(() => navigator.userAgent);
  expect(copies).toHaveLength(1);
  expect(copies[0]).toMatch(/^Input: mouse\n/);
  expect(copies[0]).toContain('(budget 2 ms)');
  expect(copies[0]!.endsWith(`\nBrowser: ${userAgent}`)).toBe(true);
  await evidence(page, 'speed-check-copied-over-http');
});

test('when the browser will not copy, the results are shown to copy by hand', async ({ page, baseURL }) => {
  await openOnHomeNetwork(page, baseURL!, false);
  await scribble(page);
  await expect(page.getByTestId('input-type')).toHaveText('mouse');
  await page.getByRole('button', { name: 'Copy results' }).click();
  const field = page.getByRole('textbox', { name: /Select them here and copy them/ });
  await expect(field).toBeVisible();
  await expect(page.locator('.readout button')).toHaveText('Copy results');
  const [asked] = await page.evaluate(() => window.__copyRequests!);
  expect(asked).toMatch(/^Input: mouse\n/);
  await expect(field).toHaveValue(asked!);
  await expect(field).toBeFocused();
  expect(await field.evaluate((f: HTMLTextAreaElement) => String(getSelection()) === f.value)).toBe(true);
  await evidence(page, 'speed-check-copy-by-hand');
});
