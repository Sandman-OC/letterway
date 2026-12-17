import { useState } from 'react';
import { allAttempts, loadAttempts } from '../storage/attempts.ts';
import { allPictures } from '../storage/pictures.ts';
import { allClips } from '../storage/clips.ts';
import { allOwnTips } from '../storage/tips.ts';
import { restoreBackup } from '../storage/profiles.ts';
import { allRecordings, loadWordLists } from '../storage/words.ts';
import type { WordList } from '../words/model.ts';
import { backupFileName, BackupError, childBackup, encodeBackup, everythingBackup, parseBackup, type Backup } from './backup.ts';
import type { Profile } from './model.ts';
import { sendFile } from './share.ts';

/** Saves a backup file and offers it to the share sheet, or downloads it. */
export function useSendBackup() {
  const [status, setStatus] = useState<{ text: string; retry?: File } | null>(null);
  const send = async (file: File) => {
    const result = await sendFile(file);
    if (result === 'needs-tap') setStatus({ text: `${file.name} is ready.`, retry: file });
    else if (result === 'cancelled') setStatus(null);
    else setStatus({ text: result === 'shared' ? `Shared ${file.name}.` : `Saved ${file.name} to Downloads.` });
  };
  const make = async (build: () => Promise<Backup>) => {
    setStatus({ text: 'Preparing the file…' });
    const backup = await build();
    await send(new File([encodeBackup(backup)], backupFileName(backup), { type: 'application/json' }));
  };
  const view = status && (
    <p className="ot-status" role="status">
      {status.text}{' '}
      {status.retry && (
        <button type="button" className="primary" onClick={() => void send(status.retry!)}>
          Share or save the file
        </button>
      )}
    </p>
  );
  return { make, view };
}

export function saveChildFile(profile: Profile) {
  return async () => childBackup(profile, await allPictures(), await loadAttempts(profile.id), new Date(), await deviceWords(), await allClips(), await allOwnTips());
}

async function deviceWords() {
  return { wordLists: await loadWordLists(), recordings: await allRecordings() };
}

const day = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : `, saved ${d.toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric' })}`;
};

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** "2 children and 3 pictures", with "1 word list" and "1 voice recording" too when the file has any. */
function holds(backup: Backup, withChildren: boolean): string {
  const parts = [
    ...(withChildren ? [count(backup.profiles.length, 'child', 'children')] : []),
    count(backup.pictures.length, 'picture', 'pictures'),
    ...(backup.wordLists.length > 0 ? [count(backup.wordLists.length, 'word list', 'word lists')] : []),
    ...(backup.clips.length > 0 ? [count(backup.clips.length, 'voice recording', 'voice recordings')] : []),
    ...(backup.tipWords.length > 0 ? [count(backup.tipWords.length, 'reworded stroke tip', 'reworded stroke tips')] : []),
  ];
  return parts.length === 1 ? parts[0]! : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}

interface BackupPageProps {
  profiles: Profile[];
  onRestored: (restored: { profiles: Profile[]; wordLists: WordList[] }) => void;
  onBack: () => void;
}

export function BackupPage({ profiles, onRestored, onBack }: BackupPageProps) {
  const saver = useSendBackup();
  const [opened, setOpened] = useState<Backup | null>(null);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);

  const open = async (file: File) => {
    setOpened(null);
    try {
      setOpened(parseBackup(await file.text()));
      setMessage(null);
    } catch (e) {
      setMessage({ text: e instanceof BackupError ? e.message : 'This file could not be read.', error: true });
    }
  };

  const restore = async (backup: Backup) => {
    const next = await restoreBackup(backup, profiles);
    setOpened(null);
    onRestored(next);
    setMessage({
      text:
        backup.kind === 'everything'
          ? `Restored ${holds(next.written, true)}.`
          : `Added ${backup.profiles[0]!.name} with ${holds(next.written, false)}.`,
    });
  };

  let confirm = null;
  if (opened?.kind === 'everything') {
    confirm = (
      <div className="ot-panel confirm" role="group" aria-label="Restore this backup">
        <p>
          This backup holds {holds(opened, true)}
          {day(opened.savedAt)}. Restoring it <strong>replaces every child, picture, word list, recording and stroke tip's words on this device</strong>.
        </p>
        <div className="row">
          <button type="button" className="danger" onClick={() => void restore(opened)}>
            Replace everything
          </button>
          <button type="button" onClick={() => setOpened(null)}>
            Cancel
          </button>
        </div>
      </div>
    );
  } else if (opened?.kind === 'child') {
    const child = opened.profiles[0]!;
    const here = profiles.find((p) => p.id === child.id);
    confirm = (
      <div className="ot-panel confirm" role="group" aria-label="Restore this child">
        <p>
          This is {child.name}'s file, with {holds(opened, false)}
          {day(opened.savedAt)}.{' '}
          {here ? `${here.name} is already on this device; their task, settings and own pictures will be replaced.` : 'The other children on this device stay as they are.'}
        </p>
        <div className="row">
          <button type="button" className={here ? 'danger' : 'primary'} onClick={() => void restore(opened)}>
            {here ? `Replace ${here.name}` : `Add ${child.name}`}
          </button>
          <button type="button" onClick={() => setOpened(null)}>
            Cancel
          </button>
        </div>
      </div>
    );
  }

  return (
    <main className="ot-page">
      <header className="bar">
        <button type="button" onClick={onBack}>
          Back
        </button>
        <span className="bar-title">Backup and sharing</span>
      </header>
      <div className="ot-body">
        <section className="ot-panel">
          <h2>Save a backup</h2>
          <p className="hint">
            One file with every child, their tasks, settings and saved tracings, all pictures, the word lists with their recordings, and your recordings of each character. Keep it in Files or send it to yourself, so nothing is lost if
            this device's storage is cleared. The PIN is not saved in it.
          </p>
          <button type="button" className="primary" onClick={() => void saver.make(async () => everythingBackup(profiles, await allPictures(), await allAttempts(), new Date(), await deviceWords(), await allClips(), await allOwnTips()))}>
            Save everything to a file
          </button>
          {saver.view}
          <p className="hint">To move one child to a family's iPad, open the child and use “Save this child's file”.</p>
        </section>
        <section className="ot-panel">
          <h2>Restore from a file</h2>
          <p className="hint">Open a backup, or a child's file sent from another device.</p>
          <label className="bar-button primary">
            Open a file
            <input
              type="file"
              accept=".json,application/json"
              hidden
              data-testid="open-backup"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) void open(file);
              }}
            />
          </label>
          {confirm}
          {message && (
            <p className={message.error ? 'ot-status pin-error' : 'ot-status'} role={message.error ? 'alert' : 'status'}>
              {message.text}
            </p>
          )}
        </section>
      </div>
    </main>
  );
}
