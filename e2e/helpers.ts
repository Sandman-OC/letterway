import { devices, expect, test, type Browser, type Page } from '@playwright/test';
import { join } from 'node:path';

interface Point {
  x: number;
  y: number;
}

/** The centre line of stroke `index` of the letter on screen, in page coordinates. */
export async function strokePath(page: Page, index: number): Promise<Point[]> {
  // The surface appears once the letter's picture has been decoded.
  await page.waitForFunction(() => window.__traceView !== undefined);
  return page.evaluate((i) => window.__traceView!.clientPath(i), index);
}

/** Presses at the first point, moves through the rest and lifts, as one stroke of a hand. */
export async function drag(page: Page, points: Point[]): Promise<void> {
  const [first, ...rest] = points;
  if (!first) throw new Error('no points to drag through');
  await page.mouse.move(first.x, first.y);
  await page.mouse.down();
  for (const p of rest) await page.mouse.move(p.x, p.y);
  await page.mouse.up();
}

/** Traces a letter or word on the open trace screen, stroke by stroke, until "Well done". */
export async function traceLetter(page: Page, strokes: number): Promise<void> {
  for (let i = 0; i < strokes; i++) {
    // Two moves per stroke, as a child lifts and carries on; a's stem runs
    // back over its own way, which one quick drag can short-cut.
    await traceStroke(page, i, 0.55);
    const path = await strokePath(page, i);
    await drag(page, path.slice(Math.round(path.length * 0.55) - 1));
  }
  await expect(page.getByRole('status')).toContainText('Well done');
}

/** Traces the letter on screen once, each stroke in two moves, as a child lifts and carries on. */
export async function traceOnce(page: Page): Promise<void> {
  await strokePath(page, 0);
  const strokes = await page.evaluate(() => [0, 1, 2, 3].filter((i) => window.__traceView!.clientPath(i).length > 0).length);
  for (let i = 0; i < strokes; i++) {
    const path = await strokePath(page, i);
    // The dot on i and j is placed with one tap.
    if (path.length < 3) {
      await drag(page, path.slice(0, 1));
      continue;
    }
    await traceStroke(page, i, 0.55);
    await drag(page, path.slice(Math.round(path.length * 0.55) - 1));
  }
}

export async function openLetterShow(page: Page, letter: string): Promise<void> {
  await page.getByRole('button', { name: 'Games', exact: true }).click();
  await page.getByRole('button', { name: 'Letter Show' }).click();
  await page.getByRole('button', { name: `Play ${letter}`, exact: true }).click();
}

/** A second iPad: a fresh browser profile with storage of its own. */
export async function newDevice(browser: Browser): Promise<Page> {
  const { baseURL } = test.info().project.use;
  const context = await browser.newContext({ ...devices['iPad Pro 11 landscape'], baseURL, locale: 'en-AU' });
  const page = await context.newPage();
  await page.goto('/');
  return page;
}

export async function traceStroke(page: Page, index: number, upTo = 1): Promise<void> {
  const path = await strokePath(page, index);
  await drag(page, path.slice(0, Math.max(2, Math.round(path.length * upTo))));
}

/**
 * Waits until the surface has drawn what the page last did to it. The canvases
 * draw on the next animation frame, and a quick drag can end before one has
 * passed, so every read of the surface waits for two frames first.
 */
export async function afterDraw(page: Page): Promise<void> {
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
}

/** How many pixels of the trail layer have anything drawn on them. */
export async function trailPixels(page: Page): Promise<number> {
  await afterDraw(page);
  return page.evaluate(() => {
    const c = document.querySelector<HTMLCanvasElement>('canvas.trace-trail')!;
    const data = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i]! > 0) n++;
    return n;
  });
}

/** Saves a screenshot to the evidence folder when E2E_EVIDENCE_DIR is set. */
export async function evidence(page: Page, name: string): Promise<void> {
  const dir = process.env.E2E_EVIDENCE_DIR;
  if (!dir) return;
  await afterDraw(page);
  // A picture taken mid-animation (the finish panel's mascot pops in) shows it half drawn.
  // A reward game's time bar runs for the whole game, so waiting on it would end the game.
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getTiming().iterations !== Infinity && (a as CSSAnimation).animationName !== 'game-clock')
        .map((a) => a.finished.catch(() => undefined)),
    ),
  );
  await page.screenshot({ path: join(dir, `${name}.png`) });
}

/** Presses a PIN on the OT area's keypad. */
export async function pressPin(page: Page, pin: string): Promise<void> {
  for (const d of pin) await page.getByRole('button', { name: d, exact: true }).click();
}

/** Opens the OT area from home, choosing `pin` on the first visit and entering it after. */
export async function openOtArea(page: Page, pin = '2580'): Promise<void> {
  await goHome(page);
  await page.getByRole('button', { name: 'OT area' }).click();
  const choosing = page.getByRole('heading', { name: 'Choose a 4-digit PIN for the OT area' });
  await choosing.or(page.getByRole('heading', { name: 'Enter the OT PIN' })).waitFor();
  if (await choosing.isVisible()) {
    await pressPin(page, pin);
    await page.getByRole('heading', { name: 'Enter the same PIN again' }).waitFor();
  }
  await pressPin(page, pin);
  await page.getByRole('heading', { name: 'Children' }).waitFor();
}

/** Adds a child from the OT area's front page; leaves their page open. */
export async function addChild(page: Page, name: string): Promise<void> {
  await page.getByLabel("Child's name").fill(name);
  await page.getByRole('button', { name: 'Add child' }).click();
  await page.locator('.bar-title', { hasText: name }).waitFor();
}

/**
 * Turns the reward games off on the open child's page. A game covers the
 * trace screen after a finished letter, so journeys about tracing leave it out.
 */
export async function gamesOff(page: Page): Promise<void> {
  await page.getByRole('region', { name: 'Reward games' }).getByText('No games', { exact: true }).click();
}

/** Two 4:3 pictures, shaped like camera photos, that look nothing alike in a screenshot. */
export const PICTURES = {
  apple: join(import.meta.dirname, 'fixtures', 'apple.png'),
  boat: join(import.meta.dirname, 'fixtures', 'boat.png'),
};

/** The home activity a character is picked from. */
function activityOf(name: string): string {
  if (name.startsWith('capital ')) return 'Capitals';
  if (/^\d$/.test(name)) return 'Numerals';
  if (/^[a-z]$/.test(name)) return 'Lower case';
  return 'Shapes';
}

/** Goes back from a trace screen or picker to the home screen. */
export async function goHome(page: Page): Promise<void> {
  const home = page.getByRole('navigation', { name: 'Activities', exact: true }).or(page.getByRole('region', { name: 'Task', exact: true }));
  await home.or(page.getByRole('button', { name: 'Back', exact: true })).first().waitFor();
  for (let i = 0; i < 3 && !(await home.isVisible()); i++) await page.getByRole('button', { name: 'Back', exact: true }).click();
  await home.waitFor();
}

/**
 * Opens the trace screen for the character named `name` (a, capital E, 7,
 * circle): from the picker or task already on screen when it shows that
 * character, otherwise from the home screen through its activity's picker.
 */
export async function openCharacter(page: Page, name: string): Promise<void> {
  const tile = page.getByRole('button', { name: new RegExp(`^Trace ${name}(,|$)`) });
  await page.locator('main.home').waitFor();
  if (!(await tile.isVisible())) {
    await goHome(page);
    const activities = page.getByRole('navigation', { name: 'Activities', exact: true });
    if (await activities.isVisible()) await activities.getByRole('button', { name: activityOf(name) }).click();
  }
  await tile.click();
}

/** Picks `option` in the settings group `legend`, through the gear's settings sheet. */
export async function chooseSetting(page: Page, legend: string, option: string): Promise<void> {
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('dialog', { name: 'Tracing settings' }).getByRole('group', { name: legend, exact: true }).getByText(option, { exact: true }).click();
  await page.getByRole('button', { name: 'Done', exact: true }).click();
}

/** The alpha of one layer's pixel under page point `p`: 0 where nothing is drawn. */
export async function layerAlpha(page: Page, layer: 'base' | 'trail', p: Point): Promise<number> {
  await afterDraw(page);
  return page.evaluate(
    ({ layer, p }) => {
      const c = document.querySelector<HTMLCanvasElement>(`canvas.trace-${layer}`)!;
      const r = c.getBoundingClientRect();
      const k = c.width / r.width;
      return c.getContext('2d')!.getImageData(Math.round((p.x - r.left) * k), Math.round((p.y - r.top) * k), 1, 1).data[3]!;
    },
    { layer, p },
  );
}

/** The colour of the base layer under page point `p`, as [r, g, b]. */
export function baseColour(page: Page, p: Point): Promise<number[]> {
  return layerColour(page, 'base', p);
}

/** The colour of one layer under page point `p`, as [r, g, b]. */
export async function layerColour(page: Page, layer: 'base' | 'trail', p: Point): Promise<number[]> {
  await afterDraw(page);
  return page.evaluate(
    ({ layer, p }) => {
      const c = document.querySelector<HTMLCanvasElement>(`canvas.trace-${layer}`)!;
      const r = c.getBoundingClientRect();
      const k = c.width / r.width;
      return [...c.getContext('2d')!.getImageData(Math.round((p.x - r.left) * k), Math.round((p.y - r.top) * k), 1, 1).data.slice(0, 3)];
    },
    { layer, p },
  );
}

/**
 * How wide, in CSS pixels, the trail layer's drawing is along the row through
 * page point `p`, counting the run of drawn pixels that holds `p`.
 */
export async function trailWidthAt(page: Page, p: Point): Promise<number> {
  await afterDraw(page);
  return page.evaluate((p) => {
    const c = document.querySelector<HTMLCanvasElement>('canvas.trace-trail')!;
    const r = c.getBoundingClientRect();
    const k = c.width / r.width;
    const row = c.getContext('2d')!.getImageData(0, Math.round((p.y - r.top) * k), c.width, 1).data;
    const x = Math.round((p.x - r.left) * k);
    // Edge pixels are part covered; counting those at least half covered measures the line's true width.
    const inked = (i: number) => i >= 0 && i < c.width && row[i * 4 + 3]! >= 128;
    if (!inked(x)) return 0;
    let a = x;
    let b = x;
    while (inked(a - 1)) a--;
    while (inked(b + 1)) b++;
    return (b - a + 1) / k;
  }, p);
}

/**
 * One drag of an Apple Pencil pressing with `pressure` (0 to 1) through
 * `points`. Playwright's mouse and touch carry no pressure, so the Pencil's
 * pointer events are sent to the trace surface as the iPad would send them.
 */
export async function penDrag(page: Page, points: Point[], pressure: number): Promise<void> {
  await page.evaluate(
    ({ points, pressure }) => {
      const tip = document.querySelector<HTMLCanvasElement>('canvas.trace-tip')!;
      // A sent pointer is not one the browser tracks, so capturing it throws NotFoundError.
      tip.setPointerCapture = () => undefined;
      const send = (type: string, p: { x: number; y: number }) =>
        tip.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'pen', isPrimary: true, pressure: type === 'pointerup' ? 0 : pressure, clientX: p.x, clientY: p.y, bubbles: true, cancelable: true }));
      send('pointerdown', points[0]!);
      for (const p of points.slice(1)) send('pointermove', p);
      send('pointerup', points[points.length - 1]!);
    },
    { points, pressure },
  );
}

/**
 * Replaces the device's voice with a recorder, before the app loads: what the
 * app asks it to say collects in `window.__spoken`. Each utterance ends a
 * moment after it starts, as a real voice's would, or with `manual`, only
 * when endSpeech is called. Cancelling counts in `window.__hushed` and
 * interrupts what is waiting, as browsers do. As on an iPad, nothing is said
 * until the page has spoken once inside a touch, click or key.
 */
export async function recordSpeech(page: Page, manual = false): Promise<void> {
  await page.addInitScript((manual) => {
    const spoken: string[] = [];
    interface Utterance {
      text: string;
      onend: (() => void) | null;
      onerror: (() => void) | null;
    }
    const waiting: Utterance[] = [];
    const finish = (u: Utterance, how: 'onend' | 'onerror') => {
      const i = waiting.indexOf(u);
      if (i < 0) return;
      waiting.splice(i, 1);
      u[how]?.();
    };
    // Safari on iPhone and iPad drops speak() without a word or an event until
    // one speak() is made while the page handles a touch, click or key
    // (WebKit's SpeechSynthesis.cpp, RequireUserGestureForSpeechStart). The
    // stand-in counts only a call made inside that event's own dispatch, which
    // WebKit allows too, so a page that speaks here speaks on the iPad.
    const gestures = new Set(['click', 'touchend', 'touchstart', 'pointerdown', 'pointerup', 'mousedown', 'mouseup', 'keydown', 'keyup']);
    let unlocked = false;
    const voice = {
      hushed: 0,
      speak: (u: Utterance) => {
        const now = window.event;
        if (!unlocked && !(now?.isTrusted && gestures.has(now.type))) return;
        unlocked = true;
        // An empty utterance says nothing; it ends at once, as a real voice's does.
        if (u.text === '') {
          setTimeout(() => u.onend?.(), 0);
          return;
        }
        spoken.push(u.text);
        waiting.push(u);
        if (!manual) setTimeout(() => finish(u, 'onend'), 100);
      },
      cancel: () => {
        voice.hushed++;
        for (const u of [...waiting]) finish(u, 'onerror');
      },
      getVoices: () => [],
    };
    Object.assign(window, {
      __spoken: spoken,
      __endSpeech: () => waiting[0] && finish(waiting[0], 'onend'),
      __hushes: () => voice.hushed,
    });
    class Utterance {
      text: string;
      lang = '';
      rate = 1;
      voice: unknown = null;
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(text: string) {
        this.text = text;
      }
    }
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: Utterance, configurable: true });
    Object.defineProperty(window, 'speechSynthesis', { value: voice, configurable: true });
  }, manual);
}

/** Ends the utterance the device's voice is saying, when recordSpeech was asked to wait for it. */
export async function endSpeech(page: Page): Promise<void> {
  await page.evaluate(() => (window as unknown as { __endSpeech: () => void }).__endSpeech());
}

/** How often the app has cut the device's voice off. */
export function hushes(page: Page): Promise<number> {
  return page.evaluate(() => (window as unknown as { __hushes: () => number }).__hushes());
}

export function spoken(page: Page): Promise<string[]> {
  return page.evaluate(() => (window as unknown as { __spoken: string[] }).__spoken);
}

/** How many pixels of one layer are within `within` (summed over red, green and blue) of colour `rgb`. */
export async function layerPixelsNear(page: Page, layer: 'base' | 'trail' | 'tip', rgb: [number, number, number], within = 24): Promise<number> {
  await afterDraw(page);
  return page.evaluate(
    ({ layer, rgb, within }) => {
      const c = document.querySelector<HTMLCanvasElement>(`canvas.trace-${layer}`)!;
      const data = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
      let n = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3]! > 200 && Math.abs(data[i]! - rgb[0]) + Math.abs(data[i + 1]! - rgb[1]) + Math.abs(data[i + 2]! - rgb[2]) < within) n++;
      }
      return n;
    },
    { layer, rgb, within },
  );
}

/** What the app plays (effects and the OT's recordings), collected in `window.__sounds` from its `app-sound` events. */
export async function recordSounds(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const heard: unknown[] = [];
    const times: number[] = [];
    Object.assign(window, { __sounds: heard, __soundTimes: times });
    window.addEventListener('app-sound', (e) => {
      heard.push((e as CustomEvent).detail);
      times.push(performance.now());
    });
  });
}

export function sounds(page: Page): Promise<({ kind: 'effect'; effect: string } | { kind: 'recording'; key: string; seconds: number })[]> {
  return page.evaluate(() => (window as unknown as { __sounds: never[] }).__sounds);
}

/** When each sound in sounds() started, in ms of the page's clock. */
export function soundTimes(page: Page): Promise<number[]> {
  return page.evaluate(() => (window as unknown as { __soundTimes: number[] }).__soundTimes);
}
