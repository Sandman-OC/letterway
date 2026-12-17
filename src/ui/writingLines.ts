// The writing lines a letter sits on. A letter's zones are each one body unit
// high: descender bottom y = -1, baseline 0, body top 1, ascender top 2.
// Dotted thirds is the ruling Victorian schools teach handwriting on: bold solid
// lines at the ascender top and the descender bottom, round dots at the body
// top and the baseline. Plain is the app's earlier look.

export type WritingLines = 'dotted-thirds' | 'plain';

export const DOTTED_THIRDS = {
  boldColour: '#5b8fc7',
  dotColour: '#8fb8e3',
  /** Heights, in body units, of the bold lines and of the dotted ones. */
  bold: [2, -1],
  dotted: [1, 0],
  /**
   * Sizes in body units. On screen a body unit is about 219 px (an iPad Pro 11
   * at the big letter size): bold 4.4 px, dots 3.5 px every 12 px. In print
   * it is 8 mm on a large worksheet: bold 0.4 mm, dots 0.4 mm every 1.4 mm.
   * A dot is a zero-length dash drawn with a round cap, so its size is the
   * line's width and the gap is the dash pattern's period.
   */
  screen: { boldWidth: 0.02, dotSize: 0.016, dotGap: 0.055 },
  print: { boldWidth: 0.05, dotSize: 0.05, dotGap: 0.175 },
} as const;
