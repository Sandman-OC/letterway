import { hasJoinedForm, hasLeftHandedForm, type LetterVariant } from '../letters/victorian.ts';

const KEY = 'letter-checks';

/**
 * The form the OT actually checks for a character: a character with no joined
 * or left-handed form is the same drawing in every setting, so one tick covers
 * it everywhere.
 */
export function checkKey(char: string, variant: LetterVariant): string {
  const form = variant.form === 'joined' && hasJoinedForm(char) ? 'joined' : 'unjoined';
  const hand = variant.hand === 'left' && hasLeftHandedForm(char) ? 'left' : 'right';
  return `${form}-${hand}:${char}`;
}

export function loadChecks(): Set<string> {
  try {
    const raw = localStorage.getItem(KEY);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    // Private browsing can refuse storage; ticks then last until the app closes.
    return new Set();
  }
}

export function saveChecks(checks: Set<string>): void {
  try {
    localStorage.setItem(KEY, JSON.stringify([...checks].sort()));
  } catch {
    // As above.
  }
}

/**
 * The tick for a kind of join, checked on its example pair. Left-handed
 * letters with forms of their own (o) make the example a different drawing.
 */
export function joinCheckKey(example: string, variant: LetterVariant): string {
  const hand = variant.hand === 'left' && [...example].some(hasLeftHandedForm) ? 'left' : 'right';
  return `join-${hand}:${example}`;
}
