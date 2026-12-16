import { Container, Graphics, type Ticker } from 'pixi.js';
import { pictureSprite, somePicture, trackPointer, type Game } from './play.ts';

interface Bubble {
  view: Container;
  x: number;
  y: number;
  r: number;
  speed: number;
  phase: number;
}

interface Shard {
  view: Container;
  vx: number;
  vy: number;
  life: number;
}

const SPAWN_MS = 550;
const MAX_BUBBLES = 14;
const SHARD_MS = 550;

/** Pictures rise in bubbles; a tap pops one into a spray of small copies. */
export const bubbles: Game = ({ app, textures, lead, canvas, onScore }) => {
  const live: Bubble[] = [];
  const shards: Shard[] = [];
  let made = 0;
  let popped = 0;
  let sinceSpawn = SPAWN_MS;

  const spawn = (y?: number) => {
    const { width: W, height: H } = app.screen;
    const r = Math.min(W, H) * (0.07 + Math.random() * 0.04);
    const view = new Container();
    view.addChild(pictureSprite(somePicture(textures, lead, made++), r * 1.55));
    view.addChild(
      new Graphics()
        .circle(0, 0, r)
        .stroke({ width: Math.max(2, r * 0.06), color: 0xffffff, alpha: 0.9 })
        .ellipse(-r * 0.4, -r * 0.45, r * 0.22, r * 0.12)
        .fill({ color: 0xffffff, alpha: 0.8 }),
    );
    const b: Bubble = {
      view,
      x: r + Math.random() * (W - 2 * r),
      y: y ?? H + r,
      r,
      speed: H * (0.12 + Math.random() * 0.1),
      phase: Math.random() * 6,
    };
    view.position.set(b.x, b.y);
    app.stage.addChild(view);
    live.push(b);
  };
  // A few bubbles are on screen from the start, so there is something to pop at once.
  for (let i = 0; i < 4; i++) spawn(app.screen.height * (0.35 + i * 0.15));

  const pop = (b: Bubble) => {
    live.splice(live.indexOf(b), 1);
    const { x, y } = b.view.position;
    b.view.destroy({ children: true });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const view = new Container();
      view.addChild(pictureSprite(somePicture(textures, lead, i), b.r * 0.5));
      view.position.set(x, y);
      app.stage.addChild(view);
      const v = b.r * 5;
      shards.push({ view, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: SHARD_MS });
    }
    onScore(++popped);
  };

  const input = trackPointer(canvas, (x, y) => {
    // The bubble added last is drawn on top, so it is the one a finger touches.
    for (let i = live.length - 1; i >= 0; i--) {
      const b = live[i]!;
      if (Math.hypot(x - b.view.x, y - b.view.y) <= b.r * 1.15) return pop(b);
    }
  });

  const tick = (t: Ticker) => {
    const dt = t.deltaMS / 1000;
    sinceSpawn += t.deltaMS;
    if (sinceSpawn >= SPAWN_MS && live.length < MAX_BUBBLES) {
      sinceSpawn = 0;
      spawn();
    }
    for (const b of [...live]) {
      b.y -= b.speed * dt;
      b.phase += dt * 2;
      b.view.position.set(b.x + Math.sin(b.phase) * b.r * 0.3, b.y);
      b.view.rotation = Math.sin(b.phase * 0.7) * 0.15;
      if (b.y < -b.r * 1.5) {
        live.splice(live.indexOf(b), 1);
        b.view.destroy({ children: true });
      }
    }
    for (const s of [...shards]) {
      s.life -= t.deltaMS;
      s.view.x += s.vx * dt;
      s.view.y += s.vy * dt;
      s.vy += 600 * dt;
      s.view.alpha = Math.max(0, s.life / SHARD_MS);
      s.view.rotation += dt * 4;
      if (s.life <= 0) {
        shards.splice(shards.indexOf(s), 1);
        s.view.destroy({ children: true });
      }
    }
  };
  app.ticker.add(tick);
  return () => {
    app.ticker.remove(tick);
    input.stop();
  };
};
