import { useEffect, useState } from 'react';
import { findLetter, VICTORIAN_LETTERS } from './letters/victorian.ts';
import { letterDone, recordFinish, taskDone, type Profile, type Task } from './ot/model.ts';
import { OtArea } from './ot/OtArea.tsx';
import { loadSettings, saveSettings, type Settings } from './settings.ts';
import { moveFirstBuildPictures } from './storage/pictures.ts';
import { loadActiveChild, loadProfiles, saveActiveChild, saveProfiles } from './storage/profiles.ts';
import { TraceScreen } from './ui/TraceScreen.tsx';
import { SpeedCheck } from './ui/SpeedCheck.tsx';
import { SettingsPanel } from './ui/SettingsPanel.tsx';
import { usePictureUrl } from './ui/usePicture.ts';
import { LetterGlyph } from './ui/LetterGlyph.tsx';

type Screen = { name: 'home' } | { name: 'trace'; char: string } | { name: 'speed' } | { name: 'ot' };

export interface AppStatus {
  storage: 'kept' | 'may-be-cleared' | 'unknown';
  offline: 'ready' | 'not-yet' | 'unsupported';
}

export function App({ status }: { status: AppStatus }) {
  const [screen, setScreen] = useState<Screen>({ name: 'home' });
  const [guestSettings, setGuestSettings] = useState<Settings>(loadSettings);
  const [profiles, setProfiles] = useState<Profile[] | null>(null);
  const [activeId, setActiveId] = useState<string | null>(loadActiveChild);

  useEffect(() => saveSettings(guestSettings), [guestSettings]);
  useEffect(() => {
    void moveFirstBuildPictures()
      .catch(() => undefined)
      .then(loadProfiles)
      .then(setProfiles, () => setProfiles([]));
  }, []);

  const child = profiles?.find((p) => p.id === activeId) ?? null;
  const settings = child?.settings ?? guestSettings;

  const changeProfiles = (next: Profile[]) => {
    setProfiles(next);
    void saveProfiles(next);
  };
  const changeChild = (p: Profile) => changeProfiles((profiles ?? []).map((q) => (q.id === p.id ? p : q)));
  const changeActive = (id: string | null) => {
    setActiveId(id);
    saveActiveChild(id);
  };
  const home = () => setScreen({ name: 'home' });

  if (profiles === null) return null;

  if (screen.name === 'ot') {
    return <OtArea profiles={profiles} active={child?.id ?? null} onProfiles={changeProfiles} onActive={changeActive} onClose={home} />;
  }
  if (screen.name === 'trace') {
    return (
      <TraceScreen
        char={screen.char}
        settings={settings}
        child={child?.id ?? null}
        onBack={home}
        onFinished={(c) => {
          if (child?.task) changeChild({ ...child, task: recordFinish(child.task, c) });
        }}
      />
    );
  }
  if (screen.name === 'speed') {
    return <SpeedCheck settings={settings} onBack={home} />;
  }

  const task = child?.task ?? null;
  // A file from a newer build may set letters this build does not have yet.
  const letters = task ? task.letters.filter((c) => findLetter(c)) : VICTORIAN_LETTERS.map((l) => l.char);
  return (
    <main className="home">
      <header className="home-head">
        <h1>{child ? `${child.name}'s letters` : 'Trace a letter'}</h1>
        <button type="button" className="ot-button" onClick={() => setScreen({ name: 'ot' })}>
          OT area
        </button>
      </header>
      {task && taskDone(task) && (
        <p className="task-done" role="status">
          All done. Great tracing!
        </p>
      )}
      <div className="letter-tiles">
        {letters.map((c) => (
          <LetterTile key={c} char={c} child={child?.id ?? null} task={task} onOpen={() => setScreen({ name: 'trace', char: c })} />
        ))}
      </div>
      <SettingsPanel settings={settings} onChange={(s) => (child ? changeChild({ ...child, settings: s }) : setGuestSettings(s))} />
      <button type="button" className="wide-button" onClick={() => setScreen({ name: 'speed' })}>
        Pencil speed check
      </button>
      <p className="status" data-testid="status">
        {status.offline === 'ready' ? 'Works offline. ' : status.offline === 'not-yet' ? 'Getting ready to work offline. ' : 'Offline use needs a secure (https) address. '}
        {status.storage === 'kept'
          ? 'Saved pictures are kept on this device.'
          : status.storage === 'may-be-cleared'
            ? 'Add the app to the Home Screen so saved pictures are kept.'
            : ''}
      </p>
    </main>
  );
}

function LetterTile({ char, child, task, onOpen }: { char: string; child: string | null; task: Task | null; onOpen: () => void }) {
  const url = usePictureUrl(child, char);
  const done = task ? (task.done[char] ?? 0) : 0;
  const finished = task ? letterDone(task, char) : false;
  return (
    <button
      type="button"
      className={finished ? 'letter-tile letter-tile-done' : 'letter-tile'}
      onClick={onOpen}
      aria-label={task ? `Trace ${char}, ${done} of ${task.times} done` : `Trace ${char}`}
    >
      <LetterGlyph char={char} />
      {url && <img className="letter-picture" src={url} alt="" />}
      {task && (
        <span className="ticks" aria-hidden="true">
          {Array.from({ length: task.times }, (_, i) => (
            <span key={i} className={i < done ? 'tick tick-on' : 'tick'}>
              {i < done ? '✓' : ''}
            </span>
          ))}
        </span>
      )}
    </button>
  );
}
