import type { Traceable } from '../letters/victorian.ts';

/**
 * The words the device's voice says for a character. A letter, lower case or
 * capital, is said as its lower case letter and a full stop, "x.", so the
 * child hears only the letter's name: Apple's voices read a lone capital as
 * "capital X", and Microsoft's Hazel and Zira read a lone "a" as the word "uh"
 * but "a." as the letter. Numerals and shapes say their name.
 */
export function spokenName(c: Traceable): string {
  return c.kind === 'lower' || c.kind === 'capital' ? `${c.char.toLowerCase()}.` : c.name;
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

/** Whether this browser has a device voice at all. */
function hasVoice(): boolean {
  return typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined';
}

function utterance(text: string): SpeechSynthesisUtterance {
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'en-AU';
  u.rate = 0.85;
  const v = pickVoice();
  if (v) u.voice = v;
  return u;
}

/** Says `text` with the device's voice, cutting off anything still being said. Silent where there is no voice. */
export function say(text: string): void {
  if (!hasVoice()) return;
  speechSynthesis.cancel();
  speechSynthesis.speak(utterance(text));
}

/**
 * About how long the device's voice takes over `text` at the rate it is said
 * at, in ms, with room to spare: a little over 2 words a second, plus the pause
 * a voice leaves after a sentence.
 */
export function speakingTime(text: string): number {
  const words = text.split(/\s+/).filter(Boolean).length;
  return 700 + words * 450;
}

/**
 * Says `text` after anything already being said, and resolves once it has
 * been said. Some browsers (Safari on iPadOS among them) now and then drop the
 * end event, so it also resolves after speakingTime; without a voice it
 * resolves at once.
 */
export function speak(text: string): Promise<void> {
  if (!hasVoice() || text === '') return Promise.resolve();
  return new Promise((resolve) => {
    const u = utterance(text);
    const timer = setTimeout(resolve, speakingTime(text));
    const end = () => {
      clearTimeout(timer);
      resolve();
    };
    u.onend = end;
    u.onerror = end;
    speechSynthesis.speak(u);
  });
}

/** Stops whatever the device's voice is saying, and drops what was waiting to be said. */
export function hush(): void {
  if (hasVoice()) speechSynthesis.cancel();
}
