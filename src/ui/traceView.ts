import { pointAt, type Point, type SampledStroke } from '../engine/geometry.ts';
import type { Metrics } from '../engine/metrics.ts';
import { finishedStampArcs, stampArcs, Tracer, type TraceEvent } from '../engine/tracer.ts';
import type { CharacterDef } from '../letters/victorian.ts';
import type { Settings } from '../settings.ts';

export interface TraceViewOptions {
  letter: CharacterDef;
  settings: Settings;
  picture: ImageBitmap;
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
};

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

  constructor(host: HTMLElement, opts: TraceViewOptions) {
    this.host = host;
    this.opts = opts;
    this.tracer = new Tracer(opts.letter, opts.settings);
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

  restart(): void {
    this.tracer = new Tracer(this.opts.letter, this.opts.settings);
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
    this.scale = Math.min(h / (BOX_TOP - BOX_BOTTOM), w / widthUnits);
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
    if (this.active !== null) {
      // A resting palm often lands before the Pencil. The Pencil takes over;
      // any other second touch is ignored.
      if (!(e.pointerType === 'pen' && this.activeType !== 'pen')) return;
      this.tracer.up();
    }
    this.active = e.pointerId;
    this.activeType = e.pointerType;
    this.tip.setPointerCapture?.(e.pointerId);
    const p = this.toUnits(e.clientX, e.clientY);
    if (this.opts.freeDraw) {
      this.free.push([p]);
    } else {
      this.handle(this.tracer.down(p));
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
    this.tracer.up();
    this.schedule();
  };

  private addPencil(p: Point): void {
    const i = this.tracer.strokeIndex;
    (this.pencil[i] ??= []).push({ p, progress: this.tracer.progress });
  }

  private handle(events: TraceEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'off-path') {
        if (ev.rule !== 'stay') {
          const line = this.pencil[ev.stroke];
          if (line) this.pencil[ev.stroke] = line.filter((q) => q.progress <= ev.progress);
          this.trailDirty = true;
        }
        this.baseDirty = true;
      } else if (ev.type === 'stroke-done' || ev.type === 'started' || ev.type === 'resumed') {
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
    guide(2, COLORS.guideFaint, [10, 8], 2);
    guide(1, COLORS.guide, [10, 8], 2);
    guide(0, COLORS.guide, [], 3);
    guide(-1, COLORS.guideFaint, [10, 8], 2);
    ctx.setLineDash([]);
    if (this.opts.freeDraw) return;

    const t = this.tracer;
    const band = 2 * t.halfWidth * this.scale;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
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

    const s = t.stroke;
    if (!s) return;
    const r = Math.max(10, this.scale * 0.075);
    this.dot(ctx, s.points[s.points.length - 1]!, r, COLORS.end);
    if (t.progress === 0) {
      this.dot(ctx, s.points[0]!, r * 1.15, COLORS.start);
      this.arrow(ctx, s);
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
    const spacing = (size * 0.85) / this.scale;
    const stamp = (p: Point) => {
      const q = this.toScreen(p);
      ctx.drawImage(this.opts.picture, q.x - size / 2, q.y - size / 2, size, size);
    };
    if (full) {
      for (let i = 0; i < t.strokeIndex && i < t.strokes.length; i++) {
        const s = t.strokes[i]!;
        for (const a of finishedStampArcs(s.length, spacing)) stamp(pointAt(s, a));
      }
    }
    const s = t.stroke;
    if (!s || (t.progress === 0 && t.phase !== 'drawing')) return;
    const arcs = stampArcs(t.progress, spacing);
    // A stroke only grows between full redraws, so only new stamps are drawn.
    for (let i = this.stamped; i < arcs.length; i++) stamp(pointAt(s, arcs[i]!));
    this.stamped = arcs.length;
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
      for (let i = 0; i < t.strokeIndex; i++) this.polyline(ctx, (this.pencil[i] ?? []).map((q) => q.p), 0);
      this.pencilDrawn = 0;
    }
    const line = this.pencil[t.strokeIndex] ?? [];
    this.polyline(ctx, line.map((q) => q.p), this.pencilDrawn);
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
    const pencilTip = this.opts.freeDraw || this.opts.settings.trail === 'pencil';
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
}
