import { planRestore, type Backup } from '../ot/backup.ts';
import { pictureKey, type Profile } from '../ot/model.ts';
import { attemptKey } from '../reports/attempt.ts';
import { DEFAULT_SETTINGS } from '../settings.ts';
import { attemptKeys } from './attempts.ts';
import { applyChanges, getValue, setValue } from './db.ts';
import { clipKey } from '../sound/clips.ts';
import { pictureKeys, storedPicture } from './pictures.ts';
import { recordingKey, type WordList } from '../words/model.ts';
import { loadWordLists, recordingKeys, storedRecording, WORD_LISTS } from './words.ts';
import { clipKeys, storedClip } from './clips.ts';
import { ownTipKey } from '../letters/tips.ts';
import { forgetOwnTips, ownTipKeys } from './tips.ts';

const PROFILES = 'profiles';
const PIN = 'pin';
const ACTIVE = 'child';

export async function loadProfiles(): Promise<Profile[]> {
  const saved = (await getValue<Profile[]>(PROFILES)) ?? [];
  // Profiles saved before a setting existed take its default.
  return saved.map((p) => ({ ...p, settings: { ...DEFAULT_SETTINGS, ...p.settings } }));
}

export async function saveProfiles(profiles: Profile[]): Promise<void> {
  await setValue(PROFILES, profiles);
}

// The PIN is kept as typed. It keeps children out of the OT area, not adults
// holding the device: four digits have ten thousand values, which no hash
// protects, and anyone who can read the device's storage can clear it anyway.
export async function loadPin(): Promise<string | undefined> {
  return getValue<string>(PIN);
}

export async function savePin(pin: string): Promise<void> {
  await setValue(PIN, pin);
}

/** The child tracing on this device, or null for no child chosen. Kept per device, never in a backup. */
export function loadActiveChild(): string | null {
  try {
    return localStorage.getItem(ACTIVE);
  } catch {
    return null;
  }
}

export function saveActiveChild(id: string | null): void {
  try {
    if (id) localStorage.setItem(ACTIVE, id);
    else localStorage.removeItem(ACTIVE);
  } catch {
    // Private browsing can refuse storage; the choice then lasts until the app closes.
  }
}

/**
 * Restores a backup in one transaction and returns the children and word lists
 * the device now has, and what was written: a child's file leaves out the
 * voice recordings and tip words the device already had.
 */
export async function restoreBackup(backup: Backup, current: Profile[]): Promise<{ profiles: Profile[]; wordLists: WordList[]; written: Backup }> {
  const keys = [...(await pictureKeys()), ...(await attemptKeys()), ...(await recordingKeys()), ...(await clipKeys()), ...(await ownTipKeys())];
  const plan = planRestore(backup, current, keys, await loadWordLists());
  await applyChanges([
    ...plan.deleteKeys.map((key) => ({ key, value: undefined })),
    ...plan.pictures.map((p) => ({ key: pictureKey(p.owner, p.char), value: storedPicture(p) })),
    ...plan.attempts.map((a) => ({ key: attemptKey(a), value: a })),
    ...plan.recordings.map((r) => ({ key: recordingKey(r.word), value: storedRecording(r) })),
    { key: WORD_LISTS, value: plan.wordLists },
    ...plan.clips.map((c) => ({ key: clipKey(c.kind, c.char), value: storedClip(c) })),
    ...plan.tipWords.map((w) => ({ key: ownTipKey(w.char, w.slot), value: { start: w.start, strokes: w.strokes } })),
    { key: PROFILES, value: plan.profiles },
  ]);
  forgetOwnTips();
  return { profiles: plan.profiles, wordLists: plan.wordLists, written: { ...backup, clips: plan.clips, tipWords: plan.tipWords } };
}
