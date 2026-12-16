import { sampleStroke } from '../engine/geometry.ts';
import { findCharacter } from '../letters/shapes.ts';
import type { LetterVariant } from '../letters/victorian.ts';

/**
 * A letter drawn from its own stroke data, so the home screen shows the same
 * Victorian shapes the child traces rather than the device's print font.
 */
export function LetterGlyph({ char, variant }: { char: string; variant?: LetterVariant }) {
  const letter = findCharacter(char, variant);
  if (!letter) return null;
  const strokes = letter.strokes.map(sampleStroke);
  // Body units, y up; the box runs from the descender to the ascender.
  const xs = strokes.flatMap((s) => s.points.map((p) => p.x));
  const minX = Math.min(...xs) - 0.25;
  const width = Math.max(...xs) + 0.25 - minX;
  return (
    <svg className="letter-glyph" viewBox={`${minX} -2.2 ${width} 3.4`} aria-hidden="true">
      <line x1={minX} x2={minX + width} y1={0} y2={0} className="glyph-baseline" />
      {strokes.map((s, i) => (
        <polyline key={i} points={s.points.map((p) => `${p.x},${-p.y}`).join(' ')} className="glyph-stroke" />
      ))}
    </svg>
  );
}
