import type { OffPathRule, PathWidth } from './engine/tracer.ts';
import type { StickerSet } from './art/stickers.ts';
import type { Hand, LetterForm } from './letters/victorian.ts';
import type { HandTone } from './ui/demoHand.ts';

export type TrailKind = 'pictures' | 'stickers' | 'pencil';
/** What the voice says as a character opens: its name, or its sound (from the OT's recordings). */
export type Spoken = 'name' | 'sound';
/** How much of the tracing area the letter fills. */
export type LetterSize = 'big' | 'medium' | 'small';
export type DemoSpeed = 'slow' | 'normal' | 'fast';
/** Normal tracing, or "5 stars": five tracings in a row, each harder (see play/fiveStars.ts). */
export type PlayMode = 'normal' | 'five-stars';

export interface Settings {
  pathWidth: PathWidth;
  offPath: OffPathRule;
  trail: TrailKind;
  /** The sticker set the trail uses when the trail is stickers. */
  stickers: StickerSet;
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
  handTone: HandTone;
  /** The device's voice says each character's name when it opens. */
  sayNames: boolean;
  spoken: Spoken;
  /** Short sounds for starting, finishing a stroke and finishing a character. */
  effects: boolean;
  /** A low sound when the finger leaves the path. */
  offPathSound: boolean;
  mode: PlayMode;
  /** The settings panel asks for the OT PIN before it opens. */
  locked: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  pathWidth: 'wide',
  offPath: 'stay',
  trail: 'pictures',
  stickers: 'stars',
  form: 'unjoined',
  hand: 'right',
  size: 'big',
  easyKeys: false,
  drawOnModel: true,
  showModel: true,
  demoSpeed: 'normal',
  handTone: 'light',
  sayNames: true,
  spoken: 'name',
  effects: true,
  offPathSound: true,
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
