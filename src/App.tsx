import { useEffect, useState } from 'react';
import { findCharacter, SHAPES } from './letters/shapes.ts';
import { VICTORIAN_LETTERS, type LetterVariant } from './letters/victorian.ts';
import { letterDone, recordFinish, taskDone, type Profile, type Task } from './ot/model.ts';
import { OtArea } from './ot/OtArea.tsx';
import { loadGuestProgress, recordTracing, saveGuestProgress, starsFor, type Finish, type Progress } from './play/stars.ts';
import { loadSettings, saveSettings, type Settings } from './settings.ts';
import { moveFirstBuildPictures } from './storage/pictures.ts';
import { loadActiveChild, loadProfiles, saveActiveChild, saveProfiles } from './storage/profiles.ts';
import { Stars, TraceScreen } from './ui/TraceScreen.tsx';
import { SpeedCheck } from './ui/SpeedCheck.tsx';
import { SettingsSheet } from './ui/SettingsSheet.tsx';
import { usePictureUrl } from './ui/usePicture.ts';
import { LetterGlyph } from './ui/LetterGlyph.tsx';
import { CheckScreen } from './ui/CheckScreen.tsx';
import { InstallGuide } from './ui/InstallGuide.tsx';
import { wordId } from './letters/words.ts';
import { loadWordLists, saveWordLists } from './storage/words.ts';
import { listsFor, type WordList } from './words/model.ts';
import { Mascot } from './art/Mascot.tsx';
import { LetterShowScreen } from './show/LetterShowScreen.tsx';
import { isShowLetter } from './show/words.ts';
import { GardenScreen } from './garden/GardenScreen.tsx';
import { GUEST } from './reports/attempt.ts';
import { SoundDetectiveScreen } from './detective/SoundDetectiveScreen.tsx';

type ActivityId = 'shapes' | 'lower' | 'capital' | 'numeral';

interface Activity {
  id: ActivityId;
  title: string;
  /** What the home screen's circle shows. */
  face: string;
  chars: string[];
}

const ACTIVITIES: Activity[] = [
  { id: 'shapes', title: 'Shapes', face: '○△', chars: SHAPES.map((s) => s.char) },
  { id: 'lower', title: 'Lower case', face: 'abc', chars: VICTORIAN_LETTERS.filter((l) => l.kind === 'lower').map((l) => l.char) },
  { id: 'capital', title: 'Capitals', face: 'ABC', chars: VICTORIAN_LETTERS.filter((l) => l.kind === 'capital').map((l) => l.char) },
  { id: 'numeral', title: 'Numerals', face: '123', chars: VICTORIAN_LETTERS.filter((l) => l.kind === 'numeral').map((l) => l.char) },
];

type Screen =
  | { name: 'home' }
  /** `road`: opened in Road Trip, so its characters are traced as roads. */
  | { name: 'picker'; activity: ActivityId; road?: boolean }
  /** The word lists the child sees, to pick one from. */
  | { name: 'word-lists'; road?: boolean }
  | { name: 'words'; list: string; road?: boolean }
  /** `list` is the row the character was picked from, for Next; `back` is where Back goes. */
  | { name: 'trace'; char: string; list: string[]; back: Screen; road?: boolean }
  /** The writing games. */
  | { name: 'games' }
  | { name: 'show-picker' }
  | { name: 'show'; char: string; list: string[] }
  /** Letter Garden; `back` is where Back goes: the Games list or the Letter Show round it was opened from. */
  | { name: 'garden'; back: Screen }
  | { name: 'detective' }
  /** Road Trip's own home: the activities, or the child's task, to pick a character to drive. */
  | { name: 'road' }
  | { name: 'speed' }
  | { name: 'ot' }
  | { name: 'check' }
  | { name: 'install' };

export interface AppStatus {
  storage: 'kept' | 'may-be-cleared' | 'unknown';
  offline: 'ready' | 'not-yet' | 'unsupported';
}

export function App({ status }: { status: AppStatus }) {
  const [screen, setScreen] = useState<Screen>({ name: 'home' });
  const [guestSettings, setGuestSettings] = useState<Settings>(loadSettings);
  const [guestProgress, setGuestProgress] = useState<Progress>(loadGuestProgress);
  const [profiles, setProfiles] = useState<Profile[] | null>(null);
  const [wordLists, setWordLists] = useState<WordList[] | null>(null);
  const [activeId, setActiveId] = useState<string | null>(loadActiveChild);
  const [sheet, setSheet] = useState(false);
  // The newest finished tracing since the app opened, for the garden to bloom in; kept in memory only.
  const [newest, setNewest] = useState<{ owner: string; char: string } | null>(null);

  useEffect(() => saveSettings(guestSettings), [guestSettings]);
  useEffect(() => saveGuestProgress(guestProgress), [guestProgress]);
  useEffect(() => {
    void moveFirstBuildPictures()
      .catch(() => undefined)
      .then(loadProfiles)
      .then(setProfiles, () => setProfiles([]));
    void loadWordLists().then(setWordLists, () => setWordLists([]));
  }, []);

  const child = profiles?.find((p) => p.id === activeId) ?? null;
  const settings = child?.settings ?? guestSettings;
  const progress = child ? (child.progress ?? {}) : guestProgress;

  const changeProfiles = (next: Profile[]) => {
    setProfiles(next);
    void saveProfiles(next);
  };
  const changeChild = (p: Profile) => changeProfiles((profiles ?? []).map((q) => (q.id === p.id ? p : q)));
  const changeActive = (id: string | null) => {
    setActiveId(id);
    saveActiveChild(id);
  };
  const changeWordLists = (next: WordList[]) => {
    setWordLists(next);
    void saveWordLists(next);
  };
  const changeSettings = (s: Settings) => (child ? changeChild({ ...child, settings: s }) : setGuestSettings(s));
  const home = () => setScreen({ name: 'home' });

  if (profiles === null || wordLists === null) return null;
  // A child sees the lists the OT gave them; with no child chosen, every list.
  // Words a newer build's file allows but this build cannot draw are left out.
  const shownLists = (child ? listsFor(wordLists, child.wordLists) : wordLists)
    .map((l) => ({ ...l, words: l.words.filter((w) => findCharacter(wordId(w))) }))
    .filter((l) => l.words.length > 0);
  // Pickers and word lists opened in Road Trip open their characters as roads, and go back to Road Trip.
  const road = 'road' in screen && screen.road === true;
  const roadOrHome = () => setScreen(road ? { name: 'road' } : { name: 'home' });
  const openWords = (road = false) =>
    setScreen(shownLists.length === 1 ? { name: 'words', list: shownLists[0]!.id, road } : { name: 'word-lists', road });

  if (screen.name === 'ot') {
    return (
      <OtArea
        profiles={profiles}
        active={child?.id ?? null}
        guestSettings={guestSettings}
        onGuestSettings={setGuestSettings}
        onProfiles={changeProfiles}
        wordLists={wordLists}
        onWordLists={changeWordLists}
        onActive={changeActive}
        onClose={home}
      />
    );
  }
  // A finished tracing, in tracing or in a game: counted in progress, and in the child's task.
  const recordFinished = (c: string): Finish => {
    const finish = recordTracing(progress, c, settings.mode);
    setNewest({ owner: child?.id ?? GUEST, char: c });
    if (child) {
      const task = child.task && finish.complete ? recordFinish(child.task, c) : child.task;
      changeChild({ ...child, task, progress: finish.progress });
    } else {
      setGuestProgress(finish.progress);
    }
    return finish;
  };
  const nextIn = (list: string[], char: string) => (list.length > 1 ? list[(list.indexOf(char) + 1) % list.length]! : null);

  if (screen.name === 'trace') {
    const { char, list, back } = screen;
    const next = nextIn(list, char);
    return (
      <TraceScreen
        look={road ? 'road' : undefined}
        key={char}
        char={char}
        settings={settings}
        child={child?.id ?? null}
        stars={starsFor(progress, char)}
        onBack={() => setScreen(back)}
        onNext={next ? () => setScreen({ ...screen, char: next }) : null}
        onSettings={changeSettings}
        onFinished={recordFinished}
      />
    );
  }
  if (screen.name === 'show') {
    const { char, list } = screen;
    const next = nextIn(list, char);
    return (
      <LetterShowScreen
        key={char}
        char={char}
        settings={settings}
        child={child?.id ?? null}
        stars={starsFor(progress, char)}
        onBack={() => setScreen({ name: 'show-picker' })}
        onNext={next ? () => setScreen({ ...screen, char: next }) : null}
        onSettings={changeSettings}
        onFinished={recordFinished}
        onGarden={() => setScreen({ name: 'garden', back: screen })}
      />
    );
  }
  if (screen.name === 'garden' && settings.writingGames) {
    const owner = child?.id ?? GUEST;
    return (
      <GardenScreen
        name={child?.name ?? null}
        owner={owner}
        progress={progress}
        settings={settings}
        newest={newest?.owner === owner ? newest.char : null}
        onBack={() => setScreen(screen.back)}
      />
    );
  }
  if (screen.name === 'detective') {
    return (
      <SoundDetectiveScreen
        settings={settings}
        child={child?.id ?? null}
        taskLetters={child?.task?.letters ?? []}
        starsOf={(c) => starsFor(progress, c)}
        onBack={() => setScreen({ name: 'games' })}
        onSettings={changeSettings}
        onFinished={recordFinished}
      />
    );
  }
  if (screen.name === 'check') {
    return <CheckScreen initial={settings} onBack={home} />;
  }
  if (screen.name === 'install') {
    return <InstallGuide onBack={home} />;
  }
  if (screen.name === 'speed') {
    return <SpeedCheck settings={settings} onBack={home} />;
  }

  const gear = (
    <button type="button" className="gear" aria-label="Settings" onClick={() => setSheet(true)}>
      ⚙
    </button>
  );
  const settingsSheet = sheet && <SettingsSheet settings={settings} onChange={changeSettings} onClose={() => setSheet(false)} />;
  const tiles = (
    chars: string[],
    task: Task | null,
    open: (c: string) => Screen = (c) => ({ name: 'trace', char: c, list: chars, back: screen, road }),
    verb = road ? 'Drive' : 'Trace',
  ) => (
    <div className="letter-tiles">
      {chars.map((c) => {
        const def = findCharacter(c)!;
        return (
          <LetterTile
            key={c}
            char={c}
            name={def.name}
            variant={settings}
            child={child?.id ?? null}
            task={task}
            stars={settings.mode === 'five-stars' ? starsFor(progress, c).best : null}
            traced={starsFor(progress, c).traced}
            verb={verb}
            onOpen={() => setScreen(open(c))}
          />
        );
      })}
    </div>
  );

  if (screen.name === 'word-lists' && shownLists.length > 0) {
    return (
      <main className="home">
        <header className="home-head">
          <button type="button" onClick={roadOrHome}>
            Back
          </button>
          <h1>Words</h1>
          {gear}
        </header>
        <nav className="word-list-buttons" aria-label="Word lists">
          {shownLists.map((l) => (
            <button key={l.id} type="button" className="activity activity-words" onClick={() => setScreen({ name: 'words', list: l.id, road })}>
              <span className="activity-title">{l.name}</span>
              <span className="hint">{l.words.length === 1 ? '1 word' : `${l.words.length} words`}</span>
            </button>
          ))}
        </nav>
        {settingsSheet}
      </main>
    );
  }

  const wordsList = screen.name === 'words' ? shownLists.find((l) => l.id === screen.list) : undefined;
  if (wordsList) {
    return (
      <main className="home">
        <header className="home-head">
          <button type="button" onClick={() => (shownLists.length > 1 ? setScreen({ name: 'word-lists', road }) : roadOrHome())}>
            Back
          </button>
          <h1>{wordsList.name}</h1>
          {gear}
        </header>
        <section aria-label={wordsList.name} className="word-tiles">
          {tiles(wordsList.words.map(wordId), null)}
        </section>
        {settingsSheet}
      </main>
    );
  }

  const task = child?.task ?? null;
  // A file from a newer build may set letters this build does not have yet.
  const taskLetters = task ? task.letters.filter((c) => findCharacter(c)) : [];
  const games = settings.writingGames;
  const gamesTile = (className: string) =>
    games && (
      <button type="button" className={`activity activity-games ${className}`} onClick={() => setScreen({ name: 'games' })}>
        <span className="activity-face" aria-hidden="true">
          ★
        </span>
        <span className="activity-title">Games</span>
      </button>
    );

  if (games && screen.name === 'games') {
    return (
      <main className="home">
        <header className="home-head">
          <button type="button" onClick={home}>
            Back
          </button>
          <h1>Games</h1>
          {gear}
        </header>
        <nav className="word-list-buttons" aria-label="Games">
          <button type="button" className="activity activity-show" onClick={() => setScreen({ name: 'show-picker' })}>
            <span className="activity-face" aria-hidden="true">
              Aa
            </span>
            <span className="activity-title">Letter Show</span>
          </button>
          <button type="button" className="activity activity-garden" onClick={() => setScreen({ name: 'garden', back: screen })}>
            <span className="activity-face" aria-hidden="true">
              ✿
            </span>
            <span className="activity-title">Letter Garden</span>
          </button>
          <button type="button" className="activity activity-detective" onClick={() => setScreen({ name: 'detective' })}>
            <span className="activity-face" aria-hidden="true">
              🔍
            </span>
            <span className="activity-title">Sound Detective</span>
          </button>
          <button type="button" className="activity activity-road" onClick={() => setScreen({ name: 'road' })}>
            <span className="activity-face" aria-hidden="true">
              🚗
            </span>
            <span className="activity-title">Road Trip</span>
          </button>
        </nav>
        {settingsSheet}
      </main>
    );
  }

  if (games && screen.name === 'show-picker') {
    // A child with a task plays its letters; numerals, shapes and words have no scene.
    const own = taskLetters.filter(isShowLetter);
    const lower = ACTIVITIES.find((a) => a.id === 'lower')!.chars;
    const capital = ACTIVITIES.find((a) => a.id === 'capital')!.chars;
    const show =
      (list: string[]) =>
      (c: string): Screen => ({ name: 'show', char: c, list });
    return (
      <main className="home">
        <header className="home-head">
          <button type="button" onClick={() => setScreen({ name: 'games' })}>
            Back
          </button>
          <h1>Letter Show</h1>
          {gear}
        </header>
        {own.length > 0 ? (
          <section aria-label="Task letters">{tiles(own, null, show(own), 'Play')}</section>
        ) : (
          <>
            <h2 className="picker-heading">Lower case</h2>
            <section aria-label="Lower case">{tiles(lower, null, show(lower), 'Play')}</section>
            <h2 className="picker-heading">Capitals</h2>
            <section aria-label="Capitals">{tiles(capital, null, show(capital), 'Play')}</section>
          </>
        )}
        {settingsSheet}
      </main>
    );
  }

  if (games && screen.name === 'road') {
    // A child with a task drives its characters; otherwise every activity, as on the home screen.
    const wordsButton = shownLists.length > 0 && (
      <button type="button" className={taskLetters.length > 0 ? 'activity activity-words task-words' : 'activity activity-words'} onClick={() => openWords(true)}>
        <span className="activity-face" aria-hidden="true">
          cat
        </span>
        <span className="activity-title">Words</span>
      </button>
    );
    return (
      <main className="home">
        <header className="home-head">
          <button type="button" onClick={() => setScreen({ name: 'games' })}>
            Back
          </button>
          <h1>Road Trip</h1>
          {gear}
        </header>
        {taskLetters.length > 0 ? (
          <>
            <section aria-label="Task letters">{tiles(taskLetters, null, (c) => ({ name: 'trace', char: c, list: taskLetters, back: screen, road: true }), 'Drive')}</section>
            {wordsButton}
          </>
        ) : (
          <nav className="activities" aria-label="Road Trip activities">
            {ACTIVITIES.map((a) => (
              <button key={a.id} type="button" className={`activity activity-${a.id}`} onClick={() => setScreen({ name: 'picker', activity: a.id, road: true })}>
                <span className="activity-face" aria-hidden="true">
                  {a.face}
                </span>
                <span className="activity-title">{a.title}</span>
              </button>
            ))}
            {wordsButton}
          </nav>
        )}
        {settingsSheet}
      </main>
    );
  }

  if (screen.name === 'picker') {
    const activity = ACTIVITIES.find((a) => a.id === screen.activity)!;
    return (
      <main className="home">
        <header className="home-head">
          <button type="button" onClick={roadOrHome}>
            Back
          </button>
          <h1>{activity.title}</h1>
          {gear}
        </header>
        <section aria-label={activity.title}>{tiles(activity.chars, null)}</section>
        {settingsSheet}
      </main>
    );
  }

  return (
    <main className="home">
      <header className="home-head">
        <Mascot mood="wave" className="home-mascot" />
        <h1>{child ? `${child.name}'s letters` : 'Trace a letter'}</h1>
        {gear}
        <button type="button" className="ot-button" onClick={() => setScreen({ name: 'ot' })}>
          OT area
        </button>
      </header>
      {task ? (
        <>
          {taskDone(task) && (
            <p className="task-done" role="status">
              All done. Great tracing!
            </p>
          )}
          <section aria-label="Task">{tiles(taskLetters, task)}</section>
          {shownLists.length > 0 && (
            <button type="button" className="activity activity-words task-words" onClick={() => openWords()}>
              <span className="activity-face" aria-hidden="true">
                cat
              </span>
              <span className="activity-title">Words</span>
            </button>
          )}
          {gamesTile('task-words')}
        </>
      ) : (
        <nav className="activities" aria-label="Activities">
          {ACTIVITIES.map((a) => (
            <button key={a.id} type="button" className={`activity activity-${a.id}`} onClick={() => setScreen({ name: 'picker', activity: a.id })}>
              <span className="activity-face" aria-hidden="true">
                {a.face}
              </span>
              <span className="activity-title">{a.title}</span>
            </button>
          ))}
          {shownLists.length > 0 && (
            <button type="button" className="activity activity-words" onClick={() => openWords()}>
              <span className="activity-face" aria-hidden="true">
                cat
              </span>
              <span className="activity-title">Words</span>
            </button>
          )}
          {gamesTile('')}
        </nav>
      )}
      <div className="grown-ups">
        <button type="button" onClick={() => setScreen({ name: 'speed' })}>
          Pencil speed check
        </button>
        <button type="button" onClick={() => setScreen({ name: 'check' })}>
          Check the letters
        </button>
        <button type="button" onClick={() => setScreen({ name: 'install' })}>
          Install guide
        </button>
      </div>
      <p className="status" data-testid="status">
        {status.offline === 'ready' ? 'Works offline. ' : status.offline === 'not-yet' ? 'Getting ready to work offline. ' : 'Offline use needs a secure (https) address. '}
        {status.storage === 'kept'
          ? 'Saved pictures are kept on this device.'
          : status.storage === 'may-be-cleared'
            ? 'Add the app to the Home Screen so saved pictures are kept.'
            : ''}
      </p>
      {settingsSheet}
    </main>
  );
}

function LetterTile(props: {
  char: string;
  name: string;
  variant: LetterVariant;
  child: string | null;
  task: Task | null;
  /** The best 5 stars run, shown in 5 stars mode; null in normal mode. */
  stars: number | null;
  traced: number;
  /** What the tile does, said first in its name: Trace, or Play in a game's picker. */
  verb?: string;
  onOpen: () => void;
}) {
  const { char, name, variant, child, task, stars, traced, verb = 'Trace', onOpen } = props;
  const url = usePictureUrl(child, char);
  const done = task ? (task.done[char] ?? 0) : 0;
  const finished = task ? letterDone(task, char) : false;
  return (
    <button
      type="button"
      className={['letter-tile', finished && 'letter-tile-done', stars !== null && 'letter-tile-stars'].filter(Boolean).join(' ')}
      onClick={onOpen}
      aria-label={task ? `${verb} ${name}, ${done} of ${task.times} done` : `${verb} ${name}`}
    >
      <LetterGlyph char={char} variant={variant} />
      {url && <img className="letter-picture" src={url} alt="" />}
      {stars !== null ? (
        <Stars earned={stars} label={`${stars} of 5 stars`} />
      ) : (
        traced > 0 && (
          <span className="traced" data-testid={`traced-${char}`}>
            ★ {traced}
          </span>
        )
      )}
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
