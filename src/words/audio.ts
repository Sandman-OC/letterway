import { loadRecording } from '../storage/words.ts';
import { say } from '../ui/speech.ts';

/** Why recording cannot start here, or null when it can. */
export function recordingUnavailable(): string | null {
  if (typeof MediaRecorder === 'undefined') return 'This browser cannot record sound.';
  // The microphone is offered only to pages served over https (or from this computer).
  if (!navigator.mediaDevices?.getUserMedia) return 'Recording needs the app opened from its secure (https) address.';
  return null;
}

export interface Recording {
  /** Stops the microphone and gives what was recorded. */
  stop: () => Promise<Blob>;
  cancel: () => void;
}

/**
 * Starts recording from the microphone. The browser asks the OT for the
 * microphone the first time. Each browser records in its own format (Safari
 * MP4, Chrome WebM), so a recording moved in a file to another browser may
 * not play there; sayWord then falls back to the device's voice.
 */
export async function startRecording(): Promise<Recording> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const release = () => stream.getTracks().forEach((t) => t.stop());
  let recorder: MediaRecorder;
  try {
    recorder = new MediaRecorder(stream);
  } catch (e) {
    release();
    throw e;
  }
  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };
  recorder.start();
  return {
    stop: () =>
      new Promise((resolve) => {
        recorder.onstop = () => {
          release();
          resolve(new Blob(chunks, { type: recorder.mimeType || chunks[0]?.type || 'audio/mp4' }));
        };
        recorder.stop();
      }),
    cancel: () => {
      recorder.onstop = release;
      if (recorder.state !== 'inactive') recorder.stop();
      else release();
    },
  };
}

let playing: HTMLAudioElement | null = null;

/** Plays a recording, cutting off any recording still playing. Resolves false if it cannot play. */
export async function playAudio(audio: Blob): Promise<boolean> {
  playing?.pause();
  const url = URL.createObjectURL(audio);
  const el = new Audio(url);
  playing = el;
  const free = () => URL.revokeObjectURL(url);
  el.onended = free;
  el.onerror = free;
  try {
    await el.play();
    return true;
  } catch {
    free();
    return false;
  }
}

/**
 * Says a word: the OT's own recording when there is one and it plays, else
 * the device's voice.
 */
export async function sayWord(word: string): Promise<'recording' | 'voice'> {
  const recording = await loadRecording(word).catch(() => undefined);
  if (recording && (await playAudio(recording))) return 'recording';
  say(word);
  return 'voice';
}
