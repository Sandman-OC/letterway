import type { Progress } from '../play/stars.ts';
import { DEFAULT_SETTINGS, type Settings } from '../settings.ts';

/** The letters the OT has set a child, and how far the child has got. */
export interface Task {
  /** Characters in the order the OT picked them. */
  letters: string[];
  /** How many times each letter is to be traced. */
  times: number;
  /** Finished tracings so far, per character. */
  done: Record<string, number>;
}

export interface Profile {
  id: string;
  name: string;
  settings: Settings;
  task: Task | null;
  /** Stars per character. Files from before stars existed have none. */
  progress?: Progress;
  /** Ids of the word lists the OT gave the child. Files from before word lists existed have none. */
  wordLists?: string[];
}

/** Whose picture set a picture belongs to: the shared default set, or one child's. */
export type PictureOwner = 'shared' | { child: string };

export const TASK_TIMES = [1, 2, 3, 5] as const;

export function newProfileId(): string {
  // crypto.randomUUID exists only on https; the iPad trial is served over
  // plain http on the local network.
  return `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export function newProfile(name: string): Profile {
  return { id: newProfileId(), name: name.trim(), settings: { ...DEFAULT_SETTINGS }, task: null, progress: {} };
}

export function setTask(letters: string[], times: number): Task | null {
  if (letters.length === 0) return null;
  return { letters: [...new Set(letters)], times: Math.max(1, Math.round(times)), done: {} };
}

/** The task with one more finished tracing of `char`; letters outside the task change nothing. */
export function recordFinish(task: Task, char: string): Task {
  if (!task.letters.includes(char)) return task;
  const count = Math.min(task.times, (task.done[char] ?? 0) + 1);
  return { ...task, done: { ...task.done, [char]: count } };
}

export function letterDone(task: Task, char: string): boolean {
  return (task.done[char] ?? 0) >= task.times;
}

export function taskDone(task: Task): boolean {
  return task.letters.every((c) => letterDone(task, c));
}

export function clearProgress(task: Task): Task {
  return { ...task, done: {} };
}

/** A short summary of a child's task, for the OT's list of children. */
export function describeTask(task: Task | null): string {
  if (!task) return 'No task set: every letter';
  const finished = task.letters.filter((c) => letterDone(task, c)).length;
  const times = task.times === 1 ? 'once' : `${task.times} times`;
  return `${task.letters.join(' ')}, ${times} each. ${finished} of ${task.letters.length} done`;
}

/** The storage key of the picture for `char` in `owner`'s set. */
export function pictureKey(owner: PictureOwner, char: string): string {
  return owner === 'shared' ? `picture:shared:${char}` : `picture:child:${owner.child}:${char}`;
}

/** The owner and character a picture key names, or null for any other key. */
export function readPictureKey(key: string): { owner: PictureOwner; char: string } | null {
  const shared = /^picture:shared:(.+)$/.exec(key);
  if (shared) return { owner: 'shared', char: shared[1]! };
  const child = /^picture:child:([^:]+):(.+)$/.exec(key);
  if (child) return { owner: { child: child[1]! }, char: child[2]! };
  return null;
}
