import { mascotSvg, type MascotMood } from './mascot.ts';

/** The owl mascot. Decoration only: screen readers skip it. */
export function Mascot({ mood, className }: { mood: MascotMood; className?: string }) {
  // The markup is the app's own constant drawing (mascot.ts), never user text.
  return <span className={['mascot', className].filter(Boolean).join(' ')} aria-hidden="true" dangerouslySetInnerHTML={{ __html: mascotSvg(mood) }} />;
}
