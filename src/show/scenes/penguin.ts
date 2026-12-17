// p is for penguin: the penguin flops on its tummy, slides down the ice into
// the water with a splash and bobs there, while the next penguin waddles up.
// The finale: a line of penguins slides in one after another.
import { queuedScene, span } from './actions.ts';
import { easeIn, easeOut, el, FONT, q, stepParticles, type Particle, type SceneFactory } from './scene.ts';

const PENGUIN = `
<ellipse cx="-4" cy="2" rx="12" ry="5" fill="#f08a24"/><ellipse cx="10" cy="2" rx="12" ry="5" fill="#f08a24"/>
<ellipse cx="0" cy="-42" rx="27" ry="42" fill="#2b2745"/>
<ellipse cx="9" cy="-38" rx="17" ry="33" fill="#fff"/>
<circle cx="4" cy="-76" r="21" fill="#2b2745"/>
<ellipse cx="13" cy="-74" rx="10" ry="11" fill="#fff"/>
<circle cx="16" cy="-77" r="3.4" fill="#2b2745"/>
<path d="M22 -74 L40 -68 L22 -63Z" fill="#f6a04d"/>
<circle cx="14" cy="-66" r="4" fill="#f29a9a" opacity=".6"/>
<ellipse data-flipper cx="-12" cy="-40" rx="9" ry="26" fill="#1f1b33" transform="rotate(14 -12 -60)"/>`;

const MARKUP = `
<defs><clipPath id="lsAboveWater"><path d="M-1500 -1000 H2560 V252 H640 L600 330 V1300 H-1500Z"/></clipPath></defs>
<rect x="-1500" y="-1000" width="4000" height="1300" fill="#d6eefa"/>
<g fill="#fff"><ellipse cx="400" cy="54" rx="56" ry="18"/><ellipse cx="436" cy="42" rx="34" ry="18"/></g>
<path d="M700 180 L770 96 L830 150 L870 120 L940 180Z" fill="#eef7fc" stroke="#b5d4e6" stroke-width="3" stroke-linejoin="round"/>
<g data-swimmers></g>
<rect data-water x="560" y="250" width="2000" height="1000" fill="#3d8fd0" opacity=".9"/>
<path d="M560 250 Q600 242 640 250 T720 250 T800 250 T880 250 T960 250 T1040 250 T2560 250" stroke="#bfe3f7" stroke-width="5" fill="none"/>
<path d="M-1500 170 L220 170 L640 252 L600 330 L-1500 330Z M-1500 330 H600 V1300 H-1500Z" fill="#f4fbff" stroke="#b5d4e6" stroke-width="4" stroke-linejoin="round"/>
<path d="M60 200 L120 196 M300 210 L360 220 M100 260 L180 256" stroke="#cfe6f3" stroke-width="5" stroke-linecap="round"/>
<g data-sliders clip-path="url(#lsAboveWater)"></g>
<g data-fx></g>
<text data-splash x="700" y="160" text-anchor="middle" font-size="32" font-weight="800" fill="#3d6fb5" stroke="#fff" stroke-width="5" paint-order="stroke" opacity="0" font-family="${FONT}">Splash!</text>`;

/** Where a penguin stands at the top, where the slope starts and where it meets the water. */
const TOP = { x: 160, y: 170 };
const SLOPE = { x: 220, y: 170 };
const EDGE = { x: 640, y: 252 };
const SLOPE_DEG = (Math.atan2(EDGE.y - SLOPE.y, EDGE.x - SLOPE.x) * 180) / Math.PI;
/** How the swimmers spread out in the water. */
const SWIM = [720, 790, 860, 930, 990];
/** One penguin's slide, from flopping over to the splash, in ms. */
const SPLASH_MS = 1400;
const ACTION_MS = 2700;
/** In the finale the penguins in line leave this far apart. */
const GAP_MS = 650;
const LINE = 5;
const FINALE_MS = (LINE - 1) * GAP_MS + 3000;
/** Penguins queue this far apart. */
const SPACING = 72;

interface Pose {
  x: number;
  y: number;
  rot: number;
  /** 0 standing, 1 flat on its tummy. */
  lie: number;
  shown: boolean;
}

/** A penguin `tl` ms after it sets off from the top. */
function slide(tl: number): Pose {
  if (tl < 350) {
    const k = easeOut(tl / 350);
    return { x: TOP.x + (SLOPE.x - TOP.x) * k, y: TOP.y, rot: 0, lie: k, shown: true };
  }
  if (tl < SPLASH_MS - 50) {
    const k = easeIn(span(tl, 350, SPLASH_MS - 50));
    return { x: SLOPE.x + (EDGE.x - SLOPE.x) * k, y: SLOPE.y + (EDGE.y - SLOPE.y) * k, rot: SLOPE_DEG * Math.min(1, k * 8), lie: 1, shown: true };
  }
  const k = span(tl, SPLASH_MS - 50, SPLASH_MS + 150);
  return { x: EDGE.x + 70 * k, y: EDGE.y + 60 * k, rot: SLOPE_DEG + 30 * k, lie: 1, shown: k < 1 };
}

/** A penguin waddling from `from` to `to` as `k` goes 0 to 1. */
function waddle(from: number, to: number, k: number, now: number): Pose {
  const moving = k > 0 && k < 1;
  return { x: from + (to - from) * easeOut(k), y: TOP.y, rot: moving ? Math.sin(now / 90) * 8 : 0, lie: 0, shown: true };
}

export const penguinScene: SceneFactory = (root, ctx) => {
  root.innerHTML = MARKUP;
  const slidersG = q(root, '[data-sliders]');
  const swimmersG = q(root, '[data-swimmers]');
  const fx = q(root, '[data-fx]');
  const splashText = q(root, '[data-splash]');
  slidersG.innerHTML = Array.from({ length: LINE }, () => `<g>${PENGUIN}</g>`).join('');
  swimmersG.innerHTML = SWIM.map(() => `<g opacity="0">${PENGUIN}</g>`).join('');
  const sliders = [...slidersG.children] as SVGGElement[];
  const swimmers = [...swimmersG.children] as SVGGElement[];
  /** When each swimmer popped up (scene ms), or null while it has not. */
  let swimFrom: (number | null)[] = SWIM.map(() => null);
  let drops: Particle[] = [];
  let lastSplash = -1e9;

  const splash = (now: number) => {
    lastSplash = now;
    ctx.sound('splash');
    for (let i = 0; i < 12; i++) {
      const n = el('circle', { r: 6 + Math.random() * 6, fill: i % 3 ? '#7cc0ea' : '#fff', stroke: '#3d8fd0', 'stroke-width': 1.5 }, fx);
      drops.push({ n, x: EDGE.x + 60, y: 250, vx: (Math.random() - 0.3) * 220, vy: -200 - Math.random() * 180, g: 700, life: 0.9, age: 0 });
    }
  };

  const place = (g: SVGGElement, p: Pose) => {
    g.setAttribute('opacity', p.shown ? '1' : '0');
    // Lying down, the penguin's body sits on the ground rather than through it.
    g.setAttribute('transform', `translate(${p.x.toFixed(1)} ${(p.y - 27 * p.lie).toFixed(1)}) rotate(${(p.rot + 90 * p.lie).toFixed(1)}) scale(1.05)`);
  };

  return queuedScene(
    ctx,
    ACTION_MS,
    FINALE_MS,
    (p, now, dt) => {
      const poses: Pose[] = sliders.map((_, j) => (j === 0 ? waddle(TOP.x, TOP.x, 1, now) : { x: 0, y: 0, rot: 0, lie: 0, shown: false }));
      if (p && !p.final) {
        const t = p.t;
        if (t >= 350 && p.once('whoosh')) ctx.sound('whoosh');
        if (t >= SPLASH_MS && p.once('splash')) {
          splash(now);
          swimFrom[(p.count - 1) % SWIM.length] = now;
        }
        // The same penguin, gone into the water, stands in for the next one waddling up.
        poses[0] = t < SPLASH_MS + 200 ? slide(t) : waddle(-80, TOP.x, span(t, 1700, 2600), now);
      } else if (p?.final) {
        const t = p.t;
        for (let j = 0; j < LINE; j++) {
          const leaves = j * GAP_MS;
          if (t >= leaves) poses[j] = slide(t - leaves);
          else {
            // Moving up a place each time the one in front sets off.
            let ahead = 0;
            for (let i = 0; i < j; i++) ahead += easeOut(span(t, i * GAP_MS + 150, i * GAP_MS + 550));
            const moving = ahead % 1 > 0.01 && ahead % 1 < 0.99;
            poses[j] = { x: TOP.x - SPACING * (j - ahead), y: TOP.y, rot: moving ? Math.sin(now / 90 + j) * 8 : 0, lie: 0, shown: true };
          }
          if (t >= leaves + 350 && p.once(`whoosh${j}`)) ctx.sound('whoosh');
          if (t >= leaves + SPLASH_MS && p.once(`splash${j}`)) {
            splash(now);
            swimFrom[j] = now;
          }
        }
        const last = (LINE - 1) * GAP_MS + SPLASH_MS;
        if (t >= last + 200 && p.once('tada')) ctx.sound('tada');
        if (t >= last + 300) poses[0] = waddle(-80, TOP.x, span(t, last + 400, last + 1300), now);
      }
      sliders.forEach((g, j) => place(g, poses[j]!));
      swimmers.forEach((g, i) => {
        const from = swimFrom[i];
        if (from === null || from === undefined) return g.setAttribute('opacity', '0');
        const up = easeOut(span(now, from + 150, from + 600));
        const bob = Math.sin(now / 300 + i * 1.3) * 3;
        g.setAttribute('opacity', '1');
        g.setAttribute('transform', `translate(${SWIM[i]} ${(340 - 52 * up + bob).toFixed(1)}) rotate(${(Math.sin(now / 500 + i) * 6).toFixed(1)})`);
      });
      const since = now - lastSplash;
      splashText.setAttribute('opacity', since >= 0 && since < 900 ? '1' : '0');
      drops = stepParticles(drops, dt);
    },
    () => {
      swimFrom = SWIM.map(() => null);
      lastSplash = -1e9;
      for (const d of drops) d.n.remove();
      drops = [];
    },
  );
};
