// w is for whale: the whale spouts water from its blowhole, and the seagull
// standing on its head is lifted up on the spout and flutters back down. The
// finale: a great long spout with a rainbow in the spray.
import { bump, queuedScene, RAINBOW, span } from './actions.ts';
import { easeOut, el, FONT, q, stepParticles, type Particle, type SceneFactory } from './scene.ts';

const MARKUP = `
<rect x="-1500" y="-1000" width="4000" height="1300" fill="#cdeefc"/>
<circle cx="120" cy="70" r="34" fill="#ffd45c"/>
<g fill="#fff"><ellipse cx="760" cy="60" rx="56" ry="17"/><ellipse cx="796" cy="48" rx="34" ry="17"/></g>
<g data-rainbow opacity="0" fill="none" stroke-width="9"></g>
<g data-spout></g>
<g data-whale>
<path data-tail d="M640 218 Q690 200 716 150 Q706 196 744 176 Q730 222 676 240Z" fill="#3d6fb5" stroke="#2a4f88" stroke-width="4" stroke-linejoin="round"/>
<path d="M290 236 Q286 150 400 140 Q560 128 650 210 Q670 236 640 256 L300 270Z" fill="#4a7fc4" stroke="#2a4f88" stroke-width="4" stroke-linejoin="round"/>
<path d="M300 238 Q420 268 640 246 L640 262 L300 270Z" fill="#cfe3f7"/>
<path d="M330 232 Q350 246 380 240 M350 248 Q370 256 400 250" stroke="#8fb5e0" stroke-width="3" fill="none"/>
<ellipse cx="430" cy="146" rx="9" ry="4" fill="#2a4f88"/>
<circle cx="346" cy="196" r="9" fill="#fff"/><circle cx="344" cy="198" r="5" fill="#2b2745"/>
<path d="M304 222 Q330 236 360 228" stroke="#2a4f88" stroke-width="4" fill="none" stroke-linecap="round"/>
<circle cx="372" cy="216" r="8" fill="#f29abf" opacity=".6"/>
</g>
<g data-gull>
<path d="M-6 -2 L-6 14 M6 -2 L6 14" stroke="#f08a24" stroke-width="3" stroke-linecap="round"/>
<ellipse cx="0" cy="-12" rx="22" ry="14" fill="#fff" stroke="#c3ccd8" stroke-width="2"/>
<path d="M14 -12 L30 -18 L28 -6Z" fill="#fff" stroke="#c3ccd8" stroke-width="2" stroke-linejoin="round"/>
<circle cx="-16" cy="-26" r="11" fill="#fff" stroke="#c3ccd8" stroke-width="2"/>
<circle cx="-19" cy="-28" r="2.4" fill="#2b2745"/>
<path d="M-26 -26 L-38 -23 L-26 -20Z" fill="#f6c343"/>
<g data-gullwing><path d="M-4 -14 Q8 -42 30 -40 Q16 -22 10 -10Z" fill="#9aa7bd"/></g>
</g>
<rect x="-1500" y="250" width="4000" height="1000" fill="#3d8fd0" opacity=".88"/>
<path data-waves d="M-1500 250 Q-1480 242 -1460 250" stroke="#bfe3f7" stroke-width="5" fill="none"/>
<g data-drops></g>
<text data-wow x="760" y="140" text-anchor="middle" font-size="32" font-weight="800" fill="#3d6fb5" stroke="#fff" stroke-width="5" paint-order="stroke" opacity="0" font-family="${FONT}">Whoosh!</text>`;

const BLOWHOLE = { x: 430, y: 144 };
/** Where the seagull stands on the whale's head. */
const PERCH = { x: 380, y: 144 };
const ACTION_MS = 2100;
const FINALE_MS = 5200;

export const whaleScene: SceneFactory = (root, ctx) => {
  root.innerHTML = MARKUP;
  const spout = q(root, '[data-spout]');
  const gull = q(root, '[data-gull]');
  const gullWing = q(root, '[data-gullwing]');
  const whale = q(root, '[data-whale]');
  const tail = q(root, '[data-tail]');
  const rainbow = q(root, '[data-rainbow]');
  const dropsG = q(root, '[data-drops]');
  const wow = q(root, '[data-wow]');
  let wavePath = 'M-1500 250';
  for (let x = -1500; x < 2500; x += 40) wavePath += ` Q${x + 20} 242 ${x + 40} 250`;
  q(root, '[data-waves]').setAttribute('d', wavePath);
  rainbow.innerHTML = RAINBOW.map((c, i) => `<path d="M${BLOWHOLE.x - 150 + i * 9} 150 A${150 - i * 9} ${130 - i * 9} 0 0 1 ${BLOWHOLE.x + 150 - i * 9} 150"  stroke="${c}"/>`).join('');
  let drops: Particle[] = [];
  let lastDrop = 0;

  return queuedScene(
    ctx,
    ACTION_MS,
    FINALE_MS,
    (p, now, dt) => {
      let height = 0;
      let lift = 0;
      let gx = PERCH.x;
      let flap = 0.4;
      let arc = 0;
      if (p) {
        const t = p.t;
        if (t >= 250 && p.once('spout')) ctx.sound('spout');
        if (!p.final) {
          height = 105 * bump(t, 250, 1400) ** 0.6;
          // Up with the spout, then fluttering back down.
          lift = t < 750 ? 90 * easeOut(span(t, 300, 750)) : 90 * (1 - easeOut(span(t, 900, 1800)));
          gx = PERCH.x + 30 * Math.sin(span(t, 300, 1800) * Math.PI);
        } else {
          height = 112 * easeOut(span(t, 250, 700)) * (1 - span(t, 4000, 4500));
          arc = span(t, 900, 1700) * (1 - span(t, 4100, 4600));
          if (t >= 1700 && p.once('spout2')) ctx.sound('spout');
          if (t >= 3000 && p.once('spout3')) ctx.sound('spout');
          if (t >= 1200 && p.once('tada')) ctx.sound('tada');
          // The seagull circles round the spray.
          const k = span(t, 300, 4600);
          lift = 80 * Math.sin(k * Math.PI) ** 0.5;
          gx = PERCH.x + 230 * Math.sin(k * Math.PI * 3) * Math.sin(k * Math.PI);
        }
        if (lift > 2) flap = Math.sin(now / 50);
        if (height > 30 && now - lastDrop > 30) {
          lastDrop = now;
          const n = el('circle', { r: 4 + Math.random() * 4, fill: Math.random() < 0.5 ? '#9fd3f2' : '#fff', stroke: '#5aa6d6', 'stroke-width': 1 }, dropsG);
          const side = Math.random() < 0.5 ? -1 : 1;
          drops.push({ n, x: BLOWHOLE.x, y: BLOWHOLE.y - height, vx: side * (40 + Math.random() * 90), vy: -40 - Math.random() * 60, g: 420, life: 1, age: 0 });
        }
        wow.setAttribute('opacity', p.final && t >= 700 && t < 3600 ? '1' : '0');
      } else wow.setAttribute('opacity', '0');
      if (height > 1) {
        const top = BLOWHOLE.y - height;
        const w = 10 + height * 0.08;
        spout.innerHTML = `<path d="M${BLOWHOLE.x - 8} ${BLOWHOLE.y} Q${BLOWHOLE.x - w} ${(BLOWHOLE.y + top) / 2} ${BLOWHOLE.x - w * 2.6} ${top + 10} Q${BLOWHOLE.x} ${top - 16} ${BLOWHOLE.x + w * 2.6} ${top + 10} Q${BLOWHOLE.x + w} ${(BLOWHOLE.y + top) / 2} ${BLOWHOLE.x + 8} ${BLOWHOLE.y}Z" fill="#bfe3f7" stroke="#5aa6d6" stroke-width="3" stroke-linejoin="round"/>`;
      } else if (spout.innerHTML) spout.innerHTML = '';
      rainbow.setAttribute('opacity', arc.toFixed(2));
      gull.setAttribute('transform', `translate(${gx.toFixed(1)} ${(PERCH.y - lift).toFixed(1)})`);
      gullWing.setAttribute('transform', `translate(8 -12) scale(1 ${flap.toFixed(2)}) translate(-8 12)`);
      whale.setAttribute('transform', `translate(0 ${(Math.sin(now / 700) * 3).toFixed(1)})`);
      tail.setAttribute('transform', `rotate(${(Math.sin(now / 400) * 6).toFixed(1)} 660 230)`);
      drops = stepParticles(drops, dt);
    },
    () => {
      for (const d of drops) d.n.remove();
      drops = [];
    },
  );
};
