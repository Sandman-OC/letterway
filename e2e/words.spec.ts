// Journeys for PLAN.md's Words piece: "Word lists the OT types or imports, a
// recording per word, tracing words with spacing". Recording itself runs in
// words-recording.spec.ts.
import { expect, test } from '@playwright/test';
import { join } from 'node:path';
import { addChild, evidence, openOtArea, recordSpeech, spoken, traceLetter } from './helpers.ts';

const WORD_FILE = join(import.meta.dirname, 'fixtures', 'words.csv');

test('the OT types one word list and imports another; a child given one traces its words and earns a star', async ({ page }) => {
  await recordSpeech(page);
  await page.goto('/');
  await openOtArea(page);
  await page.getByRole('button', { name: 'Word lists' }).click();

  await page.getByLabel('List name').fill('Animals');
  await page.getByLabel('Words', { exact: true }).fill('cat dog, fish\nhorse-shoe');
  await expect(page.getByRole('alert')).toHaveText('Left out: horse-shoe (- cannot be traced).');
  await evidence(page, 'words-new-list');
  await page.getByRole('button', { name: 'Make list of 3 words' }).click();
  await expect(page.getByRole('list', { name: 'Words in Animals' }).getByRole('listitem')).toHaveCount(3);
  await expect(page.getByTestId('word-cat')).toContainText('Device voice');
  await evidence(page, 'words-list-editor');
  await page.getByRole('button', { name: 'Back' }).click();

  // A column saved from a spreadsheet: quoted words, a repeat and an apostrophe.
  await page.getByLabel('List name').fill('Sight words');
  await page.getByTestId('import-words').setInputFiles(WORD_FILE);
  await expect(page.getByRole('alert')).toHaveText("Left out: don't (' cannot be traced).");
  await page.getByRole('button', { name: 'Make list of 4 words' }).click();
  await expect(page.getByRole('list', { name: 'Words in Sight words' }).getByRole('listitem')).toHaveCount(4);
  await expect(page.getByTestId('word-they')).toBeVisible();
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByRole('button', { name: /^Sight words/ })).toContainText('was, said, they, come');
  await evidence(page, 'words-lists');
  await page.getByRole('button', { name: 'Back' }).click();

  await addChild(page, 'Ivy');
  await page.getByRole('group', { name: 'Lists Ivy traces' }).getByText('Animals').click();
  await evidence(page, 'words-child-lists');
  await page.getByRole('button', { name: 'Start tracing as Ivy' }).click();

  const activities = page.getByRole('navigation', { name: 'Activities' }).getByRole('button');
  await expect(activities).toHaveText(['○△Shapes', 'abcLower case', 'ABCCapitals', '123Numerals', 'catWords']);
  await evidence(page, 'words-home');
  await activities.filter({ hasText: 'Words' }).click();
  // Ivy has one list, so Words opens it straight away; Sight words is not hers.
  await expect(page.getByRole('heading', { name: 'Animals' })).toBeVisible();
  const tiles = page.getByRole('button', { name: /^Trace / });
  await expect(tiles).toHaveCount(3);
  for (const [i, word] of ['cat', 'dog', 'fish'].entries()) await expect(tiles.nth(i)).toHaveAccessibleName(`Trace ${word}`);
  await evidence(page, 'words-picker');

  await page.getByRole('button', { name: 'Trace cat' }).click();
  // No recording yet, so the device's voice says the word.
  await expect.poll(() => spoken(page)).toEqual(['cat']);
  await page.waitForTimeout(1500);
  await evidence(page, 'words-cat-demo');
  // c, a and t's two strokes, in the order they are written.
  await traceLetter(page, 4);
  await evidence(page, 'words-cat-done');
  await page.getByRole('button', { name: 'Choose another' }).click();
  await expect(page.getByTestId('traced-word:cat')).toHaveText('★ 1');
});

test('with no child chosen, Words offers every list and opens the one picked', async ({ page }) => {
  await page.goto('/');
  await openOtArea(page);
  await page.getByRole('button', { name: 'Word lists' }).click();
  const lists: [string, string][] = [
    ['Names', 'Tom Sam'],
    ['Jumping', 'jump hop'],
  ];
  for (const [name, words] of lists) {
    await page.getByLabel('List name').fill(name);
    await page.getByLabel('Words', { exact: true }).fill(words);
    await page.getByRole('button', { name: 'Make list of 2 words' }).click();
    await page.getByRole('button', { name: 'Back' }).click();
  }
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByRole('button', { name: 'Close' }).click();

  await page.getByRole('navigation', { name: 'Activities' }).getByRole('button', { name: 'Words' }).click();
  const listButtons = page.getByRole('navigation', { name: 'Word lists' }).getByRole('button');
  await expect(listButtons).toHaveText(['Names2 words', 'Jumping2 words']);
  await evidence(page, 'words-all-lists');
  await listButtons.filter({ hasText: 'Jumping' }).click();
  await page.getByRole('button', { name: 'Trace jump' }).click();
  await expect(page.getByTestId('trace-host')).toHaveAttribute('data-demo', 'stopped', { timeout: 15_000 });
  await evidence(page, 'words-jump');
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(listButtons).toHaveCount(2);
});
