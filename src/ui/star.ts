import type { Point } from '../engine/geometry.ts';

/**
 * The picture a letter has until the OT chooses one: a plain five-pointed star
 * in a colour per letter, drawn in code so no artwork ships that we did not make.
 * Points run clockwise on screen from the top point, in a y-down space.
 */
export function starPoints(cx: number, cy: number, r: number): Point[] {
  return Array.from({ length: 10 }, (_, i) => {
    const radius = i % 2 === 0 ? r * 0.95 : r * 0.42;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    return { x: cx + radius * Math.cos(a), y: cy + radius * Math.sin(a) };
  });
}

/** The star's fill and outline for `char`, as CSS colours. */
export function starColours(char: string): { fill: string; outline: string } {
  const hues: Record<string, number> = { a: 350, b: 205, t: 140 };
  const hue = hues[char] ?? 45;
  return { fill: hslToHex(hue, 85, 58), outline: hslToHex(hue, 70, 32) };
}

/** Hex rather than hsl(), because the PDF writer takes red, green and blue. */
function hslToHex(h: number, s: number, l: number): string {
  const sat = s / 100;
  const lig = l / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = sat * Math.min(lig, 1 - lig);
  const f = (n: number) => lig - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return `#${[f(0), f(8), f(4)].map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('')}`;
}
