import { sampleStroke, type Point, type SampledStroke } from '../engine/geometry.ts';
import { strokeMarks } from '../letters/marks.ts';
import { findLetter, type LetterVariant } from '../letters/victorian.ts';
import { DOTTED_THIRDS, type WritingLines } from '../ui/writingLines.ts';

// A worksheet is laid out once, as plain shapes in points (1/72 inch) on an
// A4 page with y pointing down, and then drawn twice: as the PDF that is
// printed or shared, and as the preview on screen. Both drawings therefore
// show the same sheet.

/** A4 in points. */
export const PAGE_WIDTH = 595.28;
export const PAGE_HEIGHT = 841.89;
export const MARGIN = 40;

export const COLOURS = {
  ink: '#2b2745',
  muted: '#6b6785',
  /** The dashed letters to trace over. */
  trace: '#8e8aa8',
  rule: '#9ec5ea',
  ruleFaint: '#c9dcef',
  start: '#2fa84f',
  end: '#e0443a',
  arrow: '#e8a33d',
  number: '#2b2745',
};

export type SheetItem =
  /** A filled rectangle from `from` (top left) to `to` (bottom right): a third's fill. */
  | { kind: 'rect'; from: Point; to: Point; colour: string }
  /** A round line has round caps, which turn a dash of length 0 into a dot. */
  | { kind: 'line'; from: Point; to: Point; width: number; colour: string; dash?: [number, number]; round?: boolean }
  /** A stroke's centre line, solid or dashed. */
  | { kind: 'path'; points: Point[]; width: number; colour: string; dash?: [number, number] }
  | { kind: 'dot'; centre: Point; r: number; colour: string }
  | { kind: 'shape'; points: Point[]; colour: string }
  | { kind: 'text'; at: Point; size: number; text: string; bold?: boolean; align: 'left' | 'right'; colour: string }
  /** The picture for `char`, or its star when there is none, in a circle `size` across. */
  | { kind: 'picture'; char: string; centre: Point; size: number };

export interface SheetPage {
  items: SheetItem[];
}

export type LineSize = 'large' | 'small';

const MM = 72 / 25.4;

/**
 * Points per body unit (the height of a, from the baseline to the body top).
 * The writing lines, three body units deep, are then 24 mm and 18 mm, the
 * sizes of the dotted thirds books Victorian schools use.
 */
export const BODY: Record<LineSize, number> = { large: 8 * MM, small: 6 * MM };

export interface WorksheetOptions {
  chars: string[];
  variant: LetterVariant;
  size: LineSize;
  lines: WritingLines;
  pictures: boolean;
  /** The child's name, or empty for a line to write it on. */
  name: string;
}

export interface Worksheet {
  pages: SheetPage[];
  /** The characters on the sheet, in order; characters this build does not have are left out. */
  chars: string[];
}

const HEADER = 58;
const FOOTER = 24;
/** Writing row: ascender top to descender bottom is 3 body units, with a little space each side. */
const ROW_UNITS = 3.6;
/** Space between a letter's block and the next, in body units. */
const BLOCK_GAP = 0.8;
/** The model column, in body units of the rows beside it. */
const MODEL_COLUMN = 6.8;
/** The picture's width, in the same units. */
const PICTURE = 2;
/** Space between copies in a row, in body units. */
const COPY_GAP = 0.75;

function styleName(v: LetterVariant): string {
  return `Victorian Modern Cursive, ${v.form}, ${v.hand === 'left' ? 'left-handed' : 'right-handed'}`;
}

interface Ink {
  strokes: SampledStroke[];
  minX: number;
  maxX: number;
}

function inkFor(char: string, variant: LetterVariant): Ink | null {
  const letter = findLetter(char, variant);
  if (!letter) return null;
  const strokes = letter.strokes.map(sampleStroke);
  const xs = strokes.flatMap((s) => s.points.map((p) => p.x));
  return { strokes, minX: Math.min(...xs), maxX: Math.max(...xs) };
}

/** Maps body units (y up, baseline at 0) to the page, with the baseline at `baseY` and x = 0 at `originX`. */
const place = (originX: number, baseY: number, scale: number) => (p: Point): Point => ({
  x: originX + p.x * scale,
  y: baseY - p.y * scale,
});

/** The four writing lines from `x1` to `x2`, with the baseline at `baseY`; dotted thirds have their thirds' fills under them. */
function writingLines(x1: number, x2: number, baseY: number, unit: number, lines: WritingLines): SheetItem[] {
  const line = (y: number, width: number, colour: string, d?: [number, number], round?: boolean): SheetItem => ({
    kind: 'line',
    from: { x: x1, y: baseY - y * unit },
    to: { x: x2, y: baseY - y * unit },
    width,
    colour,
    ...(d ? { dash: d } : {}),
    ...(round ? { round } : {}),
  });
  if (lines === 'dotted-thirds') {
    const { fills, lines: rules, print } = DOTTED_THIRDS;
    return [
      ...fills.map((f): SheetItem => ({ kind: 'rect', from: { x: x1, y: baseY - f.top * unit }, to: { x: x2, y: baseY - f.bottom * unit }, colour: f.colour })),
      ...rules.map((l) =>
        l.bold ? line(l.y, print.boldWidth * unit, l.colour) : line(l.y, print.lineWidth * unit, l.colour, [print.dash * unit, print.gap * unit]),
      ),
    ];
  }
  const w = Math.max(0.5, unit * 0.03);
  const dash: [number, number] = [unit * 0.12, unit * 0.09];
  return [line(2, w, COLOURS.ruleFaint, dash), line(1, w, COLOURS.rule, dash), line(0, w, COLOURS.rule), line(-1, w, COLOURS.ruleFaint, dash)];
}

/** The model: solid strokes with the chart's start dots, end dots, arrows and stroke numbers. */
function model(ink: Ink, originX: number, baseY: number, scale: number): SheetItem[] {
  const at = place(originX, baseY, scale);
  const items: SheetItem[] = ink.strokes.map((s) => ({
    kind: 'path',
    points: s.points.map(at),
    width: scale * 0.09,
    colour: COLOURS.ink,
  }));
  for (const m of strokeMarks(ink.strokes)) {
    if (m.arrow) items.push({ kind: 'shape', points: m.arrow.map(at), colour: COLOURS.arrow });
    items.push({ kind: 'dot', centre: at(m.end), r: scale * 0.075, colour: COLOURS.end });
    items.push({ kind: 'dot', centre: at(m.start), r: scale * 0.09, colour: COLOURS.start });
    if (m.label) {
      items.push({ kind: 'text', at: at(m.label.at), size: scale * 0.26, text: m.label.text, bold: true, align: 'right', colour: COLOURS.number });
    }
  }
  return items;
}

/** A copy to trace over: dashed strokes, each with its green start dot. */
function dashedCopy(ink: Ink, originX: number, baseY: number, unit: number): SheetItem[] {
  const at = place(originX, baseY, unit);
  return [
    ...ink.strokes.map((s): SheetItem => ({
      kind: 'path',
      points: s.points.map(at),
      width: unit * 0.09,
      colour: COLOURS.trace,
      dash: [unit * 0.1, unit * 0.17],
    })),
    ...startDots(ink, originX, baseY, unit),
  ];
}

function startDots(ink: Ink, originX: number, baseY: number, unit: number): SheetItem[] {
  const at = place(originX, baseY, unit);
  return ink.strokes.map((s) => ({ kind: 'dot', centre: at(s.points[0]!), r: unit * 0.1, colour: COLOURS.start }));
}

/**
 * Lays out a worksheet: a block per character with the model on the left (and
 * its picture beside it), then two writing rows. The first row is dashed copies
 * to trace over; the second has one dashed copy, then only start dots to write
 * from, the "start dots only" step of the 5 stars mode.
 */
export function layoutWorksheet(options: WorksheetOptions): Worksheet {
  const unit = BODY[options.size];
  const rowH = ROW_UNITS * unit;
  const blockH = 2 * rowH;
  const modelW = MODEL_COLUMN * unit;
  const rowsLeft = MARGIN + modelW + 0.5 * unit;
  const rowsRight = PAGE_WIDTH - MARGIN;
  const top = MARGIN + HEADER;
  const bottom = PAGE_HEIGHT - MARGIN - FOOTER;

  const inks = options.chars.flatMap((char) => {
    const ink = inkFor(char, options.variant);
    return ink ? [{ char, ink }] : [];
  });

  const pages: SheetPage[] = [];
  let page: SheetPage | null = null;
  let y = 0;
  for (const { char, ink } of inks) {
    if (!page || y + blockH > bottom) {
      page = { items: [] };
      pages.push(page);
      y = top;
    }
    const items = page.items;

    // The picture on the left, the model beside it as large as the block allows.
    const pictureSize = options.pictures ? PICTURE * unit : 0;
    const pictureRoom = options.pictures ? pictureSize + 0.4 * unit : 0;
    const modelLeft = MARGIN + pictureRoom;
    const modelRight = MARGIN + modelW;
    const fit = Math.min(blockH / 3.3, (modelRight - modelLeft - 0.6 * unit) / (ink.maxX - ink.minX + 0.5));
    const modelBase = y + blockH / 2 + 0.5 * fit;
    const modelX = (modelLeft + modelRight) / 2 - ((ink.minX + ink.maxX) / 2) * fit;
    items.push(...writingLines(modelLeft, modelRight, modelBase, fit, options.lines));
    items.push(...model(ink, modelX, modelBase, fit));
    if (options.pictures) {
      items.push({ kind: 'picture', char, centre: { x: MARGIN + pictureSize / 2, y: y + blockH / 2 }, size: pictureSize });
    }

    // The two rows: copies spaced by the letter's own width.
    const pitch = (ink.maxX - ink.minX + COPY_GAP) * unit;
    const lead = 0.35 * unit;
    const copies = Math.max(1, Math.floor((rowsRight - rowsLeft - lead + COPY_GAP * unit) / pitch));
    for (let row = 0; row < 2; row++) {
      const baseY = y + row * rowH + 0.3 * unit + 2 * unit;
      items.push(...writingLines(rowsLeft, rowsRight, baseY, unit, options.lines));
      for (let i = 0; i < copies; i++) {
        const originX = rowsLeft + lead + i * pitch - ink.minX * unit;
        if (row === 0 || i === 0) items.push(...dashedCopy(ink, originX, baseY, unit));
        else items.push(...startDots(ink, originX, baseY, unit));
      }
    }
    y += blockH + BLOCK_GAP * unit;
  }

  const style = styleName(options.variant);
  pages.forEach((p, i) => {
    p.items.unshift(
      { kind: 'text', at: { x: MARGIN, y: MARGIN + 18 }, size: 18, text: 'Handwriting practice', bold: true, align: 'left', colour: COLOURS.ink },
      {
        kind: 'text',
        at: { x: PAGE_WIDTH - MARGIN, y: MARGIN + 18 },
        size: 12,
        text: options.name.trim() ? `Name: ${options.name.trim()}` : 'Name: ____________________',
        align: 'right',
        colour: COLOURS.ink,
      },
      {
        kind: 'text',
        at: { x: MARGIN, y: MARGIN + 40 },
        size: 10.5,
        text: 'Start at the green dot. Follow the arrow and the numbers. Stop at the red dot.',
        align: 'left',
        colour: COLOURS.muted,
      },
    );
    p.items.push(
      { kind: 'text', at: { x: MARGIN, y: PAGE_HEIGHT - MARGIN }, size: 8.5, text: style, align: 'left', colour: COLOURS.muted },
      {
        kind: 'text',
        at: { x: PAGE_WIDTH - MARGIN, y: PAGE_HEIGHT - MARGIN },
        size: 8.5,
        text: `Page ${i + 1} of ${pages.length}`,
        align: 'right',
        colour: COLOURS.muted,
      },
    );
  });

  return { pages, chars: inks.map((i) => i.char) };
}
