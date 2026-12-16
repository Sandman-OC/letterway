import { useEffect, useState } from 'react';
import { clearPicture, defaultPicture, loadPicture, roundPicture, savePicture } from '../storage/pictures.ts';

/** An object URL for the OT's chosen picture for `char`, or null when none is chosen. */
export function usePictureUrl(char: string, version = 0): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let made: string | null = null;
    let live = true;
    loadPicture(char).then(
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
  }, [char, version]);
  return url;
}

/**
 * The picture stamped along `char`'s trail, decoded once to an ImageBitmap so
 * stamping it costs a copy, not a decode. Falls back to the built-in star.
 */
export function usePictureBitmap(char: string) {
  const [bitmap, setBitmap] = useState<ImageBitmap | null>(null);
  const [version, setVersion] = useState(0);
  const [chosen, setChosen] = useState(false);
  useEffect(() => {
    let live = true;
    (async () => {
      const blob = await loadPicture(char).catch(() => undefined);
      const bmp = blob ? await roundPicture(blob) : await defaultPicture(char);
      if (live) {
        setBitmap(bmp);
        setChosen(Boolean(blob));
      }
    })();
    return () => {
      live = false;
    };
  }, [char, version]);
  return {
    bitmap,
    chosen,
    choose: async (file: File) => {
      await savePicture(char, file);
      setVersion((v) => v + 1);
    },
    clear: async () => {
      await clearPicture(char);
      setVersion((v) => v + 1);
    },
  };
}
