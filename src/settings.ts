import type { OffPathRule, PathWidth } from './engine/tracer.ts';
import type { Hand, LetterForm } from './letters/victorian.ts';

export type TrailKind = 'pictures' | 'pencil';

export interface Settings {
  pathWidth: PathWidth;
  offPath: OffPathRule;
  trail: TrailKind;
  form: LetterForm;
  hand: Hand;
}

export const DEFAULT_SETTINGS: Settings = {
  pathWidth: 'wide',
  offPath: 'stay',
  trail: 'pictures',
  form: 'unjoined',
  hand: 'right',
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
