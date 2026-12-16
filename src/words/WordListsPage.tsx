import { useEffect, useRef, useState } from 'react';
import { wordId } from '../letters/words.ts';
import { deleteRecording, loadRecording, recordedWords, saveRecording } from '../storage/words.ts';
import { LetterGlyph } from '../ui/LetterGlyph.tsx';
import { playAudio, recordingUnavailable, startRecording, type Recording } from './audio.ts';
import { newWordList, parseWords, type ParsedWords, type WordList } from './model.ts';

interface Props {
  lists: WordList[];
  onLists: (lists: WordList[]) => void;
  onBack: () => void;
}

/** Text typed into the words box, or read from a chosen .txt or .csv file into it. */
function WordsInput({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <>
      <label className="field field-wide">
        {label}
        <textarea rows={4} value={value} onChange={(e) => onChange(e.target.value)} placeholder="One word per line, or separated by spaces or commas" />
      </label>
      <label className="bar-button">
        Import a file
        <input
          type="file"
          accept=".txt,.csv,text/plain,text/csv"
          hidden
          data-testid="import-words"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) void file.text().then((text) => onChange(value.trim() ? `${value.trim()}\n${text}` : text));
          }}
        />
      </label>
    </>
  );
}

function Rejected({ parsed }: { parsed: ParsedWords }) {
  if (parsed.rejected.length === 0) return null;
  return (
    <p className="ot-status pin-error" role="alert">
      Left out: {parsed.rejected.map((r) => `${r.word} (${r.reason})`).join(', ')}.
    </p>
  );
}

/** Record, play and delete the OT's recording of one word. */
function WordRow({ word, recorded, onRecorded, onRemove }: { word: string; recorded: boolean; onRecorded: () => void; onRemove: () => void }) {
  const [recording, setRecording] = useState<Recording | null>(null);
  const [error, setError] = useState<string | null>(null);
  const live = useRef<Recording | null>(null);
  useEffect(() => () => live.current?.cancel(), []);

  const start = async () => {
    const why = recordingUnavailable();
    if (why) return setError(why);
    try {
      const r = await startRecording();
      live.current = r;
      setRecording(r);
      setError(null);
    } catch {
      setError('The microphone was not allowed. Allow it for this app in the iPad’s Settings, then try again.');
    }
  };
  const stop = async () => {
    if (!recording) return;
    const audio = await recording.stop();
    live.current = null;
    setRecording(null);
    await saveRecording(word, audio);
    onRecorded();
  };
  const play = async () => {
    const audio = await loadRecording(word);
    if (audio && !(await playAudio(audio))) setError('This recording cannot play in this browser. Record it again here.');
  };

  return (
    <li className="word-row" data-testid={`word-${word}`}>
      <span className="word-face">
        <LetterGlyph char={wordId(word)} />
        <span className="visually-hidden">{word}</span>
      </span>
      <span className="word-recorded">{recording ? 'Recording…' : recorded ? 'Recorded' : 'Device voice'}</span>
      <div className="row">
        {recording ? (
          <button type="button" className="danger" onClick={() => void stop()} aria-label={`Stop recording ${word}`}>
            Stop
          </button>
        ) : (
          <button type="button" onClick={() => void start()} aria-label={`Record ${word}`}>
            {recorded ? 'Record again' : 'Record'}
          </button>
        )}
        {recorded && !recording && (
          <>
            <button type="button" onClick={() => void play()} aria-label={`Play ${word}`}>
              Play
            </button>
            <button type="button" onClick={() => void deleteRecording(word).then(onRecorded)} aria-label={`Delete the recording of ${word}`}>
              Delete recording
            </button>
          </>
        )}
        <button type="button" className="danger-quiet" onClick={onRemove} aria-label={`Remove ${word} from the list`}>
          Remove
        </button>
      </div>
      {error && (
        <p className="ot-status pin-error" role="alert">
          {error}
        </p>
      )}
    </li>
  );
}

function ListEditor({ list, onChange, onDelete, onBack }: { list: WordList; onChange: (l: WordList) => void; onDelete: () => void; onBack: () => void }) {
  const [name, setName] = useState(list.name);
  const [adding, setAdding] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [recorded, setRecorded] = useState<Set<string>>(new Set());
  const [version, setVersion] = useState(0);
  useEffect(() => {
    void recordedWords().then(setRecorded);
  }, [version]);
  const parsed = parseWords(adding);
  const fresh = parsed.words.filter((w) => !list.words.includes(w));

  return (
    <main className="ot-page">
      <header className="bar">
        <button type="button" onClick={onBack}>
          Back
        </button>
        <span className="bar-title">{list.name}</span>
      </header>
      <div className="ot-body">
        <section className="ot-panel">
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault();
              if (name.trim()) onChange({ ...list, name: name.trim() });
            }}
          >
            <label className="field">
              List name
              <input value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <button type="submit" disabled={!name.trim() || name.trim() === list.name}>
              Rename
            </button>
          </form>
        </section>
        <section className="ot-panel">
          <h2>Words</h2>
          <p className="hint">
            Record each word in your own voice; a child hears it when the word opens. Words without a recording are said by the device's voice.
            One recording serves the word in every list.
          </p>
          {list.words.length === 0 && <p className="hint">This list has no words yet.</p>}
          <ul className="word-list" aria-label={`Words in ${list.name}`}>
            {list.words.map((w) => (
              <WordRow
                key={w}
                word={w}
                recorded={recorded.has(w)}
                onRecorded={() => setVersion((v) => v + 1)}
                onRemove={() => onChange({ ...list, words: list.words.filter((x) => x !== w) })}
              />
            ))}
          </ul>
          <WordsInput label="Add words" value={adding} onChange={setAdding} />
          <Rejected parsed={parsed} />
          <button
            type="button"
            className="primary"
            disabled={fresh.length === 0}
            onClick={() => {
              onChange({ ...list, words: [...list.words, ...fresh] });
              setAdding('');
            }}
          >
            {fresh.length > 1 ? `Add ${fresh.length} words` : 'Add word'}
          </button>
        </section>
        <section className="ot-panel">
          {deleting ? (
            <div className="confirm" role="group" aria-label={`Delete ${list.name}`}>
              <p>Delete the list {list.name}? Children it was given to stop seeing it. Recordings stay for the same words in other lists.</p>
              <div className="row">
                <button type="button" className="danger" onClick={onDelete}>
                  Delete {list.name}
                </button>
                <button type="button" onClick={() => setDeleting(false)}>
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button type="button" className="danger-quiet" onClick={() => setDeleting(true)}>
              Delete this list
            </button>
          )}
        </section>
      </div>
    </main>
  );
}

/** The OT's word lists: made by typing or importing, each word with an optional recording. */
export function WordListsPage({ lists, onLists, onBack }: Props) {
  const [open, setOpen] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [words, setWords] = useState('');
  const parsed = parseWords(words);

  const list = lists.find((l) => l.id === open);
  if (list) {
    return (
      <ListEditor
        key={list.id}
        list={list}
        onChange={(l) => onLists(lists.map((m) => (m.id === l.id ? l : m)))}
        onDelete={() => {
          onLists(lists.filter((m) => m.id !== list.id));
          setOpen(null);
        }}
        onBack={() => setOpen(null)}
      />
    );
  }

  return (
    <main className="ot-page">
      <header className="bar">
        <button type="button" onClick={onBack}>
          Back
        </button>
        <span className="bar-title">Word lists</span>
      </header>
      <div className="ot-body">
        <section className="ot-panel">
          <h2>Lists</h2>
          {lists.length === 0 && <p className="hint">Make a list of words for children to trace, then give it to them on their page.</p>}
          <ul className="child-list">
            {lists.map((l) => (
              <li key={l.id}>
                <button type="button" className="child-row" onClick={() => setOpen(l.id)}>
                  <strong>{l.name}</strong>
                  <span className="hint">{l.words.length === 0 ? 'No words yet' : l.words.join(', ')}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
        <section className="ot-panel">
          <h2>New list</h2>
          <p className="hint">Type the words or import a text or CSV file, such as a column saved from a spreadsheet. Letters and numerals only, up to 12 each.</p>
          <label className="field">
            List name
            <input value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <WordsInput label="Words" value={words} onChange={setWords} />
          <Rejected parsed={parsed} />
          <button
            type="button"
            className="primary"
            disabled={!name.trim()}
            onClick={() => {
              const made = newWordList(name, parsed.words);
              onLists([...lists, made]);
              setName('');
              setWords('');
              setOpen(made.id);
            }}
          >
            Make list{parsed.words.length > 0 && ` of ${parsed.words.length} ${parsed.words.length === 1 ? 'word' : 'words'}`}
          </button>
        </section>
      </div>
    </main>
  );
}
