import { indexAt, pointAt, type Point, type SampledStroke } from '../engine/geometry.ts';
import type { Metrics } from '../engine/metrics.ts';
import { finishedTrailStamps, PEN_WIDTHS, penWidthFactor, trailSpacing, trailStamps } from '../engine/trail.ts';
import { alikeChars, drawnStrokes, freeTip, recognise, strokeCount } from '../engine/recognise.ts';
import { Tracer, type TraceEvent } from '../engine/tracer.ts';
import { findCharacter } from '../letters/shapes.ts';
import type { Traceable } from '../letters/victorian.ts';
import type { Guide } from '../play/stars.ts';
import { AttemptRecorder } from '../reports/attempt.ts';
import type { GuideLine, LetterSize, Settings } from '../settings.ts';
import { drawDemoHand } from './demoHand.ts';
import { say } from './speech.ts';
import { CueClock } from './strokePlay.ts';
import type { DemoCue } from './tipTalk.ts';
import { BUMP_MS, CONFETTI_MS, PARK_MS, ROAD, carLength, drawBump, drawCar, drawConfetti, drawFlag, drawHouse, drawStart, drawStop, houseSize, housePlace, parkingSpot } from './roadLook.ts';
import { BOX_BOTTOM, BOX_TOP, DOTTED_THIRDS, FILL_STRENGTH, THIRDS_GREY, fillColour, thirdsWindow } from './writingLines.ts';

export interface TraceViewOptions {
  letter: Traceable;
  settings: Settings;
  /**
   * The path width and guide for this tracing; defaults to the settings' own.
   * `free`: free drawing (play/stars.ts drawsFreely): no path rule, the trail
   * follows the hand, and the drawing is judged once the letter is drawn.
   */
  rule?: { pathWidth: Settings['pathWidth']; guide: Guide; free?: boolean };
  picture: ImageBitmap;
  /** A picture per stroke, overriding `picture`: a word stamps each letter's own. */
  strokePictures?: ImageBitmap[];
  /** The sticker set's drawings, stamped in turn when the trail is stickers. */
  stickers?: ImageBitmap[];
  metrics?: Metrics;
  /** Speed check scribble: a pencil line follows the pen anywhere, with no tracing rules. */
  freeDraw?: boolean;
  /** Road Trip: the path is a road and a car drives it. The tracing rules are the same. */
  look?: 'road';
  onEvent?: (e: TraceEvent) => void;
}

interface PencilPoint {
  p: Point;
  /** Progress along the stroke when this point was drawn, so a reset can cut the line back. */
  progress: number;
}

/** One pointer sample of the pen line, exactly where the hand was. */
interface PenPoint {
  p: Point;
  /** Times the pen's width, from the Pencil's pressure. */
  width: number;
  stroke: number;
  progress: number;
  /** Drawn off the path (or in a touch that never started a stroke): pale red, and gone at the next touch. */
  off: boolean;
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
  penOff: '#f4b6b0',
  head: '#2fa84f',
  demo: '#f08a24',
  /** The arrows leading along the stroke: darker than the start dot, so they read over a light picture. */
  arrow: '#1d7a3a',
};

/** The dotted guide line's width in unzoomed body units (see `ui`), per Guide line setting. */
export const GUIDE_LINE_WIDTH: Record<GuideLine, number> = { thin: 0.02, medium: 0.035, thick: 0.05, 'extra-thick': 0.07 };

/**
 * Free drawing is judged this long after the touch that drew the letter's last
 * stroke lifts, so a child who lifted mid-stroke can carry on; or this long
 * after any lift, if the child stops before drawing every stroke.
 */
export const JUDGE_AFTER_MS = 800;
export const JUDGE_IDLE_MS = 2500;

/** At most this many arrows lead along the stroke ahead of the child. */
export const MAX_ARROWS = 3;

/** Where Road Trip's car is: at a start or carry-on point, driving, stopped off the road, or parked by the house. */
export type CarState = 'waiting' | 'driving' | 'stopped' | 'parked';

/** Share of the tracing area's height the letter box fills, per size setting. */
const SIZE_SCALE: Record<LetterSize, number> = { big: 1, medium: 0.78, small: 0.58 };

/** Demo hand speed along a stroke, in body units per second. */
const DEMO_SPEED = { slow: 0.55, normal: 0.9, fast: 1.5 };
/** Pause before each demo stroke, so a pen lift between strokes can be seen. */
const DEMO_PAUSE = 0.35;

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

  /** Pixels per body unit: the letter zoomed in on the thirds it uses. */
  private scale = 1;
  /**
   * Pixels per body unit had the view shown the whole box, as it did before
   * the zoom. The path band, dots, stroke numbers, pictures and pen lines are
   * sized by it, so they keep that size on screen however far a letter is zoomed.
   */
  private ui = 1;
  private ox = 0;
  private oy = 0;
  private dpr = 1;

  private active: number | null = null;
  private activeType = '';
  private pencil: PencilPoint[][] = [];
  private free: Point[][] = [];
  /** The pen line: one run of samples per touch, split where an off-path part was cleared. */
  private pen: PenPoint[][] = [];
  /** The touch in progress started or carried on a stroke, so its samples on the path are ink. */
  private penInk = false;
  /** The run and how many of its samples the trail layer already shows. */
  private penRun = 0;
  private penDrawn = 0;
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
  /** Road Trip: when the car last left the road, and when it set off to park, in performance.now() ms. */
  private bumpAt: number | null = null;
  private parkAt: number | null = null;
  /** The car left the road and has not carried on since: it stays stopped after the finger lifts. */
  private offRoad = false;
  /** The car's last heading, kept where the road gives none (a dot, or after the end). */
  private carAngle = 0;
  /** The car's last screen place, where it sets off to park from. */
  private carAt: Point | null = null;

  /** Free drawing: each touch's samples, exactly where the hand went. */
  private drawn: PenPoint[][] = [];
  private judgeTimer = 0;
  /** Free drawing: the drawing was judged right; later touches belong to no tracing. */
  private passed = false;
  /** Free drawing: the drawing was judged wrong; the model, the start dot and arrows of `stroke` show until the next touch. */
  private review: { stroke: number } | null = null;
  /** Free drawing: the tip said after a miss, shown over the surface. */
  private tipLine: HTMLParagraphElement | null = null;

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
    if (this.freeDrawing) {
      this.tipLine = document.createElement('p');
      this.tipLine.className = 'free-tip';
      this.tipLine.dataset.testid = 'free-tip';
      this.tipLine.setAttribute('aria-live', 'polite');
      this.tipLine.hidden = true;
      host.appendChild(this.tipLine);
    }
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
    clearTimeout(this.judgeTimer);
    this.resizeObserver.disconnect();
    this.tipLine?.remove();
    delete this.host.dataset.judged;
    delete this.host.dataset.problem;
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
    const tracer = new Tracer(this.opts.letter, { offPath: settings.offPath, easyKeys: settings.easyKeys, pathWidth: rule?.pathWidth ?? settings.pathWidth });
    tracer.bandScale = this.scale / this.ui;
    return tracer;
  }

  private get guide(): Guide {
    return this.opts.rule?.guide ?? (this.opts.settings.showModel ? 'model' : 'dots');
  }

  /** Free drawing: no path rule; the drawing is judged when done. Never in Road Trip or the speed check. */
  get freeDrawing(): boolean {
    return this.opts.rule?.free === true && !this.opts.freeDraw && this.opts.look !== 'road';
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

  private get road(): boolean {
    return this.opts.look === 'road' && !this.opts.freeDraw;
  }

  /** Road Trip's car, for the screen around it and for end-to-end tests; null in the plain look. */
  get car(): CarState | null {
    if (!this.road) return null;
    if (this.parkAt !== null) return 'parked';
    const phase = this.tracer.phase;
    return phase === 'drawing' ? 'driving' : this.offRoad ? 'stopped' : 'waiting';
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
    this.bumpAt = null;
    this.parkAt = null;
    this.offRoad = false;
    this.carAt = null;
    this.pencil = [];
    this.free = [];
    this.pen = [];
    this.endFreeTry();
    this.passed = false;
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

  /** The page point at `p` in body units, for end-to-end tests to draw a letter freely. */
  clientPoint(p: Point): Point {
    const r = this.tip.getBoundingClientRect();
    const q = this.toScreen(p);
    return { x: q.x + r.left, y: q.y + r.top };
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

  /**
   * The miss tip sits at the top of the surface, where a tall letter's start
   * dot can be; it tells the child to start at that dot, so it moves to the
   * bottom when it would cover the dot or its number. A letter that reaches
   * the bottom (f, a word with p or y) has its tail and end ring there, so
   * the tip moves only when the bottom is clear of the model's line, unless
   * the top covers the dot itself. The light band may meet the tip: on b it
   * reaches the bottom of the surface.
   */
  private placeTip(): void {
    const line = this.tipLine;
    const strokes = this.tracer.strokes;
    if (!line || line.hidden || strokes.length === 0) return;
    const covers = (b: DOMRect, p: Point, m: number) =>
      p.x + m > b.left && p.x - m < b.right && p.y + m > b.top && p.y - m < b.bottom;
    line.classList.remove('free-tip-low');
    const dot = this.clientPoint(strokes[0]!.points[0]!);
    // The dot's radius (drawBase); three of them take in its number beside it.
    const r = Math.max(10, this.ui * 0.075) * 1.15;
    const top = line.getBoundingClientRect();
    if (!covers(top, dot, 3 * r)) return;
    line.classList.add('free-tip-low');
    if (covers(top, dot, r)) return;
    const low = line.getBoundingClientRect();
    const blocked = strokes.some((s) => {
      const end = this.clientPoint(s.points[s.points.length - 1]!);
      // The end ring is drawn about the dot's size.
      return covers(low, end, 3 * r) || s.points.some((p) => covers(low, this.clientPoint(p), r / 2));
    });
    if (blocked) line.classList.remove('free-tip-low');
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
    const ys: number[] = [];
    for (const s of this.tracer.strokes) {
      for (const p of s.points) {
        minX = Math.min(minX, p.x);
        maxX = Math.max(maxX, p.x);
        ys.push(p.y);
      }
    }
    const widthUnits = Math.max(1.8, maxX - minX + 1.0);
    const size = this.opts.freeDraw ? 1 : SIZE_SCALE[this.opts.settings.size];
    // The speed check's scribble has no letter to zoom in on.
    const { top, bottom } = this.opts.freeDraw ? { top: BOX_TOP, bottom: BOX_BOTTOM } : thirdsWindow(ys);
    this.ui = Math.min(h / (BOX_TOP - BOX_BOTTOM), w / widthUnits) * size;
    this.scale = Math.min(h / (top - bottom), w / widthUnits) * size;
    this.tracer.bandScale = this.scale / this.ui;
    this.ox = w / 2 - ((minX + maxX) / 2) * this.scale;
    this.oy = h / 2 + ((top + bottom) / 2) * this.scale;
    this.baseDirty = true;
    this.trailDirty = true;
    this.draw();
    this.placeTip();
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
      // In free drawing the palm's touch was taken as a stroke; set it aside, as
      // a palm on the path is a missed start. After a match no touch was kept.
      if (this.freeDrawing && !this.passed) {
        this.recorder.setAside();
        this.drawn.pop();
        this.trailDirty = true;
      }
      this.recorder.up(null, null, wallClock(e));
      this.tracer.up();
    }
    this.active = e.pointerId;
    this.activeType = e.pointerType;
    this.tip.setPointerCapture?.(e.pointerId);
    const p = this.toUnits(e.clientX, e.clientY);
    if (this.opts.freeDraw) {
      this.free.push([p]);
    } else if (this.freeDrawing) {
      this.freeDown(p, e);
    } else {
      const finished = this.tracer.done;
      const stroke = this.tracer.strokeIndex;
      const events = this.tracer.down(p);
      // Touches after the end dot belong to no tracing.
      if (!finished) this.recorder.down(p.x, p.y, wallClock(e), stroke, events[0]?.type !== 'missed');
      if (this.penTrail) this.clearPenOff();
      this.penInk = events.some((ev) => ev.type === 'started' || ev.type === 'resumed');
      this.handle(events);
      if (this.tracer.phase === 'drawing') this.addPencil(p);
      if (this.penTrail) this.pen.push([this.penPoint(p, e)]);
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
      } else if (this.freeDrawing) {
        if (this.passed) continue;
        this.recorder.move(p.x, p.y, wallClock(s));
        const run = this.drawn[this.drawn.length - 1];
        run?.push({ p, width: penWidthFactor(s.pointerType, s.pressure), stroke: run[0]!.stroke, progress: 0, off: false });
      } else {
        this.recorder.move(p.x, p.y, wallClock(s));
        const events = this.tracer.move(p);
        if (events.some((ev) => ev.type === 'resumed')) this.penInk = true;
        this.handle(events);
        if (this.tracer.phase === 'drawing') this.addPencil(p);
        if (this.penTrail) this.pen[this.pen.length - 1]?.push(this.penPoint(p, s));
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
    if (this.freeDrawing && !this.passed && this.drawn.length > 0) {
      // The next stroke's start dot shows once the hand is up.
      this.baseDirty = true;
      this.waitToJudge();
    }
    this.schedule();
  };

  // ---- free drawing ----

  private freeDown(p: Point, e: PointerEvent): void {
    clearTimeout(this.judgeTimer);
    // Touches after a match belong to no tracing, as touches after the end dot do.
    if (this.passed) return;
    // The first touch after a miss starts a fresh try; the missed one was kept when it was judged.
    if (this.review) this.endFreeTry();
    // A touch carried on from where the last one lifted belongs to that stroke, as the recogniser rejoins it,
    // and resumes it, as on the path, so the stroke's start sound plays once.
    const before = this.drawn.map((run) => run.map((q) => q.p));
    const n = drawnStrokes(this.opts.letter, [...before, [p]]).length - 1;
    const resumed = n < drawnStrokes(this.opts.letter, before).length;
    const stroke = Math.min(this.strokeFor(n), this.tracer.strokes.length - 1);
    this.recorder.down(p.x, p.y, wallClock(e), stroke, true);
    this.drawn.push([{ p, width: penWidthFactor(e.pointerType, e.pressure), stroke, progress: 0, off: false }]);
    this.trailDirty = true;
    this.baseDirty = true;
    this.handle([{ type: resumed ? 'resumed' : 'started', stroke }]);
  }

  /** Clears a judged try: its drawing, tip and review, and starts a new attempt for the report. */
  private endFreeTry(): void {
    clearTimeout(this.judgeTimer);
    this.drawn = [];
    this.review = null;
    this.recorder = new AttemptRecorder();
    if (this.tipLine) this.tipLine.hidden = true;
    delete this.host.dataset.judged;
    delete this.host.dataset.problem;
    this.trailDirty = true;
    this.baseDirty = true;
  }

  /** The letter's strokes as the child writes them, joined strokes counted as one. */
  private get freeStrokes(): number {
    return strokeCount(this.opts.letter);
  }

  /** The tracer's stroke where the child's stroke `n` (joined strokes counted as one) begins. */
  private strokeFor(n: number): number {
    let seen = -1;
    for (let i = 0; i < this.tracer.strokes.length; i++) {
      if (!this.tracer.joined[i]) seen++;
      if (seen === n) return i;
    }
    return this.tracer.strokes.length;
  }

  /** How many of the letter's strokes the touches so far make. */
  private get freeDrawnCount(): number {
    return drawnStrokes(this.opts.letter, this.drawn.map((run) => run.map((q) => q.p))).length;
  }

  private waitToJudge(): void {
    clearTimeout(this.judgeTimer);
    const wait = this.freeDrawnCount >= this.freeStrokes ? JUDGE_AFTER_MS : JUDGE_IDLE_MS;
    this.judgeTimer = window.setTimeout(() => this.judge(), wait);
  }

  private judge(): void {
    if (this.active !== null || this.passed || this.drawn.length === 0) return;
    const { letter, settings } = this.opts;
    const named = letter.kind === 'lower' || letter.kind === 'capital' || letter.kind === 'numeral';
    const alikes = named ? alikeChars(letter.char).flatMap((c) => findCharacter(c, settings) ?? []) : [];
    const touches = this.drawn.map((run) => run.map((q) => q.p));
    const judgement = recognise(letter, touches, this.opts.rule?.pathWidth ?? settings.pathWidth, alikes);
    const tip = freeTip(judgement, letter);
    this.host.dataset.judged = judgement.ok ? 'match' : 'miss';
    if (judgement.problem) this.host.dataset.problem = judgement.problem.kind;
    const events: TraceEvent[] = [{ type: 'judged', judgement }];
    if (judgement.ok) {
      this.passed = true;
      events.push({ type: 'letter-done' });
    } else {
      this.review = { stroke: Math.min(this.strokeFor(judgement.problem!.stroke), this.tracer.strokes.length - 1) };
      if (this.tipLine) {
        this.tipLine.textContent = tip;
        this.tipLine.hidden = false;
        this.placeTip();
      }
      if (settings.strokeTips === 'say') say(tip);
      this.baseDirty = true;
    }
    this.handle(events);
    this.schedule();
  }

  private get penTrail(): boolean {
    return this.opts.settings.trail === 'pen' && !this.opts.freeDraw;
  }

  private penPoint(p: Point, e: PointerEvent): PenPoint {
    const t = this.tracer;
    return { p, width: penWidthFactor(e.pointerType, e.pressure), stroke: t.strokeIndex, progress: t.progress, off: !this.penInk || t.phase === 'off' };
  }

  /** A new touch clears the pale red parts, splitting a run where they were so the ink either side stays apart. */
  private clearPenOff(): void {
    if (!this.pen.some((run) => run.some((q) => q.off))) return;
    const runs: PenPoint[][] = [];
    for (const run of this.pen) {
      let kept: PenPoint[] = [];
      for (const q of run) {
        if (!q.off) kept.push(q);
        else if (kept.length > 0) {
          runs.push(kept);
          kept = [];
        }
      }
      if (kept.length > 0) runs.push(kept);
    }
    this.pen = runs;
    this.trailDirty = true;
  }

  private addPencil(p: Point): void {
    const i = this.tracer.strokeIndex;
    (this.pencil[i] ??= []).push({ p, progress: this.tracer.progress });
  }

  private handle(events: TraceEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'missed') this.recorder.missedStarts++;
      if (ev.type === 'off-path') this.recorder.offPath++;
      if (ev.type === 'started' && ev.joined) this.recorder.carryOn(ev.stroke);
      if (ev.type === 'off-path') {
        this.bumpAt = performance.now();
        this.offRoad = true;
      }
      if (ev.type === 'started' || ev.type === 'resumed') this.offRoad = false;
      if (this.road && ev.type === 'letter-done') {
        this.parkAt = performance.now();
        this.baseDirty = true;
      }
      if (ev.type === 'missed' && this.guide === 'none' && !this.hint) {
        this.hint = true;
        this.baseDirty = true;
      } else if (ev.type === 'off-path') {
        if (ev.rule !== 'stay') {
          const line = this.pencil[ev.stroke];
          if (line) this.pencil[ev.stroke] = line.filter((q) => q.progress <= ev.progress);
          // The pen's ink past where the child goes back to turns pale red with the part off the path.
          for (const run of this.pen) for (const q of run) if (q.stroke === ev.stroke && q.progress > ev.progress) q.off = true;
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
    const car = this.car;
    if (car && this.host.dataset.car !== car) this.host.dataset.car = car;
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
    ctx.fillStyle = this.road ? ROAD.grass : COLORS.paper;
    ctx.fillRect(0, 0, w, this.host.clientHeight);
    const thirds = this.opts.settings.writingLines === 'dotted-thirds';
    const colour = this.opts.settings.thirdsColour;
    // Road Trip keeps its grass: it draws the lines without the thirds' fills.
    if (thirds && colour && !this.road) {
      const strength = FILL_STRENGTH[this.opts.settings.fillStrength];
      for (const f of DOTTED_THIRDS.fills) {
        const top = this.toScreen({ x: 0, y: f.top }).y;
        ctx.fillStyle = fillColour(f.colour, strength);
        ctx.fillRect(0, top, w, this.toScreen({ x: 0, y: f.bottom }).y - top);
      }
    }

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
    if (thirds) {
      const { lines, screen } = DOTTED_THIRDS;
      for (const l of lines) {
        const ink = colour ? l.colour : THIRDS_GREY;
        if (l.bold) guide(l.y, ink, [], screen.boldWidth * this.scale);
        else guide(l.y, ink, [screen.dash * this.scale, screen.gap * this.scale], screen.lineWidth * this.scale);
      }
    } else {
      guide(2, COLORS.guideFaint, [10, 8], 2);
      guide(1, COLORS.guide, [10, 8], 2);
      guide(0, COLORS.guide, [], 3);
      guide(-1, COLORS.guideFaint, [10, 8], 2);
    }
    ctx.setLineDash([]);
    if (this.opts.freeDraw) return;

    const t = this.tracer;
    // After a free drawing miss, the model shows whatever the step hides.
    const show = this.review ? 'model' : this.guide;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (this.road) {
      this.drawRoad(ctx, show);
      return;
    }
    if (show === 'model') {
      // Hidden, the band still decides when the finger has left the path: the tracer never sees this setting.
      if (this.opts.settings.showBand) {
        const band = 2 * t.halfWidth * this.scale;
        t.strokes.forEach((s, i) => {
          this.path(ctx, s);
          ctx.lineWidth = band;
          const current = i === t.strokeIndex;
          ctx.strokeStyle = i < t.strokeIndex ? COLORS.bandDone : current && t.phase === 'off' ? COLORS.bandOff : COLORS.band;
          ctx.stroke();
        });
      }
      const line = GUIDE_LINE_WIDTH[this.opts.settings.guideLine] * this.ui;
      // Round caps reach half the width past each end of a dash, so the gap grows with the line to stay open.
      const dash = 0.03 * this.ui + line;
      t.strokes.forEach((s) => {
        this.path(ctx, s);
        ctx.lineWidth = Math.max(2, line);
        ctx.setLineDash([dash, dash]);
        ctx.strokeStyle = COLORS.model;
        ctx.stroke();
      });
      ctx.setLineDash([]);
    }

    const at = this.startDotStroke();
    const s = at === null ? undefined : t.strokes[at];
    if (!s || at === null) return;
    if (show === 'none' && !this.hint) return;
    const r = Math.max(10, this.ui * 0.075);
    // The arrows and the end ring are on the tip layer, above the trail (drawDirections).
    if (this.freeDrawing || t.progress === 0) {
      this.dot(ctx, s.points[0]!, r * 1.15, COLORS.start);
      if (t.strokes.length > 1) {
        const q = this.toScreen(s.points[0]!);
        ctx.fillStyle = COLORS.pencil;
        ctx.font = `600 ${Math.round(r * 1.6)}px system-ui, sans-serif`;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(at + 1), q.x - r * 1.6, q.y - r * 1.2);
      }
    }
  }

  /**
   * The stroke whose start dot shows: the stroke the child is on; in free
   * drawing, stroke 1 after a miss (the whole letter is drawn again), else the
   * next one to draw, and none once every stroke is drawn or the drawing matched.
   */
  private startDotStroke(): number | null {
    const t = this.tracer;
    if (!this.freeDrawing) return t.stroke ? t.strokeIndex : null;
    // After a miss the whole letter is drawn again, so the dot is on stroke 1; the arrows stay on the problem stroke.
    if (this.review) return 0;
    if (this.passed) return null;
    const next = this.freeDrawnCount;
    return next < this.freeStrokes ? this.strokeFor(next) : null;
  }

  /** The base layer's road: the road and its centre line, the Go flag, the stop sign and the house. */
  private drawRoad(ctx: CanvasRenderingContext2D, show: Guide): void {
    const t = this.tracer;
    const parked = this.parkAt !== null;
    if (show === 'model') {
      const band = 2 * t.halfWidth * this.scale;
      const kerb = Math.max(3, band * 0.12);
      t.strokes.forEach((s) => {
        this.path(ctx, s);
        ctx.lineWidth = band + kerb;
        ctx.strokeStyle = ROAD.kerb;
        ctx.stroke();
      });
      t.strokes.forEach((s, i) => {
        this.path(ctx, s);
        ctx.lineWidth = band;
        const current = i === t.strokeIndex;
        ctx.strokeStyle = i < t.strokeIndex ? ROAD.roadDone : current && t.phase === 'off' ? ROAD.roadOff : ROAD.road;
        ctx.stroke();
      });
      t.strokes.forEach((s) => {
        this.path(ctx, s);
        ctx.lineWidth = Math.max(2, this.ui * 0.022);
        ctx.lineCap = 'butt';
        ctx.setLineDash([this.ui * 0.08, this.ui * 0.07]);
        ctx.strokeStyle = ROAD.centre;
        ctx.stroke();
      });
      ctx.setLineDash([]);
      ctx.lineCap = 'round';
    }
    const last = t.strokes[t.strokes.length - 1];
    if (last && (show === 'model' || parked)) {
      const end = this.toScreen(last.points[last.points.length - 1]!);
      drawHouse(ctx, housePlace(end, this.ui, this.host.clientWidth), houseSize(this.ui));
    }
    const s = t.stroke;
    if (!s) return;
    if (show === 'none' && !this.hint) return;
    const r = Math.max(10, this.ui * 0.075);
    if (show === 'model') drawStop(ctx, this.toScreen(s.points[s.points.length - 1]!), r * 1.35);
    if (t.progress === 0) {
      const q = this.toScreen(s.points[0]!);
      // The car waits just behind the start, so the flag stands to one side of the road
      // (the side nearer the top) and the stroke number to the other.
      const b = this.toScreen(pointAt(s, Math.min(0.05, s.length)));
      const len = Math.hypot(b.x - q.x, b.y - q.y);
      const d = len > 0 ? { x: (b.x - q.x) / len, y: (b.y - q.y) / len } : { x: 1, y: 0 };
      let n = { x: d.y, y: -d.x };
      if (n.y > 0 || (n.y === 0 && n.x > 0)) n = { x: -n.x, y: -n.y };
      const side = carLength(this.ui) * 0.28 + r;
      drawFlag(ctx, { x: q.x + n.x * side, y: q.y + n.y * side }, r * 1.15, n.x > 0.3);
      drawStart(ctx, q, r * 1.15);
      if (show === 'model') this.arrow(ctx, s);
      if (t.strokes.length > 1) {
        ctx.fillStyle = COLORS.pencil;
        ctx.font = `600 ${Math.round(r * 1.6)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        // Clear of the road's edge, whatever the path width.
        const out = Math.max(side * 1.6, t.halfWidth * this.scale + r * 1.3);
        ctx.fillText(String(t.strokeIndex + 1), q.x - n.x * out, q.y - n.y * out);
      }
    }
  }

  /** The car on the tip layer: on the road where the tracing has reached, shaking after a bump, or parking. */
  private drawRoadCar(ctx: CanvasRenderingContext2D): void {
    const t = this.tracer;
    const now = performance.now();
    const len = carLength(this.ui);
    let at: Point;
    let angle = this.carAngle;
    if (this.parkAt !== null) {
      const last = t.strokes[t.strokes.length - 1]!;
      const end = this.toScreen(last.points[last.points.length - 1]!);
      const house = housePlace(end, this.ui, this.host.clientWidth);
      const spot = parkingSpot(house, this.ui);
      const from = this.carAt ?? end;
      const k = Math.min(1, (now - this.parkAt) / PARK_MS);
      const ease = 1 - (1 - k) * (1 - k);
      at = { x: from.x + (spot.x - from.x) * ease, y: from.y + (spot.y - from.y) * ease };
      // It turns from the road's last heading to face the house as it pulls in.
      angle = this.carAngle + shortestTurn(this.carAngle, 0) * ease;
      drawCar(ctx, at, angle, len);
      const since = (now - this.parkAt - PARK_MS) / 1000;
      if (since >= 0 && since < CONFETTI_MS / 1000) {
        const size = houseSize(this.ui);
        drawConfetti(ctx, { x: house.x + size / 2, y: house.y - size }, this.ui, since);
      }
      if (since < CONFETTI_MS / 1000) this.schedule();
      return;
    }
    const s = t.stroke;
    if (!s) return;
    // With nothing shown, the car would give the start away; it waits until the child finds it.
    if (this.guide === 'none' && !this.hint && t.progress === 0 && t.phase !== 'drawing') return;
    at = this.toScreen(pointAt(s, t.progress));
    const ahead = 0.04;
    const a = this.toScreen(pointAt(s, Math.max(0, Math.min(t.progress, s.length - ahead))));
    const b = this.toScreen(pointAt(s, Math.min(s.length, t.progress + ahead)));
    if (s.length > ahead * 2 && (a.x !== b.x || a.y !== b.y)) angle = Math.atan2(b.y - a.y, b.x - a.x);
    this.carAngle = angle;
    // Waiting at a start, the car sits just behind it, so the start dot under it can be seen and touched.
    if (t.progress === 0 && t.phase !== 'drawing') at = { x: at.x - Math.cos(angle) * len * 0.75, y: at.y - Math.sin(angle) * len * 0.75 };
    this.carAt = at;
    if (this.bumpAt !== null && now - this.bumpAt < BUMP_MS) {
      const k = (now - this.bumpAt) / BUMP_MS;
      const shake = Math.sin(k * Math.PI * 6) * (1 - k) * len * 0.12;
      at = { x: at.x - Math.sin(angle) * shake, y: at.y + Math.cos(angle) * shake };
      drawBump(ctx, at, len, k);
      this.schedule();
    }
    drawCar(ctx, at, angle, len);
  }

  /**
   * Arrows along the part of stroke `s` still to trace, and a ring on its end.
   * They are drawn on the tip layer, so the trail never covers them. Arrows sit
   * at fixed places along the stroke; each one goes once the child's progress
   * reaches it, and the next one along takes its turn, up to MAX_ARROWS at once.
   */
  private drawDirections(ctx: CanvasRenderingContext2D, s: SampledStroke, progress: number): void {
    const size = Math.max(14, this.ui * 0.11);
    // Spacing in body units: three arrow lengths apart on screen at any zoom.
    const every = (size * 3.2) / this.scale;
    // A short step either side of the arrow gives its heading, in body units.
    const step = Math.min(0.03, every * 0.2);
    let shown = 0;
    for (let at = every * 0.6; at < s.length - every * 0.4 && shown < MAX_ARROWS; at += every) {
      // Half a spacing ahead of the child keeps the nearest arrow clear of the carry-on ring.
      if (at <= progress + every * 0.5) continue;
      shown++;
      const a = this.toScreen(pointAt(s, at - step));
      const b = this.toScreen(pointAt(s, at + step));
      const q = this.toScreen(pointAt(s, at));
      ctx.save();
      ctx.translate(q.x, q.y);
      ctx.rotate(Math.atan2(b.y - a.y, b.x - a.x));
      ctx.beginPath();
      ctx.moveTo(size * 0.65, 0);
      ctx.lineTo(-size * 0.55, -size * 0.6);
      ctx.lineTo(-size * 0.2, 0);
      ctx.lineTo(-size * 0.55, size * 0.6);
      ctx.closePath();
      ctx.lineJoin = 'round';
      ctx.lineWidth = Math.max(3, size * 0.22);
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      ctx.fillStyle = COLORS.arrow;
      ctx.fill();
      ctx.restore();
    }
    const start = this.toScreen(s.points[0]!);
    const end = this.toScreen(s.points[s.points.length - 1]!);
    const startR = Math.max(10, this.ui * 0.075) * 1.15;
    const apart = Math.hypot(end.x - start.x, end.y - start.y);
    let r = Math.max(12, this.ui * 0.09);
    ctx.lineWidth = Math.max(4, r * 0.38);
    // A dot (on i and j) is placed on its own start dot, and a closed shape (o, a circle) ends where it
    // began: the ring then circles the start dot, hollow, so the dot under it can still be seen and touched.
    const onStart = progress === 0 && apart < startR + r;
    if (onStart) r = apart + startR + ctx.lineWidth;
    ctx.beginPath();
    ctx.arc(end.x, end.y, r, 0, Math.PI * 2);
    if (!onStart) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.fill();
    }
    ctx.strokeStyle = COLORS.end;
    ctx.stroke();
    if (!onStart) {
      ctx.beginPath();
      ctx.arc(end.x, end.y, r * 0.32, 0, Math.PI * 2);
      ctx.fillStyle = COLORS.end;
      ctx.fill();
    }
  }

  /** A small arrowhead a short way along the stroke, showing which way to go (Road Trip's road). */
  private arrow(ctx: CanvasRenderingContext2D, s: SampledStroke): void {
    const at = Math.min(0.32, s.length * 0.45);
    const a = this.toScreen(pointAt(s, at - 0.04));
    const b = this.toScreen(pointAt(s, at + 0.04));
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    const size = Math.max(9, this.ui * 0.07);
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
    return Math.max(0.26 * this.ui, 1.5 * this.tracer.halfWidth * this.scale);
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
      this.penRun = 0;
      this.penDrawn = 0;
    }
    if (this.opts.freeDraw) {
      this.drawFree(ctx, full);
      return;
    }
    if (this.freeDrawing) {
      this.drawHandTrail(ctx, full);
      return;
    }
    const t = this.tracer;
    if (this.opts.settings.trail === 'pencil') {
      this.drawPencil(ctx, full);
      return;
    }
    if (this.opts.settings.trail === 'pen') {
      this.drawPen(ctx);
      return;
    }
    const size = this.stampSize();
    const spacing = trailSpacing(size, this.scale, this.opts.settings.pictureSpacing);
    const stamp = this.stamper(ctx, size);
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

  /** Draws one picture or sticker of the trail. `stroke` and `n` pick the sticker, so a redrawn trail gets the same stickers in the same places. */
  private stamper(ctx: CanvasRenderingContext2D, size: number): (p: Point, stroke: number, n: number) => void {
    const stickers = this.opts.settings.trail === 'stickers' ? this.opts.stickers : undefined;
    return (p, stroke, n) => {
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
  }

  /**
   * Free drawing's trail: the chosen trail laid exactly where the hand went,
   * touch by touch. Each new touch redraws the layer (see freeDown), so only
   * the last touch grows between full redraws.
   */
  private drawHandTrail(ctx: CanvasRenderingContext2D, full: boolean): void {
    const runs = this.drawn.map((run) => run.map((q) => q.p));
    const last = runs.length - 1;
    const trail = this.opts.settings.trail;
    if (trail === 'pen') {
      this.drawPen(ctx, this.drawn);
      return;
    }
    if (trail === 'pencil') {
      this.pencilStyle(ctx);
      if (full) for (let i = 0; i < last; i++) this.polyline(ctx, runs[i]!, 0);
      if (last < 0) return;
      this.polyline(ctx, runs[last]!, this.pencilDrawn);
      this.pencilDrawn = Math.max(0, runs[last]!.length - 1);
      return;
    }
    const size = this.stampSize();
    const spacing = trailSpacing(size, this.scale, this.opts.settings.pictureSpacing);
    const stamp = this.stamper(ctx, size);
    // A word's touches take the pictures of the strokes they are likely to be.
    const strokeOf = (i: number) => this.drawn[i]![0]!.stroke;
    if (full) for (let i = 0; i < last; i++) trailStamps(runs[i]!, spacing).forEach((p, n) => stamp(p, strokeOf(i), n));
    if (last < 0) return;
    const at = trailStamps(runs[last]!, spacing);
    for (let k = this.stamped; k < at.length; k++) stamp(at[k]!, strokeOf(last), k);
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
    ctx.lineWidth = Math.max(4, this.ui * 0.05);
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

  /**
   * The pen line, a segment at a time, so each can take its own width and
   * colour: every sample the hand gave, never laid on the model.
   */
  private drawPen(ctx: CanvasRenderingContext2D, pen: PenPoint[][] = this.pen): void {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const base = this.ui * PEN_WIDTHS[this.opts.settings.penThickness];
    const segments = (run: PenPoint[], from: number) => {
      if (run.length === 1 && from === 0) {
        const q = run[0]!;
        this.dot(ctx, q.p, (base * q.width) / 2, q.off ? COLORS.penOff : COLORS.pencil);
        return;
      }
      for (let i = Math.max(1, from); i < run.length; i++) {
        const a = run[i - 1]!;
        const b = run[i]!;
        const qa = this.toScreen(a.p);
        const qb = this.toScreen(b.p);
        ctx.beginPath();
        ctx.moveTo(qa.x, qa.y);
        ctx.lineTo(qb.x, qb.y);
        ctx.lineWidth = (base * (a.width + b.width)) / 2;
        ctx.strokeStyle = b.off ? COLORS.penOff : COLORS.pencil;
        ctx.stroke();
      }
    };
    // A new touch can begin before a frame has drawn the end of the one before.
    for (let r = this.penRun; r < pen.length; r++) segments(pen[r]!, r === this.penRun ? this.penDrawn : 0);
    this.penRun = Math.max(0, pen.length - 1);
    this.penDrawn = pen[this.penRun]?.length ?? 0;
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
    if (this.road && !this.demoPlaying) this.drawRoadCar(ctx);
    if (!this.opts.freeDraw && t.progress > 0 && t.phase !== 'drawing' && t.head) {
      // Where to carry on after lifting or leaving the path.
      const q = this.toScreen(t.head);
      ctx.beginPath();
      ctx.arc(q.x, q.y, Math.max(12, this.ui * 0.09), 0, Math.PI * 2);
      ctx.lineWidth = 4;
      ctx.strokeStyle = COLORS.head;
      ctx.stroke();
    }
    // Last, so the end ring stays whole where a lift near the end puts the carry-on ring beside it.
    if (this.freeDrawing) {
      // After a miss, the arrows of the stroke to fix; with the model shown, the next stroke's while the hand is up.
      const at = this.review ? this.review.stroke : this.guide === 'model' && this.active === null && !this.demoPlaying ? this.startDotStroke() : null;
      const s = at === null ? undefined : t.strokes[at];
      if (s) this.drawDirections(ctx, s, 0);
    } else if (!this.road && !this.opts.freeDraw && this.guide === 'model' && !this.demoPlaying && t.stroke) this.drawDirections(ctx, t.stroke, t.progress);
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
    ctx.lineWidth = Math.max(6, this.ui * 0.07);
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
    if (tip) drawDemoHand(ctx, this.toScreen(tip), Math.max(60, this.ui * 0.55), this.opts.settings.hand === 'left', this.opts.settings.handTone);
    this.schedule();
  }
}

/** The turn from heading `from` to heading `to`, between -pi and pi. */
function shortestTurn(from: number, to: number): number {
  const d = (to - from) % (Math.PI * 2);
  return d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d;
}

/** An event's time as wall-clock ms; coalesced samples carry their own. */
function wallClock(e: Event): number {
  return performance.timeOrigin + e.timeStamp;
}
