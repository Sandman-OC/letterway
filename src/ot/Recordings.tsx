import { useEffect, useRef, useState } from 'react';
import { SHAPES } from '../letters/shapes.ts';
import { VICTORIAN_LETTERS } from '../letters/victorian.ts';
import { clipKey, type ClipKind } from '../sound/clips.ts';
import { forgetClip, playRecording } from '../sound/voice.ts';
import { allClips, deleteClip, loadClip, saveClip } from '../storage/clips.ts';
import { LetterGlyph } from '../ui/LetterGlyph.tsx';
import { recordingUnavailable, startRecording, type Recording } from '../words/audio.ts';

type Group = 'lower' | 'capital' | 'numeral' | 'shape';

const GROUPS: { id: Group; title: string; chars: readonly { char: string; name: string }[] }[] = [
  { id: 'lower', title: 'Lower case', chars: VICTORIAN_LETTERS.filter((l) => l.kind === 'lower') },
  { id: 'capital', title: 'Capitals', chars: VICTORIAN_LETTERS.filter((l) => l.kind === 'capital') },
  { id: 'numeral', title: 'Numerals', chars: VICTORIAN_LETTERS.filter((l) => l.kind === 'numeral') },
  { id: 'shape', title: 'Shapes', chars: SHAPES },
];

/** A recording longer than this stops by itself, in case Stop is forgotten. */
const LONGEST_MS = 5000;

interface Taking {
  key: string;
  stop: () => void;
}

/** The OT's own voice for each character's name, and each letter's sound. Played in place of the device's voice. */
export function RecordingsPage({ onBack }: { onBack: () => void }) {
  const [group, setGroup] = useState<Group>('lower');
  const [have, setHave] = useState<Set<string>>(new Set());
  const [taking, setTaking] = useState<Taking | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const takingRef = useRef<Taking | null>(null);
  takingRef.current = taking;

  const refresh = () => allClips().then((all) => setHave(new Set(all.map((r) => clipKey(r.kind, r.char)))));
  useEffect(() => {
    void refresh();
    // Leaving the page mid-recording stops it, and turns the microphone off.
    return () => takingRef.current?.stop();
  }, []);

  const record = async (kind: ClipKind, char: string) => {
    setMessage(null);
    let recording: Recording;
    try {
      recording = await startRecording();
    } catch {
      setMessage('The microphone could not be used. Allow it for this app in Settings, then try again.');
      return;
    }
    let timer = 0;
    let stopped = false;
    // Stop can come from the button, the time limit or leaving the page; the recorder stops once.
    const stop = () => {
      if (stopped) return;
      stopped = true;
      window.clearTimeout(timer);
      setTaking(null);
      void recording.stop().then(async (clip) => {
        if (clip.size === 0) return;
        await saveClip(kind, char, clip);
        forgetClip(kind, char);
        await refresh();
      });
    };
    timer = window.setTimeout(stop, LONGEST_MS);
    setTaking({ key: clipKey(kind, char), stop });
  };

  const play = async (kind: ClipKind, char: string) => {
    const stored = await loadClip(kind, char);
    if (stored && !(await playRecording(kind, char, stored))) setMessage('This recording could not be played on this device.');
  };

  const remove = async (kind: ClipKind, char: string) => {
    await deleteClip(kind, char);
    forgetClip(kind, char);
    await refresh();
  };

  const unavailable = recordingUnavailable();
  const current = GROUPS.find((g) => g.id === group)!;
  const kinds: ClipKind[] = group === 'lower' || group === 'capital' ? ['name', 'sound'] : ['name'];
  const label = (kind: ClipKind, name: string) => (kind === 'name' ? `${name}'s name` : `${name}'s sound`);

  return (
    <main className="ot-page">
      <header className="bar">
        <button type="button" onClick={onBack}>
          Back
        </button>
        <span className="bar-title">Voice recordings</span>
      </header>
      <div className="ot-body">
        <p className="hint">
          Record your own voice saying each character's name, and each letter's sound. A recording plays in place of the device's voice when the
          character opens. Under Say in the tracing settings, choose whether a letter says its name or its sound; a letter with no sound recorded
          says its name. Recordings stay on this device and go into backup files.
        </p>
        {unavailable && (
          <p className="ot-status pin-error" role="alert">
            {unavailable}
          </p>
        )}
        {message && (
          <p className="ot-status pin-error" role="alert">
            {message}
          </p>
        )}
        <fieldset className="choice-group">
          <legend>Characters</legend>
          {GROUPS.map((g) => (
            <label key={g.id} className={g.id === group ? 'chip chip-on' : 'chip'}>
              <input type="radio" name="recording-group" checked={g.id === group} onChange={() => setGroup(g.id)} />
              {g.title}
            </label>
          ))}
        </fieldset>
        <ul className="recording-list">
          {current.chars.map(({ char, name }) => (
            <li key={char} className="recording-row" data-testid={`recording-row-${char}`}>
              <span className="recording-glyph">
                <LetterGlyph char={char} />
              </span>
              {kinds.map((kind) => {
                const key = clipKey(kind, char);
                const isTaking = taking?.key === key;
                const kept = have.has(key);
                return (
                  <div key={kind} className="recording-slot" role="group" aria-label={label(kind, name)}>
                    <span className="recording-kind">{kind === 'name' ? 'Name' : 'Sound'}</span>
                    {isTaking ? (
                      <button type="button" className="danger recording-live" onClick={taking.stop}>
                        ● Stop
                      </button>
                    ) : (
                      <button type="button" disabled={!!taking || !!unavailable} onClick={() => void record(kind, char)}>
                        Record
                      </button>
                    )}
                    {kept && !isTaking && (
                      <>
                        <button type="button" onClick={() => void play(kind, char)}>
                          Play
                        </button>
                        <button type="button" className="danger-quiet" onClick={() => void remove(kind, char)}>
                          Delete
                        </button>
                      </>
                    )}
                  </div>
                );
              })}
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
