import type { StrokeTip } from '../letters/tips.ts';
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
 * A stroke tip said along with a demo: the name first (when given), then the
 * start sentence while the hand waits on the first green dot, then each
 * stroke's words as the hand begins that stroke. The hand waits until the
 * words before it have been said, so it never runs ahead of them. Only one
 * tip talks at a time: a new one cuts off the one before.
 */
let talking: TipTalk | null = null;

export class TipTalk implements DemoCue {
  private busy = 0;
  private live = true;
  private readonly tip: StrokeTip;
  private readonly onStroke: ((i: number) => void) | undefined;

  constructor(tip: StrokeTip, sayName: (() => Promise<void>) | null, onStroke?: (i: number) => void) {
    this.tip = tip;
    this.onStroke = onStroke;
    talking?.stop();
    talking = this;
    this.queue(async () => {
      if (sayName) await sayName();
      if (this.live) await speak(tip.start);
    });
  }

  private queue(talk: () => Promise<void>): void {
    this.busy++;
    void talk().finally(() => this.busy--);
  }

  ready(): boolean {
    return this.busy === 0;
  }

  strokeBegins(i: number): void {
    this.onStroke?.(i);
    const words = this.tip.strokes[i];
    if (this.live && words) this.queue(() => speak(words));
  }

  stop(): void {
    if (!this.live) return;
    this.live = false;
    if (talking === this) talking = null;
    hushCharacter();
  }
}
