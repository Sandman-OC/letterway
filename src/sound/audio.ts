// One shared Web Audio context for the effects and the OT's recordings.
//
// iPadOS starts audio only from a touch, and an HTMLAudioElement started after
// an IndexedDB read has lost that touch. A Web Audio context resumed once from a
// touch keeps playing for the rest of the visit, so everything plays through it.

let ctx: AudioContext | null | undefined;

/** The context, or null where the browser has no Web Audio. */
export function audioContext(): AudioContext | null {
  if (ctx !== undefined) return ctx;
  const Ctor = typeof AudioContext === 'undefined' ? undefined : AudioContext;
  ctx = Ctor ? new Ctor() : null;
  return ctx;
}

/** Resumes the context; called from the first touch, as iPadOS asks. */
export function unlockAudio(): void {
  const c = audioContext();
  if (c && c.state !== 'running') void c.resume().catch(() => undefined);
}

/**
 * Listens for the first touches anywhere, so sounds and the device's voice can
 * play once the child has touched the screen.
 *
 * Safari on iPhone and iPad drops speechSynthesis.speak() until one speak()
 * is made while the page handles a touch, click or key; the app's own speech
 * comes after an IndexedDB read, which has lost the touch. So the first touch
 * says an empty utterance at once, which lifts that rule for the visit.
 * Resuming the context from a touch's pointerdown alone may not count as the
 * touch Safari asks for, so it is tried again on touchend and click.
 */
export function unlockOnTouch(): void {
  const events = ['pointerdown', 'touchend', 'click', 'keydown'] as const;
  let spoke = false;
  const unlock = (e: Event) => {
    unlockAudio();
    if (!spoke && e.type !== 'pointerdown' && typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined') {
      speechSynthesis.speak(new SpeechSynthesisUtterance(''));
      spoke = true;
    }
    if (audioContext()?.state === 'running' && spoke) {
      for (const type of events) window.removeEventListener(type, unlock, true);
    }
  };
  for (const type of events) window.addEventListener(type, unlock, true);
}

let playing: AudioBufferSourceNode | null = null;

/** Plays a decoded clip, cutting off the clip played before it; resolves when it ends or is cut off. */
export function playClip(buffer: AudioBuffer): Promise<void> {
  const c = audioContext();
  if (!c) return Promise.resolve();
  stopClip();
  const source = c.createBufferSource();
  source.buffer = buffer;
  source.connect(c.destination);
  const ended = new Promise<void>((resolve) => {
    source.onended = () => {
      if (playing === source) playing = null;
      resolve();
    };
  });
  playing = source;
  source.start();
  return ended;
}

export function stopClip(): void {
  try {
    playing?.stop();
  } catch {
    // A source that has already ended throws on stop; there is nothing to cut off.
  }
  playing = null;
}

/** What the app has just played, announced as an `app-sound` event for end-to-end tests to hear. */
export type Played = { kind: 'effect'; effect: string } | { kind: 'recording'; key: string; seconds: number };

export function announce(played: Played): void {
  window.dispatchEvent(new CustomEvent<Played>('app-sound', { detail: played }));
}
