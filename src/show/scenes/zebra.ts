// z is for zebra: the zebra kicks up its heels in a cloud of dust, and a
// meerkat pops out of its burrow to hold up a score of 10. The finale: the
// zebra hops about and its stripes wiggle.
import { bump, queuedScene, span } from './actions.ts';
import { easeOut, el, FONT, q, stepParticles, type Particle, type SceneFactory } from './scene.ts';

const STRIPES = [
  'M-70 -150 Q-60 -120 -72 -92',
  'M-44 -152 Q-34 -118 -48 -72',
  'M-18 -154 Q-8 -116 -22 -68',
  'M8 -154 Q18 -116 4 -66',
  'M34 -152 Q44 -118 30 -70',
  'M60 -146 Q70 -118 58 -80',
  'M84 -136 Q92 -118 84 -96',
  'M-96 -196 Q-84 -186 -78 -168',
  'M-100 -172 Q-88 -162 -82 -146',
  'M-104 -148 Q-90 -138 -84 -122',
];

const MARKUP = `
<defs><clipPath id="lsZebraBody"><ellipse cx="0" cy="-110" rx="95" ry="46"/><path d="M-60 -130 L-112 -206 L-84 -214 L-40 -140Z"/></clipPath></defs>
<rect x="-1500" y="-1000" width="4000" height="1300" fill="#fde7b0"/>
<circle cx="140" cy="70" r="44" fill="#ffb347"/>
<path d="M-1500 290 Q-200 270 0 282 Q400 262 760 284 T1000 280 Q1600 270 2500 290 V1300 H-1500Z" fill="#e2c072"/>
<g><path d="M140 284 Q150 200 120 150" stroke="#8a5a2e" stroke-width="12" fill="none"/><path d="M60 156 Q130 110 200 156 Q130 140 60 156Z" fill="#6aa84f"/></g>
<g data-dust></g>
<g data-zebra transform="translate(480 288)">
<g data-back>
<path d="M50 -96 L44 -4 M76 -96 L76 -4" stroke="#fff" stroke-width="16" stroke-linecap="round"/>
<path d="M50 -96 L44 -4 M76 -96 L76 -4" stroke="#2b2745" stroke-width="16" stroke-dasharray="6 10" stroke-linecap="butt"/>
<path d="M36 -4 h16 v6 h-16Z M68 -4 h16 v6 h-16Z" fill="#2b2745"/>
</g>
<path d="M-62 -96 L-62 -4 M-36 -96 L-36 -4" stroke="#fff" stroke-width="16" stroke-linecap="round"/>
<path d="M-62 -96 L-62 -4 M-36 -96 L-36 -4" stroke="#2b2745" stroke-width="16" stroke-dasharray="6 10"/>
<path d="M-70 -4 h16 v6 h-16Z M-44 -4 h16 v6 h-16Z" fill="#2b2745"/>
<path data-tail d="M92 -124 Q112 -110 110 -76" stroke="#2b2745" stroke-width="5" fill="none"/>
<ellipse cx="0" cy="-110" rx="95" ry="46" fill="#fff" stroke="#2b2745" stroke-width="3"/>
<path d="M-60 -130 L-112 -206 L-84 -214 L-40 -140Z" fill="#fff"/>
<g clip-path="url(#lsZebraBody)"><g data-stripes stroke="#2b2745" stroke-width="11" fill="none" stroke-linecap="round"></g></g>
<path d="M-112 -206 L-60 -130 M-84 -214 L-40 -140" stroke="#2b2745" stroke-width="3"/>
<path d="M-84 -214 l8 -10 6 12 8 -10 6 12 8 -10 4 14 8 -8 2 14 8 -6 -2 14" stroke="#2b2745" stroke-width="7" fill="none" stroke-linejoin="round"/>
<g data-head transform="translate(-112 -200)">
<path d="M10 -14 L14 -40 L24 -16Z M-4 -14 L-4 -40 L10 -18Z" fill="#fff" stroke="#2b2745" stroke-width="3" stroke-linejoin="round"/>
<ellipse cx="-20" cy="10" rx="44" ry="24" transform="rotate(28 -20 10)" fill="#fff" stroke="#2b2745" stroke-width="3"/>
<ellipse cx="-48" cy="26" rx="18" ry="15" fill="#2b2745"/>
<circle cx="-52" cy="22" r="2.5" fill="#fff"/>
<path d="M-12 -6 Q-2 4 -10 16 M6 0 Q12 10 4 22" stroke="#2b2745" stroke-width="6" fill="none" stroke-linecap="round"/>
<circle cx="-14" cy="4" r="5" fill="#2b2745"/><circle cx="-15" cy="2" r="1.6" fill="#fff"/>
<path data-zsmile d="M-56 36 Q-44 44 -32 38" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round"/>
</g>
</g>
<g data-meerkat>
<ellipse cx="0" cy="-36" rx="16" ry="34" fill="#c9a06b" stroke="#8a6a3c" stroke-width="2"/>
<ellipse cx="0" cy="-30" rx="9" ry="22" fill="#e8d0a8"/>
<circle cx="0" cy="-80" r="15" fill="#c9a06b" stroke="#8a6a3c" stroke-width="2"/>
<ellipse cx="-6" cy="-82" rx="4" ry="5" fill="#5b3a1f"/><ellipse cx="6" cy="-82" rx="4" ry="5" fill="#5b3a1f"/>
<circle cx="-6" cy="-82" r="2" fill="#fff"/><circle cx="6" cy="-82" r="2" fill="#fff"/>
<path d="M-3 -72 h6 l-3 4Z" fill="#2b2745"/>
<g data-card><path d="M14 -60 V-88" stroke="#8a5a2e" stroke-width="4"/><rect x="-2" y="-128" width="46" height="40" rx="4" fill="#fff" stroke="#2b2745" stroke-width="3"/>
<text x="21" y="-97" text-anchor="middle" font-size="26" font-weight="800" fill="#e0443a" font-family="${FONT}">10</text></g>
</g>
<g><ellipse cx="830" cy="290" rx="50" ry="14" fill="#c9a26b"/><ellipse cx="830" cy="290" rx="24" ry="8" fill="#5b3a1f"/></g>
<rect x="770" y="294" width="120" height="1000" fill="#e2c072"/>
<text data-wiggle x="480" y="40" text-anchor="middle" font-size="32" font-weight="800" fill="#2b2745" stroke="#fff" stroke-width="5" paint-order="stroke" opacity="0" font-family="${FONT}">Wiggle wiggle!</text>`;

const AT = { x: 480, y: 288 };
const BURROW = { x: 830, y: 292 };
const ACTION_MS = 2000;
const FINALE_MS = 5000;

export const zebraScene: SceneFactory = (root, ctx) => {
  root.innerHTML = MARKUP;
  const zebra = q(root, '[data-zebra]');
  const back = q(root, '[data-back]');
  const tail = q(root, '[data-tail]');
  const head = q(root, '[data-head]');
  const stripesG = q(root, '[data-stripes]');
  const meerkat = q(root, '[data-meerkat]');
  const card = q(root, '[data-card]');
  const dustG = q(root, '[data-dust]');
  const wiggleText = q(root, '[data-wiggle]');
  stripesG.innerHTML = STRIPES.map((d) => `<path d="${d}"/>`).join('');
  const stripes = [...stripesG.children] as SVGElement[];
  let dust: Particle[] = [];

  const puff = () => {
    for (let i = 0; i < 7; i++) {
      const n = el('circle', { r: 8 + Math.random() * 8, fill: '#d9b26a' }, dustG);
      dust.push({ n, x: AT.x + 60 + Math.random() * 40, y: AT.y - 6, vx: 30 + Math.random() * 120, vy: -30 - Math.random() * 50, g: 40, life: 0.9, age: 0 });
    }
  };

  return queuedScene(
    ctx,
    ACTION_MS,
    FINALE_MS,
    (p, now, dt) => {
      let tilt = 0;
      let kick = 0;
      let hop = 0;
      let wiggle = 0;
      let up = 0;
      let cardUp = 0;
      if (p) {
        const t = p.t;
        // Head down, back legs up and out behind, and down again.
        const k = bump(t, 150, 850);
        tilt = -14 * k;
        kick = -60 * k;
        if (t >= 200 && p.once('kick')) ctx.sound('clop');
        if (t >= 850 && p.once('land')) {
          ctx.sound('clop');
          puff();
        }
        up = easeOut(span(t, 800, 1100)) * (1 - span(t, p.final ? FINALE_MS - 400 : 1750, p.final ? FINALE_MS - 100 : 1980));
        cardUp = easeOut(span(t, 1050, 1250));
        if (p.final) {
          wiggle = span(t, 1100, 1400) * (1 - span(t, 4300, 4700));
          hop = Math.abs(Math.sin(((t - 1100) / 380) * Math.PI)) * 14 * wiggle;
          if (t >= 1200 && p.once('tada')) ctx.sound('tada');
          for (const at of [1500, 2260, 3020, 3780]) if (t >= at && p.once(`hop${at}`)) ctx.sound('clop');
        }
        wiggleText.setAttribute('opacity', wiggle > 0.5 ? '1' : '0');
      } else wiggleText.setAttribute('opacity', '0');
      zebra.setAttribute('transform', `translate(${AT.x} ${(AT.y - hop).toFixed(1)}) rotate(${tilt.toFixed(1)} -50 0)`);
      back.setAttribute('transform', `rotate(${kick.toFixed(1)} 62 -96)`);
      tail.setAttribute('transform', `rotate(${(kick * 0.6 + Math.sin(now / 250) * 8).toFixed(1)} 92 -124)`);
      head.setAttribute('transform', `translate(-112 -200) rotate(${(-tilt * 0.6 + wiggle * Math.sin(now / 120) * 6).toFixed(1)})`);
      // Each stripe slides to and fro inside the body, out of step with the next.
      stripes.forEach((s, i) => s.setAttribute('transform', wiggle ? `translate(${(Math.sin(now / 90 + i * 0.9) * 9 * wiggle).toFixed(1)} ${(Math.cos(now / 110 + i) * 4 * wiggle).toFixed(1)})` : ''));
      meerkat.setAttribute('transform', `translate(${BURROW.x} ${(BURROW.y + 190 * (1 - up)).toFixed(1)}) scale(1.4)`);
      card.setAttribute('transform', `translate(0 ${(30 * (1 - cardUp)).toFixed(1)})`);
      card.setAttribute('opacity', cardUp > 0 ? '1' : '0');
      dust = stepParticles(dust, dt);
    },
    () => {
      for (const d of dust) d.n.remove();
      dust = [];
    },
  );
};
