import type { OffPathRule, PathWidth } from './engine/tracer.ts';
import type { Hand, LetterForm } from './letters/victorian.ts';

export type TrailKind = 'pictures' | 'pencil';
/** How much of the tracing area the letter fills. */
export type LetterSize = 'big' | 'medium' | 'small';
export type DemoSpeed = 'slow' | 'normal' | 'fast';
/** Normal tracing, or "5 stars": five tracings in a row, each harder (see play/fiveStars.ts). */
export type PlayMode = 'normal' | 'five-stars';

export interface Settings {
  pathWidth: PathWidth;
  offPath: OffPathRule;
  trail: TrailKind;
  form: LetterForm;
  hand: Hand;
  size: LetterSize;
  /** Corners and the end dot accept a looser line. */
  easyKeys: boolean;
  /** The trail is laid on the model's centre line; off, it follows the finger. */
  drawOnModel: boolean;
  /** The path and dotted model are shown; off, only the start dot is. */
  showModel: boolean;
  demoSpeed: DemoSpeed;
  /** The device's voice says each character's name when it opens. */
  sayNames: boolean;
  mode: PlayMode;
  /** The settings panel asks for the OT PIN before it opens. */
  locked: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  pathWidth: 'wide',
  offPath: 'stay',
  trail: 'pictures',
  form: 'unjoined',
  hand: 'right',
  size: 'big',
  easyKeys: false,
  drawOnModel: true,
  showModel: true,
  demoSpeed: 'normal',
  sayNames: true,
  mode: 'normal',
  locked: false,
};

const KEY = 'settings';

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<Settings>) } : DEFAULT_SETTINGS;
  } catch {
    // Private browsing can refuse storage; the defaults still work.
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(s: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // As above: settings then last only until the app closes.
  }
}
