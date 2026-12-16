// Worksheets (PLAN.md, piece "Worksheets"): "A4 PDF worksheets with start dots,
// end dots and numbered arrows, optional pictures", drawn "from the same stroke
// data the tracing uses". Stroke counts and stroke numbers below come from
// docs/victoria-letters.md, not from the stroke data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PDFDict, PDFDocument, PDFName } from 'pdf-lib';
import type { Point } from '../src/engine/geometry.ts';
import { parseFacts } from '../src/letters/facts.ts';
import { VICTORIAN_LETTERS, type LetterVariant } from '../src/letters/victorian.ts';
import { COLOURS, layoutWorksheet, MARGIN, type SheetItem, type Worksheet } from '../src/worksheets/layout.ts';
import { worksheetPdf } from '../src/worksheets/pdf.ts';

const root = join(import.meta.dirname, '..');
const FACTS = parseFacts(readFileSync(join(root, 'docs', 'victoria-letters.md'), 'utf8'));
const ALL = VICTORIAN_LETTERS.map((l) => l.char);
const VARIANTS: LetterVariant[] = [
  { form: 'unjoined', hand: 'right' },
  { form: 'joined', hand: 'right' },
  { form: 'unjoined', hand: 'left' },
  { form: 'joined', hand: 'left' },
];
/** A4 is 210 by 297 millimetres; a point is 1/72 inch. */
const A4 = { width: (210 / 25.4) * 72, height: (297 / 25.4) * 72 };

function sheetFor(char: string, variant: LetterVariant = VARIANTS[0]!) {
  return layoutWorksheet({ chars: [char], variant, size: 'large', pictures: true, name: '' });
}

/** The items of the first block's model: everything left of the writing rows, bar the writing lines. */
function modelItems(sheet: Worksheet): SheetItem[] {
  const page = sheet.pages[0]!;
  const rowsLeft = Math.min(
    ...page.items.filter((i) => i.kind === 'path' && i.dash).flatMap((i) => (i.kind === 'path' ? i.points.map((p) => p.x) : [])),
  );
  const x = (i: SheetItem): number => {
    switch (i.kind) {
      case 'line':
        return i.from.x;
      case 'path':
      case 'shape':
        return i.points[0]!.x;
      case 'dot':
      case 'picture':
        return i.centre.x;
      case 'text':
        return i.at.x;
    }
  };
  // The heading sits above the first block and the footer on the bottom margin.
  const header = (i: SheetItem) => i.kind === 'text' && (i.at.y <= MARGIN + 45 || i.at.y >= A4.height - MARGIN - 1);
  return page.items.filter((i) => x(i) < rowsLeft - 5 && !header(i) && i.kind !== 'line');
}

const near = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y) < 0.01;

test('every model has a green start dot and a red end dot per stroke of the facts table, on its ink', () => {
  for (const variant of VARIANTS) {
    for (const char of ALL) {
      const items = modelItems(sheetFor(char, variant));
      const ink = items.filter((i): i is Extract<SheetItem, { kind: 'path' }> => i.kind === 'path');
      const starts = items.filter((i): i is Extract<SheetItem, { kind: 'dot' }> => i.kind === 'dot' && i.colour === COLOURS.start);
      const ends = items.filter((i): i is Extract<SheetItem, { kind: 'dot' }> => i.kind === 'dot' && i.colour === COLOURS.end);
      const kind = VICTORIAN_LETTERS.find((l) => l.char === char)!.kind;
      const row = (variant.hand === 'left' ? FACTS.left.get(char) : undefined) ?? FACTS[kind].get(char)!;
      const label = `${char} (${variant.form}, ${variant.hand})`;
      assert.equal(ink.length, row.strokes, `${label}: strokes drawn`);
      assert.equal(starts.length, row.strokes, `${label}: start dots`);
      assert.equal(ends.length, row.strokes, `${label}: end dots`);
      ink.forEach((s, k) => {
        assert.ok(near(starts[k]!.centre, s.points[0]!), `${label}: stroke ${k + 1} starts on its green dot`);
        assert.ok(near(ends[k]!.centre, s.points[s.points.length - 1]!), `${label}: stroke ${k + 1} ends on its red dot`);
      });
    }
  }
});

test('multi-stroke models are numbered in the facts table order, one number per start dot', () => {
  // Typed from docs/victoria-letters.md: strokes that begin at the same place share one label.
  const expected: Record<string, string[]> = {
    a: [],
    t: ['1', '2'],
    i: ['1', '2'],
    f: ['1', '2'],
    A: ['1, 2', '3'],
    N: ['1, 2', '3'],
    E: ['1, 2', '3', '4'],
    H: ['1', '2', '3'],
  };
  for (const [char, labels] of Object.entries(expected)) {
    const texts = modelItems(sheetFor(char)).flatMap((i) => (i.kind === 'text' ? [i.text] : []));
    assert.deepEqual(texts, labels, char);
  }
});

test('every stroke longer than a dot carries an arrow on the model', () => {
  const items = modelItems(sheetFor('t'));
  assert.equal(items.filter((i) => i.kind === 'shape').length, 2);
  // The dot on i is placed with a tap, so it has no direction to show.
  assert.equal(modelItems(sheetFor('i')).filter((i) => i.kind === 'shape').length, 1);
});

test('everything on every page stays inside the margins of an A4 page', () => {
  for (const size of ['large', 'small'] as const) {
    for (const variant of VARIANTS) {
      const sheet = layoutWorksheet({ chars: ALL, variant, size, pictures: true, name: 'Ivy' });
      for (const page of sheet.pages) {
        for (const item of page.items) {
          const points =
            item.kind === 'line'
              ? [item.from, item.to]
              : item.kind === 'path' || item.kind === 'shape'
                ? item.points
                : item.kind === 'dot'
                  ? [item.centre]
                  : item.kind === 'picture'
                    ? [item.centre]
                    : [item.at];
          for (const p of points) {
            const where = `${size} ${variant.form} ${variant.hand} ${item.kind} at ${p.x.toFixed(1)}, ${p.y.toFixed(1)}`;
            assert.ok(p.x >= MARGIN - 1 && p.x <= A4.width - MARGIN + 1, where);
            assert.ok(p.y >= MARGIN - 1 && p.y <= A4.height - MARGIN + 1, where);
          }
        }
      }
    }
  }
});

test('large lines fit three letters a page and small lines five, in the order given', () => {
  const chars = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
  const variant = VARIANTS[0]!;
  assert.equal(layoutWorksheet({ chars, variant, size: 'large', pictures: true, name: '' }).pages.length, 3);
  assert.equal(layoutWorksheet({ chars, variant, size: 'small', pictures: true, name: '' }).pages.length, 2);
  const sheet = layoutWorksheet({ chars: ['b', '?', 'a'], variant, size: 'large', pictures: false, name: '' });
  assert.deepEqual(sheet.chars, ['b', 'a'], 'characters this build lacks are left out');
  assert.equal(sheet.pages[0]!.items.filter((i) => i.kind === 'picture').length, 0, 'no pictures when they are off');
});

test("the PDF is A4, one page per sheet page, with the child's picture, whatever script the name is in", async () => {
  const sheet = layoutWorksheet({ chars: ['a', 'b', 't', 'A'], variant: VARIANTS[0]!, size: 'large', pictures: true, name: 'Zoë 李' });
  const apple = new Uint8Array(readFileSync(join(root, 'e2e', 'fixtures', 'apple.png')));
  const bytes = await worksheetPdf(sheet, new Map([['a', apple]]), 'Handwriting practice');
  const doc = await PDFDocument.load(bytes);
  assert.equal(doc.getPageCount(), 2);
  for (const page of doc.getPages()) {
    assert.ok(Math.abs(page.getWidth() - A4.width) < 0.01 && Math.abs(page.getHeight() - A4.height) < 0.01);
  }
  const drawn = doc.getPages().map((p) => p.node.Resources()?.lookupMaybe(PDFName.of('XObject'), PDFDict)?.keys().length ?? 0);
  assert.deepEqual(drawn, [1, 0], 'only a has a picture; b, t and A get their stars');
  assert.equal(doc.getTitle(), 'Handwriting practice');
});
