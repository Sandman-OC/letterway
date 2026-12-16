// Measurements for the Pencil speed check (PLAN.md, "Performance budget"):
// handling one pointer event takes under 2 ms, and the trail is drawn in the
// next frame.

export const HANDLER_BUDGET_MS = 2;

export interface MetricsSnapshot {
  pointerType: string;
  events: number;
  samples: number;
  samplesPerSecond: number;
  handlerMeanMs: number;
  handlerP95Ms: number;
  handlerMaxMs: number;
  delayMeanMs: number;
  delayP95Ms: number;
  frameMs: number;
  coalesced: boolean;
  predicted: boolean;
  pressure: boolean;
  tilt: boolean;
}

function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * p))]!;
}

const mean = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0);

/** Keeps the most recent measurements; old ones fall off so a long session stays cheap. */
export class Metrics {
  private handler: number[] = [];
  private delay: number[] = [];
  private frames: number[] = [];
  private sampleTimes: number[] = [];
  private lastFrame = 0;
  events = 0;
  samples = 0;
  pointerType = '';
  coalesced = false;
  predicted = false;
  pressure = false;
  tilt = false;

  private static push(list: number[], v: number, cap = 2000): void {
    list.push(v);
    if (list.length > cap) list.shift();
  }

  recordEvent(e: PointerEvent, sampleCount: number, handlerMs: number): void {
    this.events++;
    this.samples += sampleCount;
    this.pointerType = e.pointerType;
    if (e.pointerType === 'pen') {
      if (e.pressure > 0 && e.pressure !== 0.5) this.pressure = true;
      if (e.tiltX !== 0 || e.tiltY !== 0) this.tilt = true;
    }
    Metrics.push(this.handler, handlerMs);
    for (let i = 0; i < sampleCount; i++) Metrics.push(this.sampleTimes, e.timeStamp, 4000);
  }

  /** `eventTime` is the oldest input drawn in this frame; `drawnAt` when drawing ended. */
  recordFrame(eventTime: number, drawnAt: number): void {
    Metrics.push(this.delay, drawnAt - eventTime);
    if (this.lastFrame > 0 && drawnAt - this.lastFrame < 100) Metrics.push(this.frames, drawnAt - this.lastFrame);
    this.lastFrame = drawnAt;
  }

  reset(): void {
    this.handler = [];
    this.delay = [];
    this.frames = [];
    this.sampleTimes = [];
    this.lastFrame = 0;
    this.events = 0;
    this.samples = 0;
    this.pressure = false;
    this.tilt = false;
  }

  snapshot(): MetricsSnapshot {
    // Sample rate over the last second of drawing only, so pauses between
    // strokes do not drag it down.
    const t = this.sampleTimes;
    let rate = 0;
    if (t.length > 1) {
      const lastT = t[t.length - 1]!;
      const recent = t.filter((x) => lastT - x <= 1000);
      const span = lastT - recent[0]!;
      rate = span > 50 ? ((recent.length - 1) * 1000) / span : 0;
    }
    return {
      pointerType: this.pointerType,
      events: this.events,
      samples: this.samples,
      samplesPerSecond: rate,
      handlerMeanMs: mean(this.handler),
      handlerP95Ms: percentile(this.handler, 0.95),
      handlerMaxMs: this.handler.length ? Math.max(...this.handler) : 0,
      delayMeanMs: mean(this.delay),
      delayP95Ms: percentile(this.delay, 0.95),
      frameMs: percentile(this.frames, 0.5),
      coalesced: this.coalesced,
      predicted: this.predicted,
      pressure: this.pressure,
      tilt: this.tilt,
    };
  }
}
