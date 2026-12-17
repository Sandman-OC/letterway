import { useEffect, useRef } from 'react';
import type { Point, SampledStroke } from '../engine/geometry.ts';
import { strokeMarks } from '../letters/marks.ts';
import type { StrokeTip } from '../letters/tips.ts';
import { CueClock, playPlan, pointsUpTo } from './strokePlay.ts';
import { TipTalk } from './tipTalk.ts';
import { FigureRules } from './FigureRules.tsx';

/**
 * A character as the guide's charts draw it: the strokes on writing lines,
 * a green start dot and a red end dot on each stroke, an arrow showing its
 * direction, and its number when there is more than one. Each time `play`
 * changes, the strokes are drawn again one after another, in order, the way
 * the exercise demo draws them: each frame sets a stroke's line to the samples
 * from its start up to the pen point. An SVG dash animation is not used: Apple's
 * WebKit (Core Graphics) restarts the dash every 256 segments, so a long stroke
 * grows from several places at once (WebKit bug 258897).
 *
 * With a `tip`, playing also says it: its start sentence before stroke 1, then
 * each stroke's words as it is drawn, each stroke waiting for the words before.
 */
export function StrokeFigure(props: { strokes: SampledStroke[]; joined?: boolean[]; play: number; label: string; tip?: StrokeTip }) {
  const { strokes, joined, play, label, tip } = props;
  const lines = useRef<(SVGPolylineElement | null)[]>([]);
  const xs = strokes.flatMap((s) => s.points.map((p) => p.x));
  const minX = Math.min(...xs) - 0.45;
  const width = Math.max(1.6, Math.max(...xs) + 0.35 - minX);

  useEffect(() => {
    if (play === 0) return;
    const plan = playPlan(strokes, joined);
    const els = strokes.map((_, i) => lines.current[i]);
    const talk = tip ? new TipTalk(tip, null) : null;
    const clock = new CueClock([...plan.starts, plan.end], talk);
    let last = performance.now();
    let frame = 0;
    const draw = (now: number) => {
      const elapsed = clock.advance(now - last);
      last = now;
      strokes.forEach((s, i) => {
        const along = Math.min(1, Math.max(0, (elapsed - plan.starts[i]!) / plan.durations[i]!)) * s.length;
        els[i]?.setAttribute('points', pointsAttr(pointsUpTo(s, along)));
      });
      if (!clock.passed) frame = requestAnimationFrame(draw);
      else talk?.stop();
    };
    draw(last);
    return () => {
      cancelAnimationFrame(frame);
      talk?.stop();
      strokes.forEach((s, i) => els[i]?.setAttribute('points', pointsAttr(s.points)));
    };
  }, [play, strokes, joined, tip]);

  const marks = strokeMarks(strokes);
  const dotR = 0.075;
  return (
    <svg className="stroke-figure" viewBox={`${minX} -2.25 ${width} 3.5`} role="img" aria-label={label}>
      <FigureRules x={minX} width={width} />
      {strokes.map((s, i) => (
        <polyline
          key={`ink-${i}`}
          ref={(el) => {
            lines.current[i] = el;
          }}
          points={pointsAttr(s.points)}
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

function pointsAttr(points: Point[]): string {
  return points.map((p) => `${p.x},${-p.y}`).join(' ');
}
