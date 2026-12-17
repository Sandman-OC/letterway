import { indexAt, pointAt, type Point, type SampledStroke } from '../engine/geometry.ts';
import type { Metrics } from '../engine/metrics.ts';
import { finishedTrailStamps, trailSpacing, trailStamps } from '../engine/trail.ts';
import { Tracer, type TraceEvent } from '../engine/tracer.ts';
import type { Traceable } from '../letters/victorian.ts';
import type { Guide } from '../play/stars.ts';
import { AttemptRecorder } from '../reports/attempt.ts';
import type { LetterSize, Settings } from '../settings.ts';
import { drawDemoHand } from './demoHand.ts';
import { CueClock } from './strokePlay.ts';
import type { DemoCue } from './tipTalk.ts';
import { DOTTED_THIRDS } from './writingLines.ts';

export interface TraceViewOptions {
  letter: Traceable;
  settings: Settings;
  /** The path width and guide for this tracing; defaults to the settings' own. */
  rule?: { pathWidth: Settings['pathWidth']; guide: Guide };
  picture: ImageBitmap;
  /** A picture per stroke, overriding `picture`: a word stamps each letter's own. */
  strokePictures?: ImageBitmap[];
  /** The sticker set's drawings, stamped in turn when the trail is stickers. */
  stickers?: ImageBitmap[];
  metrics?: Metrics;
  /** Speed check scribble: a pencil line follows the pen anywhere, with no tracing rules. */
  freeDraw?: boolean;
  onEvent?: (e: TraceEvent) => void;
}

interface PencilPoint {
  p: Point;
  /** Progress along the stroke when this point was drawn, so a reset can cut the line back. */
  progress: number;
}

const COLORS = {
  paper: '#fffdf7',
  guide: '#9ec5ea',
  guideFaint: '#d4e4f4',
  band: '#e9eef7',
  bandOff: '#fbe0e0',
  bandDone: '#eef5ea',
  model: '#9aa7bd',
  start: '#2fa84f',
  end: '#e0443a',
  pencil: '#3b3561',
  head: '#2fa84f',
  demo: '#f08a24',
};

/** Share of the tracing area's height the letter box fills, per size setting. */
const SIZE_SCALE: Record<LetterSize, number> = { big: 1, medium: 0.78, small: 0.58 };

/** Demo hand speed along a stroke, in body units per second. */
const DEMO_SPEED = { slow: 0.55, normal: 0.9, fast: 1.5 };
/** Pause before each demo stroke, so a pen lift between strokes can be seen. */
const DEMO_PAUSE = 0.35;

/** Vertical room the letter box needs, in body units: descender to ascender plus margins. */
const BOX_TOP = 2.3;
const BOX_BOTTOM = -1.2;

/**
 * The tracing surface: three stacked canvases driven straight from pointer
 * events, outside React's render cycle. `base` holds the guide lines and the
 * letter, redrawn only when a stroke changes; `trail` holds the child's trail,
 * drawn incrementally; `tip` is cleared every frame for the predicted pencil
 * tip and the marker showing where to carry on.
 */
export class TraceView {
  private readonly host: HTMLElement;
  private readonly base: HTMLCanvasElement;
  private readonly trail: HTMLCanvasElement;
  private readonly tip: HTMLCanvasElement;
  private readonly baseCtx: CanvasRenderingContext2D;
  private readonly trailCtx: CanvasRenderingContext2D;
  private readonly tipCtx: CanvasRenderingContext2D;
  private readonly resizeObserver: ResizeObserver;
  private opts: TraceViewOptions;
  private tracer: Tracer;

  private scale = 1;
  private ox = 0;
  private oy = 0;
  private dpr = 1;

  private active: number | null = null;
  private activeType = '';
  private pencil: PencilPoint[][] = [];
  private free: Point[][] = [];
  private predicted: Point | null = null;
  private stamped = 0;
  private pencilDrawn = 0;
  private freeDrawn = 0;

  private frame = 0;
  private baseDirty = true;
  private trailDirty = true;
  private oldestPending: number | null = null;

  /** When the demo last drew, or null when no demo is playing. */
  private demoLast: number | null = null;
  /** The demo's own clock, in seconds; it stands still while the demo waits for its cue. */
  private demoClock = new CueClock([], null);
  private demoCue: DemoCue | null = null;
  private demoDone: (() => void) | null = null;
  /** With the model hidden, a touch that misses the start shows the start dot. */
  private hint = false;
  /** What the child's hand did in this tracing, for the OT's reports. */
  private recorder = new AttemptRecorder();

  constructor(host: HTMLElement, opts: TraceViewOptions) {
    this.host = host;
    this.opts = opts;
    this.tracer = this.makeTracer();
    const make = (name: string) => {
      const c = document.createElement('canvas');
      c.className = `trace-canvas trace-${name}`;
      host.appendChild(c);
      return c;
    };
    this.base = make('base');
    this.trail = make('trail');
    this.tip = make('tip');
    this.baseCtx = this.base.getContext('2d')!;
    // Desynchronized canvases skip a compositor step where the browser
    // supports it (Chrome, Android); Safari ignores the hint.
    this.trailCtx = this.trail.getContext('2d', { desynchronized: true })!;
    this.tipCtx = this.tip.getContext('2d', { desynchronized: true })!;
    this.tip.addEventListener('pointerdown', this.onDown);
    this.tip.addEventListener('pointermove', this.onMove);
    this.tip.addEventListener('pointerup', this.onUp);
    this.tip.addEventListener('pointercancel', this.onUp);
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(host);
    this.resize();
    if (opts.metrics) {
      const probe = new PointerEvent('pointermove');
      opts.metrics.coalesced = typeof probe.getCoalescedEvents === 'function';
      opts.metrics.predicted = typeof probe.getPredictedEvents === 'function';
    }
  }

  destroy(): void {
    this.demoLast = null;
    this.demoDone = null;
    this.demoCue?.stop?.();
    this.demoCue = null;
    cancelAnimationFrame(this.frame);
    this.resizeObserver.disconnect();
    this.base.remove();
    this.trail.remove();
    this.tip.remove();
  }

  setPicture(picture: ImageBitmap): void {
    this.opts = { ...this.opts, picture };
    this.trailDirty = true;
    this.schedule();
  }

  private makeTracer(): Tracer {
    const { settings, rule } = this.opts;
    return new Tracer(this.opts.letter, { offPath: settings.offPath, easyKeys: settings.easyKeys, pathWidth: rule?.pathWidth ?? settings.pathWidth });
  }

  private get guide(): Guide {
    return this.opts.rule?.guide ?? (this.opts.settings.showModel ? 'model' : 'dots');
  }

  /** The trail lies on the model's centre line rather than under the finger. */
  private get onModel(): boolean {
    return this.opts.settings.drawOnModel;
  }

  /** Pixels per body unit at the current size. */
  get unitPx(): number {
    return this.scale;
  }

  /** The stroke the child is on, or would start next. */
  get strokeIndex(): number {
    return Math.min(this.tracer.strokeIndex, this.tracer.strokes.length - 1);
  }

  /** The pen lines and counts of the tracing on this surface so far. */
  get attempt(): AttemptRecorder {
    return this.recorder;
  }

  get demoPlaying(): boolean {
    return this.demoLast !== null;
  }

  /**
   * The demo: a hand draws each stroke in order from its start dot, at the
   * chosen demo speed. A touch on the surface stops it so the child can start.
   * `cue` hears each stroke begin, and can hold the hand on a stroke's start
   * dot (or before it finishes) until it is ready, as a spoken tip does.
   */
  playDemo(onDone?: () => void, cue?: DemoCue): void {
    this.demoCue?.stop?.();
    this.demoLast = performance.now();
    this.demoClock = new CueClock(this.demoMarks(), cue ?? null);
    this.demoCue = cue ?? null;
    this.demoDone = onDone ?? null;
    this.schedule();
  }

  stopDemo(): void {
    if (this.demoLast === null) return;
    this.demoLast = null;
    const cue = this.demoCue;
    this.demoCue = null;
    cue?.stop?.();
    const done = this.demoDone;
    this.demoDone = null;
    this.schedule();
    done?.();
  }

  restart(): void {
    this.tracer = this.makeTracer();
    this.hint = false;
    this.recorder = new AttemptRecorder();
    this.pencil = [];
    this.free = [];
    this.active = null;
    this.baseDirty = true;
    this.trailDirty = true;
    this.schedule();
  }

  /**
   * A stroke's centre line in page coordinates, every `step` samples. End-to-end
   * tests steer the pointer along it as a child's hand would.
   */
  clientPath(strokeIndex: number, step = 4): Point[] {
    const stroke = this.tracer.strokes[strokeIndex];
    if (!stroke) return [];
    const r = this.tip.getBoundingClientRect();
    const out: Point[] = [];
    for (let i = 0; i < stroke.points.length; i += step) out.push(this.toScreen(stroke.points[i]!));
    out.push(this.toScreen(stroke.points[stroke.points.length - 1]!));
    return out.map((q) => ({ x: q.x + r.left, y: q.y + r.top }));
  }

  /** The page y of the writing line at height `y` in body units, for end-to-end tests to read the lines. */
  clientLineY(y: number): number {
    return this.toScreen({ x: 0, y }).y + this.tip.getBoundingClientRect().top;
  }

  private toScreen(p: Point): Point {
    return { x: this.ox + p.x * this.scale, y: this.oy - p.y * this.scale };
  }

  private toUnits(clientX: number, clientY: number): Point {
    const r = this.tip.getBoundingClientRect();
    return { x: (clientX - r.left - this.ox) / this.scale, y: (this.oy - (clientY - r.top)) / this.scale };
  }

  private resize(): void {
    const w = this.host.clientWidth;
    const h = this.host.clientHeight;
    if (w === 0 || h === 0) return;
    this.dpr = window.devicePixelRatio || 1;
    for (const c of [this.base, this.trail, this.tip]) {
      c.width = Math.round(w * this.dpr);
      c.height = Math.round(h * this.dpr);
    }
    let minX = Infinity;
    let maxX = -Infinity;
    for (const s of this.tracer.strokes) {
      for (const p of s.points) {
        minX = Math.min(minX, p.x);
        maxX = Math.max(maxX, p.x);
      }
    }
    const widthUnits = Math.max(1.8, maxX - minX + 1.0);
    const size = this.opts.freeDraw ? 1 : SIZE_SCALE[this.opts.settings.size];
    this.scale = Math.min(h / (BOX_TOP - BOX_BOTTOM), w / widthUnits) * size;
    this.ox = w / 2 - ((minX + maxX) / 2) * this.scale;
    this.oy = h / 2 + ((BOX_TOP + BOX_BOTTOM) / 2) * this.scale;
    this.baseDirty = true;
    this.trailDirty = true;
    this.draw();
  }

  private schedule(): void {
    if (this.frame === 0) this.frame = requestAnimationFrame(() => this.draw());
  }

  // ---- input ----

  private readonly onDown = (e: PointerEvent): void => {
    e.preventDefault();
    this.stopDemo();
    if (this.active !== null) {
      // A resting palm often lands before the Pencil. The Pencil takes over;
      // any other second touch is ignored.
      if (!(e.pointerType === 'pen' && this.activeType !== 'pen')) return;
      this.recorder.up(null, null, wallClock(e));
      this.tracer.up();
    }
    this.active = e.pointerId;
    this.activeType = e.pointerType;
    this.tip.setPointerCapture?.(e.pointerId);
    const p = this.toUnits(e.clientX, e.clientY);
    if (this.opts.freeDraw) {
      this.free.push([p]);
    } else {
      const finished = this.tracer.done;
      const stroke = this.tracer.strokeIndex;
      const events = this.tracer.down(p);
      // Touches after the end dot belong to no tracing.
      if (!finished) this.recorder.down(p.x, p.y, wallClock(e), stroke, events[0]?.type !== 'missed');
      this.handle(events);
      if (this.tracer.phase === 'drawing') this.addPencil(p);
    }
    this.schedule();
  };

  private readonly onMove = (e: PointerEvent): void => {
    if (e.pointerId !== this.active) return;
    const t0 = performance.now();
    const coalesced = e.getCoalescedEvents?.() ?? [];
    const samples = coalesced.length > 0 ? coalesced : [e];
    for (const s of samples) {
      const p = this.toUnits(s.clientX, s.clientY);
      if (this.opts.freeDraw) {
        this.free[this.free.length - 1]?.push(p);
      } else {
        this.recorder.move(p.x, p.y, wallClock(s));
        this.handle(this.tracer.move(p));
        if (this.tracer.phase === 'drawing') this.addPencil(p);
      }
    }
    const predicted = e.getPredictedEvents?.() ?? [];
    const last = predicted[predicted.length - 1];
    this.predicted = last ? this.toUnits(last.clientX, last.clientY) : null;
    this.opts.metrics?.recordEvent(e, samples.length, performance.now() - t0);
    this.oldestPending ??= e.timeStamp;
    this.schedule();
  };

  private readonly onUp = (e: PointerEvent): void => {
    if (e.pointerId !== this.active) return;
    this.active = null;
    this.predicted = null;
    if (!this.opts.freeDraw) {
      // A cancelled touch (the system took it over) has no lift point of its own.
      const p = e.type === 'pointerup' ? this.toUnits(e.clientX, e.clientY) : null;
      this.recorder.up(p?.x ?? null, p?.y ?? null, wallClock(e));
    }
    this.tracer.up();
    this.schedule();
  };

  private addPencil(p: Point): void {
    const i = this.tracer.strokeIndex;
    (this.pencil[i] ??= []).push({ p, progress: this.tracer.progress });
  }

  private handle(events: TraceEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'missed') this.recorder.missedStarts++;
      if (ev.type === 'off-path') this.recorder.offPath++;
      if (ev.type === 'started' && ev.joined) this.recorder.carryOn(ev.stroke);
      if (ev.type === 'missed' && this.guide === 'none' && !this.hint) {
        this.hint = true;
        this.baseDirty = true;
      } else if (ev.type === 'off-path') {
        if (ev.rule !== 'stay') {
          const line = this.pencil[ev.stroke];
          if (line) this.pencil[ev.stroke] = line.filter((q) => q.progress <= ev.progress);
          this.trailDirty = true;
        }
        this.baseDirty = true;
      } else if (ev.type === 'stroke-done' || ev.type === 'started' || ev.type === 'resumed') {
        if (ev.type === 'started') this.hint = false;
        this.baseDirty = true;
        if (ev.type === 'stroke-done') this.trailDirty = true;
      }
      this.opts.onEvent?.(ev);
    }
  }

  // ---- drawing ----

  private draw(): void {
    this.frame = 0;
    if (this.baseDirty) this.drawBase();
    this.drawTrail();
    this.drawTip();
    const drawnAt = performance.now();
    if (this.oldestPending !== null) {
      this.opts.metrics?.recordFrame(this.oldestPending, drawnAt);
      this.oldestPending = null;
    }
  }

  private begin(ctx: CanvasRenderingContext2D, clear = true): void {
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (clear) ctx.clearRect(0, 0, this.host.clientWidth, this.host.clientHeight);
  }

  private path(ctx: CanvasRenderingContext2D, stroke: SampledStroke, upTo = stroke.length): void {
    ctx.beginPath();
    for (let i = 0; i < stroke.points.length; i++) {
      if (stroke.arc[i]! > upTo) break;
      const q = this.toScreen(stroke.points[i]!);
      if (i === 0) ctx.moveTo(q.x, q.y);
      else ctx.lineTo(q.x, q.y);
    }
  }

  private dot(ctx: CanvasRenderingContext2D, p: Point, r: number, color: string): void {
    const q = this.toScreen(p);
    ctx.beginPath();
    ctx.arc(q.x, q.y, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }

  private drawBase(): void {
    this.baseDirty = false;
    const ctx = this.baseCtx;
    const w = this.host.clientWidth;
    this.begin(ctx);
    ctx.fillStyle = COLORS.paper;
    ctx.fillRect(0, 0, w, this.host.clientHeight);

    const guide = (y: number, color: string, dash: number[], width: number) => {
      const sy = this.toScreen({ x: 0, y }).y;
      ctx.beginPath();
      ctx.setLineDash(dash);
      ctx.moveTo(0, sy);
      ctx.lineTo(w, sy);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    };
    if (this.opts.settings.writingLines === 'dotted-thirds') {
      const { boldColour, dotColour, bold, dotted, screen } = DOTTED_THIRDS;
      for (const y of bold) guide(y, boldColour, [], screen.boldWidth * this.scale);
      ctx.lineCap = 'round';
      for (const y of dotted) guide(y, dotColour, [0, screen.dotGap * this.scale], screen.dotSize * this.scale);
      ctx.lineCap = 'butt';
    } else {
      guide(2, COLORS.guideFaint, [10, 8], 2);
      guide(1, COLORS.guide, [10, 8], 2);
      guide(0, COLORS.guide, [], 3);
      guide(-1, COLORS.guideFaint, [10, 8], 2);
    }
    ctx.setLineDash([]);
    if (this.opts.freeDraw) return;

    const t = this.tracer;
    const show = this.guide;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (show === 'model') {
      const band = 2 * t.halfWidth * this.scale;
      t.strokes.forEach((s, i) => {
        this.path(ctx, s);
        ctx.lineWidth = band;
        const current = i === t.strokeIndex;
        ctx.strokeStyle = i < t.strokeIndex ? COLORS.bandDone : current && t.phase === 'off' ? COLORS.bandOff : COLORS.band;
        ctx.stroke();
      });
      t.strokes.forEach((s) => {
        this.path(ctx, s);
        ctx.lineWidth = Math.max(2, this.scale * 0.02);
        ctx.setLineDash([this.scale * 0.05, this.scale * 0.05]);
        ctx.strokeStyle = COLORS.model;
        ctx.stroke();
      });
      ctx.setLineDash([]);
    }

    const s = t.stroke;
    if (!s) return;
    if (show === 'none' && !this.hint) return;
    const r = Math.max(10, this.scale * 0.075);
    if (show === 'model') this.dot(ctx, s.points[s.points.length - 1]!, r, COLORS.end);
    if (t.progress === 0) {
      this.dot(ctx, s.points[0]!, r * 1.15, COLORS.start);
      if (show === 'model') this.arrow(ctx, s);
      if (t.strokes.length > 1) {
        const q = this.toScreen(s.points[0]!);
        ctx.fillStyle = COLORS.pencil;
        ctx.font = `600 ${Math.round(r * 1.6)}px system-ui, sans-serif`;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(t.strokeIndex + 1), q.x - r * 1.6, q.y - r * 1.2);
      }
    }
  }

  /** A small arrowhead a short way along the stroke, showing which way to go. */
  private arrow(ctx: CanvasRenderingContext2D, s: SampledStroke): void {
    const at = Math.min(0.32, s.length * 0.45);
    const a = this.toScreen(pointAt(s, at - 0.04));
    const b = this.toScreen(pointAt(s, at + 0.04));
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    const size = Math.max(9, this.scale * 0.07);
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(size * 0.6, 0);
    ctx.lineTo(-size * 0.6, -size * 0.55);
    ctx.lineTo(-size * 0.6, size * 0.55);
    ctx.closePath();
    ctx.fillStyle = COLORS.start;
    ctx.fill();
    ctx.restore();
  }

  private stampSize(): number {
    return Math.max(0.26, 1.5 * this.tracer.halfWidth) * this.scale;
  }

  private drawTrail(): void {
    const ctx = this.trailCtx;
    const full = this.trailDirty;
    this.trailDirty = false;
    this.begin(ctx, full);
    if (full) {
      this.stamped = 0;
      this.pencilDrawn = 0;
      this.freeDrawn = 0;
    }
    if (this.opts.freeDraw) {
      this.drawFree(ctx, full);
      return;
    }
    const t = this.tracer;
    if (this.opts.settings.trail === 'pencil') {
      this.drawPencil(ctx, full);
      return;
    }
    const size = this.stampSize();
    const spacing = trailSpacing(size, this.scale);
    const stickers = this.opts.settings.trail === 'stickers' ? this.opts.stickers : undefined;
    // `stroke` and `n` pick the sticker, so a redrawn trail gets the same stickers in the same places.
    const stamp = (p: Point, stroke: number, n: number) => {
      const q = this.toScreen(p);
      if (stickers && stickers.length > 0) {
        const k = stroke * 3 + n;
        ctx.save();
        ctx.translate(q.x, q.y);
        // A small tilt either way, as stuck-on stickers sit.
        ctx.rotate(((k % 5) - 2) * 0.12);
        ctx.drawImage(stickers[k % stickers.length]!, -size / 2, -size / 2, size, size);
        ctx.restore();
        return;
      }
      ctx.drawImage(this.opts.strokePictures?.[stroke] ?? this.opts.picture, q.x - size / 2, q.y - size / 2, size, size);
    };
    if (full) {
      for (let i = 0; i < t.strokeIndex && i < t.strokes.length; i++) {
        const s = t.strokes[i]!;
        const at = this.onModel ? finishedTrailStamps(s.points, spacing) : trailStamps(this.fingerLine(i), spacing);
        at.forEach((p, n) => stamp(p, i, n));
      }
    }
    const s = t.stroke;
    if (!s || (t.progress === 0 && t.phase !== 'drawing')) return;
    const i = t.strokeIndex;
    // A stroke only grows between full redraws, so only new stamps are drawn.
    const line = this.onModel ? s.points.slice(0, indexAt(s, t.progress) + 1) : this.fingerLine(i);
    const at = trailStamps(line, spacing);
    for (let k = this.stamped; k < at.length; k++) stamp(at[k]!, i, k);
    this.stamped = at.length;
  }

  private fingerLine(stroke: number): Point[] {
    return (this.pencil[stroke] ?? []).map((q) => q.p);
  }

  /** Stroke `i`'s trail: the model's centre line up to the progress made, or where the finger went. */
  private trailLine(i: number): Point[] {
    if (!this.onModel) return this.fingerLine(i);
    const t = this.tracer;
    const s = t.strokes[i];
    if (!s || i > t.strokeIndex) return [];
    if (i < t.strokeIndex) return s.points;
    if (t.progress === 0) return [];
    return s.points.slice(0, indexAt(s, t.progress) + 1);
  }

  private pencilStyle(ctx: CanvasRenderingContext2D): void {
    ctx.strokeStyle = COLORS.pencil;
    ctx.lineWidth = Math.max(4, this.scale * 0.05);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  }

  private drawPencil(ctx: CanvasRenderingContext2D, full: boolean): void {
    this.pencilStyle(ctx);
    const t = this.tracer;
    if (full) {
      for (let i = 0; i < t.strokeIndex; i++) this.polyline(ctx, this.trailLine(i), 0);
      this.pencilDrawn = 0;
    }
    const line = this.trailLine(t.strokeIndex);
    this.polyline(ctx, line, this.pencilDrawn);
    this.pencilDrawn = Math.max(0, line.length - 1);
  }

  private drawFree(ctx: CanvasRenderingContext2D, full: boolean): void {
    this.pencilStyle(ctx);
    if (full) {
      for (let i = 0; i < this.free.length - 1; i++) this.polyline(ctx, this.free[i]!, 0);
      this.freeDrawn = 0;
    }
    const line = this.free[this.free.length - 1] ?? [];
    this.polyline(ctx, line, this.freeDrawn);
    this.freeDrawn = Math.max(0, line.length - 1);
  }

  /** Draws `points` from index `from` on, joined to the point before it. */
  private polyline(ctx: CanvasRenderingContext2D, points: Point[], from: number): void {
    if (points.length === 0) return;
    ctx.beginPath();
    const first = this.toScreen(points[Math.max(0, from)]!);
    ctx.moveTo(first.x, first.y);
    if (points.length === 1) ctx.lineTo(first.x + 0.01, first.y);
    for (let i = from + 1; i < points.length; i++) {
      const q = this.toScreen(points[i]!);
      ctx.lineTo(q.x, q.y);
    }
    ctx.stroke();
  }

  private drawTip(): void {
    const ctx = this.tipCtx;
    this.begin(ctx);
    if (this.demoLast !== null) {
      const now = performance.now();
      const seconds = this.demoClock.advance((now - this.demoLast) / 1000);
      this.demoLast = now;
      this.drawDemo(ctx, seconds);
    }
    const pencilTip = this.opts.freeDraw || (this.opts.settings.trail === 'pencil' && !this.onModel);
    if (pencilTip && this.predicted && this.active !== null) {
      const line = this.opts.freeDraw
        ? this.free[this.free.length - 1]
        : this.pencil[this.tracer.strokeIndex]?.map((q) => q.p);
      const last = line?.[line.length - 1];
      if (last) {
        this.pencilStyle(ctx);
        ctx.globalAlpha = 0.5;
        this.polyline(ctx, [last, this.predicted], 0);
        ctx.globalAlpha = 1;
      }
    }
    const t = this.tracer;
    if (!this.opts.freeDraw && t.progress > 0 && t.phase !== 'drawing' && t.head) {
      // Where to carry on after lifting or leaving the path.
      const q = this.toScreen(t.head);
      ctx.beginPath();
      ctx.arc(q.x, q.y, Math.max(12, this.scale * 0.09), 0, Math.PI * 2);
      ctx.lineWidth = 4;
      ctx.strokeStyle = COLORS.head;
      ctx.stroke();
    }
  }

  /** When each demo stroke begins, then when the last one ends, in seconds (see drawDemo). */
  private demoMarks(): number[] {
    const speed = DEMO_SPEED[this.opts.settings.demoSpeed];
    const marks: number[] = [];
    let t = 0;
    for (const [i, s] of this.tracer.strokes.entries()) {
      if (!this.tracer.joined[i]) t += DEMO_PAUSE;
      marks.push(t);
      t += s.length / speed;
    }
    marks.push(t);
    return marks;
  }

  /** The demo `seconds` into its own clock: the strokes drawn so far, and the hand at the pen point. */
  private drawDemo(ctx: CanvasRenderingContext2D, seconds: number): void {
    const speed = DEMO_SPEED[this.opts.settings.demoSpeed];
    const strokes = this.tracer.strokes;
    let left = seconds;
    let tip: Point | null = null;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(6, this.scale * 0.07);
    ctx.strokeStyle = COLORS.demo;
    ctx.globalAlpha = 0.85;
    for (const [i, s] of strokes.entries()) {
      // The hand lifts between strokes, but runs straight on into a join.
      if (!this.tracer.joined[i]) left -= DEMO_PAUSE;
      if (left < 0) {
        tip ??= s.points[0]!;
        break;
      }
      const along = Math.min(s.length, left * speed);
      this.path(ctx, s, along);
      ctx.stroke();
      tip = pointAt(s, along);
      left -= s.length / speed;
      if (left < 0) break;
    }
    ctx.restore();
    if (left >= DEMO_PAUSE) {
      // The whole letter has been shown and held for a moment.
      this.stopDemo();
      return;
    }
    if (tip) drawDemoHand(ctx, this.toScreen(tip), Math.max(60, this.scale * 0.55), this.opts.settings.hand === 'left', this.opts.settings.handTone);
    this.schedule();
  }
}

/** An event's time as wall-clock ms; coalesced samples carry their own. */
function wallClock(e: Event): number {
  return performance.timeOrigin + e.timeStamp;
}
