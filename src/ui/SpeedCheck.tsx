import { useEffect, useRef, useState } from 'react';
import { HANDLER_BUDGET_MS, Metrics, type MetricsSnapshot } from '../engine/metrics.ts';
import { findLetter } from '../letters/victorian.ts';
import { defaultPicture } from '../storage/pictures.ts';
import type { Settings } from '../settings.ts';
import { copyText } from './copyText.ts';
import { TraceView } from './traceView.ts';

type Mode = 'scribble' | 'trace';

const fmt = (n: number, digits = 1) => n.toFixed(digits);

/** The results as plain text, to paste into a message after trying it on the iPad. */
export function resultsText(m: MetricsSnapshot, screen: string): string {
  return [
    `Input: ${m.pointerType || 'none yet'}`,
    `Screen: ${screen}`,
    `Samples per second: ${fmt(m.samplesPerSecond, 0)} (${m.samples} samples in ${m.events} events)`,
    `Handling time: mean ${fmt(m.handlerMeanMs, 2)} ms, 95% under ${fmt(m.handlerP95Ms, 2)} ms, worst ${fmt(m.handlerMaxMs, 2)} ms (budget ${HANDLER_BUDGET_MS} ms)`,
    `Input to drawn: mean ${fmt(m.delayMeanMs)} ms, 95% under ${fmt(m.delayP95Ms)} ms`,
    `Frame: ${fmt(m.frameMs)} ms`,
    `Coalesced events: ${m.coalesced ? 'yes' : 'no'}; predicted events: ${m.predicted ? 'yes' : 'no'}`,
    `Pencil pressure: ${m.pressure ? 'yes' : 'no'}; tilt: ${m.tilt ? 'yes' : 'no'}`,
    `Browser: ${navigator.userAgent}`,
  ].join('\n');
}

export function SpeedCheck({ settings, onBack }: { settings: Settings; onBack: () => void }) {
  const host = useRef<HTMLDivElement>(null);
  const metrics = useRef(new Metrics());
  const [mode, setMode] = useState<Mode>('scribble');
  const [snap, setSnap] = useState<MetricsSnapshot>(() => metrics.current.snapshot());
  const [copied, setCopied] = useState(false);
  // The results, shown to select and copy by hand when the browser would not copy them.
  const [byHand, setByHand] = useState<string | null>(null);
  const byHandField = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    let view: TraceView | null = null;
    let live = true;
    void defaultPicture('a').then((picture) => {
      if (!live || !host.current) return;
      view = new TraceView(host.current, {
        letter: findLetter('a')!,
        settings: { ...settings, trail: 'pencil' },
        picture,
        metrics: metrics.current,
        freeDraw: mode === 'scribble',
        onEvent: (e) => {
          if (e.type === 'letter-done') view?.restart();
        },
      });
      window.__traceView = view;
    });
    return () => {
      live = false;
      view?.destroy();
      window.__traceView = undefined;
    };
  }, [mode, settings]);

  useEffect(() => {
    const timer = setInterval(() => setSnap(metrics.current.snapshot()), 250);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    byHandField.current?.select();
  }, [byHand]);

  const screen = `${window.screen.width}x${window.screen.height} at ${window.devicePixelRatio}x`;
  const handlerOk = snap.events > 0 && snap.handlerP95Ms < HANDLER_BUDGET_MS;
  const frameBudget = snap.frameMs > 0 ? snap.frameMs : 1000 / 60;
  // The trail counts as drawn in the next frame when input reaches the screen
  // within about one frame of arriving.
  const delayOk = snap.events > 0 && snap.delayP95Ms <= frameBudget * 1.5;

  return (
    <div className="trace-screen">
      <header className="bar">
        <button type="button" onClick={onBack}>
          Back
        </button>
        <span className="bar-title">Pencil speed check</span>
        <fieldset className="mode-switch">
          <legend className="visually-hidden">What to draw</legend>
          {(['scribble', 'trace'] as const).map((m) => (
            <label key={m} className={m === mode ? 'chip chip-on' : 'chip'}>
              <input type="radio" name="mode" checked={m === mode} onChange={() => setMode(m)} />
              {m === 'scribble' ? 'Scribble' : 'Trace a'}
            </label>
          ))}
        </fieldset>
        <button
          type="button"
          onClick={() => {
            metrics.current.reset();
            setSnap(metrics.current.snapshot());
          }}
        >
          Reset
        </button>
      </header>
      <div className="speed-layout">
        <div className="trace-host" ref={host} data-testid="trace-host" />
        <aside className="readout" data-testid="readout" aria-live="polite">
          <h2>Draw for a few seconds</h2>
          <dl>
            <dt>Input</dt>
            <dd data-testid="input-type">{snap.pointerType || 'none yet'}</dd>
            <dt>Samples per second</dt>
            <dd data-testid="sample-rate">{fmt(snap.samplesPerSecond, 0)}</dd>
            <dt>Handling one event</dt>
            <dd data-testid="handler" className={snap.events === 0 ? '' : handlerOk ? 'ok' : 'over'}>
              {fmt(snap.handlerP95Ms, 2)} ms (budget {HANDLER_BUDGET_MS} ms)
            </dd>
            <dt>Input to drawn</dt>
            <dd data-testid="delay" className={snap.events === 0 ? '' : delayOk ? 'ok' : 'over'}>
              {fmt(snap.delayP95Ms)} ms (one frame is {fmt(frameBudget)} ms)
            </dd>
            <dt>Pencil extras</dt>
            <dd>
              {[snap.coalesced && 'full sample rate', snap.predicted && 'prediction', snap.pressure && 'pressure', snap.tilt && 'tilt']
                .filter(Boolean)
                .join(', ') || 'none'}
            </dd>
          </dl>
          <button
            type="button"
            className="wide-button"
            onClick={() => {
              const text = resultsText(snap, screen);
              void copyText(text).then((ok) => {
                setCopied(ok);
                setByHand(ok ? null : text);
              });
            }}
          >
            {copied ? 'Copied' : 'Copy results'}
          </button>
          {byHand !== null && (
            <label className="copy-by-hand">
              This browser would not copy the results. Select them here and copy them.
              <textarea ref={byHandField} readOnly rows={10} value={byHand} />
            </label>
          )}
        </aside>
      </div>
    </div>
  );
}
