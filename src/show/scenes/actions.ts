import type { Scene, SceneContext } from './scene.ts';

/** The action a scene is playing: `t` ms in, and whether it is the round's finale. */
export interface Playing {
  t: number;
  final: boolean;
  /** How many actions have started this round, this one included. */
  count: number;
  /** True the first time it is asked for `key` in this action, so a sound or a burst starts once. */
  once(key: string): boolean;
}

/**
 * The queue most scenes share: tracings queue actions, which play one after
 * another, each `actionMs` long, or `finaleMs` for the finale.
 */
export function actionQueue(ctx: SceneContext, actionMs: number, finaleMs: number) {
  let queue: boolean[] = [];
  let cur: { t0: number; final: boolean; fired: Set<string> } | null = null;
  let count = 0;
  return {
    act(final: boolean): void {
      queue.push(final);
    },
    reset(): void {
      queue = [];
      cur = null;
      count = 0;
    },
    idle(): boolean {
      return cur === null && queue.length === 0;
    },
    /** The action playing at `now`, starting the next queued one when the last has ended. */
    at(now: number): Playing | null {
      if (cur && now - cur.t0 >= (cur.final ? finaleMs : actionMs)) cur = null;
      if (!cur && queue.length > 0) {
        cur = { t0: now, final: queue.shift()!, fired: new Set() };
        count++;
        ctx.started(cur.final);
      }
      if (!cur) return null;
      const fired = cur.fired;
      return {
        t: now - cur.t0,
        final: cur.final,
        count,
        once: (key) => {
          if (fired.has(key)) return false;
          fired.add(key);
          return true;
        },
      };
    },
  };
}

/** A scene built on `actionQueue`: `draw` is called every frame with the action playing, if any. */
export function queuedScene(
  ctx: SceneContext,
  actionMs: number,
  finaleMs: number,
  draw: (p: Playing | null, now: number, dt: number) => void,
  onReset: () => void,
): Scene {
  const q = actionQueue(ctx, actionMs, finaleMs);
  return {
    act: q.act,
    reset() {
      q.reset();
      onReset();
    },
    idle: q.idle,
    frame(now, dt) {
      draw(q.at(now), now, dt);
    },
  };
}

/** 0 to 1 as `t` goes from `a` to `b`, held at either end. */
export function span(t: number, a: number, b: number): number {
  return Math.max(0, Math.min(1, (t - a) / (b - a)));
}

/** Up and back down: 0 at both ends of `a` to `b`, 1 in the middle. */
export function bump(t: number, a: number, b: number): number {
  const k = span(t, a, b);
  return Math.sin(k * Math.PI);
}

export const RAINBOW = ['#e0443a', '#f08a24', '#f6c343', '#4e9e48', '#3d6fb5', '#7b4fb0'];
