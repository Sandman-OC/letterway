import { useEffect, useRef, useState } from 'react';
import { Mascot } from '../art/Mascot.tsx';
import { findCharacter } from '../letters/shapes.ts';
import { drawsFreely, tracingRule, type Finish, type StarRecord } from '../play/stars.ts';
import type { Judgement } from '../engine/recognise.ts';
import type { AttemptRecorder } from '../reports/attempt.ts';
import { GUEST } from '../reports/attempt.ts';
import type { Settings } from '../settings.ts';
import { countTracing, newRound, roundLabel, type Round } from '../show/round.ts';
import { SceneView } from '../show/sceneView.ts';
import { sceneFor, showWord } from '../show/words.ts';
import { effectFor, playEffect } from '../sound/effects.ts';
import { sayCharacter } from '../sound/voice.ts';
import { LetterGlyph } from '../ui/LetterGlyph.tsx';
import { SettingsSheet } from '../ui/SettingsSheet.tsx';
import { keep, toAttempt, useStickers } from '../ui/TraceScreen.tsx';
import { TraceView } from '../ui/traceView.ts';
import { usePictureBitmaps, usePictureObjectUrl } from '../ui/usePicture.ts';
import { nextPuzzle, soundPool, type Puzzle } from './puzzle.ts';

interface Props {
  settings: Settings;
  /** The child playing, whose pictures and progress are used; null for no child chosen. */
  child: string | null;
  /** The child's task letters, which the sounds come from when there are any. */
  taskLetters: readonly string[];
  /** The child's stars for a letter; in 5 stars mode each tracing is that letter's next star step. */
  starsOf: (char: string) => StarRecord;
  onBack: () => void;
  /** Records a finished tracing, as any tracing is, and says what it earned. */
  onFinished: (char: string) => Finish;
  onSettings: (s: Settings) => void;
}

/** How long a finished tracing of the wrong letter stays on screen before the cards come back. */
const BACK_TO_CARDS_MS = 900;

/**
 * Sound Detective: the app says a letter's sound and shows three cards, the
 * letter and two look-alikes. The child taps one and traces it. The right
 * letter plays one action of its Letter Show scene and the next sound comes;
 * a wrong one says the sound again and marks the right card's start dot.
 */
export function SoundDetectiveScreen({ settings, child, taskLetters, starsOf, onBack, onFinished, onSettings }: Props) {
  const [pool] = useState(() => soundPool(taskLetters));
  const [puzzle, setPuzzle] = useState<Puzzle>(() => nextPuzzle(pool, null));
  /** The card the child tapped, traced below; null while the cards show. */
  const [picked, setPicked] = useState<string | null>(null);
  /** True once a wrong letter was traced: the right card shows its start dot. */
  const [hint, setHint] = useState(false);
  /** Set once the right letter is traced: its scene shows and plays one action, the finale when `last`. */
  const [solved, setSolved] = useState<{ last: boolean } | null>(null);
  const [round, setRound] = useState<Round>(() => newRound(settings.roundLength));
  const roundNow = useRef(round);
  const [ended, setEnded] = useState(false);
  // Which tracing is on screen; a new number starts a fresh surface.
  const [tracing, setTracing] = useState(0);
  const [step, setStep] = useState(0);
  const [demo, setDemo] = useState(false);
  const [sheet, setSheet] = useState(false);

  const fiveStars = settings.mode === 'five-stars';
  const char = picked ?? puzzle.target;
  const letter = findCharacter(char, settings)!;
  const target = findCharacter(puzzle.target, settings)!;
  const host = useRef<HTMLDivElement>(null);
  const sceneSvg = useRef<SVGSVGElement>(null);
  const view = useRef<TraceView | null>(null);
  const pictures = usePictureBitmaps(child, puzzle.cards);
  const sceneUrl = usePictureObjectUrl(child, puzzle.target);
  const stickers = useStickers(settings.trail === 'stickers' ? settings.stickers : null);
  const finished = useRef(onFinished);
  finished.current = onFinished;
  const effects = useRef(settings.effects);
  effects.current = settings.effects;
  const timer = useRef(0);
  const rule = { ...tracingRule(settings, fiveStars ? step : null), free: drawsFreely(settings, fiveStars ? step : null) };

  // The device's voice cannot make letter sounds, so a letter with no sound recorded says its name.
  const sayIt = () => void sayCharacter(target, { spoken: 'sound-alone' });
  useEffect(sayIt, [puzzle]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const startPuzzle = (previous: string | null) => {
    setPuzzle(nextPuzzle(pool, previous));
    setPicked(null);
    setHint(false);
    setSolved(null);
  };

  const pick = (c: string) => {
    setStep(starsOf(c).step);
    setPicked(c);
    setTracing((t) => t + 1);
  };

  useEffect(() => {
    if (!solved || !sceneSvg.current || sceneUrl === undefined) return;
    const s = new SceneView(sceneSvg.current, { scene: sceneFor(puzzle.target), letter: puzzle.target, picture: sceneUrl, effects: () => effects.current });
    s.act(solved.last);
    s.whenIdle(() => (solved.last ? setEnded(true) : startPuzzle(puzzle.target)));
    return () => s.destroy();
  }, [solved, sceneUrl]);

  useEffect(() => {
    if (!host.current || picked === null || !pictures?.bitmaps.has(picked)) return;
    if (settings.trail === 'stickers' && !stickers) return;
    const right = picked === puzzle.target;
    const ctx = { owner: child ?? GUEST, char: picked, settings, rule, star: fiveStars ? step + 1 : null };
    let kept = false;
    // Each free drawing judged wrong is kept as an attempt of its own when it is judged.
    let missed: AttemptRecorder | null = null;
    let judged: Judgement | undefined;
    const v = new TraceView(host.current, {
      letter,
      settings,
      rule,
      picture: pictures.bitmaps.get(picked)!,
      stickers: stickers ?? undefined,
      onEvent: (e) => {
        const effect = effectFor(e, settings);
        if (effect) playEffect(effect);
        if (e.type === 'judged') {
          judged = e.judgement;
          if (!e.judgement.ok) {
            missed = v.attempt;
            keep(toAttempt(v.attempt, false, ctx, e.judgement));
          }
        }
        if (e.type !== 'letter-done') return;
        const finish = finished.current(picked);
        kept = true;
        keep(toAttempt(v.attempt, true, { ...ctx, star: finish.star }, judged));
        if (right) {
          const { round: next, last } = countTracing(roundNow.current);
          roundNow.current = next;
          setRound(next);
          setSolved({ last });
        } else {
          timer.current = window.setTimeout(() => {
            setPicked(null);
            setHint(true);
            sayIt();
          }, BACK_TO_CARDS_MS);
        }
      },
    });
    view.current = v;
    window.__traceView = v;
    return () => {
      // A tracing left part way (Back, Again or a setting changed) is an attempt too.
      if (!kept && v.attempt.started && v.attempt !== missed) keep(toAttempt(v.attempt, false, ctx));
      v.destroy();
      if (view.current === v) view.current = null;
      if (window.__traceView === v) window.__traceView = undefined;
    };
  }, [pictures, stickers, letter, settings, rule.pathWidth, rule.guide, rule.free, picked, tracing, child, step]);

  const showMe = () => {
    setDemo(true);
    view.current?.playDemo(() => setDemo(false));
  };
  const again = () => {
    clearTimeout(timer.current);
    setTracing((t) => t + 1);
  };
  const playAgain = () => {
    const fresh = newRound(settings.roundLength);
    roundNow.current = fresh;
    setRound(fresh);
    setEnded(false);
    startPuzzle(puzzle.target);
  };

  const label = roundLabel(round);
  const tracingNow = picked !== null && !solved;
  return (
    <div className="trace-screen show-screen detective-screen">
      <header className="bar">
        <button type="button" onClick={onBack}>
          Back
        </button>
        <span className="round-dots" role="img" aria-label={round.length === null ? `${round.done} found` : label} data-testid="round">
          {round.length === null ? (
            <span className="round-dot round-dot-on" aria-hidden="true" />
          ) : (
            Array.from({ length: round.length }, (_, i) => <span key={i} className={i < round.done ? 'round-dot round-dot-on' : 'round-dot'} aria-hidden="true" />)
          )}
          <span aria-hidden="true">{label}</span>
        </span>
        <span className="bar-gap" />
        {tracingNow && (
          <>
            <button type="button" onClick={showMe} disabled={demo}>
              Show me
            </button>
            <button type="button" onClick={again}>
              Again
            </button>
          </>
        )}
        <button type="button" className="gear" aria-label="Settings" onClick={() => setSheet(true)}>
          ⚙
        </button>
      </header>
      {solved ? (
        <svg
          ref={sceneSvg}
          className="show-scene"
          viewBox="0 0 1000 330"
          preserveAspectRatio="xMidYMid meet"
          role="img"
          aria-label={`${puzzle.target} is for ${showWord(puzzle.target)}`}
          data-testid="show-scene"
          data-scene={sceneFor(puzzle.target)}
        />
      ) : (
        <DetectiveClue onHear={sayIt} />
      )}
      {picked === null ? (
        <section className="detective-cards" aria-label="Which letter makes this sound?" data-target={puzzle.target} data-hint={hint ? 'shown' : undefined}>
          {puzzle.cards.map((c) => {
            const showDot = hint && c === puzzle.target;
            return (
              <button key={c} type="button" className={showDot ? 'detective-card detective-card-hint' : 'detective-card'} onClick={() => pick(c)} aria-label={`Pick ${findCharacter(c, settings)!.name}`}>
                <LetterGlyph char={c} variant={settings} startDot={showDot} />
              </button>
            );
          })}
        </section>
      ) : (
        <div
          className="trace-host"
          ref={host}
          data-testid="trace-host"
          data-char={picked}
          data-round={tracing}
          data-step={fiveStars ? step + 1 : undefined}
          data-demo={demo ? 'playing' : 'stopped'}
        />
      )}
      {ended && (
        <div className="done" role="status">
          <Mascot mood="cheer" className="done-mascot" />
          <p>Well done</p>
          <button type="button" className="primary" onClick={playAgain}>
            Play again
          </button>
          <button type="button" onClick={onBack}>
            Back to games
          </button>
        </div>
      )}
      {sheet && <SettingsSheet settings={settings} onChange={onSettings} onClose={() => setSheet(false)} />}
    </div>
  );
}

/**
 * What the scene's place shows while the child listens: a magnifying glass over
 * a sound, with no hint of the letter. The whole of it is the Hear it button,
 * in the middle of the screen where a child looks.
 */
function DetectiveClue({ onHear }: { onHear: () => void }) {
  return (
    <button type="button" className="show-scene detective-clue" onClick={onHear} aria-label="Hear the sound again" data-testid="detective-clue">
      <svg viewBox="0 0 1000 330" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        <rect x="-1500" y="-1000" width="4000" height="2330" fill="#eef6ff" />
        <g fill="none" stroke="#7fb3e6" strokeWidth="10" strokeLinecap="round">
          <path d="M300 120 q30 45 0 90" />
          <path d="M335 95 q55 70 0 140" />
          <path d="M370 70 q80 95 0 190" />
        </g>
        <path d="M200 135 h40 l45 -40 v140 l-45 -40 h-40 z" fill="#4a90d9" />
        <circle cx="600" cy="150" r="85" fill="#fff" stroke="#8a5a2b" strokeWidth="18" />
        <circle cx="600" cy="150" r="60" fill="#dff0ff" />
        <path d="M660 210 l90 90" stroke="#8a5a2b" strokeWidth="30" strokeLinecap="round" />
        <text x="600" y="178" textAnchor="middle" fontSize="80" fontWeight="800" fill="#4a90d9" fontFamily="system-ui,-apple-system,'Segoe UI',sans-serif">
          ?
        </text>
      </svg>
      <span className="detective-hear" aria-hidden="true">
        🔊 Hear it
      </span>
    </button>
  );
}
