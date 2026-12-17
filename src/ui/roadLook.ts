// Road Trip's look for the tracing surface: the path is a road, a car drives
// it, the start is a Go flag and the end a stop sign by a house. Everything is
// drawn in code, in screen pixels; the tracing rules never see any of it.
import type { Point } from '../engine/geometry.ts';

export const ROAD = {
  grass: '#eef6e2',
  kerb: '#6b7280',
  road: '#8e959f',
  roadDone: '#7d8a7f',
  roadOff: '#c0857c',
  centre: '#ffffff',
  flag: '#2fa84f',
  stop: '#e0443a',
};

/** How long the car takes to drive from the last end dot into its place by the house. */
export const PARK_MS = 700;
/** How long the confetti falls, from the moment the car parks. */
export const CONFETTI_MS = 1600;
/** From the end of the character to the car parked and the confetti mostly down. */
export const ROAD_FINISH_MS = PARK_MS + CONFETTI_MS - 300;
/** How long the car shakes after leaving the road. */
export const BUMP_MS = 450;

/** The car's length in pixels at `scale` pixels per body unit. */
export function carLength(scale: number): number {
  return Math.max(30, scale * 0.3);
}

/** The house's square side in pixels. */
export function houseSize(scale: number): number {
  return Math.max(40, scale * 0.42);
}

/**
 * Where the house stands, as its bottom-left corner: just right of and below
 * the last end dot, kept inside the surface `width` pixels wide.
 */
export function housePlace(end: Point, scale: number, width: number): Point {
  const size = houseSize(scale);
  const x = Math.min(end.x + scale * 0.14, width - size - 6);
  return { x, y: end.y + size * 0.45 };
}

/** Where the car stops by the house, facing it, as a screen point at the car's centre. */
export function parkingSpot(house: Point, scale: number): Point {
  return { x: house.x - carLength(scale) * 0.55, y: house.y - carLength(scale) * 0.3 };
}

/** A green flag with "GO" on it, its pole standing at `foot`, flying left (or right with `flyRight`). */
export function drawFlag(ctx: CanvasRenderingContext2D, foot: Point, r: number, flyRight = false): void {
  const h = r * 4.2;
  const dir = flyRight ? 1 : -1;
  const p = foot;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#4b5563';
  ctx.lineWidth = Math.max(3, r * 0.28);
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x, p.y - h);
  ctx.stroke();
  const fw = r * 2.8 * dir;
  const fh = r * 1.9;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - h);
  ctx.quadraticCurveTo(p.x + fw * 0.5, p.y - h - fh * 0.25, p.x + fw, p.y - h + fh * 0.05);
  ctx.lineTo(p.x + fw, p.y - h + fh);
  ctx.quadraticCurveTo(p.x + fw * 0.5, p.y - h + fh * 0.7, p.x, p.y - h + fh);
  ctx.closePath();
  ctx.fillStyle = ROAD.flag;
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 ${Math.round(fh * 0.55)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('GO', p.x + fw * 0.5, p.y - h + fh * 0.5);
  ctx.restore();
}

/** The start: a green dot with a white rim, to put the finger on. */
export function drawStart(ctx: CanvasRenderingContext2D, p: Point, r: number): void {
  ctx.save();
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fillStyle = ROAD.flag;
  ctx.fill();
  ctx.lineWidth = Math.max(2, r * 0.22);
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
  ctx.restore();
}

/** A red eight-sided stop sign centred on `p`. */
export function drawStop(ctx: CanvasRenderingContext2D, p: Point, r: number): void {
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = Math.PI / 8 + (i * Math.PI) / 4;
    const x = p.x + Math.cos(a) * r;
    const y = p.y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = ROAD.stop;
  ctx.fill();
  ctx.lineWidth = Math.max(2, r * 0.16);
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
  ctx.restore();
}

/** A small house with its bottom-left corner at `at`. */
export function drawHouse(ctx: CanvasRenderingContext2D, at: Point, size: number): void {
  const { x, y } = at;
  const wall = size * 0.62;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.fillStyle = '#f6d8a8';
  ctx.strokeStyle = '#7c4a2d';
  ctx.lineWidth = Math.max(2, size * 0.04);
  ctx.fillRect(x, y - wall, size, wall);
  ctx.strokeRect(x, y - wall, size, wall);
  ctx.beginPath();
  ctx.moveTo(x - size * 0.1, y - wall);
  ctx.lineTo(x + size / 2, y - size * 1.08);
  ctx.lineTo(x + size * 1.1, y - wall);
  ctx.closePath();
  ctx.fillStyle = '#c2453a';
  ctx.fill();
  ctx.stroke();
  // Door on the side the car parks, and a window.
  ctx.fillStyle = '#7c4a2d';
  ctx.fillRect(x + size * 0.14, y - wall * 0.62, size * 0.24, wall * 0.62);
  ctx.fillStyle = '#9fd3f5';
  ctx.fillRect(x + size * 0.56, y - wall * 0.72, size * 0.28, size * 0.24);
  ctx.strokeRect(x + size * 0.56, y - wall * 0.72, size * 0.28, size * 0.24);
  ctx.restore();
}

/**
 * A small red car seen from above, centred on `p` and pointing at `angle`
 * (radians, screen coordinates, 0 to the right).
 */
export function drawCar(ctx: CanvasRenderingContext2D, p: Point, angle: number, length: number): void {
  const w = length * 0.56;
  const l = length;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(angle);
  // Shadow, wheels, body, windows, lights.
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  roundRect(ctx, -l / 2 + 2, -w / 2 + 3, l, w, w * 0.3);
  ctx.fill();
  ctx.fillStyle = '#1f2937';
  for (const sx of [-0.3, 0.3]) {
    for (const sy of [-1, 1]) {
      roundRect(ctx, sx * l - l * 0.11, sy * w * 0.5 - w * 0.12, l * 0.22, w * 0.24, 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = '#e63946';
  ctx.strokeStyle = '#9b1c26';
  ctx.lineWidth = Math.max(1.5, l * 0.04);
  roundRect(ctx, -l / 2, -w / 2, l, w, w * 0.32);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#bfe3f7';
  roundRect(ctx, l * 0.08, -w * 0.36, l * 0.18, w * 0.72, 3);
  ctx.fill();
  roundRect(ctx, -l * 0.36, -w * 0.32, l * 0.13, w * 0.64, 3);
  ctx.fill();
  ctx.fillStyle = '#fff3b0';
  for (const sy of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(l * 0.46, sy * w * 0.3, Math.max(1.5, l * 0.05), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Little puffs and lines either side of a car that has just bumped off the road. */
export function drawBump(ctx: CanvasRenderingContext2D, p: Point, length: number, t: number): void {
  ctx.save();
  ctx.globalAlpha = Math.max(0, 1 - t);
  ctx.strokeStyle = '#6b7280';
  ctx.lineWidth = Math.max(2, length * 0.06);
  ctx.lineCap = 'round';
  const r = length * (0.6 + t * 0.3);
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 2 + (i - 2.5) * 0.5;
    ctx.beginPath();
    ctx.moveTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r);
    ctx.lineTo(p.x + Math.cos(a) * (r + length * 0.25), p.y + Math.sin(a) * (r + length * 0.25));
    ctx.stroke();
  }
  ctx.restore();
}

const CONFETTI_COLOURS = ['#e63946', '#f4a261', '#ffd166', '#2fa84f', '#3a86ff', '#8338ec', '#ff6fb5'];

/**
 * Confetti bursting up from `from` and falling, `t` seconds after it began.
 * Each piece's path is fixed by its number, so every frame draws the same burst.
 */
export function drawConfetti(ctx: CanvasRenderingContext2D, from: Point, scale: number, t: number): void {
  const n = 70;
  const g = scale * 3.2;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, (CONFETTI_MS / 1000 - t) / 0.4));
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (rand(i * 3) - 0.5) * 2.4;
    const v = scale * (1.1 + rand(i * 3 + 1) * 1.4);
    const x = from.x + Math.cos(a) * v * t;
    const y = from.y + Math.sin(a) * v * t + 0.5 * g * t * t;
    const size = Math.max(4, scale * 0.045);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(t * (4 + rand(i * 3 + 2) * 8) + i);
    ctx.fillStyle = CONFETTI_COLOURS[i % CONFETTI_COLOURS.length]!;
    ctx.fillRect(-size / 2, -size / 4, size, size / 2);
    ctx.restore();
  }
  ctx.restore();
}

/** A fixed number between 0 and 1 for `i`. */
function rand(i: number): number {
  const s = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
