import { Graphics, type Sprite, type Ticker } from 'pixi.js';
import { sampleStroke, type Point } from '../engine/geometry.ts';
import { pictureSprite, somePicture, trackPointer, type Game } from './play.ts';

interface Piece {
  view: Sprite;
  home: Point;
  x: number;
  y: number;
  vx: number;
  vy: number;
}

const MAX_PIECES = 70;
/** Spring pulling each picture home, per second squared per pixel, and its damping per second. */
const PULL = 40;
const DAMP = 6;

/**
 * The traced letter, drawn in the child's pictures. The pictures fly in to
 * make the letter; a finger scatters them and they spring back home.
 */
export const homeAgain: Game = ({ app, textures, lead, letter, canvas }) => {
  const { width: W, height: H } = app.screen;
  const strokes = letter.strokes.map((s) => sampleStroke(s));
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const s of strokes) {
    for (const p of s.points) {
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y);
      maxY = Math.max(maxY, p.y);
    }
  }
  // Letter units are y up; the screen is y down. The letter fills about two
  // thirds of the area, whatever its own height.
  const scale = Math.min((W * 0.7) / Math.max(0.6, maxX - minX), (H * 0.7) / Math.max(0.6, maxY - minY));
  const toScreen = (p: Point): Point => ({ x: W / 2 + (p.x - (minX + maxX) / 2) * scale, y: H / 2 - (p.y - (minY + maxY) / 2) * scale });

  const total = strokes.reduce((n, s) => n + s.length, 0) * scale;
  const size = Math.max(Math.min(W, H) * 0.06, Math.min(Math.min(W, H) * 0.11, (total / MAX_PIECES) * 1.15));
  const spacing = size * 0.85;

  // The letter's path, faint behind the pictures, so its shape reads while they are away.
  const path = new Graphics();
  for (const s of strokes) {
    const pts = s.points.map(toScreen);
    path.moveTo(pts[0]!.x, pts[0]!.y);
    for (const q of pts.slice(1)) path.lineTo(q.x, q.y);
  }
  path.stroke({ width: size * 0.9, color: 0xffffff, alpha: 0.55, cap: 'round', join: 'round' });
  app.stage.addChild(path);

  // A word's strokes each belong to one of its letters; that letter's picture
  // sits on them. The traced pictures come in the order the letters first appear.
  const strokeLetters = (letter as { strokeLetters?: readonly string[] }).strokeLetters;
  const order = strokeLetters ? [...new Set(strokeLetters)] : [];
  const pieces: Piece[] = [];
  strokes.forEach((s, k) => {
    const own = strokeLetters ? textures[order.indexOf(strokeLetters[k]!)] : undefined;
    const n = Math.max(1, Math.round((s.length * scale) / spacing));
    for (let i = 0; i <= n && pieces.length < MAX_PIECES; i++) {
      const at = Math.min(s.points.length - 1, Math.round((i / n) * (s.points.length - 1)));
      const home = toScreen(s.points[at]!);
      // Each picture starts beyond a random edge and flies in.
      const a = Math.random() * Math.PI * 2;
      const far = Math.hypot(W, H) * 0.6;
      const view = pictureSprite(own ?? somePicture(textures, lead, pieces.length), size);
      const piece: Piece = { view, home, x: W / 2 + Math.cos(a) * far, y: H / 2 + Math.sin(a) * far, vx: 0, vy: 0 };
      view.position.set(piece.x, piece.y);
      app.stage.addChild(view);
      pieces.push(piece);
    }
  });

  const input = trackPointer(canvas);
  const tick = (t: Ticker) => {
    const dt = Math.min(t.deltaMS, 40) / 1000;
    input.frame();
    const p = input.pointer;
    const reach = Math.min(W, H) * 0.16;
    for (const c of pieces) {
      c.vx += ((c.home.x - c.x) * PULL - c.vx * DAMP) * dt;
      c.vy += ((c.home.y - c.y) * PULL - c.vy * DAMP) * dt;
      if (p.down) {
        const dx = c.x - p.x;
        const dy = c.y - p.y;
        const d = Math.hypot(dx, dy);
        if (d < reach) {
          const push = (1 - d / reach) * Math.min(W, H) * 40 * dt;
          c.vx += (dx / (d || 1)) * push + (p.dx / dt) * 0.2;
          c.vy += (dy / (d || 1)) * push + (p.dy / dt) * 0.2;
        }
      }
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.view.position.set(c.x, c.y);
      c.view.rotation += c.vx * dt * 0.01;
      // Back home, a picture settles upright.
      c.view.rotation *= Math.pow(0.2, dt);
    }
  };
  app.ticker.add(tick);
  return () => {
    app.ticker.remove(tick);
    input.stop();
  };
};
