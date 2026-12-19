import { useEffect, useState } from 'react';
import { problemLabel } from '../engine/recognise.ts';
import { findCharacter, SHAPES } from '../letters/shapes.ts';
import { VICTORIAN_LETTERS, type LetterVariant } from '../letters/victorian.ts';
import { clearAttempts, loadAttempts } from '../storage/attempts.ts';
import { LetterGlyph } from '../ui/LetterGlyph.tsx';
import { formatSeconds, summarise, type Attempt, type AttemptOwner, type CharacterSummary } from './attempt.ts';
import { AttemptFigure, LineKey, Replay } from './AttemptFigure.tsx';

const GROUPS: { title: string; chars: string[] }[] = [
  { title: 'Shapes', chars: SHAPES.map((s) => s.char) },
  { title: 'Lower case', chars: VICTORIAN_LETTERS.filter((l) => l.kind === 'lower').map((l) => l.char) },
  { title: 'Capitals', chars: VICTORIAN_LETTERS.filter((l) => l.kind === 'capital').map((l) => l.char) },
  { title: 'Numerals', chars: VICTORIAN_LETTERS.filter((l) => l.kind === 'numeral').map((l) => l.char) },
];

const ORDER = GROUPS.flatMap((g) => g.chars);

const nameOf = (char: string) => findCharacter(char)?.name ?? char;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const day = (iso: string) => new Date(iso).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' });
const when = (iso: string) =>
  new Date(iso).toLocaleString('en-AU', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

function outcome(a: Attempt): string {
  if (a.free?.problem) return `Not yet, after ${formatSeconds(a.seconds)}`;
  return a.finished ? `Finished in ${formatSeconds(a.seconds)}` : `Left part way after ${formatSeconds(a.seconds)}`;
}

function details(a: Attempt): string[] {
  const out: string[] = [];
  if (a.star !== null) out.push(`5 stars, star ${a.star}`);
  if (a.free) {
    // No path to leave or start dot to miss: what the report keeps is how the drawing was judged.
    out.push('free drawing');
    if (a.free.problem) out.push(`first problem: ${problemLabel(a.free.problem, a.free.looksLike, a.free.strokes)}`);
    else if (a.finished) out.push('formed right');
    return out;
  }
  out.push(`${a.pathWidth.replace('-', ' ')} path`);
  if (a.guide === 'dots') out.push('start dot only');
  if (a.guide === 'none') out.push('model hidden');
  out.push(a.offPath === 0 ? 'stayed on the path' : `left the path ${plural(a.offPath, 'time', 'times')}`);
  if (a.missedStarts > 0) out.push(`missed the start ${plural(a.missedStarts, 'time', 'times')}`);
  return out;
}

interface Props {
  owner: AttemptOwner;
  /** The child's name, or null for tracing with no child chosen. */
  name: string | null;
  variant: LetterVariant;
  onBack: () => void;
}

/**
 * The OT's report on one child (PLAN.md piece "Reports"): a progress grid of
 * every character, each tracing kept and replayed with a colour per touch,
 * and a printable summary.
 */
export function ReportPage({ owner, name, variant, onBack }: Props) {
  const [attempts, setAttempts] = useState<Attempt[] | null>(null);
  const [char, setChar] = useState<string | null>(null);
  const [replay, setReplay] = useState<string | null>(null);
  const [clearing, setClearing] = useState(false);

  useEffect(() => {
    void loadAttempts(owner).then(setAttempts, () => setAttempts([]));
  }, [owner]);

  const title = name ? `${name}'s report` : 'Report: no child chosen';
  if (attempts === null) return null;
  const summary = summarise(attempts);
  const finished = attempts.filter((a) => a.finished).length;
  const chosen = char ? attempts.filter((a) => a.char === char).reverse() : [];
  const playing = chosen.find((a) => a.id === replay);

  return (
    <div className="report-screen">
      <main className="ot-page no-print">
        <header className="bar">
          <button type="button" onClick={onBack}>
            Back
          </button>
          <span className="bar-title">{title}</span>
          <button type="button" onClick={() => window.print()} disabled={attempts.length === 0}>
            Print summary
          </button>
        </header>
        <div className="ot-body">
          <section className="ot-panel">
            <h2>Summary</h2>
            <p className="report-summary" data-testid="report-summary">{summaryLine(attempts, finished, summary.size)}</p>
          </section>
          <section className="ot-panel">
            <h2>Progress</h2>
            <p className="hint">
              Each character shows its finished tracings out of all tries. Green has been finished, amber tried but not yet finished.
            </p>
            {GROUPS.map((g) => (
              <div key={g.title} className="progress-group" role="group" aria-label={g.title}>
                <h3>{g.title}</h3>
                <div className="progress-grid">
                  {g.chars.map((c) => (
                    <ProgressCell key={c} char={c} variant={variant} summary={summary.get(c)} open={c === char} onOpen={() => {
                      setChar(c === char ? null : c);
                      setReplay(null);
                    }} />
                  ))}
                </div>
              </div>
            ))}
          </section>
          {char && (
            <section className="ot-panel" aria-label={`Tracings of ${nameOf(char)}`}>
              <h2>Tracings of {nameOf(char)}</h2>
              {chosen.length === 0 && <p className="hint">Not traced yet.</p>}
              {playing && <Replay key={playing.id} attempt={playing} label={`Replay of ${nameOf(char)}, ${when(playing.startedAt)}`} />}
              <ul className="attempt-list">
                {chosen.map((a) => (
                  <li key={a.id} className={a.id === replay ? 'attempt attempt-open' : 'attempt'}>
                    <AttemptFigure attempt={a} label={`${nameOf(a.char)} traced ${when(a.startedAt)}`} />
                    <div>
                      <strong>{when(a.startedAt)}</strong>
                      <p>{outcome(a)}</p>
                      <p className="hint">{details(a).join(', ')}</p>
                      <button type="button" onClick={() => setReplay(a.id)}>
                        Replay
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {attempts.length > 0 && (
            <section className="ot-panel">
              {clearing ? (
                <div className="confirm" role="group" aria-label="Clear history">
                  <p>Delete every saved tracing in this report from this device? Save a backup first to keep them.</p>
                  <div className="row">
                    <button
                      type="button"
                      className="danger"
                      onClick={() =>
                        void clearAttempts(owner).then(() => {
                          setAttempts([]);
                          setChar(null);
                          setClearing(false);
                        })
                      }
                    >
                      Delete the history
                    </button>
                    <button type="button" onClick={() => setClearing(false)}>
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button type="button" className="danger-quiet" onClick={() => setClearing(true)}>
                  Clear this history
                </button>
              )}
            </section>
          )}
        </div>
      </main>
      <SummarySheet title={name ?? 'No child chosen'} attempts={attempts} summary={summary} finished={finished} />
    </div>
  );
}

function summaryLine(attempts: Attempt[], finished: number, chars: number): string {
  if (attempts.length === 0) return 'No tracings yet. Every tracing on this device is saved here, finished or not.';
  const first = attempts[0]!.startedAt;
  const last = attempts[attempts.length - 1]!.startedAt;
  const seconds = attempts.reduce((n, a) => n + a.seconds, 0);
  const span = day(first) === day(last) ? `on ${day(first)}` : `from ${day(first)} to ${day(last)}`;
  return `${plural(attempts.length, 'tracing', 'tracings')} of ${plural(chars, 'character', 'characters')} ${span}, ${finished} finished. ${formatSeconds(seconds)} of tracing in all.`;
}

function ProgressCell(props: { char: string; variant: LetterVariant; summary: CharacterSummary | undefined; open: boolean; onOpen: () => void }) {
  const { char, variant, summary, open, onOpen } = props;
  const state = !summary ? 'none' : summary.finished > 0 ? 'finished' : 'tried';
  const label = summary ? `${nameOf(char)}: ${summary.finished} finished of ${plural(summary.attempts, 'try', 'tries')}` : `${nameOf(char)}: not traced yet`;
  return (
    <button type="button" className={`progress-cell progress-${state}${open ? ' progress-open' : ''}`} onClick={onOpen} aria-label={label} aria-pressed={open}>
      <LetterGlyph char={char} variant={variant} />
      <span className="progress-count">{summary ? `${summary.finished}/${summary.attempts}` : ''}</span>
    </button>
  );
}

/**
 * The printed summary, A4: the totals, a table of every character traced, and
 * the first and latest tracing of each side by side, so progress shows on paper.
 */
function SummarySheet(props: { title: string; attempts: Attempt[]; summary: Map<string, CharacterSummary>; finished: number }) {
  const { title, attempts, summary, finished } = props;
  const rows = [...summary.values()].sort((a, b) => ORDER.indexOf(a.char) - ORDER.indexOf(b.char));
  return (
    <section className="report-sheet" data-testid="report-sheet">
      <h1>{title}: handwriting report</h1>
      <p>
        Printed {day(new Date().toISOString())}. {summaryLine(attempts, finished, summary.size)}
      </p>
      <table className="report-table">
        <thead>
          <tr>
            <th>Character</th>
            <th>Tries</th>
            <th>Finished</th>
            <th>Quickest</th>
            <th>Last traced</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.char}>
              <td>{nameOf(r.char)}</td>
              <td>{r.attempts}</td>
              <td>{r.finished}</td>
              <td>{r.quickest === null ? '' : formatSeconds(r.quickest)}</td>
              <td>{day(r.last)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h2>First and latest tracing</h2>
      <p>Each colour is one touch of the finger or pencil, in the order the key gives. Dashed lines missed the start dot.</p>
      <div className="report-pairs">
        {rows.map((r) => {
          const mine = attempts.filter((a) => a.char === r.char);
          const pair = mine.length > 1 ? [mine[0]!, mine[mine.length - 1]!] : [mine[0]!];
          return (
            <div key={r.char} className="report-pair">
              <h3>{nameOf(r.char)}</h3>
              {pair.map((a, i) => (
                <figure key={a.id}>
                  <AttemptFigure attempt={a} label={`${nameOf(a.char)}, ${i === 0 ? 'first' : 'latest'} tracing`} />
                  <figcaption>
                    {pair.length > 1 ? (i === 0 ? 'First, ' : 'Latest, ') : ''}
                    {day(a.startedAt)}. {outcome(a)}.
                  </figcaption>
                  <LineKey attempt={a} />
                </figure>
              ))}
            </div>
          );
        })}
      </div>
    </section>
  );
}
