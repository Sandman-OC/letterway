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

/** Listens for the first touches anywhere, so sounds can play once the child has touched the screen. */
export function unlockOnTouch(): void {
  const unlock = () => {
    unlockAudio();
    if (audioContext()?.state === 'running') {
      window.removeEventListener('pointerdown', unlock, true);
      window.removeEventListener('keydown', unlock, true);
    }
  };
  window.addEventListener('pointerdown', unlock, true);
  window.addEventListener('keydown', unlock, true);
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
