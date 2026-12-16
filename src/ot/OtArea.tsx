import { useState } from 'react';
import type { Settings } from '../settings.ts';
import { GUEST } from '../reports/attempt.ts';
import { ReportPage } from '../reports/ReportPage.tsx';
import { clearAttempts } from '../storage/attempts.ts';
import { clearChildPictures } from '../storage/pictures.ts';
import { GameSettings } from '../games/GameSettings.tsx';
import { SettingsPanel } from '../ui/SettingsPanel.tsx';
import { BackupPage } from './Backup.tsx';
import { ChildPage } from './ChildPage.tsx';
import { describeTask, newProfile, type PictureOwner, type Profile } from './model.ts';
import { PictureSet } from './PictureSet.tsx';
import { PinGate } from './PinGate.tsx';
import { RecordingsPage } from './Recordings.tsx';
import { WorksheetPage } from '../worksheets/WorksheetPage.tsx';
import type { WordList } from '../words/model.ts';
import { WordListsPage } from '../words/WordListsPage.tsx';

type Page =
  | { name: 'locked' }
  | { name: 'children' }
  | { name: 'child'; id: string }
  | { name: 'pictures'; owner: PictureOwner; back: Page }
  | { name: 'backup' }
  | { name: 'word-lists' }
  | { name: 'recordings' }
  | { name: 'worksheets'; child: string | null; back: Page }
  /** `owner` is a child's id, or GUEST for tracing with no child chosen. */
  | { name: 'report'; owner: string; back: Page }
  | { name: 'change-pin' };

interface Props {
  profiles: Profile[];
  active: string | null;
  /** Tracing settings with no child chosen. */
  guestSettings: Settings;
  onGuestSettings: (s: Settings) => void;
  onProfiles: (profiles: Profile[]) => void;
  wordLists: WordList[];
  onWordLists: (lists: WordList[]) => void;
  onActive: (id: string | null) => void;
  onClose: () => void;
}

/** Everything the OT sets up, behind the PIN. The child sees only the result. */
export function OtArea({ profiles, active, guestSettings, onGuestSettings, onProfiles, wordLists, onWordLists, onActive, onClose }: Props) {
  const [page, setPage] = useState<Page>({ name: 'locked' });
  const [adding, setAdding] = useState('');

  if (page.name === 'locked' || page.name === 'change-pin') {
    const change = page.name === 'change-pin';
    return (
      <PinGate
        key={page.name}
        change={change}
        onOpen={() => setPage({ name: 'children' })}
        onCancel={change ? () => setPage({ name: 'children' }) : onClose}
      />
    );
  }

  if (page.name === 'pictures') {
    const child = page.owner === 'shared' ? null : profiles.find((p) => p.id === (page.owner as { child: string }).child);
    return <PictureSet owner={page.owner} title={child ? `${child.name}'s pictures` : 'Shared pictures'} onBack={() => setPage(page.back)} />;
  }

  if (page.name === 'worksheets') {
    return <WorksheetPage profiles={profiles} initialChild={page.child} onBack={() => setPage(page.back)} />;
  }

  if (page.name === 'report') {
    const child = profiles.find((p) => p.id === page.owner);
    return <ReportPage owner={page.owner} name={child?.name ?? null} variant={child?.settings ?? guestSettings} onBack={() => setPage(page.back)} />;
  }

  if (page.name === 'recordings') {
    return <RecordingsPage onBack={() => setPage({ name: 'children' })} />;
  }

  if (page.name === 'backup') {
    return (
      <BackupPage
        profiles={profiles}
        onRestored={(restored) => {
          onProfiles(restored.profiles);
          onWordLists(restored.wordLists);
        }}
        onBack={() => setPage({ name: 'children' })}
      />
    );
  }

  if (page.name === 'word-lists') {
    return <WordListsPage lists={wordLists} onLists={onWordLists} onBack={() => setPage({ name: 'children' })} />;
  }

  // A child no longer on this device falls through to the list of children.
  const profile = page.name === 'child' ? profiles.find((p) => p.id === page.id) : undefined;
  if (page.name === 'child' && profile) {
    return (
      <ChildPage
        profile={profile}
        wordLists={wordLists}
        tracing={active === profile.id}
        onChange={(p) => onProfiles(profiles.map((q) => (q.id === p.id ? p : q)))}
        onTraceAs={() => {
          onActive(profile.id);
          onClose();
        }}
        onPictures={() => setPage({ name: 'pictures', owner: { child: profile.id }, back: page })}
        onWorksheets={() => setPage({ name: 'worksheets', child: profile.id, back: page })}
        onReport={() => setPage({ name: 'report', owner: profile.id, back: page })}
        onDelete={() => {
          if (active === profile.id) onActive(null);
          onProfiles(profiles.filter((p) => p.id !== profile.id));
          void clearChildPictures(profile.id);
          void clearAttempts(profile.id);
          setPage({ name: 'children' });
        }}
        onBack={() => setPage({ name: 'children' })}
      />
    );
  }

  const current = profiles.find((p) => p.id === active);
  return (
    <main className="ot-page">
      <header className="bar">
        <button type="button" onClick={onClose}>
          Close
        </button>
        <span className="bar-title">OT area</span>
        <button type="button" onClick={() => setPage({ name: 'change-pin' })}>
          Change PIN
        </button>
      </header>
      <div className="ot-body">
        <p className="ot-status" data-testid="tracing-as">
          {current ? `${current.name} is tracing on this device.` : 'No child chosen: tracing uses the shared pictures and shows every letter.'}{' '}
          {current && (
            <button type="button" onClick={() => onActive(null)}>
              Trace with no child chosen
            </button>
          )}
        </p>
        <section className="ot-panel">
          <h2>Children</h2>
          {profiles.length === 0 && <p className="hint">Add a child to set their task, settings and pictures.</p>}
          <ul className="child-list">
            {profiles.map((p) => (
              <li key={p.id}>
                <button type="button" className="child-row" onClick={() => setPage({ name: 'child', id: p.id })}>
                  <strong>{p.name}</strong>
                  <span className="hint">{describeTask(p.task)}</span>
                  {p.id === active && <span className="badge">Tracing now</span>}
                </button>
              </li>
            ))}
          </ul>
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault();
              if (!adding.trim()) return;
              const child = newProfile(adding);
              onProfiles([...profiles, child]);
              setAdding('');
              setPage({ name: 'child', id: child.id });
            }}
          >
            <label className="field">
              Child's name
              <input value={adding} onChange={(e) => setAdding(e.target.value)} />
            </label>
            <button type="submit" className="primary" disabled={!adding.trim()}>
              Add child
            </button>
          </form>
        </section>
        <section className="ot-panel">
          <h2>Tracing with no child chosen</h2>
          <SettingsPanel settings={guestSettings} onChange={onGuestSettings} showLock />
          <button type="button" onClick={() => setPage({ name: 'report', owner: GUEST, back: { name: 'children' } })}>
            Report for tracing with no child chosen
          </button>
        </section>
        <section className="ot-panel">
          <h2>Reward games with no child chosen</h2>
          <GameSettings settings={guestSettings} onChange={onGuestSettings} />
        </section>
        <section className="ot-panel">
          <h2>Pictures, words, voice, worksheets and files</h2>
          <div className="row">
            <button type="button" onClick={() => setPage({ name: 'pictures', owner: 'shared', back: { name: 'children' } })}>
              Shared pictures
            </button>
            <button type="button" onClick={() => setPage({ name: 'word-lists' })}>
              Word lists
            </button>
            <button type="button" onClick={() => setPage({ name: 'recordings' })}>
              Voice recordings
            </button>
            <button type="button" onClick={() => setPage({ name: 'worksheets', child: null, back: { name: 'children' } })}>
              Worksheets
            </button>
            <button type="button" onClick={() => setPage({ name: 'backup' })}>
              Backup and sharing
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}
