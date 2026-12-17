// u is for umbrella: a rain cloud rolls over, the child pops their umbrella
// open and the rain bounces off it, then the cloud goes and it closes. The
// finale: the sun comes out with a rainbow, and the child jumps in the puddle.
import { bump, queuedScene, RAINBOW, span } from './actions.ts';
import { easeOut, el, FONT, q, stepParticles, type Particle, type SceneFactory } from './scene.ts';

const MARKUP = `
<rect x="-1500" y="-1000" width="4000" height="1300" fill="#cdeefc"/>
<rect data-grey x="-1500" y="-1000" width="4000" height="1300" fill="#8a97a8" opacity="0"/>
<circle data-sun cx="850" cy="70" r="36" fill="#ffd45c"/>
<g data-rainbow opacity="0" fill="none" stroke-width="13"></g>
<rect x="-1500" y="282" width="4000" height="1000" fill="#8fd17c"/>
<path d="M-1500 282 H2500" stroke="#6fbf5a" stroke-width="4"/>
<ellipse data-puddle cx="510" cy="296" rx="90" ry="12" fill="#6fb6e0"/>
<g data-drops></g>
<g data-kid>
<rect x="488" y="240" width="12" height="40" rx="5" fill="#3b4a8f"/><rect x="508" y="240" width="12" height="40" rx="5" fill="#3b4a8f"/>
<path d="M484 268 h18 v18 h-22 q-2 -8 4 -18Z M506 268 h18 v18 h-22 q-2 -8 4 -18Z" fill="#e0443a"/>
<path d="M478 192 Q504 180 530 192 L540 250 L468 250 Z" fill="#f6c343" stroke="#c9961c" stroke-width="2" stroke-linejoin="round"/>
<circle cx="490" cy="210" r="3" fill="#c9961c"/><circle cx="490" cy="230" r="3" fill="#c9961c"/>
<path d="M480 200 L470 240" stroke="#f6c343" stroke-width="12" stroke-linecap="round"/><circle cx="469" cy="244" r="6.5" fill="#f3c9a2"/>
<circle cx="504" cy="162" r="25" fill="#f3c9a2" stroke="#c99870" stroke-width="2"/>
<path d="M478 160 Q478 132 504 134 Q530 134 530 160 Q518 146 504 148 Q490 148 478 160Z" fill="#2b1d14"/>
<g data-eyes-open><circle cx="496" cy="164" r="3" fill="#2b2745"/><circle cx="514" cy="164" r="3" fill="#2b2745"/></g>
<path data-eyes-happy d="M492 165 Q496 160 500 165 M510 165 Q514 160 518 165" stroke="#2b2745" stroke-width="2.4" fill="none" stroke-linecap="round" opacity="0"/>
<path d="M497 175 Q505 181 513 175" stroke="#2b2745" stroke-width="2.4" fill="none" stroke-linecap="round"/>
<g data-umbrella transform="translate(540 120)">
<g data-canopy>
<path d="M0 -78 V-90" stroke="#2b2745" stroke-width="4" stroke-linecap="round"/>
<path d="M-100 0 Q-100 -72 0 -80 Q100 -72 100 0 Q87 -12 75 0 Q62 -12 50 0 Q37 -12 25 0 Q12 -12 0 0 Q-12 -12 -25 0 Q-37 -12 -50 0 Q-62 -12 -75 0 Q-87 -12 -100 0Z" fill="#e0443a" stroke="#a8302a" stroke-width="3" stroke-linejoin="round"/>
<path d="M-50 0 Q-50 -60 0 -80 Q-10 -40 -25 0Z M50 0 Q50 -60 0 -80 Q10 -40 25 0Z" fill="#fff" opacity=".85"/>
</g>
<path d="M0 -80 V66 Q0 80 -12 80 Q-22 80 -22 70" stroke="#2b2745" stroke-width="4" fill="none" stroke-linecap="round"/>
</g>
<path d="M528 198 L540 160" stroke="#f6c343" stroke-width="12" stroke-linecap="round"/><circle cx="540" cy="156" r="6.5" fill="#f3c9a2"/>
</g>
<g data-cloud opacity="0" fill="#9aa7bd"><ellipse cx="540" cy="-30" rx="190" ry="36"/><ellipse cx="450" cy="-14" rx="90" ry="26"/><ellipse cx="630" cy="-12" rx="100" ry="24"/></g>
<g data-splashes></g>
<text data-yay x="250" y="110" text-anchor="middle" font-size="32" font-weight="800" fill="#3d6fb5" stroke="#fff" stroke-width="5" paint-order="stroke" opacity="0" font-family="${FONT}">Splish splash!</text>`;

/** Where the canopy is centred, and how wide it is open. */
const UMBRELLA = { x: 540, y: 120 };
const HALF = 100;
const TOP = 80;
const ACTION_MS = 2600;
const FINALE_MS = 5600;

export const umbrellaScene: SceneFactory = (root, ctx) => {
  root.innerHTML = MARKUP;
  const canopy = q(root, '[data-canopy]');
  const cloud = q(root, '[data-cloud]');
  const grey = q(root, '[data-grey]');
  const dropsG = q(root, '[data-drops]');
  const splashesG = q(root, '[data-splashes]');
  const rainbow = q(root, '[data-rainbow]');
  const kid = q(root, '[data-kid]');
  const sun = q(root, '[data-sun]');
  const yay = q(root, '[data-yay]');
  const eyesOpen = q(root, '[data-eyes-open]');
  const eyesHappy = q(root, '[data-eyes-happy]');
  rainbow.innerHTML = RAINBOW.map((c, i) => `<path d="M${90 + i * 13} 282 A${430 - i * 13} ${330 - i * 13} 0 0 1 ${950 - i * 13} 282" stroke="${c}" pathLength="1" stroke-dasharray="1 1"/>`).join('');
  const bands = [...rainbow.children] as SVGElement[];
  let rain: { n: SVGElement; x: number; y: number }[] = [];
  let splashes: Particle[] = [];
  let lastDrop = 0;

  const splash = (x: number, y: number, n: number) => {
    for (let i = 0; i < n; i++) {
      const c = el('circle', { r: 3, fill: '#4a96cc' }, splashesG);
      splashes.push({ n: c, x, y, vx: (Math.random() - 0.5) * 160, vy: -80 - Math.random() * 80, g: 600, life: 0.4, age: 0 });
    }
  };

  return queuedScene(
    ctx,
    ACTION_MS,
    FINALE_MS,
    (p, now, dt) => {
      let open = 0;
      let wet = 0;
      let jump = 0;
      let happy = false;
      if (p) {
        const t = p.t;
        const dry = p.final ? 2000 : 1900;
        wet = span(t, 0, 300) * (1 - span(t, dry, dry + 400));
        open = easeOut(span(t, 300, 520)) * (1 - span(t, p.final ? FINALE_MS - 500 : 2200, p.final ? FINALE_MS - 200 : 2500));
        if (t >= 150 && p.once('rain')) ctx.sound('rain');
        if (t >= 300 && p.once('pop')) ctx.sound('pop');
        if (t > 250 && t < dry && now - lastDrop > 14) {
          lastDrop = now;
          const x = 340 + Math.random() * 400;
          rain.push({ n: el('path', { d: 'M0 0 L-2 16', stroke: '#4a96cc', 'stroke-width': 4, 'stroke-linecap': 'round' }, dropsG), x, y: 30 });
        }
        happy = open > 0.5;
        if (p.final) {
          const arc = easeOut(span(t, 2300, 3300));
          rainbow.setAttribute('opacity', arc > 0 ? '1' : '0');
          for (const b of bands) b.setAttribute('stroke-dashoffset', (1 - arc).toFixed(3));
          // Two jumps in the puddle.
          jump = Math.max(bump(t, 3300, 3750), bump(t, 3900, 4350));
          for (const at of [3750, 4350]) {
            if (t >= at && p.once(`splash${at}`)) {
              ctx.sound('splash');
              splash(470, 290, 10);
              splash(550, 290, 10);
            }
          }
          if (t >= 2600 && p.once('tada')) ctx.sound('tada');
          yay.setAttribute('opacity', t >= 3300 && t < FINALE_MS - 300 ? '1' : '0');
          happy = true;
        }
      } else {
        rainbow.setAttribute('opacity', '0');
        yay.setAttribute('opacity', '0');
      }
      // Rain falls straight on; drops that meet the open umbrella burst on it.
      rain = rain.filter((d) => {
        d.y += 520 * dt;
        const dx = (d.x - UMBRELLA.x) / (HALF * Math.max(open, 0.08));
        const surface = Math.abs(dx) < 1 ? UMBRELLA.y - TOP * Math.sqrt(1 - dx * dx) * (0.3 + 0.7 * open) : Infinity;
        if (d.y >= surface || d.y >= 286) {
          splash(d.x, Math.min(d.y, 286), 2);
          d.n.remove();
          return false;
        }
        d.n.setAttribute('transform', `translate(${d.x.toFixed(1)} ${d.y.toFixed(1)})`);
        return true;
      });
      splashes = stepParticles(splashes, dt);
      // Closed, the canopy folds into a thin point.
      canopy.setAttribute('transform', `scale(${(0.1 + 0.9 * open).toFixed(3)} ${(1.05 - 0.05 * open).toFixed(3)})`);
      cloud.setAttribute('opacity', wet.toFixed(2));
      cloud.setAttribute('transform', `translate(${((1 - wet) * -120).toFixed(1)} ${(wet * 36).toFixed(1)})`);
      grey.setAttribute('opacity', (0.45 * wet).toFixed(2));
      sun.setAttribute('opacity', (1 - wet).toFixed(2));
      kid.setAttribute('transform', `translate(0 ${(-40 * jump).toFixed(1)})`);
      eyesOpen.setAttribute('opacity', happy ? '0' : '1');
      eyesHappy.setAttribute('opacity', happy ? '1' : '0');
    },
    () => {
      for (const d of [...rain, ...splashes]) d.n.remove();
      rain = [];
      splashes = [];
    },
  );
};
