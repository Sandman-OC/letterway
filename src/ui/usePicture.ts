import { useEffect, useState } from 'react';
import type { PictureOwner } from '../ot/model.ts';
import { defaultPicture, loadPicture, resolvePicture, roundPicture, type PictureSource } from '../storage/pictures.ts';

function useObjectUrl(load: () => Promise<Blob | undefined>, deps: unknown[]): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let made: string | null = null;
    let live = true;
    load().then(
      (blob) => {
        if (!live || !blob) return setUrl(null);
        made = URL.createObjectURL(blob);
        setUrl(made);
      },
      () => setUrl(null),
    );
    return () => {
      live = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, deps);
  return url;
}

/** An object URL for the picture `child` sees for `char`, or null for the built-in star. */
export function usePictureUrl(child: string | null, char: string, version = 0): string | null {
  return useObjectUrl(async () => (await resolvePicture(child, char)).blob, [child, char, version]);
}

/** An object URL for the picture in one set, ignoring the sets behind it. */
export function useOwnPictureUrl(owner: PictureOwner, char: string, version = 0): string | null {
  const id = owner === 'shared' ? 'shared' : owner.child;
  return useObjectUrl(() => loadPicture(owner, char), [id, char, version]);
}

/**
 * The pictures stamped along the trail of each of `chars` for `child` (one
 * character, or each letter of a word), decoded once to ImageBitmaps so
 * stamping costs a copy, not a decode. Characters without a picture get the
 * built-in star. `source` is where the first character's picture came from.
 */
export function usePictureBitmaps(child: string | null, chars: readonly string[]) {
  const [state, setState] = useState<{ bitmaps: Map<string, ImageBitmap>; source: PictureSource } | null>(null);
  const key = chars.join(' ');
  useEffect(() => {
    let live = true;
    (async () => {
      const bitmaps = new Map<string, ImageBitmap>();
      let first: PictureSource | null = null;
      for (const char of chars) {
        const { blob, source } = await resolvePicture(child, char).catch(() => ({ blob: undefined, source: 'star' as const }));
        bitmaps.set(char, blob ? await roundPicture(blob) : await defaultPicture(char));
        first ??= source;
      }
      if (live) setState({ bitmaps, source: first ?? 'star' });
    })();
    return () => {
      live = false;
    };
  }, [child, key]);
  return state;
}
