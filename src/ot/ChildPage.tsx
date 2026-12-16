import { useState } from 'react';
import { VICTORIAN_LETTERS } from '../letters/victorian.ts';
import { GameSettings } from '../games/GameSettings.tsx';
import { SettingsPanel } from '../ui/SettingsPanel.tsx';
import { saveChildFile, useSendBackup } from './Backup.tsx';
import type { WordList } from '../words/model.ts';
import { clearProgress, describeTask, setTask, TASK_TIMES, type Profile } from './model.ts';

interface Props {
  profile: Profile;
  wordLists: WordList[];
  tracing: boolean;
  onChange: (p: Profile) => void;
  onTraceAs: () => void;
  onPictures: () => void;
  onWorksheets: () => void;
  onReport: () => void;
  onDelete: () => void;
  onBack: () => void;
}

function TaskEditor({ profile, onChange }: { profile: Profile; onChange: (p: Profile) => void }) {
  const [letters, setLetters] = useState<string[]>(profile.task?.letters ?? []);
  const [times, setTimes] = useState<number>(profile.task?.times ?? 1);
  const toggle = (c: string) => setLetters(letters.includes(c) ? letters.filter((l) => l !== c) : [...letters, c]);
  return (
    <section className="ot-panel">
      <h2>Task</h2>
      <p className="hint" data-testid="task-summary">
        {describeTask(profile.task)}
      </p>
      <fieldset className="choice-group">
        <legend>Letters</legend>
        {VICTORIAN_LETTERS.map((l) => (
          <label key={l.char} className={letters.includes(l.char) ? 'chip chip-on' : 'chip'}>
            <input type="checkbox" checked={letters.includes(l.char)} onChange={() => toggle(l.char)} />
            {l.char}
          </label>
        ))}
      </fieldset>
      <fieldset className="choice-group">
        <legend>Times each</legend>
        {TASK_TIMES.map((n) => (
          <label key={n} className={n === times ? 'chip chip-on' : 'chip'}>
            <input type="radio" name="times" checked={n === times} onChange={() => setTimes(n)} />
            {n}
          </label>
        ))}
      </fieldset>
      <div className="row">
        <button type="button" className="primary" disabled={letters.length === 0} onClick={() => onChange({ ...profile, task: setTask(letters, times) })}>
          Set task
        </button>
        {profile.task && (
          <>
            <button type="button" onClick={() => onChange({ ...profile, task: clearProgress(profile.task!) })}>
              Start the task again
            </button>
            <button
              type="button"
              onClick={() => {
                setLetters([]);
                onChange({ ...profile, task: null });
              }}
            >
              Remove task
            </button>
          </>
        )}
      </div>
    </section>
  );
}

/** Which of the OT's word lists the child sees, beside their letters. */
function WordListChoice({ profile, lists, onChange }: { profile: Profile; lists: WordList[]; onChange: (p: Profile) => void }) {
  const given = profile.wordLists ?? [];
  const toggle = (id: string) =>
    onChange({ ...profile, wordLists: given.includes(id) ? given.filter((g) => g !== id) : [...given, id] });
  return (
    <section className="ot-panel">
      <h2>Word lists</h2>
      {lists.length === 0 ? (
        <p className="hint">Make word lists under Word lists on the OT area's front page, then give them to {profile.name} here.</p>
      ) : (
        <fieldset className="choice-group">
          <legend>Lists {profile.name} traces</legend>
          {lists.map((l) => (
            <label key={l.id} className={given.includes(l.id) ? 'chip chip-on' : 'chip'}>
              <input type="checkbox" checked={given.includes(l.id)} onChange={() => toggle(l.id)} />
              {l.name}
            </label>
          ))}
        </fieldset>
      )}
    </section>
  );
}

export function ChildPage({ profile, wordLists, tracing, onChange, onTraceAs, onPictures, onWorksheets, onReport, onDelete, onBack }: Props) {
  const [name, setName] = useState(profile.name);
  const [deleting, setDeleting] = useState(false);
  const saver = useSendBackup();
  return (
    <main className="ot-page">
      <header className="bar">
        <button type="button" onClick={onBack}>
          Back
        </button>
        <span className="bar-title">{profile.name}</span>
        <button type="button" className="primary" onClick={onTraceAs}>
          {tracing ? `Back to ${profile.name}'s tracing` : `Start tracing as ${profile.name}`}
        </button>
      </header>
      <div className="ot-body">
        <section className="ot-panel">
          <h2>Report</h2>
          <p className="hint">Every tracing {profile.name} makes on this device, replayed stroke by stroke, with a summary to print.</p>
          <button type="button" onClick={onReport}>
            {profile.name}'s report
          </button>
        </section>
        <section className="ot-panel">
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault();
              if (name.trim()) onChange({ ...profile, name: name.trim() });
            }}
          >
            <label className="field">
              Name
              <input value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <button type="submit" disabled={!name.trim() || name.trim() === profile.name}>
              Rename
            </button>
          </form>
        </section>
        <TaskEditor key={profile.id} profile={profile} onChange={onChange} />
        <WordListChoice profile={profile} lists={wordLists} onChange={onChange} />
        <section className="ot-panel">
          <h2>Tracing settings</h2>
          <SettingsPanel settings={profile.settings} onChange={(settings) => onChange({ ...profile, settings })} showLock />
        </section>
        <section className="ot-panel">
          <h2>Reward games</h2>
          <GameSettings settings={profile.settings} onChange={(settings) => onChange({ ...profile, settings })} />
        </section>
        <section className="ot-panel">
          <h2>Pictures, worksheets and file</h2>
          <div className="row">
            <button type="button" onClick={onPictures}>
              {profile.name}'s pictures
            </button>
            <button type="button" onClick={onWorksheets}>
              Worksheet for {profile.name}
            </button>
            <button type="button" onClick={() => void saver.make(saveChildFile(profile))}>
              Save this child's file
            </button>
          </div>
          {saver.view}
          <p className="hint">The child's file carries their task, settings, pictures, saved tracings and word lists to another device, such as their family's iPad.</p>
        </section>
        <section className="ot-panel">
          {deleting ? (
            <div className="confirm" role="group" aria-label={`Delete ${profile.name}`}>
              <p>Delete {profile.name}, their task, their own pictures and their saved tracings from this device? Save their file first to keep them.</p>
              <div className="row">
                <button type="button" className="danger" onClick={onDelete}>
                  Delete {profile.name}
                </button>
                <button type="button" onClick={() => setDeleting(false)}>
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button type="button" className="danger-quiet" onClick={() => setDeleting(true)}>
              Delete this child
            </button>
          )}
        </section>
      </div>
    </main>
  );
}
