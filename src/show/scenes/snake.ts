// s is for snake: the lid pops off the basket and the snake rises out,
// swaying and hissing, then sinks back in. The finale: it grows longer and
// longer and ties itself in a bow.
import { queuedScene, span } from './actions.ts';
import { easeIn, easeOut, FONT, q, type SceneFactory } from './scene.ts';

const MARKUP = `
<rect x="-1500" y="-1000" width="4000" height="1300" fill="#ffe9b8"/>
<circle cx="880" cy="70" r="40" fill="#ffc94a"/>
<path d="M-1500 270 Q-300 250 0 262 Q300 240 640 262 T1000 258 Q1600 250 2500 270 V1300 H-1500Z" fill="#f2c879"/>
<g fill="#5fae4e" stroke="#3f8a3a" stroke-width="3"><path d="M120 266 V150 Q120 130 136 130 Q152 130 152 150 V266Z"/><path d="M120 210 H100 Q90 210 90 196 V170 Q90 160 100 160 Q110 160 110 170 V190 H120Z"/><path d="M152 190 H172 V160 Q172 150 182 150 Q192 150 192 160 V184 Q192 200 176 200 H152Z"/></g>
<g fill="#e8b565"><ellipse cx="300" cy="286" rx="30" ry="8"/><ellipse cx="780" cy="300" rx="44" ry="10"/></g>
<g data-snake></g>
<g data-head>
<ellipse cx="0" cy="0" rx="26" ry="21" fill="#4e9e48" stroke="#2f6e2c" stroke-width="3"/>
<circle cx="-10" cy="-6" r="8" fill="#fff"/><circle cx="10" cy="-6" r="8" fill="#fff"/>
<circle data-pupil cx="-9" cy="-5" r="4.2" fill="#2b2745"/><circle data-pupil cx="11" cy="-5" r="4.2" fill="#2b2745"/>
<circle cx="-16" cy="8" r="4" fill="#f29a9a" opacity=".6"/><circle cx="16" cy="8" r="4" fill="#f29a9a" opacity=".6"/>
<path d="M-8 9 Q0 15 8 9" stroke="#2f6e2c" stroke-width="2.5" fill="none" stroke-linecap="round"/>
<path data-tongue d="M0 13 V30 L-5 36 M0 30 L5 36" stroke="#e0443a" stroke-width="3" fill="none" stroke-linecap="round" opacity="0"/>
<g data-bow opacity="0" transform="translate(0 -22)"><path d="M0 0 L-16 -9 L-16 9Z M0 0 L16 -9 L16 9Z" fill="#f08aa6" stroke="#c0567a" stroke-width="2" stroke-linejoin="round"/><circle r="4" fill="#c0567a"/></g>
</g>
<g>
<path d="M436 236 L446 300 H554 L564 236Z" fill="#c98d4e" stroke="#8a5a2e" stroke-width="3" stroke-linejoin="round"/>
<path d="M440 258 H560 M443 280 H557" stroke="#8a5a2e" stroke-width="3"/>
<path d="M460 238 L466 298 M490 238 L492 298 M520 238 L518 298 M548 238 L542 298" stroke="#a97538" stroke-width="3"/>
<ellipse cx="500" cy="236" rx="66" ry="12" fill="#7a4a22"/>
</g>
<g data-lid><ellipse cx="0" cy="0" rx="70" ry="13" fill="#d9a05e" stroke="#8a5a2e" stroke-width="3"/><circle cx="0" cy="-12" r="8" fill="#d9a05e" stroke="#8a5a2e" stroke-width="3"/></g>
<text data-hiss x="660" y="110" text-anchor="middle" font-size="30" font-weight="800" fill="#4e9e48" stroke="#fff" stroke-width="5" paint-order="stroke" opacity="0" font-family="${FONT}">Hisss!</text>
<text data-tada x="720" y="80" text-anchor="middle" font-size="32" font-weight="800" fill="#c0567a" stroke="#fff" stroke-width="5" paint-order="stroke" opacity="0" font-family="${FONT}">Ta-da!</text>`;

const MOUTH = { x: 500, y: 236 };
/** Points along the snake's body, from the bottom of the basket to its head. */
const N = 48;
const ACTION_MS = 2100;
const FINALE_MS = 5400;
/** How high the snake rises above the basket. */
const RISE = 170;

interface P {
  x: number;
  y: number;
}

/** The snake up out of the basket by `h`, swaying from side to side. */
function swaying(h: number, now: number): P[] {
  return Array.from({ length: N }, (_, i) => {
    const s = i / (N - 1);
    const y = MOUTH.y + 30 - (h + 30) * s;
    return { x: MOUTH.x + Math.sin(s * 5 - now / 220) * 26 * s, y };
  });
}

/** The snake tied in a bow: up from the basket, round a figure of eight, and out to its head. */
function bow(now: number): P[] {
  const knot = { x: MOUTH.x, y: 128 };
  const a = 118;
  const wiggle = Math.sin(now / 160) * 4;
  return Array.from({ length: N }, (_, i) => {
    const s = i / (N - 1);
    if (s < 0.2) {
      const k = s / 0.2;
      return { x: MOUTH.x, y: MOUTH.y + 30 + (knot.y - MOUTH.y - 30) * k };
    }
    if (s < 0.85) {
      // A lemniscate: two loops either side of the knot.
      const u = Math.PI / 2 + ((s - 0.2) / 0.65) * Math.PI * 2;
      const d = 1 + Math.sin(u) ** 2;
      return { x: knot.x + (a * Math.cos(u)) / d, y: knot.y + (a * 0.9 * Math.sin(u) * Math.cos(u)) / d + wiggle * Math.cos(u) };
    }
    const k = (s - 0.85) / 0.15;
    return { x: knot.x + 70 * k, y: knot.y + 74 * k };
  });
}

export const snakeScene: SceneFactory = (root, ctx) => {
  root.innerHTML = MARKUP;
  const body = q(root, '[data-snake]');
  const head = q(root, '[data-head]');
  const tongue = q(root, '[data-tongue]');
  const lid = q(root, '[data-lid]');
  const hiss = q(root, '[data-hiss]');
  const tada = q(root, '[data-tada]');
  const bowTie = q(root, '[data-bow]');
  const pupils = [...root.querySelectorAll<SVGElement>('[data-pupil]')];

  return queuedScene(
    ctx,
    ACTION_MS,
    FINALE_MS,
    (p, now) => {
      let h = 0;
      let tied = 0;
      let lidUp = 0;
      let flick = false;
      if (p) {
        const t = p.t;
        const end = p.final ? FINALE_MS : ACTION_MS;
        h = RISE * easeOut(span(t, 150, 550)) * (1 - easeIn(span(t, end - 450, end - 50)));
        lidUp = easeOut(span(t, 0, 400)) * (1 - easeIn(span(t, end - 350, end)));
        if (t >= 500 && p.once('hiss')) ctx.sound('hiss');
        flick = t > 500 && t < 1400 && Math.floor(t / 150) % 2 === 0;
        hiss.setAttribute('opacity', t > 500 && t < 1500 ? '1' : '0');
        if (p.final) {
          tied = easeOut(span(t, 1300, 2300)) * (1 - easeIn(span(t, 4300, 4900)));
          if (t >= 2300 && p.once('tada')) ctx.sound('tada');
          tada.setAttribute('opacity', t >= 2300 && t < 4300 ? '1' : '0');
        }
      } else {
        hiss.setAttribute('opacity', '0');
        tada.setAttribute('opacity', '0');
      }
      const from = swaying(h, now);
      const pts = tied > 0 ? bow(now).map((b, i) => ({ x: from[i]!.x + (b.x - from[i]!.x) * tied, y: from[i]!.y + (b.y - from[i]!.y) * tied })) : from;
      const d = pts.map((pt, i) => `${i ? 'L' : 'M'}${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`).join('');
      body.innerHTML =
        `<path d="${d}" stroke="#2f6e2c" stroke-width="32" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` +
        `<path d="${d}" stroke="#4e9e48" stroke-width="25" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` +
        `<path d="${d}" stroke="#f6c343" stroke-width="25" stroke-dasharray="7 22" fill="none" stroke-linejoin="round"/>`;
      const tip = pts[N - 1]!;
      head.setAttribute('transform', `translate(${tip.x.toFixed(1)} ${(tip.y - 6).toFixed(1)})`);
      head.setAttribute('opacity', h > 8 || tied > 0 ? '1' : '0');
      tongue.setAttribute('opacity', flick ? '1' : '0');
      bowTie.setAttribute('opacity', tied > 0.9 ? '1' : '0');
      const look = Math.sin(now / 400) * 2;
      for (const pu of pupils) pu.setAttribute('transform', `translate(${look.toFixed(1)} 0)`);
      // The lid hops off onto the sand beside the basket, and back on.
      lid.setAttribute('transform', `translate(${(MOUTH.x + 120 * lidUp).toFixed(1)} ${(MOUTH.y - 4 + 58 * lidUp - 90 * Math.sin(lidUp * Math.PI)).toFixed(1)}) rotate(${(15 * lidUp).toFixed(1)})`);
    },
    () => {},
  );
};
