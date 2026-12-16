import { attemptKey, attemptPrefix, type Attempt, type AttemptOwner } from '../reports/attempt.ts';
import { applyChanges, entries, setValue } from './db.ts';

export async function saveAttempt(a: Attempt): Promise<void> {
  await setValue(attemptKey(a), a);
}

/** One owner's attempts, oldest first. */
export async function loadAttempts(owner: AttemptOwner): Promise<Attempt[]> {
  return (await entries<Attempt>(attemptPrefix(owner))).map(([, a]) => a);
}

export async function allAttempts(): Promise<Attempt[]> {
  return (await entries<Attempt>('attempt:')).map(([, a]) => a);
}

export async function attemptKeys(): Promise<string[]> {
  return (await entries<unknown>('attempt:')).map(([key]) => key);
}

/** Deletes an owner's history: when the OT clears it, or deletes the child. */
export async function clearAttempts(owner: AttemptOwner): Promise<void> {
  const keys = (await entries<unknown>(attemptPrefix(owner))).map(([key]) => key);
  await applyChanges(keys.map((key) => ({ key, value: undefined })));
}
