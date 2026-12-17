// The parts the b to m scenes share: a queue of actions played one after
// another on a timeline, and short-lived particles.
import { el, FONT, starPath, stepParticles, type Particle, type Scene, type SceneContext } from './scene.ts';

/** The action playing now. */
export interface Beat {
  /** Milliseconds since the action started. */
  t: number;
  /** True when this action is the round's finale. */
  final: boolean;
  /** True the first time it is called with `key` in this action: for sounds and bursts that happen once. */
  once(key: string): boolean;
}

export interface Acts {
  /** Draws the scene; `beat` is the playing action, or null when none is. */
  draw(beat: Beat | null, dt: number): void;
  /** Called as an action ends, before the next one starts. */
  ended?(final: boolean): void;
  /** Puts the scene back as it began. The queue is cleared already. */
  reset?(): void;
}

/**
 * A scene whose actions play one at a time, each `actionMs` long, or
 * `finaleMs` for the finale, which plays the action and then more.
 */
export function beatScene(ctx: SceneContext, timing: { actionMs: number; finaleMs: number }, acts: Acts): Scene {
  let queue: boolean[] = [];
  let playing: { t0: number; final: boolean; fired: Set<string> } | null = null;
  return {
    act(final) {
      queue.push(final);
    },
    reset() {
      queue = [];
      playing = null;
      acts.reset?.();
    },
    idle() {
      return playing === null && queue.length === 0;
    },
    frame(now, dt) {
      if (!playing && queue.length > 0) {
        const final = queue.shift()!;
        playing = { t0: now, final, fired: new Set() };
        ctx.started(final);
      }
      let beat: Beat | null = null;
      if (playing) {
        const p = playing;
        const t = now - p.t0;
        if (t >= (p.final ? timing.finaleMs : timing.actionMs)) {
          playing = null;
          acts.ended?.(p.final);
        } else {
          beat = {
            t,
            final: p.final,
            once: (key) => {
              if (p.fired.has(key)) return false;
              p.fired.add(key);
              return true;
            },
          };
        }
      }
      acts.draw(beat, dt);
    },
  };
}

/** How far `t` is through the stretch from `start`, `length` long: 0 before it, 1 after. */
export function span(t: number, start: number, length: number): number {
  return Math.max(0, Math.min(1, (t - start) / length));
}

/** Particles drawn in `fx`, moved each frame by `step`. */
export class Bits {
  private list: Particle[] = [];
  constructor(private readonly fx: Element) {}

  add(tag: string, attrs: Record<string, string | number>, motion: Omit<Particle, 'n' | 'age'>): void {
    this.list.push({ n: el(tag, attrs, this.fx), age: 0, ...motion });
  }

  /** A shower of coloured stars around (x, y). */
  sparkle(x: number, y: number, count: number, spread = 120): void {
    for (let i = 0; i < count; i++) {
      const fill = SPARKS[i % SPARKS.length]!;
      this.add('path', { d: starPath(0, 0, 6 + Math.random() * 6), fill }, {
        x: x + (Math.random() - 0.5) * spread,
        y: y + (Math.random() - 0.5) * spread * 0.4,
        vx: (Math.random() - 0.5) * 120,
        vy: -60 - Math.random() * 80,
        g: 90,
        life: 1.3,
        spin: 200,
      });
    }
  }

  step(dt: number): void {
    this.list = stepParticles(this.list, dt);
  }

  clear(): void {
    for (const p of this.list) p.n.remove();
    this.list = [];
  }
}

const SPARKS = ['#f6c343', '#f08aa6', '#8ff3ff', '#2fa84f', '#9b7be8'];

/** A word called out in the scene ("Woof!"), hidden until `say` shows it. */
export function callout(parent: Element, x: number, y: number, words: string, fill: string, size = 30): SVGElement {
  const n = el('text', { x, y, 'text-anchor': 'middle', 'font-size': size, 'font-weight': 800, fill, stroke: '#fff', 'stroke-width': 5, 'paint-order': 'stroke', opacity: 0, 'font-family': FONT }, parent);
  n.textContent = words;
  return n;
}

/** Shows a callout `since` ms after it was said: it pops in, holds for `hold` ms, then fades. Negative `since` hides it. */
export function say(n: SVGElement, since: number, hold = 700): void {
  if (since < 0 || since > hold + 300) {
    n.setAttribute('opacity', '0');
    return;
  }
  const x = n.getAttribute('x');
  const y = n.getAttribute('y');
  const s = 0.6 + 0.4 * Math.min(1, since / 140);
  n.setAttribute('opacity', since < hold ? '1' : (1 - (since - hold) / 300).toFixed(2));
  n.setAttribute('transform', `translate(${x} ${y}) scale(${s.toFixed(2)}) translate(${-x!} ${-y!})`);
}

/** A translate, rotate and scale transform, rounded for the attribute. */
export function place(x: number, y: number, deg = 0, sx = 1, sy = sx): string {
  return `translate(${x.toFixed(1)} ${y.toFixed(1)})${deg ? ` rotate(${deg.toFixed(1)})` : ''}${sx !== 1 || sy !== 1 ? ` scale(${sx.toFixed(3)} ${sy.toFixed(3)})` : ''}`;
}

/** The colours of a rainbow, outside in. */
export const RAINBOW = ['#e0443a', '#f08a24', '#f6c343', '#5fae4e', '#3d8fd6', '#7a5cc9'];
