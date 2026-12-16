// The app's mascot: a round owl holding a pencil, drawn here so the app, its
// icons and its finish panel share one drawing. Plain SVG text, so the icon
// script (run by Node) and the app (run by the browser) can both use it.

/** wave: one wing up with the pencil, for home. cheer: both wings up, beak open, for a finished letter. */
export type MascotMood = 'wave' | 'cheer';

const BODY = '#46a9c4';
const BODY_DARK = '#1f5a6b';
const BELLY = '#fff1d2';
const BEAK = '#f4a03a';
const BEAK_DARK = '#a5601b';
const INK = '#2b2540';

/** The pencil, its point at the origin, pointing down the y axis. */
const PENCIL = `
  <rect x="-7" y="-62" width="14" height="44" rx="2" fill="#f6c343" stroke="${BEAK_DARK}" stroke-width="3"/>
  <rect x="-7" y="-72" width="14" height="11" rx="3" fill="#f08aa6" stroke="${BEAK_DARK}" stroke-width="3"/>
  <path d="M-7 -18 L7 -18 L0 0 Z" fill="#f3d9b1" stroke="${BEAK_DARK}" stroke-width="3" stroke-linejoin="round"/>
  <path d="M-2.5 -6.5 L2.5 -6.5 L0 0 Z" fill="${INK}"/>`;

function wing(side: 'left' | 'right', up: boolean): string {
  // Wings are drawn for the right side and mirrored for the left.
  const flip = side === 'left' ? ' scale(-1 1) translate(-200 0)' : '';
  const shape = up
    ? '<path d="M158 112 C176 98 186 74 182 56 C170 62 156 82 150 104 Z"'
    : '<path d="M160 104 C178 118 182 146 170 162 C160 150 154 128 156 108 Z"';
  return `<g transform="translate(0 0)${flip}">${shape} fill="${BODY}" stroke="${BODY_DARK}" stroke-width="5" stroke-linejoin="round"/></g>`;
}

function sparkle(x: number, y: number, r: number, fill: string): string {
  const k = r * 0.32;
  return `<path d="M${x} ${y - r} L${x + k} ${y - k} L${x + r} ${y} L${x + k} ${y + k} L${x} ${y + r} L${x - k} ${y + k} L${x - r} ${y} L${x - k} ${y - k} Z" fill="${fill}"/>`;
}

/** The owl as an SVG element, 200 units square. */
export function mascotSvg(mood: MascotMood, attrs = ''): string {
  const cheer = mood === 'cheer';
  const beak = cheer
    ? `<path d="M90 110 L110 110 L100 120 Z" fill="${BEAK}" stroke="${BEAK_DARK}" stroke-width="3.5" stroke-linejoin="round"/>
       <path d="M92 122 L108 122 L100 132 Z" fill="#e5603f" stroke="${BEAK_DARK}" stroke-width="3.5" stroke-linejoin="round"/>`
    : `<path d="M90 110 L110 110 L100 126 Z" fill="${BEAK}" stroke="${BEAK_DARK}" stroke-width="3.5" stroke-linejoin="round"/>`;
  const eyes = cheer
    ? // Happy, closed eyes: upward arcs.
      `<path d="M62 96 Q76 80 90 96" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>
       <path d="M110 96 Q124 80 138 96" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>`
    : `<circle cx="76" cy="92" r="21" fill="#fff" stroke="${BODY_DARK}" stroke-width="4"/>
       <circle cx="124" cy="92" r="21" fill="#fff" stroke="${BODY_DARK}" stroke-width="4"/>
       <circle cx="80" cy="95" r="10" fill="${INK}"/>
       <circle cx="120" cy="95" r="10" fill="${INK}"/>
       <circle cx="83" cy="91" r="3.5" fill="#fff"/>
       <circle cx="123" cy="91" r="3.5" fill="#fff"/>`;
  // The pencil rests in the raised wing's tip, point up; a dab of wing covers its middle as a grip.
  const pencil = cheer
    ? ''
    : `<g transform="translate(186 12) rotate(192)">${PENCIL}</g>
       <ellipse cx="178" cy="58" rx="10" ry="8" fill="${BODY}" stroke="${BODY_DARK}" stroke-width="4"/>`;
  const extras = cheer ? sparkle(30, 40, 12, '#f4b43a') + sparkle(172, 30, 10, '#f08aa6') + sparkle(180, 150, 8, '#2fa84f') : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" ${attrs}>
  ${extras}
  <ellipse cx="82" cy="186" rx="13" ry="7" fill="${BEAK}" stroke="${BEAK_DARK}" stroke-width="3"/>
  <ellipse cx="118" cy="186" rx="13" ry="7" fill="${BEAK}" stroke="${BEAK_DARK}" stroke-width="3"/>
  ${wing('left', cheer)}
  ${wing('right', true)}
  <path d="M46 66 L52 28 L80 50 Z" fill="${BODY}" stroke="${BODY_DARK}" stroke-width="5" stroke-linejoin="round"/>
  <path d="M154 66 L148 28 L120 50 Z" fill="${BODY}" stroke="${BODY_DARK}" stroke-width="5" stroke-linejoin="round"/>
  <ellipse cx="100" cy="114" rx="66" ry="70" fill="${BODY}" stroke="${BODY_DARK}" stroke-width="5"/>
  <ellipse cx="100" cy="140" rx="40" ry="38" fill="${BELLY}"/>
  <path d="M84 140 q8 7 16 0 q8 7 16 0 M90 156 q5 5 10 0 q5 5 10 0" fill="none" stroke="#e6c99a" stroke-width="3" stroke-linecap="round"/>
  <circle cx="58" cy="120" r="8" fill="#ff8aa6" opacity="0.8"/>
  <circle cx="142" cy="120" r="8" fill="#ff8aa6" opacity="0.8"/>
  ${eyes}
  ${beak}
  ${pencil}
</svg>`;
}
