// r is for rocket: the rocket, with a child astronaut at the window, blasts
// off out of sight and comes back down onto its pad. The finale: it flies all
// the way to the moon and lands on it.
import { queuedScene, span } from './actions.ts';
import { easeIn, easeOut, el, FONT, q, stepParticles, type Particle, type SceneFactory } from './scene.ts';

const MARKUP = `
<rect x="-1500" y="-1000" width="4000" height="1300" fill="#2a3a7a"/>
<rect data-space x="-1500" y="-1000" width="4000" height="1300" fill="#0f1433" opacity="0"/>
<g fill="#fff"><circle cx="80" cy="40" r="2.2"/><circle cx="200" cy="110" r="1.8"/><circle cx="330" cy="30" r="2.5"/><circle cx="620" cy="70" r="2"/><circle cx="720" cy="20" r="1.8"/><circle cx="960" cy="150" r="2.2"/><circle cx="420" cy="150" r="1.6"/><circle cx="880" cy="250" r="1.6"/></g>
<g data-moon transform="translate(850 -200)">
<circle r="70" fill="#f2efd8"/><circle cx="-26" cy="-14" r="13" fill="#d9d4b4"/><circle cx="24" cy="22" r="18" fill="#d9d4b4"/><circle cx="30" cy="-30" r="8" fill="#d9d4b4"/>
<g data-flag opacity="0"><path d="M-44 -54 V-104" stroke="#8a8fa8" stroke-width="4"/><path d="M-44 -104 L-8 -95 L-44 -84Z" fill="#e0443a"/></g>
</g>
<path d="M-1500 290 Q-200 270 0 282 Q300 262 560 286 T1000 282 Q1600 270 2500 290 V1300 H-1500Z" fill="#4a5f3a"/>
<g stroke="#8a8fa8" stroke-width="5" fill="none"><path d="M410 290 V90 M450 290 V90 M410 120 L450 160 M450 120 L410 160 M410 180 L450 220 M450 180 L410 220 M410 240 L450 280 M450 240 L410 280 M450 130 H490"/></g>
<rect x="470" y="280" width="140" height="14" rx="3" fill="#6b7787"/>
<g data-smoke></g>
<g data-rocket>
<g data-flame><path d="M-22 0 Q-14 40 0 70 Q14 40 22 0Z" fill="#f6a04d"/><path d="M-12 0 Q-6 26 0 44 Q6 26 12 0Z" fill="#ffe27a"/></g>
<path d="M-30 -40 L-56 4 L-30 -6Z M30 -40 L56 4 L30 -6Z" fill="#e0443a" stroke="#8e2a22" stroke-width="3" stroke-linejoin="round"/>
<path d="M-30 0 V-110 Q-30 -150 0 -176 Q30 -150 30 -110 V0Z" fill="#f4f6fb" stroke="#8a8fa8" stroke-width="3"/>
<path d="M-26 -136 Q-14 -162 0 -176 Q14 -162 26 -136Z" fill="#e0443a"/>
<circle cx="0" cy="-92" r="19" fill="#bfe7fb" stroke="#8a8fa8" stroke-width="4"/>
<circle cx="0" cy="-90" r="11" fill="#f3c9a2"/><path d="M-11 -94 Q0 -108 11 -94" fill="#6b3f1f"/>
<circle cx="-4" cy="-90" r="1.8" fill="#2b2745"/><circle cx="4" cy="-90" r="1.8" fill="#2b2745"/><path d="M-4 -85 Q0 -82 4 -85" stroke="#2b2745" stroke-width="1.6" fill="none"/>
<path d="M-30 -30 H30" stroke="#3d6fb5" stroke-width="6"/>
<rect x="-12" y="-4" width="24" height="8" fill="#6b7787"/>
</g>
<text data-blast x="300" y="60" text-anchor="middle" font-size="34" font-weight="800" fill="#f6a04d" stroke="#fff" stroke-width="5" paint-order="stroke" opacity="0" font-family="${FONT}">3, 2, 1... Blast off!</text>
<text data-moontext x="620" y="150" text-anchor="middle" font-size="30" font-weight="800" fill="#f6c343" stroke="#2a3a7a" stroke-width="5" paint-order="stroke" opacity="0" font-family="${FONT}">To the moon!</text>`;

const PAD = { x: 540, y: 282 };
const MOON = { x: 850, y: 190 };
/** Where the rocket stands on top of the moon. */
const MOON_TOP = MOON.y - 68;
/** The rocket stands on the moon at this size. */
const SMALL = 0.5;
const ACTION_MS = 2800;
const FINALE_MS = 5600;

export const rocketScene: SceneFactory = (root, ctx) => {
  root.innerHTML = MARKUP;
  const rocket = q(root, '[data-rocket]');
  const flame = q(root, '[data-flame]');
  const smokeG = q(root, '[data-smoke]');
  const moon = q(root, '[data-moon]');
  const flag = q(root, '[data-flag]');
  const space = q(root, '[data-space]');
  const blastText = q(root, '[data-blast]');
  const moonText = q(root, '[data-moontext]');
  let smoke: Particle[] = [];
  let lastPuff = 0;
  /** After the finale the rocket stays on the moon until a new round. */
  let landed = false;

  const puff = (x: number, y: number) => {
    const n = el('circle', { r: 14 + Math.random() * 12, fill: Math.random() < 0.5 ? '#e6e9f2' : '#c9cde0' }, smokeG);
    smoke.push({ n, x: x + (Math.random() - 0.5) * 30, y, vx: (Math.random() - 0.5) * 220, vy: -20 - Math.random() * 30, g: 0, life: 1.2, age: 0 });
  };

  return queuedScene(
    ctx,
    ACTION_MS,
    FINALE_MS,
    (p, now, dt) => {
      let x = PAD.x;
      let y = PAD.y;
      let rot = 0;
      let scale = 1;
      let burn = 0;
      let moonY = -200;
      if (landed && !p) {
        x = MOON.x;
        y = MOON_TOP;
        scale = SMALL;
        moonY = MOON.y;
      }
      if (p) {
        const t = p.t;
        // Rumbling on the pad, then up and away.
        if (t < 450) {
          burn = t / 450;
          x += Math.sin(now / 20) * 2 * burn;
        } else if (t < 1400) {
          y = PAD.y - 600 * easeIn(span(t, 450, 1400));
          burn = 1;
        }
        if (t >= 150 && p.once('blast')) ctx.sound('blast');
        if (t > 300 && t < 1300 && now - lastPuff > 50) {
          lastPuff = now;
          puff(PAD.x, PAD.y - 6);
        }
        blastText.setAttribute('opacity', t < 1500 ? '1' : '0');
        if (!p.final) {
          // Back down tail first, slowing onto the pad.
          if (t >= 1400) {
            const k = easeOut(span(t, 1600, 2600));
            y = PAD.y - 600 * (1 - k);
            burn = t < 2600 ? 0.5 : 0;
            if (t >= 1600 && t < 2600) x = PAD.x + Math.sin(now / 25) * 0.6;
          }
        } else {
          space.setAttribute('opacity', (0.8 * span(t, 1200, 2000)).toFixed(2));
          moonY = -200 + (MOON.y + 200) * easeOut(span(t, 1300, 2100));
          if (t >= 1400 && t < 2100) y = -400;
          else if (t >= 2100 && t < 3000) {
            // Flying in from the bottom left towards the moon.
            const k = span(t, 2100, 3000);
            x = 200 + (MOON.x - 200) * easeOut(k);
            y = 420 - (420 - (MOON_TOP - 80)) * k - 120 * Math.sin(k * Math.PI);
            rot = 45 * (1 - k);
            scale = 1 - (1 - SMALL) * k;
            burn = 1;
          } else if (t >= 3000) {
            const k = easeOut(span(t, 3000, 3600));
            x = MOON.x;
            y = MOON_TOP - 80 + 80 * k;
            scale = SMALL;
            burn = t < 3600 ? 0.5 : 0;
          }
          if (t >= 3600 && p.once('land')) {
            landed = true;
            ctx.sound('tada');
          }
          flag.setAttribute('opacity', t >= 3700 ? '1' : '0');
          moonText.setAttribute('opacity', t >= 3600 ? '1' : '0');
        }
      } else blastText.setAttribute('opacity', '0');
      if (!p?.final) {
        moonText.setAttribute('opacity', '0');
        if (!landed) {
          space.setAttribute('opacity', '0');
          flag.setAttribute('opacity', '0');
        }
      }
      moon.setAttribute('transform', `translate(${MOON.x} ${moonY.toFixed(1)})`);
      rocket.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${rot.toFixed(1)}) scale(${scale.toFixed(3)})`);
      flame.setAttribute('opacity', burn > 0 ? '1' : '0');
      flame.setAttribute('transform', `scale(${(0.6 + 0.4 * burn).toFixed(2)} ${(burn * (0.85 + 0.25 * Math.sin(now / 30))).toFixed(2)})`);
      smoke = stepParticles(smoke, dt);
    },
    () => {
      landed = false;
      for (const s of smoke) s.n.remove();
      smoke = [];
    },
  );
};
