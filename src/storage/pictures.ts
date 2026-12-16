import type { PictureRecord } from '../ot/backup.ts';
import { pictureKey, readPictureKey, type PictureOwner } from '../ot/model.ts';
import { starColours, starPoints } from '../ui/star.ts';
import { applyChanges, deleteValue, entries, getValue, setValue } from './db.ts';

/** Pictures are kept as squares this many pixels across. */
export const PICTURE_SIZE = 256;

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
export interface StoredPicture {
  type: string;
  bytes: ArrayBuffer;
}

export async function savePicture(owner: PictureOwner, char: string, file: Blob): Promise<Blob> {
  const prepared = await preparePicture(file);
  const stored: StoredPicture = { type: prepared.type, bytes: await prepared.arrayBuffer() };
  await setValue(pictureKey(owner, char), stored);
  return prepared;
}

export async function loadPicture(owner: PictureOwner, char: string): Promise<Blob | undefined> {
  const stored = await getValue<StoredPicture>(pictureKey(owner, char));
  return stored ? new Blob([stored.bytes], { type: stored.type }) : undefined;
}

export function clearPicture(owner: PictureOwner, char: string): Promise<undefined> {
  return deleteValue(pictureKey(owner, char));
}

/** Where the picture a child sees for a letter comes from. */
export type PictureSource = 'child' | 'shared' | 'star';

/**
 * The picture `child` sees for `char`: their own if the OT chose one, else
 * the shared default set's, else none (the built-in star). With no child
 * chosen, the shared set's.
 */
export async function resolvePicture(
  child: string | null,
  char: string,
): Promise<{ blob: Blob | undefined; source: PictureSource }> {
  if (child) {
    const own = await loadPicture({ child }, char);
    if (own) return { blob: own, source: 'child' };
  }
  const shared = await loadPicture('shared', char);
  return shared ? { blob: shared, source: 'shared' } : { blob: undefined, source: 'star' };
}

export async function allPictures(): Promise<PictureRecord[]> {
  const found = await entries<StoredPicture>('picture:');
  return found.flatMap(([key, stored]) => {
    const read = readPictureKey(key);
    return read ? [{ ...read, type: stored.type, bytes: new Uint8Array(stored.bytes) }] : [];
  });
}

export async function pictureKeys(): Promise<string[]> {
  return (await entries<unknown>('picture:')).map(([key]) => key);
}

export function storedPicture(p: PictureRecord): StoredPicture {
  return { type: p.type, bytes: p.bytes.slice().buffer };
}

/** Deletes every picture in a child's own set, when the OT deletes the child. */
export async function clearChildPictures(child: string): Promise<void> {
  const keys = (await entries<unknown>(`picture:child:${child}:`)).map(([key]) => key);
  await applyChanges(keys.map((key) => ({ key, value: undefined })));
}

/**
 * The first build kept one picture per letter under `picture:<char>`, before
 * there were children. Those become the shared default set.
 */
export async function moveFirstBuildPictures(): Promise<void> {
  const old = (await entries<StoredPicture>('picture:')).filter(([key]) => /^picture:[^:]+$/.test(key));
  if (old.length === 0) return;
  await applyChanges(
    old.flatMap(([key, value]) => {
      const moved = pictureKey('shared', key.slice('picture:'.length));
      return [
        { key: moved, value },
        { key, value: undefined },
      ];
    }),
  );
}

/**
 * The chosen picture cut to a circle with a white rim, so a photo's square
 * corners do not cover the letter's path where stamps sit side by side.
 */
async function roundCanvas(blob: Blob): Promise<HTMLCanvasElement> {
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
  return canvas;
}

export async function roundPicture(blob: Blob): Promise<ImageBitmap> {
  return createImageBitmap(await roundCanvas(blob));
}

/** The round picture as PNG bytes, as a worksheet prints it. */
export async function roundPicturePng(blob: Blob): Promise<Uint8Array> {
  const canvas = await roundCanvas(blob);
  const png = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not draw the picture'))), 'image/png'),
  );
  return new Uint8Array(await png.arrayBuffer());
}

/** The picture used until the OT chooses one: the letter's star (see star.ts). */
export function defaultPicture(char: string): Promise<ImageBitmap> {
  const canvas = document.createElement('canvas');
  canvas.width = PICTURE_SIZE;
  canvas.height = PICTURE_SIZE;
  const ctx = canvas.getContext('2d')!;
  const c = PICTURE_SIZE / 2;
  const colours = starColours(char);
  ctx.beginPath();
  for (const p of starPoints(c, c, c)) ctx.lineTo(p.x, p.y);
  ctx.closePath();
  ctx.fillStyle = colours.fill;
  ctx.fill();
  ctx.lineWidth = PICTURE_SIZE * 0.04;
  ctx.strokeStyle = colours.outline;
  ctx.lineJoin = 'round';
  ctx.stroke();
  return createImageBitmap(canvas);
}
