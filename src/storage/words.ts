import type { RecordingRecord } from '../ot/backup.ts';
import { readRecordingKey, recordingKey, type WordList } from '../words/model.ts';
import { deleteValue, entries, getValue, setValue } from './db.ts';

export const WORD_LISTS = 'word-lists';

export async function loadWordLists(): Promise<WordList[]> {
  return (await getValue<WordList[]>(WORD_LISTS)) ?? [];
}

export async function saveWordLists(lists: WordList[]): Promise<void> {
  await setValue(WORD_LISTS, lists);
}

/** Kept as bytes for the same reason pictures are (see storage/pictures.ts). */
export interface StoredRecording {
  type: string;
  bytes: ArrayBuffer;
}

export async function saveRecording(word: string, audio: Blob): Promise<void> {
  const stored: StoredRecording = { type: audio.type, bytes: await audio.arrayBuffer() };
  await setValue(recordingKey(word), stored);
}

export async function loadRecording(word: string): Promise<Blob | undefined> {
  const stored = await getValue<StoredRecording>(recordingKey(word));
  return stored ? new Blob([stored.bytes], { type: stored.type }) : undefined;
}

export function deleteRecording(word: string): Promise<undefined> {
  return deleteValue(recordingKey(word));
}

/** The words that have a recording. */
export async function recordedWords(): Promise<Set<string>> {
  const found = await entries<unknown>('recording:word:');
  return new Set(found.flatMap(([key]) => readRecordingKey(key) ?? []));
}

export async function recordingKeys(): Promise<string[]> {
  return (await entries<unknown>('recording:word:')).map(([key]) => key);
}

export async function allRecordings(): Promise<RecordingRecord[]> {
  const found = await entries<StoredRecording>('recording:word:');
  return found.flatMap(([key, stored]) => {
    const word = readRecordingKey(key);
    return word ? [{ word, type: stored.type, bytes: new Uint8Array(stored.bytes) }] : [];
  });
}

export function storedRecording(r: RecordingRecord): StoredRecording {
  return { type: r.type, bytes: r.bytes.slice().buffer };
}
