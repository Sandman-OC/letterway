import type { GameTime } from '../settings.ts';

/** The four reward games (PLAN.md, piece 7). Each uses the child's own pictures. */
export type GameId = 'bubbles' | 'tumble' | 'parade' | 'home-again';

export interface GameInfo {
  id: GameId;
  title: string;
  /** What to do, said in a few words on the game's bar. */
  hint: string;
}

export const GAMES: readonly GameInfo[] = [
  { id: 'bubbles', title: 'Bubbles', hint: 'Pop the bubbles' },
  { id: 'tumble', title: 'Tumble', hint: 'Tilt or push the pictures' },
  { id: 'parade', title: 'Parade', hint: 'Lead the parade with your finger' },
  { id: 'home-again', title: 'Home again', hint: 'Push the pictures and watch them spring home' },
];

/** The game after `last`, in turn, so a child sees all four before any comes back. */
export function gameAfter(last: GameId | null): GameInfo {
  const at = GAMES.findIndex((g) => g.id === last);
  return GAMES[(at + 1) % GAMES.length]!;
}

const KEY = 'last-game';

/** The next game on this device, remembered so the turn carries on after the app closes. */
export function takeNextGame(): GameInfo {
  let last: GameId | null = null;
  try {
    last = localStorage.getItem(KEY) as GameId | null;
  } catch {
    // Private browsing can refuse storage; the turn then starts at the first game.
  }
  const next = gameAfter(last);
  try {
    localStorage.setItem(KEY, next.id);
  } catch {
    // As above.
  }
  return next;
}

export function gameTimeLabel(t: GameTime): string {
  if (t === null) return 'No limit';
  return t < 60 ? `${t} seconds` : t === 60 ? '1 minute' : `${t / 60} minutes`;
}
