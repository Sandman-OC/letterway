import { distance, pointAt, type Point, type SampledStroke } from '../engine/geometry.ts';

/**
 * The marks the guide's charts put on a character, in body units with y up:
 * a green start dot and a red end dot on every stroke, an arrowhead showing
 * which way it is drawn, and the stroke's number when there is more than one.
 * The check screen and the worksheets draw them from here, so both show the
 * same marks the tracing follows.
 */
export interface StrokeMarks {
  start: Point;
  end: Point;
  /** Three corners, tip first; absent on a stroke too short to carry one, such as the dot on i. */
  arrow?: [Point, Point, Point];
  /** Absent when the character has one stroke, or an earlier stroke's label already names this one. */
  label?: { text: string; at: Point };
}

/** Strokes this close together start from the same dot, as A's two sides and B's stem and bowl do. */
const SAME_DOT = 0.15;
const sameStart = (a: SampledStroke, b: SampledStroke) => distance(a.points[0]!, b.points[0]!) < SAME_DOT;

export function strokeMarks(strokes: SampledStroke[]): StrokeMarks[] {
  return strokes.map((s, i) => {
    const start = s.points[0]!;
    const marks: StrokeMarks = { start, end: s.points[s.points.length - 1]! };
    if (s.length > 0.2) marks.arrow = arrowhead(s);
    if (strokes.length > 1 && !strokes.slice(0, i).some((e) => sameStart(e, s))) {
      // One label for every stroke that starts at this dot, so numbers never sit on top of each other.
      const text = strokes
        .map((t, j) => (j === i || (j > i && sameStart(t, s)) ? String(j + 1) : ''))
        .filter(Boolean)
        .join(', ');
      // Up and to the left of the dot; the text's right edge sits here.
      marks.label = { text, at: { x: start.x - 0.12, y: start.y + 0.1 } };
    }
    return marks;
  });
}

/** An arrowhead a little way along the stroke, pointing the way it is drawn. */
function arrowhead(s: SampledStroke): [Point, Point, Point] {
  const at = Math.min(0.35, s.length * 0.4);
  const a = pointAt(s, at - 0.04);
  const b = pointAt(s, at + 0.04);
  const len = distance(a, b) || 1;
  const d = { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
  const n = { x: -d.y, y: d.x };
  return [
    { x: b.x + d.x * 0.09, y: b.y + d.y * 0.09 },
    { x: b.x - d.x * 0.07 + n.x * 0.065, y: b.y - d.y * 0.07 + n.y * 0.065 },
    { x: b.x - d.x * 0.07 - n.x * 0.065, y: b.y - d.y * 0.07 - n.y * 0.065 },
  ];
}
