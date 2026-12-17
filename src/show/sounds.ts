// Letter Show's scene sounds, made with Web Audio like the tracing effects: no sound files ship.
import { announce, audioContext } from '../sound/audio.ts';

export type SceneSound = 'whoosh' | 'crunch' | 'neigh' | 'click' | 'buzz' | 'tada' | 'catch';

function running(): AudioContext | null {
  const c = audioContext();
  return c && c.state === 'running' ? c : null;
}

function tone(c: AudioContext, freq: number, length: number, type: OscillatorType, volume: number, delay = 0): void {
  const t = c.currentTime + delay;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  // A quick attack and an exponential fade avoid clicks at either end.
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(gain).connect(c.destination);
  osc.start(t);
  osc.stop(t + length + 0.02);
}

/** A burst of filtered noise: a whoosh when its band sweeps up, a crunch when short. */
function noise(c: AudioContext, length: number, freq: number, q: number, volume: number, delay = 0, sweepTo?: number): void {
  const t = c.currentTime + delay;
  const buffer = c.createBuffer(1, Math.ceil(c.sampleRate * length), c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const source = c.createBufferSource();
  source.buffer = buffer;
  const band = c.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.setValueAtTime(freq, t);
  if (sweepTo) band.frequency.exponentialRampToValueAtTime(sweepTo, t + length);
  band.Q.value = q;
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  source.connect(band).connect(gain).connect(c.destination);
  source.start(t);
  source.stop(t + length + 0.02);
}

/** A sawtooth through a low-pass filter, its pitch following `pitch` (seconds from now, hertz). */
function voice(c: AudioContext, pitch: [number, number][], length: number, volume: number, cutoff: number): void {
  const t = c.currentTime;
  const osc = c.createOscillator();
  const gain = c.createGain();
  const filter = c.createBiquadFilter();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(pitch[0]![1], t);
  for (const [at, hz] of pitch.slice(1)) osc.frequency.linearRampToValueAtTime(hz, t + at);
  filter.type = 'lowpass';
  filter.frequency.value = cutoff;
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.04);
  gain.gain.setValueAtTime(volume, t + length * 0.6);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(filter).connect(gain).connect(c.destination);
  osc.start(t);
  osc.stop(t + length + 0.05);
}

const SOUNDS: Record<SceneSound, (c: AudioContext) => void> = {
  whoosh: (c) => noise(c, 0.32, 700, 1.2, 0.22, 0, 2600),
  crunch: (c) => {
    noise(c, 0.05, 1800, 0.9, 0.7);
    noise(c, 0.05, 1400, 0.9, 0.6, 0.07);
    noise(c, 0.06, 1100, 0.9, 0.5, 0.15);
  },
  // A whinny: a wobbling pitch that falls away.
  neigh: (c) =>
    voice(
      c,
      [[0, 700], ...Array.from({ length: 8 }, (_, i): [number, number] => [0.08 * (i + 1), i % 2 ? 640 - i * 30 : 760 - i * 40])],
      0.75,
      0.06,
      1800,
    ),
  click: (c) => noise(c, 0.03, 3000, 1, 0.4),
  buzz: (c) => voice(c, [[0, 110]], 0.9, 0.07, 900),
  tada: (c) => [523, 659, 784, 1047].forEach((f, i) => tone(c, f, 0.3, 'triangle', 0.1, i * 0.11)),
  catch: (c) => {
    tone(c, 660, 0.1, 'sine', 0.12);
    tone(c, 990, 0.16, 'sine', 0.1, 0.08);
  },
};

/** Plays a scene sound when `on` (the child's Sound effects setting); silent where there is no Web Audio. */
export function playSceneSound(sound: SceneSound, on: boolean): void {
  if (!on) return;
  const c = running();
  if (!c) return;
  SOUNDS[sound](c);
  announce({ kind: 'effect', effect: `scene-${sound}` });
}
