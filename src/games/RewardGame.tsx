import { useEffect, useRef, useState } from 'react';
import type { Traceable } from '../letters/victorian.ts';
import type { GameTime } from '../settings.ts';
import type { GameInfo } from './games.ts';
import { gamePictures } from './pictures.ts';

interface Props {
  game: GameInfo;
  letter: Traceable;
  /** The characters just traced, whose pictures lead: the letter, or a word's letters. */
  pictureChars: readonly string[];
  /** Whose pictures to play with; null for no child chosen (the shared set). */
  child: string | null;
  time: GameTime;
  onClose: () => void;
}

/** iPadOS asks before a page may read the tilt; other browsers have no such step. */
type OrientationWithPermission = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<'granted' | 'denied'> };

function tiltNeedsAsking(): boolean {
  return typeof DeviceOrientationEvent !== 'undefined' && typeof (DeviceOrientationEvent as OrientationWithPermission).requestPermission === 'function';
}

/** Asked once per visit: iPadOS remembers a yes until the page reloads. */
let tiltAllowed = false;

/**
 * A reward game over the trace screen, after a finished tracing. It closes
 * when its time is up or the child taps All done; the tracing's own Well done
 * panel is underneath.
 */
export function RewardGame({ game, letter, pictureChars, child, time, onClose }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<'loading' | 'playing' | 'failed'>('loading');
  const [score, setScore] = useState(0);
  const [askTilt, setAskTilt] = useState(game.id === 'tumble' && tiltNeedsAsking() && !tiltAllowed);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    let live = true;
    let stop: (() => void) | null = null;
    (async () => {
      const [{ pictures, lead }, { startGame }] = await Promise.all([gamePictures(child, pictureChars), import('./play.ts')]);
      if (!live || !host.current) return pictures.forEach((b) => b.close());
      const running = await startGame(host.current, game.id, { pictures, lead, letter, onScore: setScore });
      if (!live) return running.stop();
      stop = running.stop;
      setState('playing');
    })().catch(() => live && setState('failed'));
    return () => {
      live = false;
      stop?.();
    };
  }, [game.id, letter, pictureChars, child]);

  // The clock starts once the game is on screen, so loading costs no play time.
  useEffect(() => {
    if (state !== 'playing' || time === null) return;
    const timer = setTimeout(() => close.current(), time * 1000);
    return () => clearTimeout(timer);
  }, [state, time]);

  const allowTilt = () => {
    void (DeviceOrientationEvent as OrientationWithPermission).requestPermission!()
      .then((answer) => (tiltAllowed = answer === 'granted'))
      .catch(() => undefined)
      .finally(() => setAskTilt(false));
  };

  return (
    <div className="reward-game" role="dialog" aria-label={game.title} data-game={game.id} data-state={state}>
      <header className="bar game-bar">
        <span className="bar-title">{game.title}</span>
        <span className="game-hint">{game.hint}</span>
        {game.id === 'bubbles' && (
          <span className="game-score" data-testid="game-score">
            Popped {score}
          </span>
        )}
        <span className="bar-gap" />
        {askTilt && (
          <button type="button" onClick={allowTilt}>
            Tilt to play
          </button>
        )}
        <button type="button" className="primary" onClick={onClose}>
          All done
        </button>
      </header>
      {state === 'playing' && time !== null && (
        <div className="game-clock" aria-hidden="true">
          <div className="game-clock-fill" style={{ animationDuration: `${time}s` }} />
        </div>
      )}
      <div className="game-host" ref={host} data-testid="game-host">
        {state === 'failed' && <p className="game-failed">This game could not start on this device.</p>}
      </div>
    </div>
  );
}
