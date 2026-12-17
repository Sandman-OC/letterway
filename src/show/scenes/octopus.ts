// o is for octopus: the octopus waves all eight arms, one after another,
// with a stream of bubbles. The finale: it squirts a cloud of ink and peeks
// out in front of it, waving.
import { bump, queuedScene, span } from './actions.ts';
import { el, FONT, q, stepParticles, type Particle, type SceneFactory } from './scene.ts';

const MARKUP = `
<defs><linearGradient id="lsSea" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="330"><stop offset="0" stop-color="#6fc6e8"/><stop offset="1" stop-color="#2f86b8"/></linearGradient></defs>
<rect x="-1500" y="-1000" width="4000" height="1000" fill="#6fc6e8"/>
<rect x="-1500" y="0" width="4000" height="330" fill="url(#lsSea)"/>
<rect x="-1500" y="330" width="4000" height="1000" fill="#2f86b8"/>
<g fill="#fff" opacity=".18"><path d="M120 0 L200 0 L330 330 L230 330Z"/><path d="M620 0 L680 0 L780 330 L700 330Z"/></g>
<path d="M-1500 300 Q-200 280 0 296 Q250 276 500 292 T1000 290 Q1500 280 2500 300 V1300 H-1500Z" fill="#f2d79b"/>
<g stroke="#3f9e5a" stroke-width="10" fill="none" stroke-linecap="round"><path data-weed d="M90 300 Q70 250 92 210 Q112 170 90 130"/><path data-weed d="M126 300 Q140 260 122 226 Q104 190 124 160"/><path data-weed d="M890 300 Q870 256 894 220 Q916 186 896 150"/></g>
<g fill="#9aa7bd"><ellipse cx="200" cy="296" rx="44" ry="20"/><ellipse cx="820" cy="298" rx="36" ry="16"/></g>
<path d="M940 270 l8 -16 8 16 18 2 -13 12 4 18 -17 -9 -17 9 4 -18 -13 -12Z" fill="#f08a24"/>
<g data-fx></g>
<g data-ink></g>
<g data-octo>
<g data-arms></g>
<ellipse cx="0" cy="-36" rx="70" ry="74" fill="#c2508e" stroke="#8e2f66" stroke-width="5"/>
<ellipse cx="-24" cy="-74" rx="16" ry="10" fill="#fff" opacity=".35"/>
<g fill="#e07bb0"><circle cx="30" cy="-70" r="7"/><circle cx="44" cy="-46" r="5"/><circle cx="-44" cy="-30" r="6"/></g>
<g data-eyes><ellipse cx="-24" cy="-14" rx="14" ry="16" fill="#fff"/><ellipse cx="24" cy="-14" rx="14" ry="16" fill="#fff"/>
<circle data-pupil cx="-22" cy="-11" r="7" fill="#2b2745"/><circle data-pupil cx="26" cy="-11" r="7" fill="#2b2745"/></g>
<path data-smile d="M-14 14 Q0 26 14 14" stroke="#2b2745" stroke-width="4" fill="none" stroke-linecap="round"/>
<circle cx="-42" cy="8" r="7" fill="#f29abf"/><circle cx="42" cy="8" r="7" fill="#f29abf"/>
</g>
<text data-squirt x="500" y="56" text-anchor="middle" font-size="32" font-weight="800" fill="#5b2a7a" stroke="#fff" stroke-width="5" paint-order="stroke" opacity="0" font-family="${FONT}">Squirt!</text>`;

const AT = { x: 500, y: 190 };
const ACTION_MS = 2000;
const FINALE_MS = 5200;
/** The ink squirts out this long into the finale. */
const INK_MS = 1900;

/** One arm's outline: a chain of short segments from the body, curling at the tip. */
function armPath(i: number, lift: number, now: number): string {
  const side = i < 4 ? -1 : 1;
  const base = (i - 3.5) * 17;
  let x = base;
  let y = 14;
  // Arms fan out from straight down; a lifted arm swings up and out.
  let angle = ((i - 3.5) * 22 + side * lift * 95) * (Math.PI / 180);
  let d = `M${x.toFixed(1)} ${y.toFixed(1)}`;
  for (let j = 0; j < 9; j++) {
    const wiggle = Math.sin(now / 380 + i * 0.9 + j * 0.6) * (0.08 + 0.1 * lift);
    angle += wiggle - side * 0.12 * (j > 5 ? 1 : 0.15);
    x += Math.sin(angle) * 13;
    y += Math.cos(angle) * 13;
    d += ` L${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return d;
}

export const octopusScene: SceneFactory = (root, ctx) => {
  root.innerHTML = MARKUP;
  const octo = q(root, '[data-octo]');
  const arms = q(root, '[data-arms]');
  const fx = q(root, '[data-fx]');
  const ink = q(root, '[data-ink]');
  const squirt = q(root, '[data-squirt]');
  const pupils = [...root.querySelectorAll<SVGElement>('[data-pupil]')];
  const weeds = [...root.querySelectorAll<SVGElement>('[data-weed]')];
  let bubbles: Particle[] = [];
  let clouds: Particle[] = [];
  let lastBubble = 0;

  const bubble = (x: number, y: number) => {
    const n = el('circle', { r: 4 + Math.random() * 6, fill: '#fff', 'fill-opacity': 0.25, stroke: '#fff', 'stroke-width': 2 }, fx);
    bubbles.push({ n, x, y, vx: (Math.random() - 0.5) * 20, vy: -90 - Math.random() * 50, g: 0, life: 2.2, age: 0 });
  };

  return queuedScene(
    ctx,
    ACTION_MS,
    FINALE_MS,
    (p, now, dt) => {
      const lifts = new Array<number>(8).fill(0);
      let bob = Math.sin(now / 600) * 6;
      let look = 0;
      if (p) {
        const t = p.t;
        // The arms wave in turn round the octopus, left to right and back.
        const wave = p.final ? Math.min(t, ACTION_MS) : t;
        for (let i = 0; i < 8; i++) lifts[i] = bump(wave, 100 + i * 140, 800 + i * 140);
        if (t > 300 && t < 1600 && now - lastBubble > 120) {
          lastBubble = now;
          bubble(AT.x + (Math.random() - 0.5) * 80, AT.y - 100 + bob);
        }
        if (p.once('bloop')) ctx.sound('bloop');
        if (t >= 800 && p.once('bloop2')) ctx.sound('bloop');
        look = Math.sin((t / ACTION_MS) * Math.PI * 2) * 4;
        if (p.final) {
          if (t >= INK_MS && p.once('ink')) {
            ctx.sound('ink');
            for (let i = 0; i < 16; i++) {
              const a = (i / 16) * Math.PI * 2;
              const n = el('circle', { r: 30 + Math.random() * 26, fill: i % 2 ? '#3a1f4a' : '#4b2a63' }, ink);
              clouds.push({ n, x: AT.x + Math.cos(a) * 30, y: AT.y + Math.sin(a) * 30, vx: Math.cos(a) * (90 + Math.random() * 90), vy: Math.sin(a) * (60 + Math.random() * 50) - 10, g: 0, life: 3.1, age: 0 });
            }
          }
          if (t >= INK_MS + 1300 && p.once('tada')) ctx.sound('tada');
          squirt.setAttribute('opacity', t >= INK_MS && t < INK_MS + 1600 ? '1' : '0');
          // In front of the cloud, waving all eight arms at once.
          if (t >= INK_MS + 900) {
            const k = span(t, INK_MS + 900, INK_MS + 1500);
            for (let i = 0; i < 8; i++) lifts[i] = k * (0.55 + 0.35 * Math.sin(now / 160 + i));
            bob = Math.sin(now / 200) * 8;
          }
        }
      } else squirt.setAttribute('opacity', '0');
      octo.setAttribute('transform', `translate(${AT.x} ${(AT.y + bob).toFixed(1)})`);
      for (const pu of pupils) pu.setAttribute('transform', `translate(${look.toFixed(1)} 0)`);
      let d = '';
      for (let i = 0; i < 8; i++) d += armPath(i, lifts[i]!, now);
      arms.innerHTML = `<path d="${d}" stroke="#8e2f66" stroke-width="24" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" stroke="#c2508e" stroke-width="17" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
      weeds.forEach((w, i) => w.setAttribute('transform', `rotate(${(Math.sin(now / 700 + i) * 4).toFixed(1)} ${i < 2 ? 100 + i * 30 : 890} 300)`));
      bubbles = stepParticles(bubbles, dt);
      // Ink spreads, slows and fades as it thins.
      for (const c of clouds) {
        c.vx *= 1 - Math.min(1, dt * 1.6);
        c.vy *= 1 - Math.min(1, dt * 1.6);
        c.n.setAttribute('r', String(Number(c.n.getAttribute('r')) + dt * 22));
      }
      clouds = stepParticles(clouds, dt);
    },
    () => {
      for (const b of [...bubbles, ...clouds]) b.n.remove();
      bubbles = [];
      clouds = [];
    },
  );
};
