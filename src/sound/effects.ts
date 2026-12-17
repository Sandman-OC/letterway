// Original sound effects, made with Web Audio oscillators: no sound files ship.
import type { TraceEvent } from '../engine/tracer.ts';
import type { Settings } from '../settings.ts';
import { announce, audioContext } from './audio.ts';

export type Effect = 'start' | 'stroke' | 'finish' | 'off-path' | 'honk' | 'bump';

/**
 * The effect a tracing event plays under `settings`, or null for none.
 * Progress, a missed start and a resumed stroke play nothing, so a child
 * dragging along the path hears only its milestones.
 */
export function effectFor(event: TraceEvent, settings: Pick<Settings, 'effects' | 'offPathSound'>): Effect | null {
  if (event.type === 'off-path') return settings.offPathSound ? 'off-path' : null;
  if (!settings.effects) return null;
  switch (event.type) {
    case 'started':
      // The start sound marks the pen going down; a joined stroke carries on without lifting.
      return event.joined ? null : 'start';
    case 'stroke-done':
      return 'stroke';
    case 'letter-done':
      return 'finish';
    default:
      return null;
  }
}

/**
 * Road Trip's effects: the same milestones and switches as `effectFor`, with
 * a honk for each finished stroke and a bump for leaving the road.
 */
export function roadEffectFor(event: TraceEvent, settings: Pick<Settings, 'effects' | 'offPathSound'>): Effect | null {
  const effect = effectFor(event, settings);
  if (effect === 'stroke') return 'honk';
  if (effect === 'off-path') return 'bump';
  return effect;
}

interface Note {
  /** Start, in seconds from now. */
  at: number;
  freq: number;
  /** Where the pitch slides to by the note's end; the same as freq for a steady note. */
  to?: number;
  length: number;
  type: OscillatorType;
  volume: number;
}

// C major notes, in hertz.
const C5 = 523.25;
const E5 = 659.25;
const G5 = 783.99;
const C6 = 1046.5;
const E6 = 1318.51;

const EFFECTS: Record<Effect, Note[]> = {
  // A soft rising pop as the pen lands on the start dot.
  start: [{ at: 0, freq: 520, to: 780, length: 0.09, type: 'sine', volume: 0.25 }],
  // Two bright notes for each stroke reaching its end dot.
  stroke: [
    { at: 0, freq: G5, length: 0.12, type: 'triangle', volume: 0.3 },
    { at: 0.09, freq: C6, length: 0.2, type: 'triangle', volume: 0.3 },
  ],
  // A rising arpeggio and a sparkle for a finished character.
  finish: [
    { at: 0, freq: C5, length: 0.14, type: 'triangle', volume: 0.3 },
    { at: 0.1, freq: E5, length: 0.14, type: 'triangle', volume: 0.3 },
    { at: 0.2, freq: G5, length: 0.14, type: 'triangle', volume: 0.3 },
    { at: 0.3, freq: C6, length: 0.4, type: 'triangle', volume: 0.32 },
    { at: 0.42, freq: E6, length: 0.3, type: 'sine', volume: 0.12 },
  ],
  // A gentle falling "boop": a hint, not a telling-off.
  'off-path': [{ at: 0, freq: 300, to: 170, length: 0.22, type: 'sine', volume: 0.3 }],
  // A friendly two-tone "beep beep", two notes a third apart sounding together.
  honk: [
    { at: 0, freq: 392, length: 0.13, type: 'square', volume: 0.1 },
    { at: 0, freq: 494, length: 0.13, type: 'square', volume: 0.1 },
    { at: 0.18, freq: 392, length: 0.2, type: 'square', volume: 0.1 },
    { at: 0.18, freq: 494, length: 0.2, type: 'square', volume: 0.1 },
  ],
  // A soft low thud as the car bumps off the road.
  bump: [
    { at: 0, freq: 150, to: 60, length: 0.18, type: 'sine', volume: 0.45 },
    { at: 0.05, freq: 110, to: 55, length: 0.14, type: 'triangle', volume: 0.2 },
  ],
};

/** Plays `effect`; silent where the browser has no Web Audio. */
export function playEffect(effect: Effect): void {
  const c = audioContext();
  if (!c || c.state !== 'running') return;
  const now = c.currentTime;
  for (const n of EFFECTS[effect]) {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = n.type;
    const t0 = now + n.at;
    osc.frequency.setValueAtTime(n.freq, t0);
    if (n.to) osc.frequency.exponentialRampToValueAtTime(n.to, t0 + n.length);
    // A quick attack and an exponential fade avoid clicks at either end.
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(n.volume, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + n.length);
    osc.connect(gain).connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + n.length + 0.02);
  }
  announce({ kind: 'effect', effect });
}
