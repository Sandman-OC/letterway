import type { Point, Segment, StrokeDef } from '../engine/geometry.ts';

/**
 * Victorian Modern Cursive slopes to the right. Measured on the guide's charts
 * (and on the a, b and t strokes measured from them), downstrokes lean about
 * 9 degrees: x moves 0.16 body units right for each body unit up.
 */
export const SLOPE = 0.16;

/**
 * A stroke written as an upright path in body units, y up, using SVG's
 * absolute commands: `M x y` once, then `L x y`, `Q cx cy x y` or
 * `C c1x c1y c2x c2y x y`. The slope is sheared in here, so the engine
 * receives sloped coordinates as it does for the measured letters.
 */
export function stroke(path: string, keys?: number[]): StrokeDef {
  return parsePath(path, SLOPE, keys);
}

/** As `stroke`, with no slope: pre-writing shapes stand upright. */
export function upright(path: string, keys?: number[]): StrokeDef {
  return parsePath(path, 0, keys);
}

function parsePath(path: string, slope: number, keys?: number[]): StrokeDef {
  const tokens = path.trim().split(/[\s,]+/);
  let i = 0;
  const num = () => {
    const v = Number(tokens[i++]);
    if (!Number.isFinite(v)) throw new Error(`bad number in path "${path}"`);
    return v;
  };
  const pt = (): Point => {
    const x = num();
    const y = num();
    return { x: x + slope * y, y };
  };
  if (tokens[i++] !== 'M') throw new Error(`path must start with M: "${path}"`);
  const start = pt();
  const segments: Segment[] = [];
  while (i < tokens.length) {
    const cmd = tokens[i++];
    if (cmd === 'L') segments.push({ kind: 'line', to: pt() });
    else if (cmd === 'Q') segments.push({ kind: 'quad', c: pt(), to: pt() });
    else if (cmd === 'C') segments.push({ kind: 'cubic', c1: pt(), c2: pt(), to: pt() });
    else throw new Error(`unknown command ${cmd} in path "${path}"`);
  }
  if (segments.length === 0) throw new Error(`path has no segments: "${path}"`);
  return keys ? { start, segments, keys } : { start, segments };
}

/**
 * The dot on i and j: a stroke so short that touching its start dot finishes
 * it (see Tracer.down).
 */
export function dot(x: number, y: number): StrokeDef {
  return stroke(`M ${x} ${y} L ${x - 0.002} ${y - 0.015}`);
}
