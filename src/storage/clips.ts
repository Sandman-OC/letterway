import { readClipKey, clipKey, type ClipKind, type ClipRecord } from '../sound/clips.ts';
import { deleteValue, entries, getValue, setValue } from './db.ts';

/** Kept as bytes, not Blobs, for the same WebKit reason as pictures (see pictures.ts). */
export interface StoredClip {
  type: string;
  bytes: ArrayBuffer;
}

export async function saveClip(kind: ClipKind, char: string, clip: Blob): Promise<void> {
  const stored: StoredClip = { type: clip.type, bytes: await clip.arrayBuffer() };
  await setValue(clipKey(kind, char), stored);
}

export function loadClip(kind: ClipKind, char: string): Promise<StoredClip | undefined> {
  return getValue<StoredClip>(clipKey(kind, char));
}

export function deleteClip(kind: ClipKind, char: string): Promise<undefined> {
  return deleteValue(clipKey(kind, char));
}

/** Word recordings share the recording: prefix (see words.ts); readClipKey leaves them out. */
export async function allClips(): Promise<ClipRecord[]> {
  const found = await entries<StoredClip>('recording:');
  return found.flatMap(([key, stored]) => {
    const read = readClipKey(key);
    return read ? [{ ...read, type: stored.type, bytes: new Uint8Array(stored.bytes) }] : [];
  });
}

export async function clipKeys(): Promise<string[]> {
  return (await entries<unknown>('recording:')).map(([key]) => key).filter((key) => readClipKey(key));
}

export function storedClip(r: ClipRecord): StoredClip {
  return { type: r.type, bytes: r.bytes.slice().buffer };
}
