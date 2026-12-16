import { deleteValue, getValue, setValue } from './db.ts';

/** Pictures are kept as squares this many pixels across. */
export const PICTURE_SIZE = 256;

const key = (char: string) => `picture:${char}`;

/**
 * Crops a chosen photo to its centre square and scales it down before it is
 * kept, so a 12-megapixel camera photo costs tens of kilobytes, not megabytes,
 * and decodes fast enough to stamp along the trail.
 */
export async function preparePicture(file: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = PICTURE_SIZE;
  canvas.height = PICTURE_SIZE;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(
    bitmap,
    (bitmap.width - side) / 2,
    (bitmap.height - side) / 2,
    side,
    side,
    0,
    0,
    PICTURE_SIZE,
    PICTURE_SIZE,
  );
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not save the picture'))), 'image/png'),
  );
}

/**
 * Pictures are kept as bytes, not Blobs: some WebKit builds refuse to put a
 * Blob in IndexedDB, and bytes also go straight into a backup file later.
 */
interface StoredPicture {
  type: string;
  bytes: ArrayBuffer;
}

export async function savePicture(char: string, file: Blob): Promise<Blob> {
  const prepared = await preparePicture(file);
  const stored: StoredPicture = { type: prepared.type, bytes: await prepared.arrayBuffer() };
  await setValue(key(char), stored);
  return prepared;
}

export async function loadPicture(char: string): Promise<Blob | undefined> {
  const stored = await getValue<StoredPicture>(key(char));
  return stored ? new Blob([stored.bytes], { type: stored.type }) : undefined;
}

export function clearPicture(char: string): Promise<undefined> {
  return deleteValue(key(char));
}

/**
 * The chosen picture cut to a circle with a white rim, so a photo's square
 * corners do not cover the letter's path where stamps sit side by side.
 */
export async function roundPicture(blob: Blob): Promise<ImageBitmap> {
  const bitmap = await createImageBitmap(blob);
  const canvas = document.createElement('canvas');
  canvas.width = PICTURE_SIZE;
  canvas.height = PICTURE_SIZE;
  const ctx = canvas.getContext('2d')!;
  const c = PICTURE_SIZE / 2;
  ctx.beginPath();
  ctx.arc(c, c, c, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.arc(c, c, c * 0.9, 0, Math.PI * 2);
  ctx.clip();
  ctx.drawImage(bitmap, 0, 0, PICTURE_SIZE, PICTURE_SIZE);
  ctx.restore();
  bitmap.close();
  return createImageBitmap(canvas);
}

/**
 * The picture used until the OT chooses one: a plain star in a colour per
 * letter, drawn here so no artwork ships that we did not make.
 */
export function defaultPicture(char: string): Promise<ImageBitmap> {
  const hues: Record<string, number> = { a: 350, b: 205, t: 140 };
  const hue = hues[char] ?? 45;
  const canvas = document.createElement('canvas');
  canvas.width = PICTURE_SIZE;
  canvas.height = PICTURE_SIZE;
  const ctx = canvas.getContext('2d')!;
  const c = PICTURE_SIZE / 2;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? c * 0.95 : c * 0.42;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    ctx.lineTo(c + r * Math.cos(a), c + r * Math.sin(a));
  }
  ctx.closePath();
  ctx.fillStyle = `hsl(${hue} 85% 58%)`;
  ctx.fill();
  ctx.lineWidth = PICTURE_SIZE * 0.04;
  ctx.strokeStyle = `hsl(${hue} 70% 32%)`;
  ctx.lineJoin = 'round';
  ctx.stroke();
  return createImageBitmap(canvas);
}
