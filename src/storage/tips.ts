import { useEffect, useState } from 'react';
import { ownTipKey, readOwnTipKey, type OwnTip, type OwnTips, type TipSlot } from '../letters/tips.ts';
import { deleteValue, entries, setValue } from './db.ts';

/** The OT's words for one tip, as a backup file carries them. */
export interface OwnTipRecord extends OwnTip {
  char: string;
  slot: TipSlot;
}

let loaded: Promise<Map<string, OwnTip>> | null = null;

/** Every tip the OT has reworded, read once and kept until she changes one or a backup is restored. */
export function loadOwnTips(): Promise<OwnTips> {
  loaded ??= entries<OwnTip>('tipwords:').then(
    (found) => new Map(found.filter(([key]) => readOwnTipKey(key))),
    (e: unknown) => {
      // A failed read is tried again next time rather than kept.
      loaded = null;
      throw e;
    },
  );
  return loaded;
}

/** Reads the words again on the next load: after a restore wrote them straight to storage. */
export function forgetOwnTips(): void {
  loaded = null;
}

export async function saveOwnTip(char: string, slot: TipSlot, tip: OwnTip): Promise<void> {
  await setValue(ownTipKey(char, slot), tip);
  forgetOwnTips();
}

export async function deleteOwnTip(char: string, slot: TipSlot): Promise<void> {
  await deleteValue(ownTipKey(char, slot));
  forgetOwnTips();
}

export async function allOwnTips(): Promise<OwnTipRecord[]> {
  const own = await loadOwnTips();
  return [...own].flatMap(([key, tip]) => {
    const read = readOwnTipKey(key);
    return read ? [{ ...read, start: tip.start, strokes: tip.strokes }] : [];
  });
}

export async function ownTipKeys(): Promise<string[]> {
  return [...(await loadOwnTips()).keys()];
}

/** The OT's words, or null until they have been read. */
export function useOwnTips(): OwnTips | null {
  const [own, setOwn] = useState<OwnTips | null>(null);
  useEffect(() => {
    let live = true;
    void loadOwnTips()
      .catch(() => new Map<string, OwnTip>())
      .then((found) => live && setOwn(found));
    return () => {
      live = false;
    };
  }, []);
  return own;
}
