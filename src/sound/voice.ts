import type { Traceable } from '../letters/victorian.ts';
import type { Settings } from '../settings.ts';
import { loadClip, type StoredClip } from '../storage/clips.ts';
import { hush, speak, spokenName } from '../ui/speech.ts';
import { announce, audioContext, playClip, stopClip } from './audio.ts';
import { chooseClip, clipKey, type ClipKind } from './clips.ts';

const decoded = new Map<string, AudioBuffer>();

/** Drops a decoded clip after the OT records it again or deletes it. */
export function forgetClip(kind: ClipKind, char: string): void {
  decoded.delete(clipKey(kind, char));
}

/**
 * Plays a kept recording, with a promise of its end; null where it cannot
 * play, so the caller can fall back to the device's voice.
 */
export async function playRecording(kind: ClipKind, char: string, stored: StoredClip): Promise<{ ended: Promise<void> } | null> {
  const c = audioContext();
  if (!c || c.state !== 'running') return null;
  const key = clipKey(kind, char);
  let buffer = decoded.get(key);
  if (!buffer) {
    try {
      // decodeAudioData takes ownership of the bytes it is given, so it gets a copy.
      buffer = await c.decodeAudioData(stored.bytes.slice(0));
    } catch {
      return null;
    }
    decoded.set(key, buffer);
  }
  hush();
  const ended = playClip(buffer);
  announce({ kind: 'recording', key, seconds: Math.round(buffer.duration * 100) / 100 });
  return { ended };
}

let latest = 0;

/**
 * Says a character as it opens or its name button is pressed: the OT's
 * recording when there is one for what Say asks, else the device's voice
 * saying its name (see chooseClip). `then` is said after it by the device's
 * voice, as Letter Show says "a is for apple": the recording of a, then "is
 * for apple". Resolves once all of it has been said, or at once when a newer
 * call takes over.
 */
export async function sayCharacter(c: Traceable, settings: Pick<Settings, 'spoken'>, then?: string): Promise<void> {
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
  if (pick !== 'device') {
    const playing = await playRecording(pick, c.char, pick === 'name' ? name! : sound!);
    if (playing) {
      await playing.ended;
      if (then && call === latest) await speak(then);
      return;
    }
  }
  if (call !== latest) return;
  hush();
  // The letter is its own utterance, as its recording is: voices read the a
  // of "a is for apple" as the word "uh", and a lone letter as its name.
  const letter = speak(spokenName(c));
  if (!then) return letter;
  await Promise.all([letter, speak(then)]);
}

/** Cuts off the name or sound being said, including one still being looked up. */
export function hushCharacter(): void {
  latest++;
  stopClip();
  hush();
}
