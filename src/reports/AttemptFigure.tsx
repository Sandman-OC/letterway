import { useEffect, useMemo, useState } from 'react';
import { sampleStroke } from '../engine/geometry.ts';
import { HALF_WIDTH } from '../engine/tracer.ts';
import { findCharacter } from '../letters/shapes.ts';
import { lineColour, linePoints, replayLength, replayLines, type Attempt, type PenLine } from './attempt.ts';

/** How far beyond the letter, in body units, a figure reaches to show stray touches. */
const REACH = 3;

/**
 * One attempt drawn over the letter it traced: the path band and centre line
 * the child saw, faint, and each touch of the finger or Pencil in its own
 * colour, up to `until` ms on the replay clock.
 */
export function AttemptFigure({ attempt, lines, until = Infinity, label }: { attempt: Attempt; lines?: PenLine[]; until?: number; label: string }) {
  const strokes = useMemo(() => {
    const letter = findCharacter(attempt.char, { form: attempt.form, hand: attempt.hand });
    return letter ? letter.strokes.map(sampleStroke) : [];
  }, [attempt.char, attempt.form, attempt.hand]);
  const drawn = lines ?? attempt.lines;
  const xs = strokes.flatMap((s) => s.points.map((p) => p.x));
  const left = Math.min(...xs, 0);
  const right = Math.max(...xs, 0);
  // The frame takes in touches that strayed off the letter, such as one that
  // missed the start, but no more than REACH beyond it: a touch on the far
  // edge of the screen would otherwise shrink the letter to a speck.
  const inks = attempt.lines.flatMap((l) => linePoints(l));
  const minX = Math.max(left - REACH, Math.min(left, ...inks.map((p) => p.x))) - 0.45;
  const maxX = Math.min(right + REACH, Math.max(right, ...inks.map((p) => p.x))) + 0.45;
  const top = Math.min(2.6, Math.max(2.25, ...inks.map((p) => p.y + 0.15)));
  const bottom = Math.max(-1.7, Math.min(-1.25, ...inks.map((p) => p.y - 0.15)));
  const width = Math.max(1.6, maxX - minX);
  const band = 2 * HALF_WIDTH[attempt.pathWidth];
  return (
    <svg className="attempt-figure" viewBox={`${minX} ${-top} ${width} ${top - bottom}`} role="img" aria-label={label}>
      <line x1={minX} x2={minX + width} y1={-2} y2={-2} className="rule rule-faint" />
      <line x1={minX} x2={minX + width} y1={-1} y2={-1} className="rule rule-dashed" />
      <line x1={minX} x2={minX + width} y1={0} y2={0} className="rule" />
      <line x1={minX} x2={minX + width} y1={1} y2={1} className="rule rule-faint" />
      {strokes.map((s, i) => (
        <polyline key={`band-${i}`} points={s.points.map((p) => `${p.x},${-p.y}`).join(' ')} className="attempt-band" strokeWidth={band} />
      ))}
      {strokes.map((s, i) => (
        <polyline key={`model-${i}`} points={s.points.map((p) => `${p.x},${-p.y}`).join(' ')} className="attempt-model" />
      ))}
      {drawn.map((line, i) => {
        const pts = linePoints(line, until);
        if (pts.length === 0) return null;
        const colour = lineColour(i);
        const className = line.counted ? 'attempt-line' : 'attempt-line attempt-line-missed';
        if (pts.length === 1) return <circle key={i} cx={pts[0]!.x} cy={-pts[0]!.y} r={0.045} fill={colour} data-line={i + 1} />;
        return <polyline key={i} points={pts.map((p) => `${p.x},${-p.y}`).join(' ')} stroke={colour} className={className} data-line={i + 1} />;
      })}
    </svg>
  );
}

/** The colours' key: which touch each colour is, and which of the letter's strokes it was. */
export function LineKey({ attempt }: { attempt: Attempt }) {
  return (
    <ol className="line-key">
      {attempt.lines.map((l, i) => (
        <li key={i}>
          <span className="swatch" style={{ background: lineColour(i) }} aria-hidden="true" />
          {l.counted ? `Stroke ${l.stroke + 1}` : `Missed the start of stroke ${l.stroke + 1}`}
        </li>
      ))}
    </ol>
  );
}

/**
 * The attempt played back as it was drawn, each touch in its own colour.
 * Pauses between touches longer than a second are shortened (see replayLines).
 */
export function Replay({ attempt, label }: { attempt: Attempt; label: string }) {
  const lines = useMemo(() => replayLines(attempt), [attempt]);
  const length = replayLength(lines);
  const [play, setPlay] = useState(1);
  const [until, setUntil] = useState(0);
  const playing = until < length;

  useEffect(() => {
    const start = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const t = now - start;
      setUntil(Math.min(t, length));
      if (t < length) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [play, length]);

  return (
    <div className="replay" data-testid="replay" data-state={playing ? 'playing' : 'ended'}>
      <AttemptFigure attempt={attempt} lines={lines} until={until} label={label} />
      <div className="replay-side">
        <LineKey attempt={attempt} />
        <button type="button" onClick={() => setPlay((n) => n + 1)} disabled={playing}>
          Play again
        </button>
      </div>
    </div>
  );
}
