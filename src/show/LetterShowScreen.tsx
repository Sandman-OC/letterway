import { useEffect, useRef, useState } from 'react';
import { Mascot } from '../art/Mascot.tsx';
import { findCharacter } from '../letters/shapes.ts';
import { tracingRule, type Finish, type StarRecord } from '../play/stars.ts';
import { GUEST } from '../reports/attempt.ts';
import type { Settings } from '../settings.ts';
import { effectFor, playEffect } from '../sound/effects.ts';
import { sayCharacter } from '../sound/voice.ts';
import { resolvePicture } from '../storage/pictures.ts';
import { SettingsSheet } from '../ui/SettingsSheet.tsx';
import { keep, toAttempt, useStickers } from '../ui/TraceScreen.tsx';
import { TraceView } from '../ui/traceView.ts';
import { usePictureBitmaps } from '../ui/usePicture.ts';
import { countTracing, newRound, roundLabel, roundOver, type Round } from './round.ts';
import { SceneView } from './sceneView.ts';
import { sceneFor, showWord } from './words.ts';

interface Props {
  char: string;
  settings: Settings;
  /** The child playing, whose pictures and progress are used; null for no child chosen. */
  child: string | null;
  /** The child's stars for this letter; in 5 stars mode each repeat is the next star step. */
  stars: StarRecord;
  onBack: () => void;
  /** Opens the next letter of the list this one was picked from; null when there is none. */
  onNext: (() => void) | null;
  /** Records a finished tracing, as any tracing is, and says what it earned. */
  onFinished: (char: string) => Finish;
  onSettings: (s: Settings) => void;
  /** Opens Letter Garden from Well done. */
  onGarden: () => void;
}

/** How long a finished tracing stays on screen before a fresh one, while its scene plays. */
const RESET_MS = 900;

/**
 * Letter Show: the child traces one letter again and again, and each finished
 * tracing makes the scene above act out a word starting with that letter,
 * once. The round's last tracing plays the finale, then Well done.
 */
export function LetterShowScreen({ char, settings, child, stars, onBack, onNext, onFinished, onSettings, onGarden }: Props) {
  const letter = findCharacter(char, settings)!;
  const word = showWord(char);
  const fiveStars = settings.mode === 'five-stars';
  const host = useRef<HTMLDivElement>(null);
  const sceneSvg = useRef<SVGSVGElement>(null);
  const view = useRef<TraceView | null>(null);
  const scene = useRef<SceneView | null>(null);
  const picture = usePictureBitmaps(child, [char]);
  const pictureUrl = usePictureObjectUrl(child, char);
  const stickers = useStickers(settings.trail === 'stickers' ? settings.stickers : null);
  const finished = useRef(onFinished);
  finished.current = onFinished;
  const effects = useRef(settings.effects);
  effects.current = settings.effects;
  const [round, setRound] = useState<Round>(() => newRound(settings.roundLength));
  const roundNow = useRef(round);
  // Which tracing of the round is on screen; a new number starts a fresh surface.
  const [tracing, setTracing] = useState(0);
  const [step, setStep] = useState(stars.step);
  const latestStep = useRef(stars.step);
  latestStep.current = stars.step;
  const [ended, setEnded] = useState(false);
  const [demo, setDemo] = useState(false);
  const [sheet, setSheet] = useState(false);
  const autoDemo = useRef(true);
  const resetTimer = useRef(0);
  const rule = tracingRule(settings, fiveStars ? step : null);

  const sayIt = () => void sayCharacter(letter, settings, `is for ${word}`);
  useEffect(() => {
    if (settings.sayNames) sayIt();
  }, [char]);

  useEffect(() => {
    if (!sceneSvg.current || pictureUrl === undefined) return;
    const s = new SceneView(sceneSvg.current, { scene: sceneFor(char), letter: char, picture: pictureUrl, effects: () => effects.current });
    scene.current = s;
    return () => {
      s.destroy();
      if (scene.current === s) scene.current = null;
    };
  }, [char, pictureUrl]);

  useEffect(() => () => clearTimeout(resetTimer.current), []);

  const nextTracing = () => {
    setStep(latestStep.current);
    setTracing((t) => t + 1);
  };

  useEffect(() => {
    if (!host.current || !picture) return;
    if (settings.trail === 'stickers' && !stickers) return;
    const ctx = { owner: child ?? GUEST, char, settings, rule, star: fiveStars ? step + 1 : null };
    let kept = false;
    const v = new TraceView(host.current, {
      letter,
      settings,
      rule,
      picture: picture.bitmaps.get(char)!,
      stickers: stickers ?? undefined,
      onEvent: (e) => {
        const effect = effectFor(e, settings);
        if (effect) playEffect(effect);
        if (e.type !== 'letter-done') return;
        const finish = finished.current(char);
        kept = true;
        keep(toAttempt(v.attempt, true, { ...ctx, star: finish.star }));
        const { round: next, last } = countTracing(roundNow.current);
        roundNow.current = next;
        setRound(next);
        // The scene queues its action and plays it while the child carries on tracing.
        scene.current?.act(last);
        if (last) scene.current?.whenIdle(() => setEnded(true));
        else resetTimer.current = window.setTimeout(nextTracing, RESET_MS);
      },
    });
    view.current = v;
    window.__traceView = v;
    if (autoDemo.current) {
      autoDemo.current = false;
      setDemo(true);
      v.playDemo(() => setDemo(false));
    }
    return () => {
      if (v.demoPlaying) autoDemo.current = true;
      // A tracing left part way (Back, Again or a setting changed) is an attempt too.
      if (!kept && v.attempt.started) keep(toAttempt(v.attempt, false, ctx));
      v.destroy();
      if (view.current === v) view.current = null;
      if (window.__traceView === v) window.__traceView = undefined;
    };
  }, [picture, stickers, letter, settings, rule.pathWidth, rule.guide, char, tracing, child, step]);

  const showMe = () => {
    setDemo(true);
    view.current?.playDemo(() => setDemo(false));
  };
  const playAgain = () => {
    clearTimeout(resetTimer.current);
    const fresh = newRound(settings.roundLength);
    roundNow.current = fresh;
    setRound(fresh);
    scene.current?.reset();
    setEnded(false);
    nextTracing();
  };
  // Again clears the tracing on screen; the round's count stays. Once the round is over it starts a new round.
  const again = () => {
    if (roundOver(roundNow.current)) return playAgain();
    clearTimeout(resetTimer.current);
    nextTracing();
  };

  const label = roundLabel(round);
  return (
    <div className="trace-screen show-screen">
      <header className="bar">
        <button type="button" onClick={onBack}>
          Back
        </button>
        <button type="button" className="name-button" onClick={sayIt} aria-label={`Say ${char} is for ${word}`}>
          <span aria-hidden="true">🔊</span> {char} · {word}
        </button>
        <span className="round-dots" role="img" aria-label={round.length === null ? `${round.done} traced` : label} data-testid="round">
          {round.length === null ? (
            <span className="round-dot round-dot-on" aria-hidden="true" />
          ) : (
            Array.from({ length: round.length }, (_, i) => <span key={i} className={i < round.done ? 'round-dot round-dot-on' : 'round-dot'} aria-hidden="true" />)
          )}
          <span aria-hidden="true">{label}</span>
        </span>
        <span className="bar-gap" />
        <button type="button" onClick={showMe} disabled={demo}>
          Show me
        </button>
        <button type="button" onClick={again}>
          Again
        </button>
        <button type="button" className="gear" aria-label="Settings" onClick={() => setSheet(true)}>
          ⚙
        </button>
      </header>
      <svg
        ref={sceneSvg}
        className="show-scene"
        viewBox="0 0 1000 330"
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={`${char} is for ${word}`}
        data-testid="show-scene"
        data-scene={sceneFor(char)}
      />
      <div
        className="trace-host"
        ref={host}
        data-testid="trace-host"
        data-round={tracing}
        data-step={fiveStars ? step + 1 : undefined}
        data-demo={demo ? 'playing' : 'stopped'}
        data-picture={picture?.source}
      />
      {ended && (
        <div className="done" role="status">
          <Mascot mood="cheer" className="done-mascot" />
          <p>Well done</p>
          <button type="button" className="primary" onClick={playAgain}>
            Play again
          </button>
          {onNext && (
            <button type="button" onClick={onNext}>
              Next letter
            </button>
          )}
          <button type="button" onClick={onBack}>
            Choose another
          </button>
          <button type="button" onClick={onGarden}>
            See my garden
          </button>
        </div>
      )}
      {sheet && <SettingsSheet settings={settings} onChange={onSettings} onClose={() => setSheet(false)} />}
    </div>
  );
}

/** An object URL for the picture `child` sees for `char`: undefined while it loads, null when there is none. */
function usePictureObjectUrl(child: string | null, char: string): string | null | undefined {
  const [url, setUrl] = useState<{ key: string; url: string | null } | null>(null);
  const key = `${child ?? ''} ${char}`;
  useEffect(() => {
    let live = true;
    let made: string | null = null;
    resolvePicture(child, char).then(
      ({ blob }) => {
        if (!live) return;
        made = blob ? URL.createObjectURL(blob) : null;
        setUrl({ key, url: made });
      },
      () => live && setUrl({ key, url: null }),
    );
    return () => {
      live = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [key]);
  return url?.key === key ? url.url : undefined;
}
