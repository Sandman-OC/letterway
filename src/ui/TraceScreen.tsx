import { useEffect, useMemo, useRef, useState } from 'react';
import { takeNextGame, type GameInfo } from '../games/games.ts';
import { RewardGame } from '../games/RewardGame.tsx';
import { findCharacter } from '../letters/shapes.ts';
import { tipFor, tipPhrases, tipRecordingSlot } from '../letters/tips.ts';
import { drawsFreely, STAR_COUNT, tracingRule, type Finish, type StarRecord, type StepRule } from '../play/stars.ts';
import { freeResult, GUEST, newAttemptId, type Attempt, type AttemptRecorder } from '../reports/attempt.ts';
import type { Judgement } from '../engine/recognise.ts';
import { strokeCount } from '../engine/recognise.ts';
import type { WordDef } from '../letters/words.ts';
import type { Settings } from '../settings.ts';
import { saveAttempt } from '../storage/attempts.ts';
import { SettingsSheet } from './SettingsSheet.tsx';
import { Mascot } from '../art/Mascot.tsx';
import { stickerBitmaps, type StickerSet } from '../art/stickers.ts';
import { effectFor, playEffect, roadEffectFor } from '../sound/effects.ts';
import { tipClipKind } from '../sound/clips.ts';
import { playRecording, sayCharacter } from '../sound/voice.ts';
import { loadClip } from '../storage/clips.ts';
import { useOwnTips } from '../storage/tips.ts';
import { TipTalk, type DemoCue, type PlayTipRecording } from './tipTalk.ts';
import { ROAD_FINISH_MS } from './roadLook.ts';
import { TraceView } from './traceView.ts';
import { usePictureBitmaps } from './usePicture.ts';
import { sayWord } from '../words/audio.ts';

declare global {
  interface Window {
    /** The open tracing surface, for end-to-end tests that steer a pen across it. */
    __traceView?: TraceView;
  }
}

interface Props {
  char: string;
  settings: Settings;
  /** The child tracing, whose pictures are used; null for no child chosen. */
  child: string | null;
  /** The child's stars for this character. */
  stars: StarRecord;
  onBack: () => void;
  /** Opens the next character of the list this one was picked from; null when there is none. */
  onNext: (() => void) | null;
  /** Records a finished tracing and says what it earned. */
  onFinished: (char: string) => Finish;
  onSettings: (s: Settings) => void;
  /**
   * Road Trip: the path is a road and a car drives it. Well done waits until
   * the car has parked, and no reward game follows: the drive is the game.
   */
  look?: 'road';
}

/** How long the finished letter and its star show before the reward game. */
const GAME_DELAY_MS = 900;

export function Stars({ earned, label }: { earned: number; label: string }) {
  return (
    <span className="stars" role="img" aria-label={label}>
      {Array.from({ length: STAR_COUNT }, (_, i) => (
        <span key={i} className={i < earned ? 'star star-on' : 'star'} aria-hidden="true">
          ★
        </span>
      ))}
    </span>
  );
}

/** What a tracing surface's attempt is saved with: who, which character, and the rule it was traced under. */
export interface AttemptContext {
  owner: string;
  char: string;
  settings: Settings;
  rule: StepRule & { free?: boolean };
  star: number | null;
}

/**
 * The attempt a tracing surface recorded, as the OT's reports keep it. A free
 * drawing keeps how it was judged: `judgement` when it was, else it was left
 * before it was.
 */
export function toAttempt(rec: AttemptRecorder, finished: boolean, ctx: AttemptContext, judgement?: Judgement): Attempt {
  const letter = ctx.rule.free ? findCharacter(ctx.char, ctx.settings) : undefined;
  return {
    id: newAttemptId(),
    owner: ctx.owner,
    char: ctx.char,
    startedAt: rec.startedAt!.toISOString(),
    seconds: Math.round(rec.duration / 100) / 10,
    finished,
    form: ctx.settings.form,
    hand: ctx.settings.hand,
    star: ctx.star,
    pathWidth: ctx.rule.pathWidth,
    guide: ctx.rule.guide,
    offPath: rec.offPath,
    missedStarts: rec.missedStarts,
    // Copies: the touch that reached the end dot keeps adding points until it lifts.
    lines: rec.lines.map((l) => ({ ...l, points: l.points.slice() })),
    ...(letter ? { free: judgement ? freeResult(judgement) : { problem: null, looksLike: null, strokes: strokeCount(letter) } } : {}),
  };
}

/** Saves after the event that finished the tracing has been handled, so drawing never waits on storage. */
export function keep(attempt: Attempt): void {
  setTimeout(() => void saveAttempt(attempt).catch(() => undefined), 0);
}

export function TraceScreen({ char, settings, child, stars, onBack, onNext, onFinished, onSettings, look }: Props) {
  const letter = findCharacter(char, settings)!;
  const fiveStars = settings.mode === 'five-stars';
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<TraceView | null>(null);
  // A word stamps each letter's own picture along that letter's strokes.
  const word = letter.kind === 'word' ? (letter as WordDef) : null;
  const pictureChars = useMemo(() => (word ? [...new Set(word.strokeLetters)] : [char]), [word, char]);
  const picture = usePictureBitmaps(child, pictureChars);
  const sayIt = () => void (word ? sayWord(word.name) : sayCharacter(letter, settings));
  const finished = useRef(onFinished);
  finished.current = onFinished;
  const stickers = useStickers(settings.trail === 'stickers' ? settings.stickers : null);
  // The 5 stars step this tracing uses. It moves on only when the child asks
  // for the next star, so a finished trail stays on screen until then.
  const [step, setStep] = useState(stars.step);
  const latestStep = useRef(stars.step);
  latestStep.current = stars.step;
  const [round, setRound] = useState(0);
  const [done, setDone] = useState<Finish | null>(null);
  const [demo, setDemo] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [game, setGame] = useState<GameInfo | null>(null);
  // The demo plays when a character opens, and at the start of a 5 stars run.
  const autoDemo = useRef(!fiveStars || stars.step === 0);
  // Road Trip keeps its road: the car drives the path.
  const rule = { ...tracingRule(settings, fiveStars ? step : null), free: look !== 'road' && drawsFreely(settings, fiveStars ? step : null) };
  // The OT's own words; the surface waits for them, so the first demo says hers.
  const own = useOwnTips();
  const tip = useMemo(() => tipFor(letter, settings, own ?? undefined), [letter, settings.form, settings.hand, own]);
  const tipMode = tip ? settings.strokeTips : 'off';
  // The stroke the strip marks: the demo's while it plays, else the child's.
  const [tipStroke, setTipStroke] = useState(0);

  // Said once as the character opens; the name button says it again. A
  // spoken tip says the name itself, ahead of its words, as the demo starts.
  useEffect(() => {
    if (settings.sayNames && !(tipMode === 'say' && autoDemo.current)) sayIt();
  }, [char]);

  /** What the demo tells as it plays: the strip's stroke, and with Say and show, the spoken tip. */
  const demoCue = (): DemoCue => {
    setTipStroke(0);
    if (tipMode === 'say' && tip) return new TipTalk(tip, settings.sayNames ? () => sayCharacter(letter, settings) : null, setTipStroke, tipRecording());
    return { strokeBegins: setTipStroke };
  };
  /** Her recording of this tip, where she made one for the form and hand traced. */
  const tipRecording = (): PlayTipRecording | undefined => {
    const slot = tipRecordingSlot(letter, settings);
    if (!slot) return undefined;
    const kind = tipClipKind(slot);
    return async () => {
      const stored = await loadClip(kind, letter.char);
      return stored ? playRecording(kind, letter.char, stored) : null;
    };
  };
  const playDemo = (v: TraceView) => {
    setDemo(true);
    v.playDemo(() => {
      setDemo(false);
      setTipStroke(v.strokeIndex);
    }, demoCue());
  };

  useEffect(() => {
    if (!host.current || !picture || !own) return;
    // The stickers are drawn once per set; the surface waits for them rather than starting with pictures.
    if (settings.trail === 'stickers' && !stickers) return;
    const ctx = { owner: child ?? GUEST, char, settings, rule, star: fiveStars ? step + 1 : null };
    let kept = false;
    let parked = 0;
    // Each free drawing judged wrong is kept as an attempt of its own when it is judged.
    let missed: AttemptRecorder | null = null;
    let judged: Judgement | undefined;
    const v = new TraceView(host.current, {
      letter,
      settings,
      rule,
      look,
      picture: picture.bitmaps.get(pictureChars[0]!)!,
      strokePictures: word?.strokeLetters.map((c) => picture.bitmaps.get(c)!),
      stickers: stickers ?? undefined,
      onEvent: (e) => {
        if (e.type === 'started' || e.type === 'resumed') setTipStroke(e.stroke);
        else if (e.type === 'stroke-done') setTipStroke(Math.min(e.stroke + 1, letter.strokes.length - 1));
        const effect = look === 'road' ? roadEffectFor(e, settings) : effectFor(e, settings);
        if (effect) playEffect(effect);
        if (e.type === 'judged') {
          judged = e.judgement;
          if (!e.judgement.ok) {
            missed = e.attempt;
            keep(toAttempt(e.attempt, false, ctx, e.judgement));
          }
        }
        if (e.type !== 'letter-done') return;
        const finish = finished.current(char);
        kept = true;
        keep(toAttempt(v.attempt, true, { ...ctx, star: finish.star }, judged));
        if (look === 'road') parked = window.setTimeout(() => setDone(finish), ROAD_FINISH_MS);
        else setDone(finish);
      },
    });
    view.current = v;
    window.__traceView = v;
    setTipStroke(0);
    if (autoDemo.current) {
      autoDemo.current = false;
      playDemo(v);
    }
    return () => {
      clearTimeout(parked);
      // A surface replaced mid-demo (a setting changed, or React's development
      // remount) plays the demo again on the new one.
      if (v.demoPlaying) autoDemo.current = true;
      // A tracing left part way (Back, Again, Next or a setting changed) is an attempt too.
      if (!kept && v.attempt.started && v.attempt !== missed) keep(toAttempt(v.attempt, false, ctx));
      v.destroy();
      if (view.current === v) view.current = null;
      if (window.__traceView === v) window.__traceView = undefined;
    };
  }, [picture, stickers, own, letter, settings, rule.pathWidth, rule.guide, rule.free, char, round, child, step, look]);

  // A whole tracing earns a game, after a moment to see the star. In 5 stars
  // mode that is the fifth star; a game after every star would bury the
  // tracing under five games.
  useEffect(() => {
    if (!done?.complete || !settings.games || look === 'road') return;
    const timer = setTimeout(() => setGame(takeNextGame()), GAME_DELAY_MS);
    return () => clearTimeout(timer);
  }, [done]);

  const showMe = () => {
    if (view.current) playDemo(view.current);
  };
  const again = () => {
    setDone(null);
    setStep(latestStep.current);
    setRound((r) => r + 1);
    if (fiveStars && latestStep.current === 0) autoDemo.current = true;
  };

  const earned = done?.star ?? step;
  // At stars 4 and 5 the child works from memory, so the words are not shown; Show me still says them.
  const phrases = tip && tipMode !== 'off' && !(fiveStars && step >= 3) ? tipPhrases(tip) : null;
  return (
    <div className="trace-screen">
      <header className="bar">
        <button type="button" onClick={onBack}>
          Back
        </button>
        <button type="button" className="name-button" onClick={sayIt} aria-label={`Say ${letter.name}`}>
          <span aria-hidden="true">🔊</span> {letter.name}
        </button>
        {fiveStars && <Stars earned={earned} label={`${earned} of ${STAR_COUNT} stars`} />}
        <span className="bar-gap" />
        <button type="button" onClick={showMe} disabled={demo}>
          Show me
        </button>
        <button type="button" onClick={again}>
          Again
        </button>
        {onNext && (
          <button type="button" onClick={onNext}>
            Next
          </button>
        )}
        <button type="button" className="gear" aria-label="Settings" onClick={() => setSheet(true)}>
          ⚙
        </button>
      </header>
      {phrases && <TipStrip phrases={phrases} current={tipStroke} />}
      <div
        className="trace-host"
        ref={host}
        data-testid="trace-host"
        data-round={round}
        data-step={fiveStars ? step + 1 : undefined}
        data-demo={demo ? 'playing' : 'stopped'}
        data-picture={picture?.source}
      />
      {done && (
        <div className="done" role="status">
          <Mascot mood="cheer" className="done-mascot" />
          <p>
            Well done
            {done.star !== null && (done.complete ? '. 5 stars!' : `. Star ${done.star} of ${STAR_COUNT}`)}
          </p>
          {done.star !== null && !done.complete ? (
            <button type="button" className="primary" onClick={again}>
              Next star
            </button>
          ) : (
            <button type="button" onClick={again}>
              Trace it again
            </button>
          )}
          {onNext && (
            <button type="button" className="primary" onClick={onNext}>
              Next
            </button>
          )}
          <button type="button" onClick={onBack}>
            Choose another
          </button>
        </div>
      )}
      {game && <RewardGame game={game} letter={letter} pictureChars={pictureChars} child={child} time={settings.gameTime} onClose={() => setGame(null)} />}
      {sheet && <SettingsSheet settings={settings} onChange={onSettings} onClose={() => setSheet(false)} />}
    </div>
  );
}

/**
 * The stroke tip under the top bar: a phrase per stroke, numbered when there
 * are two or more, the current one bold with a green number. The current
 * phrase is also read out politely to a screen reader as it changes.
 */
function TipStrip({ phrases, current }: { phrases: string[]; current: number }) {
  const numbered = phrases.length > 1;
  return (
    <section className="tip-strip" aria-label="Stroke tips" data-testid="tip-strip">
      <ol>
        {phrases.map((p, i) => (
          <li key={i} className={i === current ? 'tip tip-now' : 'tip'} aria-current={i === current ? 'step' : undefined}>
            {numbered && (
              <span className="tip-number" aria-hidden="true">
                {i + 1}
              </span>
            )}
            {p}
          </li>
        ))}
      </ol>
      <p className="visually-hidden" aria-live="polite">
        {phrases[current]}
      </p>
    </section>
  );
}

/** The sticker set's drawings once decoded, or null while they are drawn or when the trail is not stickers. */
export function useStickers(set: StickerSet | null): ImageBitmap[] | null {
  const [found, setFound] = useState<{ set: StickerSet; bitmaps: ImageBitmap[] } | null>(null);
  useEffect(() => {
    if (!set) return;
    let live = true;
    void stickerBitmaps(set).then((bitmaps) => live && setFound({ set, bitmaps }));
    return () => {
      live = false;
    };
  }, [set]);
  return set && found?.set === set ? found.bitmaps : null;
}
