import type { StrokeTip } from '../letters/tips.ts';
import { stopClip } from '../sound/audio.ts';
import { hushCharacter } from '../sound/voice.ts';
import { speak } from './speech.ts';

/**
 * What a demo tells the screen around it as the hand moves, and asks before
 * moving on (TraceView.playDemo, StrokeFigure).
 */
export interface DemoCue {
  /** Whether the hand may go on into its next stroke, or finish after the last. */
  ready?(): boolean;
  /** The hand has begun drawing stroke `i`. */
  strokeBegins?(i: number): void;
  /** The demo has stopped: finished, touched, or its screen closed. */
  stop?(): void;
}

/**
 * Starts the OT's recording of a tip, with a promise of its end; null where
 * she has none or it cannot play, when the device's voice says the words.
 */
export type PlayTipRecording = () => Promise<{ ended: Promise<void> } | null>;

/**
 * A stroke tip said along with a demo: the name first (when given), then the
 * start sentence while the hand waits on the first green dot, then each
 * stroke's words as the hand begins that stroke. The hand waits until the
 * words before it have been said, so it never runs ahead of them. Only one
 * tip talks at a time: a new one cuts off the one before.
 *
 * With the OT's recording of the tip, the recording plays after the name in
 * place of the device's voice. The hand starts as it starts, since nothing
 * says where her strokes fall in it, and waits at the end until it finishes.
 */
let talking: TipTalk | null = null;

export class TipTalk implements DemoCue {
  private busy = 0;
  private live = true;
  /** Strokes the hand has begun. */
  private begun = 0;
  /** Her recording has played, or is playing, in place of the words. */
  private recorded = false;
  private recordingPlaying = false;
  private readonly tip: StrokeTip;
  private readonly onStroke: ((i: number) => void) | undefined;

  constructor(tip: StrokeTip, sayName: (() => Promise<void>) | null, onStroke?: (i: number) => void, recording?: PlayTipRecording) {
    this.tip = tip;
    this.onStroke = onStroke;
    talking?.stop();
    talking = this;
    this.queue(async () => {
      if (sayName) await sayName();
      if (!this.live) return;
      const playing = recording ? await recording().catch(() => null) : null;
      if (playing) {
        // Stopped while the recording was looked up: it was started after the hush, so it is cut off here.
        if (!this.live) return stopClip();
        this.recorded = true;
        this.recordingPlaying = true;
        void playing.ended.then(() => (this.recordingPlaying = false));
        return;
      }
      if (this.live) await speak(tip.start);
    });
  }

  private queue(talk: () => Promise<void>): void {
    this.busy++;
    void talk().finally(() => this.busy--);
  }

  ready(): boolean {
    if (this.busy > 0) return false;
    // At the end, after every stroke has begun, the hand waits for her recording.
    return !(this.recordingPlaying && this.live && this.begun >= this.tip.strokes.length);
  }

  strokeBegins(i: number): void {
    this.begun = i + 1;
    this.onStroke?.(i);
    const words = this.tip.strokes[i];
    if (this.live && words && !this.recorded) this.queue(() => speak(words));
  }

  stop(): void {
    if (!this.live) return;
    this.live = false;
    if (talking === this) talking = null;
    hushCharacter();
  }
}
