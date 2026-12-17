// t is for train: the driver toots, the train puffs off along the track and
// comes back round with one more carriage, each carrying the child's picture
// for the letter. The finale: the train comes round with every carriage and
// goes by slowly, off on its journey.
import { queuedScene, RAINBOW, span } from './actions.ts';
import { easeIn, easeOut, el, FONT, q, starPath, stepParticles, type Particle, type SceneFactory } from './scene.ts';

const MARKUP = `
<defs><clipPath id="lsTrainPic" clipPathUnits="objectBoundingBox"><circle cx=".5" cy=".5" r=".5"/></clipPath></defs>
<rect x="-1500" y="-1000" width="4000" height="1300" fill="#cdeefc"/>
<g fill="#fff"><ellipse cx="200" cy="56" rx="50" ry="16"/><ellipse cx="236" cy="44" rx="30" ry="16"/><ellipse cx="720" cy="40" rx="40" ry="13"/></g>
<path d="M-1500 200 Q-200 150 120 190 Q400 140 700 186 T1200 180 Q1700 170 2500 200 V1300 H-1500Z" fill="#a8d98f"/>
<rect x="-1500" y="232" width="4000" height="1000" fill="#8fd17c"/>
<g data-sleepers fill="#a07850"></g>
<rect x="-1500" y="276" width="4000" height="6" fill="#6b7787"/>
<g data-puffs></g>
<g data-train></g>
<text data-toot x="500" y="70" text-anchor="middle" font-size="34" font-weight="800" fill="#e0443a" stroke="#fff" stroke-width="5" paint-order="stroke" opacity="0" font-family="${FONT}">Toot toot!</text>`;

const RAIL = 276;
/** Where the engine's front stops when the train is in. */
const PARKED = 760;
const ENGINE = 190;
const CARRIAGE = 124;
/** Carriages drawn at most; the rest of a long round's train is left off. */
const MAX = 10;
const ACTION_MS = 2800;
const FINALE_MS = 6600;

const wheel = (x: number, r: number) =>
  `<g data-wheel transform="translate(${x} ${-r})" data-r="${r}"><circle r="${r}" fill="#2b2745"/><circle r="${r * 0.55}" fill="#9aa7bd"/><path d="M${-r * 0.55} 0 H${r * 0.55} M0 ${-r * 0.55} V${r * 0.55}" stroke="#2b2745" stroke-width="3"/></g>`;

/** The engine, its front at x 0 and wheels on the rail at y 0. */
const ENGINE_SVG = `
<rect x="-180" y="-112" width="72" height="80" rx="6" fill="#3d6fb5" stroke="#2a4f88" stroke-width="3"/>
<rect x="-170" y="-102" width="44" height="36" rx="4" fill="#bfe7fb"/>
<g data-driver>
<circle cx="-148" cy="-80" r="14" fill="#c98d64"/>
<path d="M-164 -86 Q-148 -104 -132 -86 Z" fill="#3b4a8f"/><rect x="-166" y="-88" width="36" height="5" rx="2" fill="#3b4a8f"/>
<circle cx="-143" cy="-80" r="2" fill="#2b2745"/><path d="M-148 -73 Q-143 -70 -139 -74" stroke="#2b2745" stroke-width="2" fill="none"/>
<g data-wave><path d="M-136 -66 L-126 -86" stroke="#c98d64" stroke-width="7" stroke-linecap="round"/></g>
</g>
<rect x="-186" y="-120" width="84" height="12" rx="4" fill="#e0443a"/>
<rect x="-110" y="-74" width="104" height="44" rx="20" fill="#e0443a" stroke="#a8302a" stroke-width="3"/>
<rect x="-58" y="-110" width="20" height="38" fill="#2b2745"/><path d="M-64 -112 H-32" stroke="#2b2745" stroke-width="8" stroke-linecap="round"/>
<circle cx="-4" cy="-52" r="9" fill="#ffe27a" stroke="#c9961c" stroke-width="2"/>
<rect x="-190" y="-36" width="190" height="16" rx="4" fill="#2b2745"/>
<path d="M0 -20 L18 0 H0Z" fill="#6b7787"/>
${wheel(-150, 22)}${wheel(-90, 16)}${wheel(-40, 16)}`;

/** A carriage, its front at x 0. */
function carriage(i: number, picture: string | null): string {
  const colour = RAINBOW[i % RAINBOW.length]!;
  const pic = picture
    ? `<circle cx="-56" cy="-78" r="27" fill="#fff"/><image href="${picture}" x="-81" y="-103" width="50" height="50" preserveAspectRatio="xMidYMid slice" clip-path="url(#lsTrainPic)"/>`
    : `<path d="${starPath(-56, -78, 24)}" fill="#f6c343" stroke="#c9961c" stroke-width="3" stroke-linejoin="round"/>`;
  return `<g data-carriage>
<path d="M-6 -30 H-16" stroke="#2b2745" stroke-width="5"/>
<rect x="-112" y="-60" width="98" height="34" rx="6" fill="${colour}" stroke="#2b2745" stroke-opacity=".35" stroke-width="3"/>
${pic}
<rect x="-116" y="-30" width="106" height="10" rx="3" fill="#2b2745"/>
${wheel(-90, 14)}${wheel(-36, 14)}</g>`;
}

export const trainScene: SceneFactory = (root, ctx) => {
  root.innerHTML = MARKUP;
  const trainG = q(root, '[data-train]');
  const puffsG = q(root, '[data-puffs]');
  const toot = q(root, '[data-toot]');
  q(root, '[data-sleepers]').innerHTML = Array.from({ length: 60 }, (_, i) => `<rect x="${-500 + i * 34}" y="276" width="20" height="14" rx="2"/>`).join('');
  let puffs: Particle[] = [];
  let lastPuff = 0;
  /** Carriages behind the engine now. */
  let cars = 0;
  /** After the finale the train has gone off on its journey until a new round. */
  let gone = false;
  let built = -1;
  let wheels: SVGElement[] = [];
  let carriages: SVGElement[] = [];
  let engine: SVGElement | null = null;
  let waveArm: SVGElement | null = null;

  const build = (n: number) => {
    built = n;
    trainG.innerHTML = `<g data-engine>${ENGINE_SVG}</g>` + Array.from({ length: Math.min(n, MAX) }, (_, i) => carriage(i, ctx.picture)).join('');
    engine = q(trainG, '[data-engine]');
    waveArm = q(trainG, '[data-wave]');
    carriages = [...trainG.querySelectorAll<SVGElement>('[data-carriage]')];
    wheels = [...trainG.querySelectorAll<SVGElement>('[data-wheel]')];
  };

  return queuedScene(
    ctx,
    ACTION_MS,
    FINALE_MS,
    (p, now, dt) => {
      let front = PARKED;
      let moving = false;
      let waving = 0;
      if (gone && !p) front = 3000;
      if (p && !p.final) {
        const t = p.t;
        const away = 1000 + ENGINE + Math.min(cars, MAX) * CARRIAGE + 60;
        // The train leaves to the right and comes back round from the left with one more carriage.
        if (t < 300) front = PARKED;
        else if (t < 1400) front = PARKED + (away - PARKED) * easeIn(span(t, 300, 1400));
        else if (t < 1500) front = away;
        else front = -60 + (PARKED + 60) * easeOut(span(t, 1500, 2700));
        if (t >= 1400 && p.once('car')) cars++;
        moving = t > 300 && t < 2700;
        waving = t < 1200 ? 1 : 0;
        if (p.once('toot')) ctx.sound('toot');
        toot.setAttribute('opacity', t < 1000 ? '1' : '0');
      } else if (p) {
        const t = p.t;
        const away = 1000 + ENGINE + Math.min(cars, MAX) * CARRIAGE + 60;
        // Off to the right, then back with every carriage, going by slowly and on out of sight.
        if (t < 400) front = PARKED;
        else if (t < 1500) front = PARKED + (away - PARKED) * easeIn(span(t, 400, 1500));
        else if (t < 1800) front = away;
        else front = -60 + (away + 60) * span(t, 1800, 6400);
        if (t >= 1500 && p.once('car')) cars = MAX;
        moving = t > 400;
        waving = 1;
        if (p.once('toot')) ctx.sound('toot');
        if (t >= 1800 && p.once('toot2')) ctx.sound('toot');
        if (t >= 3600 && p.once('tada')) ctx.sound('tada');
        if (t >= 6400) gone = true;
        toot.setAttribute('opacity', t < 1000 || (t >= 1800 && t < 3000) ? '1' : '0');
      } else toot.setAttribute('opacity', '0');
      if (built !== Math.min(cars, MAX)) build(Math.min(cars, MAX));
      engine!.setAttribute('transform', `translate(${front.toFixed(1)} ${RAIL})`);
      carriages.forEach((c, i) => c.setAttribute('transform', `translate(${(front - ENGINE - i * CARRIAGE).toFixed(1)} ${RAIL})`));
      for (const w of wheels) {
        const r = Number(w.getAttribute('data-r'));
        const tr = w.getAttribute('transform')!.replace(/ rotate\(.*\)$/, '');
        w.setAttribute('transform', `${tr} rotate(${((front / r) * (180 / Math.PI)) % 360})`);
      }
      waveArm!.setAttribute('transform', waving ? `rotate(${(Math.sin(now / 110) * 25).toFixed(1)} -136 -66)` : 'rotate(40 -136 -66)');
      if (moving && now - lastPuff > 90 && front > -100 && front < 1100) {
        lastPuff = now;
        const n = el('circle', { r: 12 + Math.random() * 8, fill: '#fff' }, puffsG);
        puffs.push({ n, x: front - 48, y: RAIL - 120, vx: -40 - Math.random() * 40, vy: -50 - Math.random() * 30, g: 0, life: 1.1, age: 0 });
      }
      puffs = stepParticles(puffs, dt);
    },
    () => {
      cars = 0;
      gone = false;
      for (const pf of puffs) pf.n.remove();
      puffs = [];
    },
  );
};
