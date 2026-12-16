import type { CharacterDef } from '../letters/victorian.ts';

/**
 * The words the device's voice says for a character. A lone lower-case
 * letter is read by some voices as a word ("a" as "uh"); its capital is read
 * as the letter's name, so lower-case letters are spoken as their capital.
 */
export function spokenName(c: CharacterDef): string {
  return c.kind === 'lower' ? c.char.toUpperCase() : c.name;
}

let voice: SpeechSynthesisVoice | null | undefined;

/** An Australian English voice if the device has one, else any English voice, else the default. */
function pickVoice(): SpeechSynthesisVoice | null {
  if (voice) return voice;
  const voices = speechSynthesis.getVoices();
  // Voices load late on some browsers; an empty list is asked again next time.
  if (voices.length === 0) return null;
  voice = voices.find((v) => v.lang.replace('_', '-') === 'en-AU') ?? voices.find((v) => v.lang.startsWith('en')) ?? null;
  return voice;
}

/** Says `text` with the device's voice, cutting off anything still being said. Silent where there is no voice. */
export function say(text: string): void {
  if (typeof speechSynthesis === 'undefined' || typeof SpeechSynthesisUtterance === 'undefined') return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'en-AU';
  u.rate = 0.85;
  const v = pickVoice();
  if (v) u.voice = v;
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}
