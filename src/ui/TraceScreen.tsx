import { useEffect, useRef, useState } from 'react';
import { findLetter } from '../letters/victorian.ts';
import type { Settings } from '../settings.ts';
import { TraceView } from './traceView.ts';
import { usePictureBitmap } from './usePicture.ts';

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
  onBack: () => void;
  onFinished?: (char: string) => void;
}

export function TraceScreen({ char, settings, child, onBack, onFinished }: Props) {
  const letter = findLetter(char, settings)!;
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<TraceView | null>(null);
  const picture = usePictureBitmap(child, char);
  const finished = useRef(onFinished);
  finished.current = onFinished;
  const [done, setDone] = useState(false);
  const [round, setRound] = useState(0);

  useEffect(() => {
    if (!host.current || !picture) return;
    if (view.current) {
      view.current.setPicture(picture.bitmap);
      return;
    }
    view.current = new TraceView(host.current, {
      letter,
      settings,
      picture: picture.bitmap,
      onEvent: (e) => {
        if (e.type === 'letter-done') {
          setDone(true);
          finished.current?.(char);
        }
      },
    });
    window.__traceView = view.current;
  }, [picture, letter, settings, char]);

  useEffect(
    () => () => {
      view.current?.destroy();
      view.current = null;
      window.__traceView = undefined;
    },
    [],
  );

  const again = () => {
    setDone(false);
    setRound((r) => r + 1);
    view.current?.restart();
  };

  return (
    <div className="trace-screen">
      <header className="bar">
        <button type="button" onClick={onBack}>
          Back
        </button>
        <span className="bar-title">{letter.name}</span>
        <button type="button" onClick={again}>
          Again
        </button>
      </header>
      <div className="trace-host" ref={host} data-testid="trace-host" data-round={round} data-picture={picture?.source} />
      {done && (
        <div className="done" role="status">
          <p>Well done</p>
          <button type="button" onClick={again}>
            Trace it again
          </button>
          <button type="button" onClick={onBack}>
            Choose another letter
          </button>
        </div>
      )}
    </div>
  );
}
