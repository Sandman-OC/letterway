// The writing lines a letter sits on. A letter's zones are each one body unit
// high: descender bottom y = -1, baseline 0, body top 1, ascender top 2.
// Dotted thirds is the coloured ruling asked for: a blue dashed top line over a
// very light blue third, a green dashed body line over a very light green
// third, a bold dark green baseline over a light brown third, and a brown
// dashed bottom line. Plain is the app's earlier look.

export type WritingLines = 'dotted-thirds' | 'plain';

export interface ThirdsLine {
  /** Height in body units. */
  y: number;
  colour: string;
  /** Bold lines are solid; the others are dashed. */
  bold: boolean;
}

export interface ThirdsFill {
  /** The third's top and bottom, in body units. */
  top: number;
  bottom: number;
  colour: string;
}

export const DOTTED_THIRDS = {
  lines: [
    { y: 2, colour: '#3f7fd0', bold: false },
    { y: 1, colour: '#43a556', bold: false },
    { y: 0, colour: '#1f6a33', bold: true },
    { y: -1, colour: '#8a5a2e', bold: false },
  ] as readonly ThirdsLine[],
  /** Each third's fill runs the full width; above the top line and below the bottom one stays paper. */
  fills: [
    { top: 2, bottom: 1, colour: '#eef5fd' },
    { top: 1, bottom: 0, colour: '#eef8ec' },
    { top: 0, bottom: -1, colour: '#f3e6d2' },
  ] as readonly ThirdsFill[],
  /**
   * Sizes in body units. On screen n's body unit is about 449 px (an iPad Pro
   * 11 in landscape at the big letter size): lines 6 px, dashes 31 px with
   * 22 px gaps, the baseline 13 px. In print a body unit is 8 mm on a large
   * worksheet: lines 0.4 mm, dashes 2 mm with 1.4 mm gaps, the baseline 0.8 mm.
   */
  screen: { boldWidth: 0.03, lineWidth: 0.014, dash: 0.07, gap: 0.05 },
  print: { boldWidth: 0.1, lineWidth: 0.05, dash: 0.25, gap: 0.175 },
} as const;

/**
 * With Colours on the thirds off, the trace view draws the same four lines,
 * dashed and bold as above, all in this grey and with no fills.
 */
export const THIRDS_GREY = '#868c98';

/** How strongly the trace view fills the thirds: a tracing setting. */
export type FillStrength = 'light' | 'medium' | 'dark';

/**
 * How many times further from white each third's fill is drawn than its
 * colour in DOTTED_THIRDS. Light is those colours, the very light fills first
 * asked for; medium and dark were asked for later, so the light path band
 * stands out more clearly against the thirds. Worksheets and the check and
 * report figures keep the light fills.
 */
export const FILL_STRENGTH: Record<FillStrength, number> = { light: 1, medium: 2, dark: 3 };

/** `colour` (#rrggbb) taken `strength` times as far from white, each channel stopping at 0. */
export function fillColour(colour: string, strength: number): string {
  const channel = (i: number) => {
    const v = 255 - strength * (255 - parseInt(colour.slice(i, i + 2), 16));
    return Math.max(0, Math.round(v)).toString(16).padStart(2, '0');
  };
  return `#${channel(1)}${channel(3)}${channel(5)}`;
}

/** The trace view's whole box, in body units: descender to ascender plus margins. */
export const BOX_TOP = 2.3;
export const BOX_BOTTOM = -1.2;
/** Room the zoomed trace view leaves above and below the thirds a letter uses, in body units. */
export const ZOOM_MARGIN = 0.3;
/**
 * How far past the body top or the baseline a letter may reach and still count
 * as not using the third beyond: round letters overshoot a little, and Q's tail
 * dips 0.1 below the baseline.
 */
const OVERSHOOT = 0.15;

/**
 * The heights the trace view shows for a letter or word whose points reach
 * `ys`: the thirds it uses plus ZOOM_MARGIN, never more than the whole box.
 */
export function thirdsWindow(ys: readonly number[]): { top: number; bottom: number } {
  let max = -Infinity;
  let min = Infinity;
  for (const y of ys) {
    max = Math.max(max, y);
    min = Math.min(min, y);
  }
  if (ys.length === 0) return { top: BOX_TOP, bottom: BOX_BOTTOM };
  const top = (max > 1 + OVERSHOOT ? 2 : 1) + ZOOM_MARGIN;
  const bottom = (min < -OVERSHOOT ? -1 : 0) - ZOOM_MARGIN;
  return { top: Math.min(BOX_TOP, top), bottom: Math.max(BOX_BOTTOM, bottom) };
}
