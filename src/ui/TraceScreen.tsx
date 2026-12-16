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

export function TraceScreen({ char, settings, onBack }: { char: string; settings: Settings; onBack: () => void }) {
  const letter = findLetter(char)!;
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<TraceView | null>(null);
  const picture = usePictureBitmap(char);
  const [done, setDone] = useState(false);
  const [round, setRound] = useState(0);

  useEffect(() => {
    if (!host.current || !picture.bitmap) return;
    if (view.current) {
      view.current.setPicture(picture.bitmap);
      return;
    }
    view.current = new TraceView(host.current, {
      letter,
      settings,
      picture: picture.bitmap,
      onEvent: (e) => {
        if (e.type === 'letter-done') setDone(true);
      },
    });
    window.__traceView = view.current;
  }, [picture.bitmap, letter, settings]);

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
        <label className="bar-button">
          Choose picture
          <input
            type="file"
            accept="image/*"
            hidden
            data-testid="choose-picture"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void picture.choose(file);
              e.target.value = '';
            }}
          />
        </label>
        {picture.chosen && (
          <button type="button" onClick={() => void picture.clear()}>
            Use the star
          </button>
        )}
        <button type="button" onClick={again}>
          Again
        </button>
      </header>
      <div className="trace-host" ref={host} data-testid="trace-host" data-round={round} />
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
