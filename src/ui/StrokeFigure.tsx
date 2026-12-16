import { useEffect, useRef } from 'react';
import { distance, pointAt, type Point, type SampledStroke } from '../engine/geometry.ts';

/**
 * A character as the guide's charts draw it: the strokes on writing lines,
 * a green start dot and a red end dot on each stroke, an arrow showing its
 * direction, and its number when there is more than one. Each time `play`
 * changes, the strokes are drawn again one after another, in order.
 */
export function StrokeFigure({ strokes, play, label }: { strokes: SampledStroke[]; play: number; label: string }) {
  const lines = useRef<(SVGPolylineElement | null)[]>([]);
  const xs = strokes.flatMap((s) => s.points.map((p) => p.x));
  const minX = Math.min(...xs) - 0.45;
  const width = Math.max(1.6, Math.max(...xs) + 0.35 - minX);

  useEffect(() => {
    if (play === 0) return;
    let delay = 0;
    const running: Animation[] = [];
    strokes.forEach((s, i) => {
      const el = lines.current[i];
      if (!el) return;
      // About one body height a second, with a short pause between strokes.
      const duration = Math.max(250, s.length * 900);
      running.push(
        el.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], {
          duration,
          delay,
          fill: 'backwards',
          easing: 'linear',
        }),
      );
      delay += duration + 300;
    });
    return () => running.forEach((a) => a.cancel());
  }, [play, strokes]);

  const dotR = 0.075;
  return (
    <svg className="stroke-figure" viewBox={`${minX} -2.25 ${width} 3.5`} role="img" aria-label={label}>
      <line x1={minX} x2={minX + width} y1={-2} y2={-2} className="rule rule-faint" />
      <line x1={minX} x2={minX + width} y1={-1} y2={-1} className="rule rule-dashed" />
      <line x1={minX} x2={minX + width} y1={0} y2={0} className="rule" />
      <line x1={minX} x2={minX + width} y1={1} y2={1} className="rule rule-faint" />
      {strokes.map((s, i) => (
        <polyline
          key={`ink-${i}`}
          ref={(el) => {
            lines.current[i] = el;
          }}
          points={s.points.map((p) => `${p.x},${-p.y}`).join(' ')}
          pathLength={1}
          className="figure-stroke"
        />
      ))}
      {strokes.map((s, i) => (
        <g key={`marks-${i}`}>
          {s.length > 0.2 && <Arrow s={s} />}
          <circle cx={last(s).x} cy={-last(s).y} r={dotR * 0.85} className="end-dot" />
          <circle cx={s.points[0]!.x} cy={-s.points[0]!.y} r={dotR} className="start-dot" />
          {strokes.length > 1 && !startsWithEarlier(strokes, i) && (
            <text x={s.points[0]!.x - 0.12} y={-s.points[0]!.y - 0.1} className="stroke-number" textAnchor="end">
              {numbersStartingAt(strokes, i)}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}

const last = (s: SampledStroke): Point => s.points[s.points.length - 1]!;

/** Strokes this close together start from the same dot, as A's two sides and B's stem and bowl do. */
const SAME_DOT = 0.15;
const sameStart = (a: SampledStroke, b: SampledStroke) => distance(a.points[0]!, b.points[0]!) < SAME_DOT;

function startsWithEarlier(strokes: SampledStroke[], i: number): boolean {
  return strokes.slice(0, i).some((s) => sameStart(s, strokes[i]!));
}

/** One label for every stroke that starts at stroke i's dot, so numbers never sit on top of each other. */
function numbersStartingAt(strokes: SampledStroke[], i: number): string {
  return strokes
    .map((s, j) => (j === i || (j > i && sameStart(s, strokes[i]!)) ? String(j + 1) : ''))
    .filter(Boolean)
    .join(', ');
}

/** An arrowhead a little way along the stroke, pointing the way it is drawn. */
function Arrow({ s }: { s: SampledStroke }) {
  const at = Math.min(0.35, s.length * 0.4);
  const a = pointAt(s, at - 0.04);
  const b = pointAt(s, at + 0.04);
  const ang = (Math.atan2(-(b.y - a.y), b.x - a.x) * 180) / Math.PI;
  return (
    <path
      d="M 0.09 0 L -0.07 -0.065 L -0.07 0.065 Z"
      transform={`translate(${b.x} ${-b.y}) rotate(${ang})`}
      className="figure-arrow"
    />
  );
}
