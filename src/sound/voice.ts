import type { Traceable } from '../letters/victorian.ts';
import { loadClip, type StoredClip } from '../storage/clips.ts';
import { hush, speak, spokenName } from '../ui/speech.ts';
import { announce, audioContext, playClip, stopClip } from './audio.ts';
import { clipKey, sayPlan, type ClipKind, type SayWhat } from './clips.ts';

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
 * Says a character as it opens or its name button is pressed, step by step as
 * sayPlan sets out: its name (the OT's recording, else the device's voice),
 * then with Say set to its name then its sound, a pause and her recording of
 * the sound. `then` is said after it all by the device's voice, as Letter Show
 * says "a, ah, is for apple". Resolves once all of it has been said, or at
 * once when a newer call takes over.
 */
export async function sayCharacter(c: Traceable, settings: { spoken: SayWhat }, then?: string): Promise<void> {
  const call = ++latest;
  stopClip();
  const [name, sound] = await Promise.all(
    (['name', 'sound'] as const).map((k) => loadClip(k, c.char).catch(() => undefined)),
  );
  const recorded = new Set<ClipKind>();
  if (name) recorded.add('name');
  if (sound) recorded.add('sound');
  for (const step of sayPlan(settings.spoken, recorded)) {
    // A newer call (the next letter, or another press) has taken over.
    if (call !== latest) return;
    if ('pause' in step) {
      await new Promise((resolve) => setTimeout(resolve, step.pause));
      continue;
    }
    if (step.play !== 'device') {
      const playing = await playRecording(step.play, c.char, step.play === 'name' ? name! : sound!);
      if (playing) {
        await playing.ended;
        continue;
      }
      // A sound that cannot play is left out; the device's voice cannot make it.
      if (step.play === 'sound' && settings.spoken !== 'sound-alone') continue;
      if (call !== latest) return;
    }
    hush();
    // The letter is its own utterance, as its recording is: voices read the a
    // of "a is for apple" as the word "uh", and a lone letter as its name.
    await speak(spokenName(c));
  }
  if (then && call === latest) await speak(then);
}

/** Cuts off the name or sound being said, including one still being looked up. */
export function hushCharacter(): void {
  latest++;
  stopClip();
  hush();
}
