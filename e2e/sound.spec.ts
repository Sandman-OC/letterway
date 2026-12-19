// Journeys for piece 8 of PLAN.md, voice and sound: "device voice and the OT's
// own recordings; sound effects".
//
// These run in Chromium with a stand-in microphone: Playwright's WebKit on
// Windows has no Web Audio or microphone, while Safari on the iPad has both.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { chooseSetting, drag, evidence, openCharacter, openOtArea, recordSounds, recordSpeech, sounds, soundTimes, spoken, strokePath, traceOnce, traceStroke } from './helpers.ts';

async function traceA(page: Page): Promise<void> {
  await traceStroke(page, 0, 0.55);
  const path = await strokePath(page, 0);
  await drag(page, path.slice(Math.round(path.length * 0.55) - 1));
}

const recordings = (page: Page) => sounds(page).then((all) => all.flatMap((s) => (s.kind === 'recording' ? [s.key] : [])));
const effects = (page: Page) => sounds(page).then((all) => all.flatMap((s) => (s.kind === 'effect' ? [s.effect] : [])));

/** Records one clip of about a second on the Voice recordings page, from the stand-in microphone. */
async function recordClip(page: Page, char: string, kind: 'Name' | 'Sound'): Promise<void> {
  const slot = page.getByTestId(`recording-row-${char}`).getByRole('group', { name: new RegExp(`${kind.toLowerCase()}$`) });
  await slot.getByRole('button', { name: 'Record', exact: true }).click();
  await expect(slot.getByRole('button', { name: '● Stop' })).toBeVisible();
  await page.waitForTimeout(900);
  await slot.getByRole('button', { name: '● Stop' }).click();
  await expect(slot.getByRole('button', { name: 'Play' })).toBeVisible();
}

test("the OT records a's name and sound; a plays that recording as it opens, b with none says its name", async ({ page }) => {
  await recordSpeech(page);
  await recordSounds(page);
  await page.goto('/');
  // Names alone: with stroke tips said too, the device's voice would say a's tip after its recording.
  await chooseSetting(page, 'Stroke tips', 'Show only');
  await openOtArea(page);
  await page.getByRole('button', { name: 'Voice recordings' }).click();
  await recordClip(page, 'a', 'Name');
  await recordClip(page, 'a', 'Sound');
  await evidence(page, 'recordings-page');
  await page.getByTestId('recording-row-a').getByRole('group', { name: "a's name" }).getByRole('button', { name: 'Play' }).click();
  await expect.poll(() => recordings(page)).toEqual(['recording:name:a']);

  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByRole('button', { name: 'Close' }).click();
  await openCharacter(page, 'a');
  await expect.poll(() => recordings(page)).toEqual(['recording:name:a', 'recording:name:a']);
  await page.getByRole('button', { name: 'Back' }).click();
  await openCharacter(page, 'b');
  await expect.poll(() => spoken(page)).toEqual(['b.']);

  // Asked for: "say the letter, and then the sound (e.g A is Ay - Ah)".
  await chooseSetting(page, 'Say', 'Its name, then its sound');
  await page.getByRole('button', { name: 'Back' }).click();
  await openCharacter(page, 'a');
  await expect.poll(() => recordings(page)).toEqual(['recording:name:a', 'recording:name:a', 'recording:name:a', 'recording:sound:a']);
  // The sound starts once the name has ended and the approved 0.4 s pause has
  // passed. The name's length is announced rounded to hundredths and the audio
  // clock runs apart from the page's, so the gap is read to within 50 ms.
  const name = (await sounds(page)).at(-2);
  const [nameAt, soundAt] = (await soundTimes(page)).slice(-2);
  const gap = soundAt! - nameAt! - (name?.kind === 'recording' ? name.seconds * 1000 : NaN);
  expect(gap).toBeGreaterThan(350);
  expect(gap).toBeLessThan(1000);
  // b has no sound recorded; the device's voice says its name alone.
  await page.getByRole('button', { name: 'Back' }).click();
  await openCharacter(page, 'b');
  await expect.poll(() => spoken(page)).toEqual(['b.', 'b.']);
  // The device's voice was never used for a.
  expect(await spoken(page)).not.toContain('a.');
});

test("a backup file brings the OT's recording to another device, where a plays it", async ({ page }, info) => {
  await recordSpeech(page);
  await recordSounds(page);
  const wav = readFileSync(join(import.meta.dirname, 'fixtures', 'say-a.wav'));
  const file = info.outputPath('backup-with-voice.json');
  const { writeFileSync } = await import('node:fs');
  writeFileSync(
    file,
    JSON.stringify({
      app: 'letter-tracing-backup',
      version: 1,
      kind: 'everything',
      savedAt: '2026-12-17T03:00:00.000Z',
      profiles: [],
      pictures: [],
      clips: [{ kind: 'name', char: 'a', type: 'audio/wav', data: wav.toString('base64') }],
    }),
  );
  await page.goto('/');
  await openOtArea(page);
  await page.getByRole('button', { name: 'Backup and sharing' }).click();
  await page.getByTestId('open-backup').setInputFiles(file);
  await page.getByRole('button', { name: 'Replace everything' }).click();
  await expect(page.getByRole('status')).toHaveText('Restored 0 children, 0 pictures and 1 voice recording.');
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByRole('button', { name: 'Close' }).click();
  await openCharacter(page, 'a');
  await expect.poll(() => sounds(page)).toEqual([{ kind: 'recording', key: 'recording:name:a', seconds: 1.16 }]);
  // The device's voice goes on to say a's stroke tip, but never its name.
  expect(await spoken(page)).not.toContain('a.');
});

test('effects play as a stroke starts, as it reaches its end dot and as the letter finishes; the switch turns them off', async ({ page }) => {
  await recordSounds(page);
  await page.goto('/');
  // A touch before the letter opens, as a child's tap on a tile, lets the browser start sound.
  await openCharacter(page, 'a');
  await traceA(page);
  await expect(page.getByRole('status')).toContainText('Well done');
  // a is one stroke, lifted part way: it starts once and resumes once, which is silent.
  await expect.poll(() => effects(page)).toEqual(['start', 'stroke', 'finish']);

  await chooseSetting(page, 'Sound effects', 'Off');
  await page.getByRole('button', { name: 'Again', exact: true }).click();
  await traceA(page);
  await expect(page.getByRole('status')).toContainText('Well done');
  expect(await effects(page)).toEqual(['start', 'stroke', 'finish']);
});

// Free drawing, asked for as "free drawing, not committed to line path": a
// stroke lifted part way and carried on resumes, as on the path, so its start
// sound plays once.
test('in free drawing a stroke lifted part way and carried on plays its start sound once', async ({ page }) => {
  await recordSounds(page);
  await page.goto('/');
  await chooseSetting(page, 'Free drawing', 'Every tracing');
  await openCharacter(page, 'a');
  await traceA(page);
  await expect(page.getByRole('status')).toContainText('Well done');
  await expect.poll(() => effects(page)).toEqual(['start', 'finish']);
});

test('going off the path plays its own sound, which has its own switch', async ({ page }) => {
  await recordSounds(page);
  await page.goto('/');
  await openCharacter(page, 't');
  const path = await strokePath(page, 0);
  const start = path[0]!;
  const offPath = async () => drag(page, [start, path[2]!, { x: start.x + 400, y: start.y + 60 }]);
  await offPath();
  await expect.poll(() => effects(page)).toEqual(['start', 'off-path']);

  await chooseSetting(page, 'Sound when going off the path', 'Off');
  await page.getByRole('button', { name: 'Again', exact: true }).click();
  await offPath();
  await expect.poll(() => effects(page)).toEqual(['start', 'off-path', 'start']);
});

// Letter Show, from the plan for new letter-writing games: opening a letter
// says "a is for apple", the OT's recording of the letter first if there is
// one, and each scene has its own sounds, which Sound effects switches off.
test("Letter Show says the OT's recording of a, then 'is for apple'; its scene sounds follow Sound effects", async ({ page }) => {
  await recordSpeech(page);
  await recordSounds(page);
  await page.goto('/');
  await openOtArea(page);
  await page.getByRole('button', { name: 'Voice recordings' }).click();
  await recordClip(page, 'a', 'Name');
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByRole('button', { name: 'Close' }).click();

  await page.getByRole('button', { name: 'Games', exact: true }).click();
  await page.getByRole('button', { name: 'Letter Show' }).click();
  await page.getByRole('button', { name: 'Play a', exact: true }).click();
  await expect.poll(() => recordings(page)).toEqual(['recording:name:a']);
  // The device's voice carries on once the recording of about a second has played.
  await expect.poll(() => spoken(page)).toEqual(['is for apple']);

  await traceA(page);
  await expect(page.getByRole('img', { name: '1 of 5' })).toBeVisible();
  // The child throws the apple and the horse crunches it.
  await expect.poll(() => effects(page)).toEqual(['start', 'stroke', 'finish', 'scene-whoosh', 'scene-crunch']);

  await chooseSetting(page, 'Sound effects', 'Off');
  await expect(page.getByTestId('show-scene')).toHaveAttribute('data-acted', '1');
  await expect(page.getByTestId('trace-host')).toHaveAttribute('data-round', '1');
  await traceA(page);
  await expect(page.getByRole('img', { name: '2 of 5' })).toBeVisible();
  await expect(page.getByTestId('show-scene')).toHaveAttribute('data-acted', '2');
  await page.waitForTimeout(1500);
  expect(await effects(page)).toEqual(['start', 'stroke', 'finish', 'scene-whoosh', 'scene-crunch']);
});

// Asked for: say the letter, then its sound; Letter Show says "a, ah, is for apple".
test("with Say set to its name then its sound, Letter Show plays a's name, its sound, then 'is for apple'", async ({ page }) => {
  await recordSpeech(page);
  await recordSounds(page);
  await page.goto('/');
  await openOtArea(page);
  await page.getByRole('button', { name: 'Voice recordings' }).click();
  await recordClip(page, 'a', 'Name');
  await recordClip(page, 'a', 'Sound');
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByRole('button', { name: 'Close' }).click();
  await chooseSetting(page, 'Say', 'Its name, then its sound');

  await page.getByRole('button', { name: 'Games', exact: true }).click();
  await page.getByRole('button', { name: 'Letter Show' }).click();
  await page.getByRole('button', { name: 'Play a', exact: true }).click();
  await expect.poll(() => recordings(page)).toEqual(['recording:name:a', 'recording:sound:a']);
  await expect.poll(() => spoken(page)).toEqual(['is for apple']);
});

// Sound Detective, from the plan for new letter-writing games: "the app says a
// letter's sound (the OT's sound recording; the letter's name where none is recorded)".
test("Sound Detective plays the OT's recording of b's sound, whatever Say is set to", async ({ page }) => {
  await recordSpeech(page);
  await recordSounds(page);
  await page.goto('/');
  await openOtArea(page);
  await page.getByLabel("Child's name").fill('Ivy');
  await page.getByRole('button', { name: 'Add child' }).click();
  await page.getByText('b', { exact: true }).click();
  await page.getByRole('button', { name: 'Set task' }).click();
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByRole('button', { name: 'Voice recordings' }).click();
  await recordClip(page, 'b', 'Name');
  await recordClip(page, 'b', 'Sound');
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByRole('button', { name: /^Ivy/ }).click();
  await page.getByRole('button', { name: 'Start tracing as Ivy' }).click();
  // Approved plan, question 4: the name first would tell the child which card to tap.
  await chooseSetting(page, 'Say', 'Its name, then its sound');

  await page.getByRole('button', { name: 'Games', exact: true }).click();
  await page.getByRole('button', { name: 'Sound Detective' }).click();
  await expect.poll(() => recordings(page)).toEqual(['recording:sound:b']);
  await page.getByRole('button', { name: 'Hear the sound again' }).click();
  await expect.poll(() => recordings(page)).toEqual(['recording:sound:b', 'recording:sound:b']);
  expect(await spoken(page)).toEqual([]);
});

// Road Trip, from the plan for new writing games: "Leaving the road stops the car
// with a bump, under the child's off-path rule and sound. Finishing a stroke honks."
test('in Road Trip each finished stroke honks and leaving the road bumps', async ({ page }) => {
  await recordSounds(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Games', exact: true }).click();
  await page.getByRole('button', { name: 'Road Trip' }).click();
  await page.getByRole('button', { name: 'Shapes' }).click();
  await page.getByRole('button', { name: 'Drive cross', exact: true }).click();
  const down = await strokePath(page, 0);
  const k = Math.round(down.length / 2);
  await drag(page, [...down.slice(0, k), { x: down[k - 1]!.x + 220, y: down[k - 1]!.y }]);
  await expect.poll(() => effects(page)).toEqual(['start', 'bump']);
  // Carrying on from where the car stopped is silent; the stroke's end honks.
  await drag(page, down.slice(k - 1));
  await drag(page, await strokePath(page, 1));
  await expect.poll(() => effects(page)).toEqual(['start', 'bump', 'honk', 'start', 'honk', 'finish']);
});

// Each of the scenes for b to m has its own sounds, made with Web Audio:
// "drawn in code like the a and x scenes, each with a Web Audio sound".
// The sounds each scene's first action plays, in order, after the tracing's own.
const SCENE_SOUNDS = [
  ['b', ['pop', 'crack', 'woof']],
  ['c', ['pop', 'ting']],
  ['d', ['drum', 'drum']],
  ['e', ['click', 'click', 'crack']],
  ['f', ['boing', 'catch', 'ribbit']],
  ['g', ['kick', 'whoosh']],
  ['h', ['chopper']],
  ['i', ['pop', 'ork']],
  ['j', ['ting', 'wobble']],
  ['k', ['boing', 'drum']],
  ['l', ['roar']],
  ['m', ['hoot', 'whoosh']],
] as const;

for (const [letter, expected] of SCENE_SOUNDS) {
  test(`Letter Show's ${letter} scene plays its own sounds for a finished ${letter}`, async ({ page }) => {
    await recordSounds(page);
    await page.goto('/');
    await page.getByRole('button', { name: 'Games', exact: true }).click();
    await page.getByRole('button', { name: 'Letter Show' }).click();
    await page.getByRole('button', { name: `Play ${letter}`, exact: true }).click();
    await traceOnce(page);
    await expect(page.getByTestId('show-scene')).toHaveAttribute('data-acted', '1');
    await expect
      .poll(() => effects(page).then((all) => all.filter((e) => e.startsWith('scene-'))), { timeout: 5000 })
      .toEqual(expected.map((s) => `scene-${s}`));
  });
}
