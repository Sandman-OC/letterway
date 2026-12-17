import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import factsDocument from '../../docs/victoria-letters.md?raw';
import { sampleStroke } from '../engine/geometry.ts';
import { factsFor, parseFacts, parseJoins, type JoinRow } from '../letters/facts.ts';
import { tipFor, tipPhrases, type OwnTips } from '../letters/tips.ts';
import { findWord } from '../letters/words.ts';
import {
  findLetter,
  VICTORIAN_LETTERS,
  type CharacterDef,
  type CharacterKind,
  type Hand,
  type LetterForm,
  type LetterVariant,
} from '../letters/victorian.ts';
import { checkKey, joinCheckKey, loadChecks, saveChecks } from '../storage/checks.ts';
import { useOwnTips } from '../storage/tips.ts';
import { StrokeFigure } from './StrokeFigure.tsx';

const FACTS = parseFacts(factsDocument);

/** The OT's own tip words (Voice recordings), shown and said in place of the built-in ones. */
const OwnTipsHere = createContext<OwnTips | undefined>(undefined);
const JOINS = parseJoins(factsDocument);

type CheckSet = CharacterKind | 'joins';

const SETS: { value: CheckSet; label: string }[] = [
  { value: 'lower', label: 'Lower case' },
  { value: 'capital', label: 'Capitals' },
  { value: 'numeral', label: 'Numerals' },
];
/** Joins exist only in the joined form. */
const JOINED_SETS: { value: CheckSet; label: string }[] = [...SETS, { value: 'joins', label: 'Joins' }];

/** "c into a": a join named by the letters it joins. */
const joinName = (example: string) => `${example[0]} into ${example[1]}`;
const FORMS: { value: LetterForm; label: string }[] = [
  { value: 'unjoined', label: 'Unjoined' },
  { value: 'joined', label: 'Joined' },
];
const HANDS: { value: Hand; label: string }[] = [
  { value: 'right', label: 'Right-handed' },
  { value: 'left', label: 'Left-handed' },
];

function Chips<T extends string>(props: {
  name: string;
  legend: string;
  choices: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <fieldset className="choice-group">
      <legend>{props.legend}</legend>
      {props.choices.map((c) => (
        <label key={c.value} className={c.value === props.value ? 'chip chip-on' : 'chip'}>
          <input
            type="radio"
            name={props.name}
            value={c.value}
            checked={c.value === props.value}
            onChange={() => props.onChange(c.value)}
          />
          {c.label}
        </label>
      ))}
    </fieldset>
  );
}

/**
 * The OT's check of every character against the guide (PLAN.md, "Getting the
 * strokes right", step 4): each character drawn and animated from the same
 * stroke data the child traces, beside its row of docs/victoria-letters.md,
 * with a tick that stays on this device. Printing gives the check sheet.
 */
export function CheckScreen({ initial, onBack }: { initial: LetterVariant; onBack: () => void }) {
  const [form, setForm] = useState<LetterForm>(initial.form);
  const [hand, setHand] = useState<Hand>(initial.hand);
  const [chosenSet, setKind] = useState<CheckSet>('lower');
  const kind = form === 'joined' || chosenSet !== 'joins' ? chosenSet : 'lower';
  const [checks, setChecks] = useState(loadChecks);
  const variant = useMemo(() => ({ form, hand }), [form, hand]);

  useEffect(() => saveChecks(checks), [checks]);
  const own = useOwnTips() ?? undefined;

  const all = VICTORIAN_LETTERS.map((l) => findLetter(l.char, variant)!);
  const joins = form === 'joined' ? JOINS : [];
  const ticked =
    all.filter((l) => checks.has(checkKey(l.char, variant))).length + joins.filter((j) => checks.has(joinCheckKey(j.example, variant))).length;
  const toggle = (key: string) =>
    setChecks((old) => {
      const next = new Set(old);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  const formName = `${form === 'joined' ? 'Joined' : 'Unjoined'}, ${hand === 'left' ? 'left-handed' : 'right-handed'}`;

  return (
    <OwnTipsHere.Provider value={own}>
      <div className="check-screen">
        <header className="bar no-print">
          <button type="button" onClick={onBack}>
            Back
          </button>
          <span className="bar-title">Check the letters</span>
          <span className="check-count" data-testid="check-count">
            {ticked} of {all.length + joins.length} ticked
          </span>
          <button type="button" onClick={() => window.print()}>
            Print check sheet
          </button>
        </header>
        <main className="check-body no-print">
          <p className="check-intro">
            Each character is drawn from the stroke data the children trace. Play it, compare it with the guide&apos;s
            words beside it, and tick it when it matches how you teach it. Play also says its stroke tip, the words a
            child hears and sees as the demo hand draws each stroke; where you wrote your own words under Voice
            recordings, they show as Your tip. Only lower case has a joined form; capitals
            and numerals are the same in every form. In the joined form, Joins shows each kind of join between two
            letters on an example pair; its tick covers every pair joined that way.
          </p>
          <div className="settings">
            <Chips name="check-form" legend="Letter form" value={form} onChange={setForm} choices={FORMS} />
            <Chips name="check-hand" legend="Formations" value={hand} onChange={setHand} choices={HANDS} />
            <Chips name="check-set" legend="Show" value={kind} onChange={setKind} choices={form === 'joined' ? JOINED_SETS : SETS} />
          </div>
          <div className="check-grid">
            {kind === 'joins' &&
              joins.map((j) => (
                <JoinCard
                  key={`${hand}-${j.example}`}
                  join={j}
                  variant={variant}
                  ticked={checks.has(joinCheckKey(j.example, variant))}
                  onToggle={() => toggle(joinCheckKey(j.example, variant))}
                />
              ))}
            {all
              .filter((l) => l.kind === kind)
              .map((l) => (
                <CheckCard
                  key={`${form}-${hand}-${l.char}`}
                  letter={l}
                  variant={variant}
                  ticked={checks.has(checkKey(l.char, variant))}
                  onToggle={() => toggle(checkKey(l.char, variant))}
                />
              ))}
          </div>
        </main>
        <CheckSheet letters={all} joins={joins} variant={variant} formName={formName} checks={checks} />
      </div>
    </OwnTipsHere.Provider>
  );
}

function FactsList({ letter, variant }: { letter: CharacterDef; variant: LetterVariant }) {
  const rows = factsFor(FACTS, letter.char, letter.kind, variant);
  const tip = tipFor(letter, variant, useContext(OwnTipsHere));
  return (
    <dl className="facts">
      <dt>Strokes</dt>
      <dd>{letter.strokes.length}</dd>
      {rows.flatMap((row, r) =>
        row.facts
          .filter((f) => f.heading !== 'From')
          .map((f) => [
            <dt key={`${r}-${f.heading}-t`}>{f.heading}</dt>,
            <dd key={`${r}-${f.heading}-d`}>{f.text}</dd>,
          ]),
      )}
      {tip && [
        <dt key="tip-t">{tip.own ? 'Your tip' : 'Tip'}</dt>,
        <dd key="tip-d">
          {tip.strokes.length === 1 ? (
            tipPhrases(tip)[0]
          ) : (
            <ol className="tip-list">
              {tipPhrases(tip).map((p, i) => (
                <li key={i}>{p}</li>
              ))}
            </ol>
          )}
        </dd>,
      ]}
    </dl>
  );
}

function CheckCard(props: { letter: CharacterDef; variant: LetterVariant; ticked: boolean; onToggle: () => void }) {
  const { letter, variant, ticked, onToggle } = props;
  const strokes = useMemo(() => letter.strokes.map(sampleStroke), [letter]);
  const joined = useMemo(() => letter.strokes.map((s) => s.joined === true), [letter]);
  const own = useContext(OwnTipsHere);
  const tip = useMemo(() => tipFor(letter, variant, own), [letter, variant, own]);
  const [play, setPlay] = useState(0);
  return (
    <article className={ticked ? 'check-card check-card-ticked' : 'check-card'} aria-label={`Check ${letter.name}`}>
      <div className="check-figure">
        <StrokeFigure strokes={strokes} joined={joined} play={play} tip={tip} label={`${letter.name}, with its start and end dots`} />
        <button type="button" onClick={() => setPlay((n) => n + 1)}>
          Play {letter.name}
        </button>
      </div>
      <div className="check-words">
        <h3>{letter.name}</h3>
        <FactsList letter={letter} variant={variant} />
        <label className={ticked ? 'chip chip-on check-tick' : 'chip check-tick'}>
          <input type="checkbox" checked={ticked} onChange={onToggle} />
          {ticked ? 'Ticked: matches the guide' : 'Not checked yet'}
        </label>
      </div>
    </article>
  );
}

function JoinFacts({ join, strokes }: { join: JoinRow; strokes: number }) {
  return (
    <dl className="facts">
      <dt>Strokes</dt>
      <dd>{strokes}</dd>
      <dt>From</dt>
      <dd>
        {join.exit}: {join.from.join(' ')}
      </dd>
      <dt>Into</dt>
      <dd>{join.into.length > 0 ? join.into.join(' ') : 'any letter'}</dd>
      <dt>The join</dt>
      <dd>{join.how}</dd>
    </dl>
  );
}

/** A kind of join, drawn on its example pair from the same stroke data a joined word is traced from. */
function JoinCard(props: { join: JoinRow; variant: LetterVariant; ticked: boolean; onToggle: () => void }) {
  const { join, variant, ticked, onToggle } = props;
  const pair = findWord(join.example, { form: 'joined', hand: variant.hand })!;
  const strokes = useMemo(() => pair.strokes.map(sampleStroke), [pair]);
  const joined = useMemo(() => pair.strokes.map((s) => s.joined === true), [pair]);
  const [play, setPlay] = useState(0);
  const name = joinName(join.example);
  return (
    <article className={ticked ? 'check-card check-card-ticked' : 'check-card'} aria-label={`Check ${name}`}>
      <div className="check-figure">
        <StrokeFigure strokes={strokes} joined={joined} play={play} label={`${join.example} joined, with its start and end dots`} />
        <button type="button" onClick={() => setPlay((n) => n + 1)}>
          Play {name}
        </button>
      </div>
      <div className="check-words">
        <h3>{name}</h3>
        <JoinFacts join={join} strokes={pair.strokes.length} />
        <label className={ticked ? 'chip chip-on check-tick' : 'chip check-tick'}>
          <input type="checkbox" checked={ticked} onChange={onToggle} />
          {ticked ? 'Ticked: matches the guide' : 'Not checked yet'}
        </label>
      </div>
    </article>
  );
}

/** The printable sheet: every character of the chosen form, with a box to tick on paper. */
function CheckSheet(props: { letters: CharacterDef[]; joins: JoinRow[]; variant: LetterVariant; formName: string; checks: Set<string> }) {
  const { letters, joins, variant, formName, checks } = props;
  return (
    <section className="check-sheet" data-testid="check-sheet">
      <h1>Victorian Modern Cursive check sheet</h1>
      <p>
        {formName}. Green dots are starts, red dots are ends, arrows show the way and numbers give the stroke order.
        Tick each character, and in the joined form each join, that matches how you teach it. Ticks already saved in the app are filled in.
      </p>
      <div className="sheet-grid">
        {letters.map((l) => (
          <div key={l.char} className="sheet-item">
            <StrokeFigure strokes={l.strokes.map(sampleStroke)} play={0} label={l.name} />
            <div>
              <h3>
                <span className="sheet-box">{checks.has(checkKey(l.char, variant)) ? '✓' : ''}</span> {l.name}
              </h3>
              <FactsList letter={l} variant={variant} />
            </div>
          </div>
        ))}
        {joins.map((j) => {
          const pair = findWord(j.example, { form: 'joined', hand: variant.hand })!;
          return (
            <div key={`join-${j.example}`} className="sheet-item">
              <StrokeFigure strokes={pair.strokes.map(sampleStroke)} play={0} label={`${j.example} joined`} />
              <div>
                <h3>
                  <span className="sheet-box">{checks.has(joinCheckKey(j.example, variant)) ? '✓' : ''}</span> {joinName(j.example)}
                </h3>
                <JoinFacts join={j} strokes={pair.strokes.length} />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
