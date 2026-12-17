// v is for volcano: the sleepy volcano wakes, rumbles and shakes, and puffs
// out a cloud of smoke rings. The finale: it erupts in a fountain of confetti.
import { bump, queuedScene, RAINBOW, span } from './actions.ts';
import { el, FONT, q, stepParticles, type Particle, type SceneFactory } from './scene.ts';

const MARKUP = `
<rect x="-1500" y="-1000" width="4000" height="1300" fill="#ffe1c4"/>
<g fill="#fff" opacity=".8"><ellipse cx="150" cy="60" rx="50" ry="16"/><ellipse cx="860" cy="90" rx="44" ry="14"/></g>
<g data-smoke></g>
<g data-volcano>
<path d="M260 292 L440 92 Q500 78 560 92 L740 292Z" fill="#9a6a3c" stroke="#6b4426" stroke-width="5" stroke-linejoin="round"/>
<path d="M440 92 Q500 112 560 92 Q500 78 440 92Z" fill="#e0643a"/>
<path data-glow d="M444 96 Q470 140 462 160 Q480 150 486 120 Q496 150 512 160 Q506 130 528 118 Q530 146 548 140 Q544 116 556 96 Q500 108 444 96Z" fill="#f6a04d"/>
<path d="M300 250 Q360 240 380 262 M620 240 Q660 236 690 260" stroke="#6b4426" stroke-width="4" fill="none" stroke-linecap="round"/>
<g data-sleepy><path d="M452 186 Q466 196 480 186 M520 186 Q534 196 548 186" stroke="#2b2745" stroke-width="4" fill="none" stroke-linecap="round"/></g>
<g data-awake opacity="0"><circle cx="466" cy="184" r="14" fill="#fff"/><circle cx="534" cy="184" r="14" fill="#fff"/><circle cx="468" cy="186" r="7" fill="#2b2745"/><circle cx="532" cy="186" r="7" fill="#2b2745"/></g>
<circle cx="444" cy="216" r="10" fill="#f29a9a" opacity=".6"/><circle cx="556" cy="216" r="10" fill="#f29a9a" opacity=".6"/>
<path data-smile d="M482 220 Q500 232 518 220" stroke="#2b2745" stroke-width="4" fill="none" stroke-linecap="round"/>
<ellipse data-oh cx="500" cy="226" rx="11" ry="14" fill="#5b2a2a" opacity="0"/>
<path data-grin d="M474 214 Q500 252 526 214Z" fill="#5b2a2a" opacity="0"/>
</g>
<rect x="-1500" y="288" width="4000" height="1000" fill="#c9a26b"/>
<g><path d="M842 290 Q846 220 870 170" stroke="#8a5a2e" stroke-width="10" fill="none"/><g fill="#4e9e48"><path d="M870 170 Q830 150 800 170 Q836 162 870 176Z"/><path d="M870 170 Q900 140 936 150 Q900 156 872 178Z"/><path d="M870 170 Q860 130 880 110 Q874 140 876 172Z"/><path d="M870 170 Q920 172 940 200 Q910 180 868 176Z"/></g></g>
<g data-confetti></g>
<text data-rumble x="500" y="40" text-anchor="middle" font-size="30" font-weight="800" fill="#c2502a" stroke="#fff" stroke-width="5" paint-order="stroke" opacity="0" font-family="${FONT}">Rumble rumble...</text>
<text data-boom x="230" y="110" text-anchor="middle" font-size="40" font-weight="800" fill="#e0443a" stroke="#fff" stroke-width="6" paint-order="stroke" opacity="0" font-family="${FONT}">BOOM!</text>`;

const CRATER = { x: 500, y: 88 };
const ACTION_MS = 2300;
const FINALE_MS = 5400;
/** The finale's confetti pours out between these times. */
const ERUPT = [1100, 3300];

export const volcanoScene: SceneFactory = (root, ctx) => {
  root.innerHTML = MARKUP;
  const volcano = q(root, '[data-volcano]');
  const smokeG = q(root, '[data-smoke]');
  const confettiG = q(root, '[data-confetti]');
  const sleepy = q(root, '[data-sleepy]');
  const awake = q(root, '[data-awake]');
  const smile = q(root, '[data-smile]');
  const oh = q(root, '[data-oh]');
  const grin = q(root, '[data-grin]');
  const glow = q(root, '[data-glow]');
  const rumbleText = q(root, '[data-rumble]');
  const boom = q(root, '[data-boom]');
  let smoke: (Particle & { r: number })[] = [];
  let confetti: Particle[] = [];
  let lastBit = 0;

  const puff = (i: number) => {
    const r = 22 + i * 6;
    const n = el('circle', { r, fill: '#c9cde0', stroke: '#9aa7bd', 'stroke-width': 3 }, smokeG);
    smoke.push({ n, r, x: CRATER.x + (i - 1) * 18, y: CRATER.y - 10, vx: (i - 1) * 24, vy: -40 - i * 6, g: 0, life: 2.2, age: 0 });
  };

  return queuedScene(
    ctx,
    ACTION_MS,
    FINALE_MS,
    (p, now, dt) => {
      let shake = 0;
      let face: 'sleepy' | 'oh' | 'grin' = 'sleepy';
      let heat = 0;
      if (p) {
        const t = p.t;
        const rumbleEnd = p.final ? ERUPT[0]! : 800;
        shake = t < rumbleEnd ? (p.final ? 7 : 4) * Math.min(1, t / 200) : 0;
        face = t < rumbleEnd ? 'oh' : 'grin';
        heat = bump(t, 0, p.final ? ERUPT[1]! : 1600);
        if (p.once('rumble')) ctx.sound('rumble');
        rumbleText.setAttribute('opacity', t < rumbleEnd ? '1' : '0');
        if (!p.final) {
          for (let i = 0; i < 3; i++) {
            if (t >= 800 + i * 220 && p.once(`puff${i}`)) {
              puff(i);
              ctx.sound('pop');
            }
          }
          if (t > 1900) face = 'sleepy';
        } else {
          if (t >= ERUPT[0]! && p.once('blast')) ctx.sound('blast');
          if (t >= ERUPT[0]! + 500 && p.once('tada')) ctx.sound('tada');
          if (t >= ERUPT[0]! && t < ERUPT[1]! && now - lastBit > 12) {
            lastBit = now;
            for (let i = 0; i < 2; i++) {
              const n = el('rect', { x: -7, y: -4, width: 14, height: 8, rx: 1.5, fill: RAINBOW[Math.floor(Math.random() * RAINBOW.length)]! }, confettiG);
              confetti.push({ n, x: CRATER.x + (Math.random() - 0.5) * 70, y: CRATER.y, vx: (Math.random() - 0.5) * 640, vy: -210 - Math.random() * 130, g: 300, life: 2.4, age: 0, spin: (Math.random() - 0.5) * 900 });
            }
          }
          boom.setAttribute('opacity', t >= ERUPT[0]! && t < ERUPT[0]! + 1400 ? '1' : '0');
        }
      } else {
        rumbleText.setAttribute('opacity', '0');
        boom.setAttribute('opacity', '0');
      }
      const dx = shake ? Math.sin(now / 18) * shake : 0;
      volcano.setAttribute('transform', `translate(${dx.toFixed(1)} 0)`);
      sleepy.setAttribute('opacity', face === 'sleepy' ? '1' : '0');
      awake.setAttribute('opacity', face === 'sleepy' ? '0' : '1');
      smile.setAttribute('opacity', face === 'sleepy' ? '1' : '0');
      oh.setAttribute('opacity', face === 'oh' ? '1' : '0');
      grin.setAttribute('opacity', face === 'grin' ? '1' : '0');
      glow.setAttribute('fill', heat > 0.3 ? '#ffd45c' : '#f6a04d');
      for (const s of smoke) {
        s.r += dt * 18;
        s.n.setAttribute('r', s.r.toFixed(1));
      }
      smoke = stepParticles(smoke, dt) as typeof smoke;
      confetti = stepParticles(confetti, dt);
    },
    () => {
      for (const c of [...smoke, ...confetti]) c.n.remove();
      smoke = [];
      confetti = [];
    },
  );
};
