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

/**
 * What plays as a character opens. With Say set to its sound, the OT's
 * recording of the sound; the device's voice cannot make letter sounds, so
 * without that recording it falls back to the name. A name plays the OT's
 * recording where there is one, else the device's voice.
 */
export function chooseClip(spoken: Spoken, recorded: ReadonlySet<ClipKind>): 'name' | 'sound' | 'device' {
  if (spoken === 'sound' && recorded.has('sound')) return 'sound';
  return recorded.has('name') ? 'name' : 'device';
}
