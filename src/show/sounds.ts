// Letter Show's scene sounds, made with Web Audio like the tracing effects: no sound files ship.
import { announce, audioContext } from '../sound/audio.ts';

export type SceneSound = 'whoosh' | 'crunch' | 'neigh' | 'click' | 'buzz' | 'tada' | 'catch' | BToMSound | NToZSound;

/** The sounds of the scenes for b to m. */
type BToMSound = 'boing' | 'woof' | 'ting' | 'blow' | 'drum' | 'drumroll' | 'cymbal' | 'crack' | 'ribbit' | 'kick' | 'cheer' | 'chopper' | 'ork' | 'wobble' | 'roar' | 'hoot';

/** The sounds of the scenes for n to z. */
type NToZSound =
  | 'tweet'
  | 'peep'
  | 'bloop'
  | 'ink'
  | 'splash'
  | 'sparkle'
  | 'firework'
  | 'blast'
  | 'hiss'
  | 'toot'
  | 'rain'
  | 'pop'
  | 'rumble'
  | 'spout'
  | 'zip'
  | 'clop';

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

/** A tone sliding from `from` to `to` hertz over `length` seconds. */
function glide(c: AudioContext, from: number, to: number, length: number, type: OscillatorType, volume: number, delay = 0): void {
  const t = c.currentTime + delay;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + length);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(gain).connect(c.destination);
  osc.start(t);
  osc.stop(t + length + 0.02);
}

/** A sawtooth through a low-pass filter, its pitch following `pitch` (seconds from its start, hertz). */
function voice(c: AudioContext, pitch: [number, number][], length: number, volume: number, cutoff: number, delay = 0): void {
  const t = c.currentTime + delay;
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

/** A tone with a fast vibrato, `rate` times a second and `depth` hertz wide: a wobble. */
function wobbly(c: AudioContext, freq: number, rate: number, depth: number, length: number, volume: number): void {
  const t = c.currentTime;
  const osc = c.createOscillator();
  const lfo = c.createOscillator();
  const lfoGain = c.createGain();
  const gain = c.createGain();
  osc.frequency.value = freq;
  lfo.frequency.value = rate;
  lfoGain.gain.value = depth;
  lfo.connect(lfoGain).connect(osc.frequency);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(gain).connect(c.destination);
  for (const o of [osc, lfo]) {
    o.start(t);
    o.stop(t + length + 0.02);
  }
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
  tweet: (c) => {
    glide(c, 2400, 3400, 0.08, 'sine', 0.08);
    glide(c, 2600, 3800, 0.08, 'sine', 0.08, 0.12);
  },
  peep: (c) => [0, 0.14, 0.28].forEach((at, i) => glide(c, 1800 + i * 300, 2600 + i * 300, 0.07, 'sine', 0.07, at)),
  bloop: (c) => glide(c, 300, 900, 0.18, 'sine', 0.14),
  ink: (c) => noise(c, 0.6, 300, 0.8, 0.3, 0, 120),
  splash: (c) => {
    noise(c, 0.35, 1200, 0.7, 0.35);
    noise(c, 0.2, 2500, 1, 0.15, 0.12);
  },
  sparkle: (c) => [1568, 2093, 2637, 3136].forEach((f, i) => tone(c, f, 0.25, 'sine', 0.05, i * 0.06)),
  firework: (c) => {
    glide(c, 400, 1600, 0.35, 'triangle', 0.04);
    noise(c, 0.5, 600, 0.6, 0.4, 0.35, 200);
  },
  blast: (c) => {
    noise(c, 1.4, 120, 0.6, 0.5, 0, 900);
    glide(c, 70, 220, 1.2, 'sawtooth', 0.04);
  },
  hiss: (c) => noise(c, 0.7, 6000, 1.5, 0.12),
  // A train whistle: two notes together, twice.
  toot: (c) =>
    [0, 0.32].forEach((at) => {
      tone(c, 523, 0.26, 'square', 0.035, at);
      tone(c, 659, 0.26, 'square', 0.035, at);
    }),
  rain: (c) => {
    noise(c, 1.6, 5000, 0.5, 0.06);
    for (let i = 0; i < 10; i++) noise(c, 0.02, 3000 + Math.random() * 2000, 2, 0.2, Math.random() * 1.5);
  },
  pop: (c) => glide(c, 500, 1200, 0.08, 'sine', 0.18),
  rumble: (c) => {
    noise(c, 1, 90, 1.5, 0.6);
    glide(c, 55, 40, 1, 'triangle', 0.12);
  },
  spout: (c) => noise(c, 0.7, 800, 0.8, 0.3, 0, 3000),
  // A yo-yo's string: falling as it spins down, rising as it climbs.
  zip: (c) => {
    glide(c, 900, 300, 0.4, 'triangle', 0.06);
    glide(c, 300, 900, 0.4, 'triangle', 0.06, 0.45);
  },
  clop: (c) => {
    noise(c, 0.05, 900, 3, 0.5);
    noise(c, 0.05, 700, 3, 0.45, 0.16);
  },
  boing: (c) => {
    glide(c, 160, 520, 0.18, 'sine', 0.25);
    glide(c, 520, 300, 0.2, 'sine', 0.12, 0.17);
  },
  woof: (c) => voice(c, [[0, 300], [0.05, 420], [0.16, 210]], 0.2, 0.16, 1100),
  ting: (c) => {
    tone(c, 1568, 0.6, 'sine', 0.14);
    tone(c, 2350, 0.35, 'sine', 0.05);
  },
  blow: (c) => noise(c, 0.9, 500, 0.6, 0.35, 0, 300),
  drum: (c) => {
    glide(c, 150, 48, 0.4, 'sine', 0.6);
    noise(c, 0.04, 900, 0.8, 0.3);
  },
  // A snare roll: sixteen quick taps, getting louder.
  drumroll: (c) => {
    for (let i = 0; i < 16; i++) noise(c, 0.06, 1800, 0.7, 0.12 + i * 0.015, i * 0.07);
  },
  cymbal: (c) => {
    noise(c, 1.4, 6500, 0.5, 0.25);
    noise(c, 0.9, 9000, 0.8, 0.15);
  },
  crack: (c) => {
    noise(c, 0.03, 2600, 1.2, 0.6);
    noise(c, 0.04, 2100, 1.2, 0.45, 0.06);
  },
  // Two low croaks.
  ribbit: (c) => {
    voice(c, [[0, 140], [0.1, 170]], 0.13, 0.16, 700);
    voice(c, [[0, 150], [0.12, 190]], 0.16, 0.16, 700, 0.17);
  },
  kick: (c) => {
    glide(c, 130, 60, 0.14, 'sine', 0.5);
    noise(c, 0.03, 1500, 1, 0.3);
  },
  // A crowd: a wide band of noise, with voices calling out over it.
  cheer: (c) => {
    noise(c, 1.8, 1300, 0.35, 0.22);
    for (let i = 0; i < 6; i++) {
      const f = 330 + Math.random() * 260;
      voice(c, [[0, f], [0.25, f * 1.35], [0.6, f * 1.1]], 0.65, 0.025, 1600, Math.random() * 0.8);
    }
  },
  // Rotor blades: low thumps, a little over 13 a second.
  chopper: (c) => {
    for (let i = 0; i < 26; i++) noise(c, 0.05, 260, 1, 0.12 + 0.18 * Math.sin((i / 25) * Math.PI), i * 0.075);
  },
  ork: (c) => {
    voice(c, [[0, 520], [0.1, 360]], 0.14, 0.1, 1400);
    voice(c, [[0, 560], [0.1, 380]], 0.14, 0.1, 1400, 0.2);
  },
  wobble: (c) => wobbly(c, 330, 11, 60, 0.9, 0.12),
  roar: (c) => {
    noise(c, 1.1, 320, 0.8, 0.5, 0, 140);
    voice(c, [[0, 120], [0.3, 140], [1, 80]], 1.1, 0.14, 700);
  },
  // Ooh ooh, ah ah.
  hoot: (c) => {
    glide(c, 480, 820, 0.14, 'triangle', 0.16);
    glide(c, 480, 860, 0.14, 'triangle', 0.16, 0.18);
    glide(c, 900, 600, 0.16, 'triangle', 0.16, 0.38);
    glide(c, 900, 600, 0.16, 'triangle', 0.16, 0.58);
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
