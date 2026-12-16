import { planRestore, type Backup } from '../ot/backup.ts';
import { pictureKey, type Profile } from '../ot/model.ts';
import { attemptKey } from '../reports/attempt.ts';
import { DEFAULT_SETTINGS } from '../settings.ts';
import { attemptKeys } from './attempts.ts';
import { applyChanges, getValue, setValue } from './db.ts';
import { pictureKeys, storedPicture } from './pictures.ts';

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

/** Restores a backup in one transaction and returns the children the device now has. */
export async function restoreBackup(backup: Backup, current: Profile[]): Promise<Profile[]> {
  const plan = planRestore(backup, current, [...(await pictureKeys()), ...(await attemptKeys())]);
  await applyChanges([
    ...plan.deleteKeys.map((key) => ({ key, value: undefined })),
    ...plan.pictures.map((p) => ({ key: pictureKey(p.owner, p.char), value: storedPicture(p) })),
    ...plan.attempts.map((a) => ({ key: attemptKey(a), value: a })),
    { key: PROFILES, value: plan.profiles },
  ]);
  return plan.profiles;
}
