import type { Sprite, Ticker } from 'pixi.js';
import { pictureSprite, somePicture, trackPointer, type Game } from './play.ts';
import { screenGravity } from './tilt.ts';

interface Body {
  view: Sprite;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  /** Still dropping in from above the top edge, which does not stop it yet. */
  entering: boolean;
}

const COUNT = 30;
const DROP_MS = 90;
const BOUNCE = 0.45;
/** Speed kept per second as pictures roll, so a pile settles instead of jiggling for ever. */
const DRAG = 0.6;

/**
 * Pictures drop into the screen and tumble into a pile. Tilting the iPad
 * tips them about; a finger pushes and throws them on any device.
 */
export const tumble: Game = ({ app, textures, lead, canvas }) => {
  const bodies: Body[] = [];
  let dropped = 0;
  let sinceDrop = DROP_MS;
  let gravity = { x: 0, y: 1 };

  const onTilt = (e: DeviceOrientationEvent) => {
    if (e.beta === null || e.gamma === null) return;
    gravity = screenGravity(e.beta, e.gamma, screen.orientation?.angle ?? 0);
  };
  window.addEventListener('deviceorientation', onTilt);
  const input = trackPointer(canvas);

  const drop = () => {
    const { width: W } = app.screen;
    const r = Math.min(W, app.screen.height) * (0.05 + Math.random() * 0.025);
    const view = pictureSprite(somePicture(textures, lead, dropped++), r * 2);
    const b: Body = { view, x: r + Math.random() * (W - 2 * r), y: -r, vx: (Math.random() - 0.5) * 100, vy: 0, r, entering: true };
    app.stage.addChild(view);
    bodies.push(b);
  };

  const tick = (t: Ticker) => {
    const dt = Math.min(t.deltaMS, 40) / 1000;
    const { width: W, height: H } = app.screen;
    const g = Math.min(W, H) * 2.4;
    input.frame();
    sinceDrop += t.deltaMS;
    if (sinceDrop >= DROP_MS && dropped < COUNT) {
      sinceDrop = 0;
      drop();
    }
    const p = input.pointer;
    const reach = Math.min(W, H) * 0.14;
    const keep = Math.pow(DRAG, dt);
    for (const b of bodies) {
      b.vx = (b.vx + gravity.x * g * dt) * keep;
      b.vy = (b.vy + gravity.y * g * dt) * keep;
      if (p.down) {
        const dx = b.x - p.x;
        const dy = b.y - p.y;
        const d = Math.hypot(dx, dy);
        if (d < reach + b.r) {
          // A finger carries what it touches along at its own speed, and nudges it aside.
          b.vx += (p.dx / dt - b.vx) * 0.5 + (dx / (d || 1)) * 200;
          b.vy += (p.dy / dt - b.vy) * 0.5 + (dy / (d || 1)) * 200;
        }
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
    }
    // Pairs that overlap are pushed apart and bounce. Thirty bodies make 435
    // pairs, cheap enough to check every frame without a grid.
    for (let i = 0; i < bodies.length; i++) {
      for (let j = i + 1; j < bodies.length; j++) {
        const a = bodies[i]!;
        const c = bodies[j]!;
        const dx = c.x - a.x;
        const dy = c.y - a.y;
        const d = Math.hypot(dx, dy) || 0.01;
        const overlap = a.r + c.r - d;
        if (overlap <= 0) continue;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * overlap * 0.5;
        a.y -= ny * overlap * 0.5;
        c.x += nx * overlap * 0.5;
        c.y += ny * overlap * 0.5;
        const closing = (c.vx - a.vx) * nx + (c.vy - a.vy) * ny;
        if (closing < 0) {
          const k = (-(1 + BOUNCE) * closing) / 2;
          a.vx -= k * nx;
          a.vy -= k * ny;
          c.vx += k * nx;
          c.vy += k * ny;
        }
      }
    }
    for (const b of bodies) {
      if (b.y >= b.r || b.vy < 0) b.entering = false;
      const top = b.entering ? -Infinity : b.r;
      if (b.x < b.r) [b.x, b.vx] = [b.r, Math.abs(b.vx) * BOUNCE];
      if (b.x > W - b.r) [b.x, b.vx] = [W - b.r, -Math.abs(b.vx) * BOUNCE];
      if (b.y < top) [b.y, b.vy] = [b.r, Math.abs(b.vy) * BOUNCE];
      if (b.y > H - b.r) [b.y, b.vy] = [H - b.r, -Math.abs(b.vy) * BOUNCE];
      b.view.position.set(b.x, b.y);
      b.view.rotation += (b.vx / b.r) * dt;
    }
  };
  app.ticker.add(tick);
  return () => {
    app.ticker.remove(tick);
    window.removeEventListener('deviceorientation', onTilt);
    input.stop();
  };
};
