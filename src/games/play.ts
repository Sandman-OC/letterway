import { Application, Sprite, Texture } from 'pixi.js';
import type { Traceable } from '../letters/victorian.ts';
import { bubbles } from './bubbles.ts';
import type { GameId } from './games.ts';
import { homeAgain } from './homeAgain.ts';
import { parade } from './parade.ts';
import { tumble } from './tumble.ts';

/** What every game is given. Sizes are in CSS pixels of the game area. */
export interface GameContext {
  app: Application;
  /** The traced character's pictures first (a word has one per letter), then the child's other pictures. */
  textures: Texture[];
  /** How many of `textures` belong to the traced character. */
  lead: number;
  letter: Traceable;
  /** The game area's canvas, for pointer events. */
  canvas: HTMLCanvasElement;
  onScore: (score: number) => void;
}

/** Sets a game up on `ctx.app.stage` and returns how to stop it. */
export type Game = (ctx: GameContext) => () => void;

const GAME: Record<GameId, { start: Game; background: number }> = {
  bubbles: { start: bubbles, background: 0x9fd8f5 },
  tumble: { start: tumble, background: 0xc9ecc4 },
  parade: { start: parade, background: 0xfbe3a6 },
  'home-again': { start: homeAgain, background: 0xf6cfe0 },
};

export interface RunningGame {
  stop(): void;
}

export async function startGame(
  host: HTMLElement,
  id: GameId,
  o: { pictures: ImageBitmap[]; lead: number; letter: Traceable; onScore: (n: number) => void },
): Promise<RunningGame> {
  const app = new Application();
  await app.init({
    background: GAME[id].background,
    antialias: true,
    resizeTo: host,
    resolution: Math.min(window.devicePixelRatio || 1, 2),
    autoDensity: true,
    preference: 'webgl',
  });
  const canvas = app.canvas;
  canvas.classList.add('game-canvas');
  host.appendChild(canvas);
  const textures = o.pictures.map((b) => Texture.from(b));
  const stopGame = GAME[id].start({ app, textures, lead: Math.max(1, o.lead), letter: o.letter, canvas, onScore: o.onScore });
  return {
    stop() {
      stopGame();
      app.destroy({ removeView: true }, { children: true });
      for (const t of textures) t.destroy(true);
      for (const b of o.pictures) b.close();
    },
  };
}

// ---- shared by the games ----

export function pictureSprite(texture: Texture, diameter: number): Sprite {
  const s = new Sprite(texture);
  s.anchor.set(0.5);
  s.width = diameter;
  s.height = diameter;
  return s;
}

/** One of the traced character's pictures half the time, else one of the others, in turn. */
export function somePicture(textures: Texture[], lead: number, i: number): Texture {
  const others = textures.length - lead;
  if (others === 0 || i % 2 === 0) return textures[(i >> 1) % lead]!;
  return textures[lead + ((i >> 1) % others)]!;
}

export interface Pointer {
  x: number;
  y: number;
  down: boolean;
  /** Movement since the last frame, in pixels. */
  dx: number;
  dy: number;
}

/**
 * Follows one finger or pen on the game canvas. Games read it once a frame
 * rather than acting inside each event, so a burst of Pencil events costs one
 * frame's work.
 */
export function trackPointer(
  canvas: HTMLCanvasElement,
  onTap?: (x: number, y: number) => void,
): { pointer: Pointer; frame(): void; stop(): void } {
  const pointer: Pointer = { x: 0, y: 0, down: false, dx: 0, dy: 0 };
  let id: number | null = null;
  let lastX = 0;
  let lastY = 0;
  const at = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const down = (e: PointerEvent) => {
    e.preventDefault();
    if (id !== null) return;
    id = e.pointerId;
    const p = at(e);
    pointer.x = lastX = p.x;
    pointer.y = lastY = p.y;
    pointer.down = true;
    onTap?.(p.x, p.y);
  };
  const move = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    const p = at(e);
    pointer.x = p.x;
    pointer.y = p.y;
  };
  const up = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    id = null;
    pointer.down = false;
  };
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  return {
    pointer,
    frame() {
      pointer.dx = pointer.x - lastX;
      pointer.dy = pointer.y - lastY;
      lastX = pointer.x;
      lastY = pointer.y;
    },
    stop() {
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
    },
  };
}
