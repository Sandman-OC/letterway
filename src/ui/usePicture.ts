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
 * The picture stamped along `char`'s trail for `child`, decoded once to an
 * ImageBitmap so stamping it costs a copy, not a decode. Falls back to the
 * built-in star.
 */
export function usePictureBitmap(child: string | null, char: string) {
  const [state, setState] = useState<{ bitmap: ImageBitmap; source: PictureSource } | null>(null);
  useEffect(() => {
    let live = true;
    (async () => {
      const { blob, source } = await resolvePicture(child, char).catch(() => ({ blob: undefined, source: 'star' as const }));
      const bitmap = blob ? await roundPicture(blob) : await defaultPicture(char);
      if (live) setState({ bitmap, source });
    })();
    return () => {
      live = false;
    };
  }, [child, char]);
  return state;
}
