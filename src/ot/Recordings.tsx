import { useEffect, useRef, useState, type ReactNode } from 'react';
import { findCharacter, SHAPES } from '../letters/shapes.ts';
import { cleanOwnTip, tipFor, tipPhrases, type OwnTips, type StrokeTip, type TipSlot } from '../letters/tips.ts';
import { hasLeftHandedForm, VICTORIAN_LETTERS, type LetterVariant } from '../letters/victorian.ts';
import { clipKey, tipClipKind, type ClipKind } from '../sound/clips.ts';
import { forgetClip, playRecording } from '../sound/voice.ts';
import { allClips, deleteClip, loadClip, saveClip } from '../storage/clips.ts';
import { deleteOwnTip, loadOwnTips, saveOwnTip } from '../storage/tips.ts';
import { LetterGlyph } from '../ui/LetterGlyph.tsx';
import { recordingUnavailable, startRecording, type Recording } from '../words/audio.ts';

type Group = 'lower' | 'capital' | 'numeral' | 'shape';

const GROUPS: { id: Group; title: string; chars: readonly { char: string; name: string }[] }[] = [
  { id: 'lower', title: 'Lower case', chars: VICTORIAN_LETTERS.filter((l) => l.kind === 'lower') },
  { id: 'capital', title: 'Capitals', chars: VICTORIAN_LETTERS.filter((l) => l.kind === 'capital') },
  { id: 'numeral', title: 'Numerals', chars: VICTORIAN_LETTERS.filter((l) => l.kind === 'numeral') },
  { id: 'shape', title: 'Shapes', chars: SHAPES },
];

/**
 * A recording longer than this stops by itself, in case Stop is forgotten.
 * A tip says a sentence for each stroke, so it is given longer than a name.
 */
const LONGEST_MS: Record<ClipKind, number> = { name: 5000, sound: 5000, tip: 12_000, 'tip-left': 12_000 };

/** What each recording is called on the page: its heading, and its name in "t's ...". */
const LABELS: Record<ClipKind, [string, string]> = {
  name: ['Name', 'name'],
  sound: ['Sound', 'sound'],
  tip: ['Tip', 'tip'],
  'tip-left': ['Left-handed tip', 'left-handed tip'],
};

/** The form a tip slot's words are written for: unjoined, in that slot's hand. */
const slotVariant = (slot: TipSlot): LetterVariant => ({ form: 'unjoined', hand: slot });

interface Taking {
  key: string;
  stop: () => void;
}

/**
 * The OT's own voice for each character's name, and each letter's sound,
 * played in place of the device's voice; and each character's stroke tip, in
 * her own words and her own voice.
 */
export function RecordingsPage({ onBack }: { onBack: () => void }) {
  const [group, setGroup] = useState<Group>('lower');
  const [have, setHave] = useState<Set<string>>(new Set());
  const [own, setOwn] = useState<OwnTips>(new Map());
  /** The tip whose words are open for changing, by its recording key. */
  const [editing, setEditing] = useState<string | null>(null);
  const [taking, setTaking] = useState<Taking | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const takingRef = useRef<Taking | null>(null);
  takingRef.current = taking;

  const refresh = () => allClips().then((all) => setHave(new Set(all.map((r) => clipKey(r.kind, r.char)))));
  const refreshWords = () => loadOwnTips().then(setOwn);
  useEffect(() => {
    void refresh();
    void refreshWords();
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
    timer = window.setTimeout(stop, LONGEST_MS[kind]);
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
  const label = (kind: ClipKind, name: string) => `${name}'s ${LABELS[kind][1]}`;

  /** Record, Stop, Play and Delete for one recording; `extra` follows them. */
  const slot = (kind: ClipKind, char: string, name: string, extra?: ReactNode) => {
    const key = clipKey(kind, char);
    const isTaking = taking?.key === key;
    const kept = have.has(key);
    return (
      <div key={kind} className="recording-slot" role="group" aria-label={label(kind, name)}>
        <span className="recording-kind">{LABELS[kind][0]}</span>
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
        {extra}
      </div>
    );
  };

  /** A tip's recording, its words as a child sees them, and the form that changes them. */
  const tipBlock = (tipSlot: TipSlot, char: string, name: string) => {
    const kind = tipClipKind(tipSlot);
    const key = clipKey(kind, char);
    const character = findCharacter(char, slotVariant(tipSlot))!;
    const tip = tipFor(character, slotVariant(tipSlot), own)!;
    const words = (
      <button type="button" aria-expanded={editing === key} onClick={() => setEditing(editing === key ? null : key)}>
        Words
      </button>
    );
    return (
      <div key={kind} className="recording-tip">
        {slot(kind, char, name, words)}
        {editing === key ? (
          <TipWords
            label={label(kind, name)}
            tip={tip}
            count={character.strokes.length}
            onSave={async (words) => {
              await saveOwnTip(char, tipSlot, words);
              await refreshWords();
              setEditing(null);
            }}
            onBuiltIn={async () => {
              await deleteOwnTip(char, tipSlot);
              await refreshWords();
              setEditing(null);
            }}
            onCancel={() => setEditing(null)}
          />
        ) : (
          <TipText tip={tip} />
        )}
      </div>
    );
  };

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
          character opens. Under Say in the tracing settings, choose whether a letter says its name, or its name then its sound; a letter
          with no sound recorded says its name alone. Recordings stay on this device and go into backup files.
        </p>
        <p className="hint">
          Each character's Tip is the words a child sees and hears as the demo hand draws it. Words changes them to the words your children
          know, a line for each stroke. Record yourself reading the tip and it plays with the demo in place of the device's voice. Joined
          letters use your words with their own start, said by the device's voice.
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
              <div className="recording-slots">
                {kinds.map((kind) => slot(kind, char, name))}
                {tipBlock('right', char, name)}
                {hasLeftHandedForm(char) && tipBlock('left', char, name)}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}

/** A tip's words as the trace screen's strip shows them: a numbered line per stroke, when there are two or more. */
function TipText({ tip }: { tip: StrokeTip }) {
  const phrases = tipPhrases(tip);
  return (
    <div className="recording-tip-words" data-testid="tip-words">
      {phrases.length === 1 ? (
        <p>{phrases[0]}</p>
      ) : (
        <ol>
          {phrases.map((p, i) => (
            <li key={i}>{p}</li>
          ))}
        </ol>
      )}
      {tip.own && <span className="recording-own">Your words</span>}
    </div>
  );
}

/**
 * Changes a tip's words: the start sentence, said while the hand waits on the
 * green dot, then a line for each stroke. Use the built-in words drops hers.
 */
function TipWords(props: {
  label: string;
  tip: StrokeTip;
  count: number;
  onSave: (words: { start: string; strokes: string[] }) => Promise<void>;
  onBuiltIn: () => Promise<void>;
  onCancel: () => void;
}) {
  const { label, tip, count, onSave, onBuiltIn, onCancel } = props;
  const [start, setStart] = useState(tip.start);
  const [strokes, setStrokes] = useState(tip.strokes);
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <form
      className="tip-editor"
      aria-label={`Words for ${label}`}
      onSubmit={(e) => {
        e.preventDefault();
        const words = cleanOwnTip({ start, strokes }, count);
        if (!words) {
          setProblem(count > 1 ? 'Write where to start, and words for every stroke after the first.' : 'Write where to start.');
          return;
        }
        void onSave(words);
      }}
    >
      <label className="field">
        Start, said while the hand waits on the green dot
        <input value={start} onChange={(e) => setStart(e.target.value)} />
      </label>
      {strokes.map((words, i) => (
        <label key={i} className="field">
          {i === 0 ? (count > 1 ? 'Stroke 1, after the start (can be left empty)' : 'Then (can be left empty)') : `Stroke ${i + 1}`}
          <input value={words} onChange={(e) => setStrokes(strokes.map((w, j) => (j === i ? e.target.value : w)))} />
        </label>
      ))}
      {problem && (
        <p className="ot-status pin-error" role="alert">
          {problem}
        </p>
      )}
      <div className="row">
        <button type="submit" className="primary">
          Save words
        </button>
        {tip.own && (
          <button type="button" onClick={() => void onBuiltIn()}>
            Use the built-in words
          </button>
        )}
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
