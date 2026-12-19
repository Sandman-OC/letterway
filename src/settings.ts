import type { OffPathRule, PathWidth } from './engine/tracer.ts';
import type { PenThickness, PictureSpacing } from './engine/trail.ts';
import type { StickerSet } from './art/stickers.ts';
import type { Hand, LetterForm } from './letters/victorian.ts';
import type { HandTone } from './ui/demoHand.ts';
import type { FillStrength, WritingLines } from './ui/writingLines.ts';

/**
 * What the child's hand leaves behind: pictures or stickers along the path, a
 * pencil line, or a pen line that draws exactly where the hand went.
 */
export type TrailKind = 'pictures' | 'stickers' | 'pencil' | 'pen';
/** What the voice says as a character opens: its name, or its name then its sound (from the OT's recordings). 'sound' keeps its saved value. */
export type Spoken = 'name' | 'sound';
/** How much of the tracing area the letter fills. */
export type LetterSize = 'big' | 'medium' | 'small';
export type DemoSpeed = 'slow' | 'normal' | 'fast';
/** Each character's stroke tip (letters/tips.ts): said with the demo and shown in a strip, shown only, or neither. */
export type StrokeTips = 'say' | 'show' | 'off';
/** How thick the dotted guide line down the middle of the path is drawn. */
export type GuideLine = 'thin' | 'medium' | 'thick' | 'extra-thick';
/**
 * Free drawing: the child draws the letter anywhere, with no path rule, and
 * the app judges the drawing (engine/recognise.ts). Off, only at stars 4 and 5
 * of 5 stars mode, or on every tracing. Road Trip always keeps its road.
 */
export type FreeDrawing = 'off' | 'stars-4-5' | 'always';
/** Normal tracing, or "5 stars": five tracings in a row, each harder (see play/fiveStars.ts). */
export type PlayMode = 'normal' | 'five-stars';
/** How long a reward game lasts, in seconds; null plays until the child taps All done. */
export type GameTime = 15 | 30 | 60 | 120 | null;
export const GAME_TIMES: readonly GameTime[] = [15, 30, 60, 120, null];
/** How many tracings make a writing-game round; null has no end, and the child leaves with Back. */
export type RoundLength = 3 | 5 | 10 | null;
export const ROUND_LENGTHS: readonly RoundLength[] = [3, 5, 10, null];

export interface Settings {
  pathWidth: PathWidth;
  offPath: OffPathRule;
  trail: TrailKind;
  /** The sticker set the trail uses when the trail is stickers. */
  stickers: StickerSet;
  /** How far apart pictures and stickers are stamped along the trail. */
  pictureSpacing: PictureSpacing;
  penThickness: PenThickness;
  form: LetterForm;
  hand: Hand;
  size: LetterSize;
  /** The lines the letter sits on: dotted thirds, or the plain lines. */
  writingLines: WritingLines;
  /** How strongly the trace view fills the dotted thirds. */
  fillStrength: FillStrength;
  /** Corners and the end dot accept a looser line. */
  easyKeys: boolean;
  /** The trail is laid on the model's centre line; off, it follows the finger. The pen line always follows it. */
  drawOnModel: boolean;
  /** The path and dotted model are shown; off, only the start dot is. */
  showModel: boolean;
  /**
   * The light blue band around the dotted guide line is drawn. Off, only the
   * guide line shows; the band still decides when the finger has left the path.
   */
  showBand: boolean;
  guideLine: GuideLine;
  /** Dotted thirds take their colours and fills; off, the same lines are drawn in one grey on plain paper. */
  thirdsColour: boolean;
  demoSpeed: DemoSpeed;
  handTone: HandTone;
  /** The device's voice says each character's name when it opens. */
  sayNames: boolean;
  spoken: Spoken;
  strokeTips: StrokeTips;
  /** Short sounds for starting, finishing a stroke and finishing a character. */
  effects: boolean;
  /** A low sound when the finger leaves the path. */
  offPathSound: boolean;
  mode: PlayMode;
  freeDrawing: FreeDrawing;
  /** The settings panel asks for the OT PIN before it opens. */
  locked: boolean;
  /** A reward game plays after each finished tracing. Set in the OT area only. */
  games: boolean;
  gameTime: GameTime;
  /** The Games tile and its writing games (Letter Show) are on the home screen. Set in the OT area only. */
  writingGames: boolean;
  roundLength: RoundLength;
}

export const DEFAULT_SETTINGS: Settings = {
  pathWidth: 'wide',
  offPath: 'stay',
  trail: 'pictures',
  stickers: 'stars',
  pictureSpacing: 'normal',
  penThickness: 'medium',
  form: 'unjoined',
  hand: 'right',
  size: 'big',
  writingLines: 'dotted-thirds',
  fillStrength: 'dark',
  easyKeys: false,
  drawOnModel: true,
  showModel: true,
  showBand: true,
  guideLine: 'thin',
  thirdsColour: true,
  demoSpeed: 'normal',
  handTone: 'light',
  sayNames: true,
  spoken: 'name',
  strokeTips: 'say',
  effects: true,
  offPathSound: true,
  mode: 'normal',
  freeDrawing: 'off',
  locked: false,
  games: true,
  gameTime: 30,
  writingGames: true,
  roundLength: 5,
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
