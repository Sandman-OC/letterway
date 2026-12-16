import { useEffect, useMemo, useState } from 'react';
import factsDocument from '../../docs/victoria-letters.md?raw';
import { sampleStroke } from '../engine/geometry.ts';
import { factsFor, parseFacts } from '../letters/facts.ts';
import {
  findLetter,
  VICTORIAN_LETTERS,
  type CharacterDef,
  type CharacterKind,
  type Hand,
  type LetterForm,
  type LetterVariant,
} from '../letters/victorian.ts';
import { checkKey, loadChecks, saveChecks } from '../storage/checks.ts';
import { StrokeFigure } from './StrokeFigure.tsx';

const FACTS = parseFacts(factsDocument);

const SETS: { value: CharacterKind; label: string }[] = [
  { value: 'lower', label: 'Lower case' },
  { value: 'capital', label: 'Capitals' },
  { value: 'numeral', label: 'Numerals' },
];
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
  const [kind, setKind] = useState<CharacterKind>('lower');
  const [checks, setChecks] = useState(loadChecks);
  const variant = useMemo(() => ({ form, hand }), [form, hand]);

  useEffect(() => saveChecks(checks), [checks]);

  const all = VICTORIAN_LETTERS.map((l) => findLetter(l.char, variant)!);
  const ticked = all.filter((l) => checks.has(checkKey(l.char, variant))).length;
  const toggle = (char: string) =>
    setChecks((old) => {
      const next = new Set(old);
      const key = checkKey(char, variant);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  const formName = `${form === 'joined' ? 'Joined' : 'Unjoined'}, ${hand === 'left' ? 'left-handed' : 'right-handed'}`;

  return (
    <div className="check-screen">
      <header className="bar no-print">
        <button type="button" onClick={onBack}>
          Back
        </button>
        <span className="bar-title">Check the letters</span>
        <span className="check-count" data-testid="check-count">
          {ticked} of {all.length} ticked
        </span>
        <button type="button" onClick={() => window.print()}>
          Print check sheet
        </button>
      </header>
      <main className="check-body no-print">
        <p className="check-intro">
          Each character is drawn from the stroke data the children trace. Play it, compare it with the guide&apos;s
          words beside it, and tick it when it matches how you teach it. Only lower case has a joined form; capitals
          and numerals are the same in every form.
        </p>
        <div className="settings">
          <Chips name="check-form" legend="Letter form" value={form} onChange={setForm} choices={FORMS} />
          <Chips name="check-hand" legend="Formations" value={hand} onChange={setHand} choices={HANDS} />
          <Chips name="check-set" legend="Show" value={kind} onChange={setKind} choices={SETS} />
        </div>
        <div className="check-grid">
          {all
            .filter((l) => l.kind === kind)
            .map((l) => (
              <CheckCard
                key={`${form}-${hand}-${l.char}`}
                letter={l}
                variant={variant}
                ticked={checks.has(checkKey(l.char, variant))}
                onToggle={() => toggle(l.char)}
              />
            ))}
        </div>
      </main>
      <CheckSheet letters={all} variant={variant} formName={formName} checks={checks} />
    </div>
  );
}

function FactsList({ letter, variant }: { letter: CharacterDef; variant: LetterVariant }) {
  const rows = factsFor(FACTS, letter.char, letter.kind, variant);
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
    </dl>
  );
}

function CheckCard(props: { letter: CharacterDef; variant: LetterVariant; ticked: boolean; onToggle: () => void }) {
  const { letter, variant, ticked, onToggle } = props;
  const strokes = useMemo(() => letter.strokes.map(sampleStroke), [letter]);
  const [play, setPlay] = useState(0);
  return (
    <article className={ticked ? 'check-card check-card-ticked' : 'check-card'} aria-label={`Check ${letter.name}`}>
      <div className="check-figure">
        <StrokeFigure strokes={strokes} play={play} label={`${letter.name}, with its start and end dots`} />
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

/** The printable sheet: every character of the chosen form, with a box to tick on paper. */
function CheckSheet(props: { letters: CharacterDef[]; variant: LetterVariant; formName: string; checks: Set<string> }) {
  const { letters, variant, formName, checks } = props;
  return (
    <section className="check-sheet" data-testid="check-sheet">
      <h1>Victorian Modern Cursive check sheet</h1>
      <p>
        {formName}. Green dots are starts, red dots are ends, arrows show the way and numbers give the stroke order.
        Tick each character that matches how you teach it. Ticks already saved in the app are filled in.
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
      </div>
    </section>
  );
}
