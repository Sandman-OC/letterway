// The OT's own recordings: which ones there are, how they are keyed, and which
// one a character plays. Kept apart from the browser code so it can be tested
// under Node.
import type { Spoken } from '../settings.ts';

/**
 * What a recording says: a character's name ("bee"), its sound (/b/), or its
 * stroke tip, right-handed or (for a character with a left-handed formation)
 * left-handed.
 */
export type ClipKind = 'name' | 'sound' | 'tip' | 'tip-left';

/** The recording of a tip in `slot` (letters/tips.ts). */
export function tipClipKind(slot: 'right' | 'left'): ClipKind {
  return slot === 'left' ? 'tip-left' : 'tip';
}

/** A recording as it is kept and as a backup file carries it. */
export interface ClipRecord {
  kind: ClipKind;
  char: string;
  type: string;
  bytes: Uint8Array;
}

/** The storage key of the OT's recording of `char`'s name or sound. */
export function clipKey(kind: ClipKind, char: string): string {
  return `recording:${kind}:${char}`;
}

/** The kind and character a recording key names, or null for any other key. */
export function readClipKey(key: string): { kind: ClipKind; char: string } | null {
  const m = /^recording:(name|sound|tip|tip-left):(.+)$/.exec(key);
  return m ? { kind: m[1] as ClipKind, char: m[2]! } : null;
}

/** The pause between a letter's name and its sound, in ms: "a" ... "ah". */
export const NAME_SOUND_GAP_MS = 400;

/**
 * What a character is said as: Say's choice (its name, or its name then its
 * sound), or its sound alone, as Sound Detective asks so the name never gives
 * away which card to tap.
 */
export type SayWhat = Spoken | 'sound-alone';

/** One step of saying a character: a kept recording, the device's voice saying its name, or a pause. */
export type SayStep = { play: 'name' | 'sound' } | { play: 'device' } | { pause: number };

/**
 * What plays as a character opens. Its name is the OT's recording where there
 * is one, else the device's voice. With Say set to its name then its sound,
 * the OT's recording of the sound follows a short pause; the device's voice
 * cannot make letter sounds, so without that recording the name is said alone.
 * Sound Detective's sound alone falls back to the name the same way.
 */
export function sayPlan(what: SayWhat, recorded: ReadonlySet<ClipKind>): SayStep[] {
  const name: SayStep = recorded.has('name') ? { play: 'name' } : { play: 'device' };
  if (what === 'sound-alone') return [recorded.has('sound') ? { play: 'sound' } : name];
  if (what === 'sound' && recorded.has('sound')) return [name, { pause: NAME_SOUND_GAP_MS }, { play: 'sound' }];
  return [name];
}
