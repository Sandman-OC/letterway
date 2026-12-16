import { allPictures, defaultPicture, resolvePicture, roundPicture } from '../storage/pictures.ts';

/** The other letters' pictures a game mixes in beside the traced letter's. */
const EXTRA = 5;

/**
 * The pictures a reward game plays with: first the ones the child sees for the
 * characters just traced (a letter, or each letter of a word: their own, else
 * the shared one, else its star), then up to five more of the pictures they
 * see for other letters, their own first.
 */
export async function gamePictures(child: string | null, chars: readonly string[]): Promise<{ pictures: ImageBitmap[]; lead: number }> {
  const first = await Promise.all(
    chars.map(async (char) => {
      const { blob } = await resolvePicture(child, char).catch(() => ({ blob: undefined }));
      return blob ? roundPicture(blob) : defaultPicture(char);
    }),
  );
  const all = await allPictures().catch(() => []);
  const traced = new Set(chars);
  const own = all.filter((p) => p.owner !== 'shared' && p.owner.child === child && !traced.has(p.char));
  const shared = all.filter((p) => p.owner === 'shared' && !traced.has(p.char));
  const seen = new Set<string>();
  const picked = [...own, ...shared].filter((p) => !seen.has(p.char) && seen.add(p.char)).slice(0, EXTRA);
  const extra = await Promise.all(picked.map((p) => roundPicture(new Blob([p.bytes.slice()], { type: p.type })).catch(() => null)));
  return { pictures: [...first, ...extra.filter((b): b is ImageBitmap => b !== null)], lead: first.length };
}
