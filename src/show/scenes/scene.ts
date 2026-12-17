import type { SceneSound } from '../sounds.ts';

/**
 * One letter's scene, drawn in SVG in a 1000 by 330 box. Scenes are driven
 * from one animation loop (SceneView) outside React's render cycle.
 */
export interface Scene {
  /** Queues one action; `final` plays the round's finale instead. Never waits on anything. */
  act(final: boolean): void;
  /** Clears queued actions and puts the scene back as it began, for a new round. */
  reset(): void;
  /** Draws the scene at `now` (ms, performance.now), `dt` seconds after the last frame. */
  frame(now: number, dt: number): void;
  /** True when no action is playing or queued. */
  idle(now: number): boolean;
}

export interface SceneContext {
  /** Plays a scene sound, when the child's Sound effects setting allows. */
  sound(s: SceneSound): void;
  /** Called as each action starts playing, with whether it is the finale. */
  started(final: boolean): void;
  /** The picture the child sees for the letter (an object URL), or null for none. */
  picture: string | null;
}

export type SceneFactory = (root: SVGGElement, ctx: SceneContext) => Scene;

const SVG = 'http://www.w3.org/2000/svg';

/** A new SVG element with `attrs`, appended to `parent` when given. */
export function el(tag: string, attrs: Record<string, string | number>, parent?: Element): SVGElement {
  const n = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  parent?.appendChild(n);
  return n;
}

export function q<T extends Element = SVGElement>(root: Element, selector: string): T {
  return root.querySelector<T>(selector)!;
}

/** Ease out: fast, then settling. */
export function easeOut(t: number): number {
  const k = Math.max(0, Math.min(1, t));
  return 1 - (1 - k) ** 3;
}

/** Ease in: slow, then fast. */
export function easeIn(t: number): number {
  const k = Math.max(0, Math.min(1, t));
  return k * k;
}

/** A heart's outline, centred on (x, y), `r` across. */
export function heartPath(x: number, y: number, r: number): string {
  return `M${x} ${y + r * 0.9} C${x - r * 1.6} ${y - r * 0.2} ${x - r * 0.7} ${y - r * 1.4} ${x} ${y - r * 0.45} C${x + r * 0.7} ${y - r * 1.4} ${x + r * 1.6} ${y - r * 0.2} ${x} ${y + r * 0.9}Z`;
}

/** A five-pointed star's outline, centred on (x, y). */
export function starPath(x: number, y: number, r: number): string {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 ? r * 0.4 : r;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    d += `${i ? 'L' : 'M'}${(x + Math.cos(a) * rr).toFixed(1)} ${(y + Math.sin(a) * rr).toFixed(1)}`;
  }
  return `${d}Z`;
}

/** A short-lived particle: crumbs, hearts and sparkles. */
export interface Particle {
  n: SVGElement;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Downward pull, in units per second squared. */
  g: number;
  life: number;
  age: number;
  spin?: number;
}

/** Moves and fades particles; returns those still alive, removing the rest. */
export function stepParticles(list: Particle[], dt: number): Particle[] {
  return list.filter((p) => {
    p.age += dt;
    if (p.age > p.life) {
      p.n.remove();
      return false;
    }
    p.vy += p.g * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.n.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})${p.spin ? ` rotate(${(p.age * p.spin).toFixed(0)})` : ''}`);
    p.n.setAttribute('opacity', (1 - p.age / p.life).toFixed(2));
    return true;
  });
}

export const FONT = "system-ui,-apple-system,'Segoe UI',sans-serif";
