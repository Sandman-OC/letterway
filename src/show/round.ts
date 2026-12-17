import type { RoundLength } from '../settings.ts';

/** How far a Letter Show round has got: finished tracings out of the round's length (null: no end). */
export interface Round {
  done: number;
  length: RoundLength;
}

export function newRound(length: RoundLength): Round {
  return { done: 0, length };
}

/**
 * The round after one more finished tracing, and whether that tracing was the
 * round's last: the one whose scene plays the finale. A round with no end
 * never has a last tracing. Tracings after the last one change nothing.
 */
export function countTracing(round: Round): { round: Round; last: boolean } {
  if (round.length !== null && round.done >= round.length) return { round, last: false };
  const done = round.done + 1;
  return { round: { ...round, done }, last: round.length !== null && done === round.length };
}

export function roundOver(round: Round): boolean {
  return round.length !== null && round.done >= round.length;
}

/** What the round's dots say: "2 of 5", or just "2" with no end. */
export function roundLabel(round: Round): string {
  return round.length === null ? String(round.done) : `${round.done} of ${round.length}`;
}
