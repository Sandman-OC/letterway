import { useEffect, useRef } from 'react';
import type { SampledStroke } from '../engine/geometry.ts';
import { strokeMarks } from '../letters/marks.ts';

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

  const marks = strokeMarks(strokes);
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
      {marks.map((m, i) => (
        <g key={`marks-${i}`}>
          {m.arrow && <polygon points={m.arrow.map((p) => `${p.x},${-p.y}`).join(' ')} className="figure-arrow" />}
          <circle cx={m.end.x} cy={-m.end.y} r={dotR * 0.85} className="end-dot" />
          <circle cx={m.start.x} cy={-m.start.y} r={dotR} className="start-dot" />
          {m.label && (
            <text x={m.label.at.x} y={-m.label.at.y} className="stroke-number" textAnchor="end">
              {m.label.text}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}
