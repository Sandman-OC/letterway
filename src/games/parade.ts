import type { Sprite, Ticker } from 'pixi.js';
import { pictureSprite, somePicture, trackPointer, type Game } from './play.ts';

const LENGTH = 16;

/**
 * The pictures march in a line behind the traced letter's picture. A finger
 * leads the line; with no finger down it wanders in loops on its own.
 */
export const parade: Game = ({ app, textures, lead, canvas }) => {
  const { width: W0, height: H0 } = app.screen;
  const size = Math.min(W0, H0) * 0.12;
  const gap = size * 0.62;
  const links: { view: Sprite; x: number; y: number }[] = [];
  for (let i = 0; i < LENGTH; i++) {
    // The leader is the traced letter's picture, a little bigger.
    const view = pictureSprite(i === 0 ? textures[0]! : somePicture(textures, lead, i + 1), i === 0 ? size * 1.35 : size);
    links.push({ view, x: W0 / 2, y: H0 + size + i * gap });
  }
  // Later links are added first so the leader is drawn on top.
  for (const l of [...links].reverse()) app.stage.addChild(l.view);
  const input = trackPointer(canvas);
  let time = 0;

  const tick = (t: Ticker) => {
    const dt = Math.min(t.deltaMS, 40) / 1000;
    time += dt;
    input.frame();
    const { width: W, height: H } = app.screen;
    const p = input.pointer;
    // A figure-of-eight across the screen while no finger leads.
    const target = p.down
      ? { x: p.x, y: p.y }
      : { x: W / 2 + Math.sin(time * 0.9) * W * 0.36, y: H / 2 + Math.sin(time * 1.8) * H * 0.3 };
    const head = links[0]!;
    const dx = target.x - head.x;
    const dy = target.y - head.y;
    const d = Math.hypot(dx, dy);
    const step = Math.min(d, Math.min(W, H) * 1.6 * dt);
    if (d > 0.5) {
      head.x += (dx / d) * step;
      head.y += (dy / d) * step;
    }
    // Each link keeps its distance from the one ahead, so the line bends as it is led.
    for (let i = 1; i < links.length; i++) {
      const a = links[i - 1]!;
      const b = links[i]!;
      const ex = b.x - a.x;
      const ey = b.y - a.y;
      const e = Math.hypot(ex, ey) || 1;
      if (e > gap) {
        b.x = a.x + (ex / e) * gap;
        b.y = a.y + (ey / e) * gap;
      }
    }
    links.forEach((l, i) => {
      // A little hop in step, travelling down the line.
      const hop = Math.abs(Math.sin(time * 8 - i * 0.6)) * size * 0.12;
      l.view.position.set(l.x, l.y - hop);
      l.view.rotation = Math.sin(time * 4 - i * 0.6) * 0.18;
    });
  };
  app.ticker.add(tick);
  return () => {
    app.ticker.remove(tick);
    input.stop();
  };
};
