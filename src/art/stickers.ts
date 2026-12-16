// Sticker sets for the trail: small drawings made in code, so no artwork ships
// that we did not make. Each sticker has a white die-cut rim, so it stays
// readable where stamps overlap the path and the model.

export type StickerSet = 'stars' | 'hearts' | 'flowers' | 'sea';

export const STICKER_SETS: { value: StickerSet; label: string }[] = [
  { value: 'stars', label: 'Stars' },
  { value: 'hearts', label: 'Hearts' },
  { value: 'flowers', label: 'Flowers' },
  { value: 'sea', label: 'Sea' },
];

/** Stickers are drawn as squares this many pixels across. */
const SIZE = 192;

type Draw = (ctx: CanvasRenderingContext2D) => void;

const OUTLINE = '#2b2540';

function star(points: number, inner: number): Path2D {
  const p = new Path2D();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? 0.9 : inner;
    const a = -Math.PI / 2 + (i * Math.PI) / points;
    p.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  p.closePath();
  return p;
}

function heart(): Path2D {
  const p = new Path2D();
  p.moveTo(0, 0.85);
  p.bezierCurveTo(-0.2, 0.62, -0.92, 0.25, -0.88, -0.3);
  p.bezierCurveTo(-0.84, -0.78, -0.22, -0.9, 0, -0.42);
  p.bezierCurveTo(0.22, -0.9, 0.84, -0.78, 0.88, -0.3);
  p.bezierCurveTo(0.92, 0.25, 0.2, 0.62, 0, 0.85);
  p.closePath();
  return p;
}

function flower(petals: number): Path2D {
  const p = new Path2D();
  for (let i = 0; i < petals; i++) {
    const a = (i * Math.PI * 2) / petals;
    p.moveTo(Math.cos(a) * 0.5 + 0.36, Math.sin(a) * 0.5);
    p.ellipse(Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0.36, 0.36, 0, 0, Math.PI * 2);
  }
  return p;
}

function fish(): Path2D {
  const p = new Path2D();
  p.moveTo(-0.85, -0.45);
  p.lineTo(-0.45, 0);
  p.lineTo(-0.85, 0.45);
  p.closePath();
  p.moveTo(0.85, 0);
  p.ellipse(0.1, 0, 0.75, 0.5, 0, 0, Math.PI * 2);
  return p;
}

function shell(): Path2D {
  const p = new Path2D();
  p.moveTo(0, 0.75);
  p.bezierCurveTo(-0.95, 0.3, -0.85, -0.75, 0, -0.75);
  p.bezierCurveTo(0.85, -0.75, 0.95, 0.3, 0, 0.75);
  p.closePath();
  return p;
}

/** Fills `shape` with a white rim, a coloured body and a dark outline, in a -1..1 space. */
function sticker(shape: Path2D, fill: string, detail?: Draw): Draw {
  return (ctx) => {
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 0.22;
    ctx.stroke(shape);
    ctx.fillStyle = '#ffffff';
    ctx.fill(shape);
    ctx.fillStyle = fill;
    ctx.fill(shape);
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 0.06;
    ctx.stroke(shape);
    detail?.(ctx);
  };
}

function shine(x: number, y: number, r: number): Draw {
  return (ctx) => {
    ctx.fillStyle = 'rgb(255 255 255 / 70%)';
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.6, -0.6, 0, Math.PI * 2);
    ctx.fill();
  };
}

function face(y: number): Draw {
  return (ctx) => {
    ctx.fillStyle = OUTLINE;
    for (const x of [-0.2, 0.2]) {
      ctx.beginPath();
      ctx.arc(x, y, 0.07, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 0.05;
    ctx.beginPath();
    ctx.arc(0, y + 0.08, 0.14, 0.2 * Math.PI, 0.8 * Math.PI);
    ctx.stroke();
  };
}

const both =
  (...draws: Draw[]): Draw =>
  (ctx) => {
    for (const d of draws) d(ctx);
  };

const SETS: Record<StickerSet, Draw[]> = {
  stars: [
    sticker(star(5, 0.42), '#f4b43a', face(0.08)),
    sticker(star(5, 0.42), '#f0627e', shine(-0.25, -0.25, 0.14)),
    sticker(star(5, 0.42), '#5b9bea', shine(-0.25, -0.25, 0.14)),
    sticker(star(4, 0.38), '#9b5fd1', shine(-0.2, -0.2, 0.12)),
    sticker(star(5, 0.42), '#3dbb6c', face(0.08)),
  ],
  hearts: [
    sticker(heart(), '#f0526e', shine(-0.45, -0.35, 0.16)),
    sticker(heart(), '#f590c2', face(0)),
    sticker(heart(), '#9b5fd1', shine(-0.45, -0.35, 0.16)),
    sticker(heart(), '#f4893a', shine(-0.45, -0.35, 0.16)),
  ],
  flowers: [
    sticker(flower(5), '#f590c2', centre('#f4d03a')),
    sticker(flower(6), '#ffffff', centre('#f4b43a')),
    sticker(flower(5), '#8fb8f5', centre('#f4d03a')),
    sticker(flower(6), '#f4b43a', centre('#c2602a')),
  ],
  sea: [
    sticker(fish(), '#f4893a', both(fishEye(), stripe())),
    sticker(shell(), '#f7b3a3', ridges()),
    sticker(fish(), '#46a9c4', fishEye()),
    sticker(star(5, 0.5), '#f0627e', dots()),
    sticker(bubble(), 'rgb(180 225 245)', shine(-0.25, -0.3, 0.16)),
  ],
};

function centre(colour: string): Draw {
  return (ctx) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(0, 0, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 0.05;
    ctx.stroke();
  };
}

function fishEye(): Draw {
  return (ctx) => {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0.45, -0.1, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.arc(0.48, -0.1, 0.07, 0, Math.PI * 2);
    ctx.fill();
  };
}

function stripe(): Draw {
  return (ctx) => {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 0.1;
    ctx.beginPath();
    ctx.moveTo(0.05, -0.42);
    ctx.quadraticCurveTo(-0.1, 0, 0.05, 0.42);
    ctx.stroke();
  };
}

function ridges(): Draw {
  return (ctx) => {
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 0.04;
    for (const a of [-0.5, -0.17, 0.17, 0.5]) {
      ctx.beginPath();
      ctx.moveTo(0, 0.7);
      ctx.lineTo(Math.sin(a) * 0.75, -Math.cos(a) * 0.6);
      ctx.stroke();
    }
  };
}

function dots(): Draw {
  return (ctx) => {
    ctx.fillStyle = '#ffe1e7';
    for (const [x, y] of [
      [0, -0.4],
      [0.3, 0],
      [-0.3, 0],
      [0, 0.15],
    ] as const) {
      ctx.beginPath();
      ctx.arc(x, y, 0.07, 0, Math.PI * 2);
      ctx.fill();
    }
  };
}

function bubble(): Path2D {
  const p = new Path2D();
  p.arc(0, 0, 0.8, 0, Math.PI * 2);
  return p;
}

/** How many stickers a set has. */
export function stickerCount(set: StickerSet): number {
  return SETS[set].length;
}

/** Draws sticker `index` of `set` into a square canvas. */
export function drawSticker(set: StickerSet, index: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d')!;
  ctx.translate(SIZE / 2, SIZE / 2);
  ctx.scale(SIZE / 2.3, SIZE / 2.3);
  SETS[set][index % SETS[set].length]!(ctx);
  return canvas;
}

const decoded = new Map<StickerSet, Promise<ImageBitmap[]>>();

/** Every sticker of `set`, decoded once so stamping one costs a copy. */
export function stickerBitmaps(set: StickerSet): Promise<ImageBitmap[]> {
  let found = decoded.get(set);
  if (!found) {
    found = Promise.all(SETS[set].map((_, i) => createImageBitmap(drawSticker(set, i))));
    decoded.set(set, found);
  }
  return found;
}
