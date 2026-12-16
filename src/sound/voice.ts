import type { Traceable } from '../letters/victorian.ts';
import type { Settings } from '../settings.ts';
import { loadClip, type StoredClip } from '../storage/clips.ts';
import { say, spokenName } from '../ui/speech.ts';
import { announce, audioContext, playClip, stopClip } from './audio.ts';
import { chooseClip, clipKey, type ClipKind } from './clips.ts';

const decoded = new Map<string, AudioBuffer>();

/** Drops a decoded clip after the OT records it again or deletes it. */
export function forgetClip(kind: ClipKind, char: string): void {
  decoded.delete(clipKey(kind, char));
}

/** Plays a kept recording; false where it cannot play, so the caller can fall back to the device's voice. */
export async function playRecording(kind: ClipKind, char: string, stored: StoredClip): Promise<boolean> {
  const c = audioContext();
  if (!c || c.state !== 'running') return false;
  const key = clipKey(kind, char);
  let buffer = decoded.get(key);
  if (!buffer) {
    try {
      // decodeAudioData takes ownership of the bytes it is given, so it gets a copy.
      buffer = await c.decodeAudioData(stored.bytes.slice(0));
    } catch {
      return false;
    }
    decoded.set(key, buffer);
  }
  if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
  playClip(buffer);
  announce({ kind: 'recording', key, seconds: Math.round(buffer.duration * 100) / 100 });
  return true;
}

let latest = 0;

/**
 * Says a character as it opens or its name button is pressed: the OT's
 * recording when there is one for what Say asks, else the device's voice
 * saying its name (see chooseClip).
 */
export async function sayCharacter(c: Traceable, settings: Pick<Settings, 'spoken'>): Promise<void> {
  const call = ++latest;
  stopClip();
  const [name, sound] = await Promise.all(
    (['name', 'sound'] as const).map((k) => loadClip(k, c.char).catch(() => undefined)),
  );
  // A newer call (the next letter, or another press) has taken over.
  if (call !== latest) return;
  const recorded = new Set<ClipKind>();
  if (name) recorded.add('name');
  if (sound) recorded.add('sound');
  const pick = chooseClip(settings.spoken, recorded);
  if (pick !== 'device' && (await playRecording(pick, c.char, pick === 'name' ? name! : sound!))) return;
  if (call === latest) say(spokenName(c));
}
