import { APP_NAME } from '../app.ts';
import { PATH_WIDTHS } from '../engine/tracer.ts';
import { readProgress } from '../play/stars.ts';
import { attemptPrefix, GUEST, readAttempts, type Attempt } from '../reports/attempt.ts';
import { DEFAULT_SETTINGS, GAME_TIMES, ROUND_LENGTHS, type GameTime, type RoundLength, type Settings } from '../settings.ts';
import { cleanOwnTip, ownTipKey, readOwnTipKey, type OwnTip, type TipSlot } from '../letters/tips.ts';
import { clipKey, readClipKey, type ClipRecord } from '../sound/clips.ts';
import { listsFor, readRecordingKey, type WordList } from '../words/model.ts';
import { readPictureKey, type PictureOwner, type Profile, type Task } from './model.ts';

/** A picture as it is kept: the bytes of a small PNG, for one character of one set. */
export interface PictureRecord {
  owner: PictureOwner;
  char: string;
  type: string;
  bytes: Uint8Array;
}

/** The OT's recording of one word, as it is kept. */
export interface RecordingRecord {
  word: string;
  type: string;
  bytes: Uint8Array;
}

/** The word lists and recordings a backup carries beside the children and pictures. */
export interface WordsPart {
  wordLists: WordList[];
  recordings: RecordingRecord[];
}

const NO_WORDS: WordsPart = { wordLists: [], recordings: [] };

/**
 * Everything a backup file holds. `everything` restores a whole device;
 * `child` carries one child to another device and is added beside the
 * children already there. The OT's PIN is never written to a file.
 */
export interface Backup extends WordsPart {
  kind: 'everything' | 'child';
  savedAt: string;
  profiles: Profile[];
  pictures: PictureRecord[];
  /** Saved tracings: in a child's file only theirs; in a whole backup, everyone's and no child chosen's. */
  attempts: Attempt[];
  /** The OT's recordings of characters' names, letters' sounds and stroke tips. Files saved before them have none. */
  clips: ClipRecord[];
  /** The OT's own words for stroke tips. Files saved before them have none. */
  tipWords: TipWordsRecord[];
}

/** The OT's words for one stroke tip, as a backup file carries them. */
export interface TipWordsRecord extends OwnTip {
  char: string;
  slot: TipSlot;
}

// Files saved before the app had its name carry this, so it stays.
const APP = 'letter-tracing-backup';
const VERSION = 1;

export class BackupError extends Error {}

const sameOwner = (a: PictureOwner, b: PictureOwner) =>
  a === 'shared' || b === 'shared' ? a === b : a.child === b.child;

export function everythingBackup(
  profiles: Profile[],
  pictures: PictureRecord[],
  attempts: Attempt[],
  savedAt: Date,
  words: WordsPart = NO_WORDS,
  clips: ClipRecord[] = [],
  tipWords: TipWordsRecord[] = [],
): Backup {
  return { kind: 'everything', savedAt: savedAt.toISOString(), profiles, pictures, attempts, ...words, clips, tipWords };
}

/**
 * One child's file. The shared pictures the child sees, for letters without a
 * picture of their own, are written as the child's own, so the child sees the
 * same pictures on a family's iPad without replacing that iPad's shared set.
 * The word lists the OT gave the child go with them, with the recordings of
 * their words. Every recording of a character goes too, so the child hears
 * the OT's voice there, and her words for every stroke tip.
 */
export function childBackup(
  profile: Profile,
  pictures: PictureRecord[],
  attempts: Attempt[],
  savedAt: Date,
  words: WordsPart = NO_WORDS,
  clips: ClipRecord[] = [],
  tipWords: TipWordsRecord[] = [],
): Backup {
  const owner: PictureOwner = { child: profile.id };
  const own = pictures.filter((p) => sameOwner(p.owner, owner));
  const ownChars = new Set(own.map((p) => p.char));
  const shared = pictures
    .filter((p) => p.owner === 'shared' && !ownChars.has(p.char))
    .map((p) => ({ ...p, owner }));
  const wordLists = listsFor(words.wordLists, profile.wordLists);
  const used = new Set(wordLists.flatMap((l) => l.words));
  return {
    kind: 'child',
    savedAt: savedAt.toISOString(),
    profiles: [profile],
    pictures: [...own, ...shared],
    attempts: attempts.filter((a) => a.owner === profile.id),
    wordLists,
    recordings: words.recordings.filter((r) => used.has(r.word)),
    clips,
    tipWords,
  };
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function backupFileName(backup: Backup): string {
  const day = backup.savedAt.slice(0, 10);
  const app = slug(APP_NAME);
  if (backup.kind === 'everything') return `${app}-backup-${day}.json`;
  return `${app}-${slug(backup.profiles[0]?.name ?? 'child') || 'child'}-${day}.json`;
}

function toBase64(bytes: Uint8Array): string {
  let text = '';
  // String.fromCharCode takes its arguments on the stack; chunks keep a
  // large picture under the engine's argument limit.
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
}

function fromBase64(text: string): Uint8Array {
  const raw = atob(text);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

export function encodeBackup(backup: Backup): string {
  return JSON.stringify({
    app: APP,
    version: VERSION,
    kind: backup.kind,
    savedAt: backup.savedAt,
    profiles: backup.profiles,
    pictures: backup.pictures.map((p) => ({ owner: p.owner, char: p.char, type: p.type, data: toBase64(p.bytes) })),
    attempts: backup.attempts,
    wordLists: backup.wordLists,
    recordings: backup.recordings.map((r) => ({ word: r.word, type: r.type, data: toBase64(r.bytes) })),
    clips: backup.clips.map((c) => ({ kind: c.kind, char: c.char, type: c.type, data: toBase64(c.bytes) })),
    tipWords: backup.tipWords,
  });
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function pick<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

const flag = (value: unknown, fallback: boolean) => (typeof value === 'boolean' ? value : fallback);

function readSettings(raw: unknown): Settings {
  const s = isRecord(raw) ? raw : {};
  return {
    pathWidth: pick(s.pathWidth, PATH_WIDTHS, DEFAULT_SETTINGS.pathWidth),
    offPath: pick(s.offPath, ['stay', 'last-key', 'start'], DEFAULT_SETTINGS.offPath),
    trail: pick(s.trail, ['pictures', 'stickers', 'pencil', 'pen'], DEFAULT_SETTINGS.trail),
    stickers: pick(s.stickers, ['stars', 'hearts', 'flowers', 'sea'], DEFAULT_SETTINGS.stickers),
    pictureSpacing: pick(s.pictureSpacing, ['close', 'normal', 'spread'], DEFAULT_SETTINGS.pictureSpacing),
    penThickness: pick(s.penThickness, ['thin', 'medium', 'thick', 'extra-thick'], DEFAULT_SETTINGS.penThickness),
    form: pick(s.form, ['unjoined', 'joined'], DEFAULT_SETTINGS.form),
    hand: pick(s.hand, ['right', 'left'], DEFAULT_SETTINGS.hand),
    size: pick(s.size, ['big', 'medium', 'small'], DEFAULT_SETTINGS.size),
    writingLines: pick(s.writingLines, ['dotted-thirds', 'plain'], DEFAULT_SETTINGS.writingLines),
    fillStrength: pick(s.fillStrength, ['light', 'medium', 'dark'], DEFAULT_SETTINGS.fillStrength),
    easyKeys: flag(s.easyKeys, DEFAULT_SETTINGS.easyKeys),
    drawOnModel: flag(s.drawOnModel, DEFAULT_SETTINGS.drawOnModel),
    showModel: flag(s.showModel, DEFAULT_SETTINGS.showModel),
    showBand: flag(s.showBand, DEFAULT_SETTINGS.showBand),
    guideLine: pick(s.guideLine, ['thin', 'medium', 'thick', 'extra-thick'], DEFAULT_SETTINGS.guideLine),
    thirdsColour: flag(s.thirdsColour, DEFAULT_SETTINGS.thirdsColour),
    demoSpeed: pick(s.demoSpeed, ['slow', 'normal', 'fast'], DEFAULT_SETTINGS.demoSpeed),
    handTone: pick(s.handTone, ['light', 'medium', 'tan', 'brown', 'dark'], DEFAULT_SETTINGS.handTone),
    sayNames: flag(s.sayNames, DEFAULT_SETTINGS.sayNames),
    spoken: pick(s.spoken, ['name', 'sound'], DEFAULT_SETTINGS.spoken),
    strokeTips: pick(s.strokeTips, ['say', 'show', 'off'], DEFAULT_SETTINGS.strokeTips),
    effects: flag(s.effects, DEFAULT_SETTINGS.effects),
    offPathSound: flag(s.offPathSound, DEFAULT_SETTINGS.offPathSound),
    mode: pick(s.mode, ['normal', 'five-stars'], DEFAULT_SETTINGS.mode),
    freeDrawing: pick(s.freeDrawing, ['off', 'stars-4-5', 'always'], DEFAULT_SETTINGS.freeDrawing),
    locked: flag(s.locked, DEFAULT_SETTINGS.locked),
    games: flag(s.games, DEFAULT_SETTINGS.games),
    gameTime: GAME_TIMES.includes(s.gameTime as GameTime) ? (s.gameTime as GameTime) : DEFAULT_SETTINGS.gameTime,
    writingGames: flag(s.writingGames, DEFAULT_SETTINGS.writingGames),
    roundLength: ROUND_LENGTHS.includes(s.roundLength as RoundLength) ? (s.roundLength as RoundLength) : DEFAULT_SETTINGS.roundLength,
  };
}

function readTask(raw: unknown): Task | null {
  if (!isRecord(raw) || !Array.isArray(raw.letters)) return null;
  const letters = raw.letters.filter((c): c is string => typeof c === 'string' && c.length > 0);
  if (letters.length === 0) return null;
  const times = typeof raw.times === 'number' && raw.times >= 1 ? Math.round(raw.times) : 1;
  const done: Record<string, number> = {};
  if (isRecord(raw.done)) {
    for (const c of letters) {
      const n = raw.done[c];
      if (typeof n === 'number' && n > 0) done[c] = Math.min(times, Math.round(n));
    }
  }
  return { letters, times, done };
}

function readProfile(raw: unknown): Profile {
  if (!isRecord(raw) || typeof raw.id !== 'string' || !raw.id || raw.id === 'shared' || typeof raw.name !== 'string') {
    throw new BackupError('A child in this file is damaged.');
  }
  const profile: Profile = { id: raw.id, name: raw.name, settings: readSettings(raw.settings), task: readTask(raw.task), progress: readProgress(raw.progress) };
  if (Array.isArray(raw.wordLists)) profile.wordLists = raw.wordLists.filter((id): id is string => typeof id === 'string');
  return profile;
}

function readWordList(raw: unknown): WordList {
  if (!isRecord(raw) || typeof raw.id !== 'string' || !raw.id || typeof raw.name !== 'string' || !Array.isArray(raw.words)) {
    throw new BackupError('A word list in this file is damaged.');
  }
  return { id: raw.id, name: raw.name, words: raw.words.filter((w): w is string => typeof w === 'string' && w.length > 0) };
}

function readRecording(raw: unknown): RecordingRecord {
  if (!isRecord(raw) || typeof raw.word !== 'string' || !raw.word || typeof raw.type !== 'string' || typeof raw.data !== 'string') {
    throw new BackupError('A recording in this file is damaged.');
  }
  try {
    return { word: raw.word, type: raw.type, bytes: fromBase64(raw.data) };
  } catch {
    throw new BackupError('A recording in this file is damaged.');
  }
}

function readClip(raw: unknown): ClipRecord {
  const damaged = new BackupError('A voice recording in this file is damaged.');
  if (!isRecord(raw) || typeof raw.char !== 'string' || typeof raw.type !== 'string' || typeof raw.data !== 'string') throw damaged;
  const read = readClipKey(clipKey(raw.kind as ClipRecord['kind'], raw.char));
  if (!read || read.kind !== raw.kind) throw damaged;
  try {
    return { kind: read.kind, char: read.char, type: raw.type, bytes: fromBase64(raw.data) };
  } catch {
    throw damaged;
  }
}

function readTipWords(raw: unknown): TipWordsRecord {
  const damaged = new BackupError("A stroke tip's words in this file are damaged.");
  if (!isRecord(raw) || typeof raw.char !== 'string' || typeof raw.start !== 'string' || !Array.isArray(raw.strokes)) throw damaged;
  const read = readOwnTipKey(ownTipKey(raw.char, raw.slot as TipSlot));
  if (!read || read.slot !== raw.slot || !raw.strokes.every((w) => typeof w === 'string')) throw damaged;
  const words = cleanOwnTip({ start: raw.start, strokes: raw.strokes as string[] }, raw.strokes.length);
  if (!words) throw damaged;
  return { char: read.char, slot: read.slot, ...words };
}

function readOwner(raw: unknown, ids: Set<string>): PictureOwner {
  if (raw === 'shared') return 'shared';
  if (isRecord(raw) && typeof raw.child === 'string' && ids.has(raw.child)) return { child: raw.child };
  throw new BackupError('A picture in this file belongs to no child in it.');
}

/** Reads a backup file's text, or throws a BackupError whose message can be shown to the OT. */
export function parseBackup(text: string): Backup {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new BackupError(`This file is not a backup from ${APP_NAME}.`);
  }
  if (!isRecord(raw) || raw.app !== APP) throw new BackupError(`This file is not a backup from ${APP_NAME}.`);
  if (typeof raw.version !== 'number' || raw.version > VERSION) {
    throw new BackupError('This backup was saved by a newer version of the app. Update the app, then try again.');
  }
  const kind = pick(raw.kind, ['everything', 'child'], 'everything');
  if (!Array.isArray(raw.profiles) || !Array.isArray(raw.pictures)) throw new BackupError('This backup is damaged.');
  const profiles = raw.profiles.map(readProfile);
  if (kind === 'child' && profiles.length !== 1) throw new BackupError("This child's file is damaged.");
  const ids = new Set(profiles.map((p) => p.id));
  const pictures = raw.pictures.map((p): PictureRecord => {
    if (!isRecord(p) || typeof p.char !== 'string' || typeof p.type !== 'string' || typeof p.data !== 'string') {
      throw new BackupError('A picture in this file is damaged.');
    }
    if (kind === 'child' && p.owner === 'shared') throw new BackupError("This child's file is damaged.");
    let bytes: Uint8Array;
    try {
      bytes = fromBase64(p.data);
    } catch {
      throw new BackupError('A picture in this file is damaged.');
    }
    return { owner: readOwner(p.owner, ids), char: p.char, type: p.type, bytes };
  });
  // Files saved before reports existed have no attempts.
  const owners = kind === 'everything' ? new Set([...ids, GUEST]) : ids;
  const attempts = readAttempts(raw.attempts, owners);
  // Files saved before word lists existed have none.
  const wordLists = Array.isArray(raw.wordLists) ? raw.wordLists.map(readWordList) : [];
  const recordings = Array.isArray(raw.recordings) ? raw.recordings.map(readRecording) : [];
  const listIds = new Set(wordLists.map((l) => l.id));
  for (const p of profiles) if (p.wordLists) p.wordLists = p.wordLists.filter((id) => listIds.has(id));
  const clips = Array.isArray(raw.clips) ? raw.clips.map(readClip) : [];
  // Files saved before the OT could reword stroke tips have none.
  const tipWords = Array.isArray(raw.tipWords) ? raw.tipWords.map(readTipWords) : [];
  return { kind, savedAt: typeof raw.savedAt === 'string' ? raw.savedAt : '', profiles, pictures, attempts, wordLists, recordings, clips, tipWords };
}

export interface RestorePlan {
  /** The full list of children after the restore. */
  profiles: Profile[];
  pictures: PictureRecord[];
  attempts: Attempt[];
  /** The full list of word lists after the restore. */
  wordLists: WordList[];
  recordings: RecordingRecord[];
  clips: ClipRecord[];
  tipWords: TipWordsRecord[];
  /** Picture, attempt and recording keys to delete before the file's are written. */
  deleteKeys: string[];
}

/**
 * What restoring `backup` does to a device holding `current` children and
 * `lists`, with its pictures, attempts and recordings under `keys`. A whole
 * backup replaces every child, picture, word list and recording. A child's
 * file adds that child, or replaces the same child brought back from an
 * earlier file, and leaves everyone else alone. Its word lists are added, or
 * replace the same lists, and its recordings replace the device's recordings
 * of the same words. Its recordings of characters, and her words for stroke
 * tips, are added only where the device has none, so restoring a child never
 * replaces the OT's voice or words already on the device.
 */
export function planRestore(backup: Backup, current: Profile[], keys: string[], lists: WordList[] = []): RestorePlan {
  const { pictures, attempts, recordings } = backup;
  if (backup.kind === 'everything') {
    const deleteKeys = keys.filter(
      (k) => readPictureKey(k) || k.startsWith('attempt:') || readRecordingKey(k) !== null || readClipKey(k) !== null || readOwnTipKey(k) !== null,
    );
    return { profiles: backup.profiles, pictures, attempts, wordLists: backup.wordLists, recordings, clips: backup.clips, tipWords: backup.tipWords, deleteKeys };
  }
  const child = backup.profiles[0]!;
  const at = current.findIndex((p) => p.id === child.id);
  const profiles = at === -1 ? [...current, child] : current.map((p, i) => (i === at ? child : p));
  const deleteKeys = keys.filter((k) => {
    if (k.startsWith(attemptPrefix(child.id))) return true;
    const read = readPictureKey(k);
    return read !== null && read.owner !== 'shared' && read.owner.child === child.id;
  });
  const incoming = new Map(backup.wordLists.map((l) => [l.id, l]));
  const kept = lists.map((l) => incoming.get(l.id) ?? l);
  const added = backup.wordLists.filter((l) => !lists.some((m) => m.id === l.id));
  const held = new Set(keys);
  const clips = backup.clips.filter((c) => !held.has(clipKey(c.kind, c.char)));
  const tipWords = backup.tipWords.filter((w) => !held.has(ownTipKey(w.char, w.slot)));
  return { profiles, pictures, attempts, wordLists: [...kept, ...added], recordings, clips, tipWords, deleteKeys };
}
