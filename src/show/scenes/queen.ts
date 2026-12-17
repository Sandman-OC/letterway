// q is for queen: the queen waves, and her crown hops off her head, spins and
// lands back with a sparkle. The finale: night falls and fireworks burst over
// the castle.
import { bump, queuedScene, RAINBOW, span } from './actions.ts';
import { easeOut, el, q, starPath, stepParticles, type Particle, type SceneFactory } from './scene.ts';

const MARKUP = `
<rect x="-1500" y="-1000" width="4000" height="1300" fill="#bfe2fb"/>
<g fill="#fff"><ellipse cx="150" cy="60" rx="50" ry="16"/><ellipse cx="180" cy="48" rx="30" ry="16"/></g>
<rect data-night x="-1500" y="-1000" width="4000" height="1300" fill="#1d1f4a" opacity="0"/>
<g data-stars opacity="0" fill="#fff"><circle cx="90" cy="40" r="2"/><circle cx="260" cy="90" r="2.5"/><circle cx="520" cy="30" r="2"/><circle cx="960" cy="60" r="2.5"/><circle cx="440" cy="120" r="1.8"/></g>
<g data-bursts></g>
<rect x="-1500" y="288" width="4000" height="1000" fill="#7cc66a"/>
<path d="M-1500 288 H2500" stroke="#5fae4e" stroke-width="4"/>
<g stroke="#8a8fa8" stroke-width="3" stroke-linejoin="round">
<rect x="660" y="150" width="240" height="140" fill="#d5d8e6"/>
<path d="M660 150 v-16 h20 v16 h20 v-16 h20 v16 h20 v-16 h20 v16 h20 v-16 h20 v16 h20 v-16 h20 v16 h20 v-16 h20 v16" fill="#d5d8e6"/>
<rect x="612" y="100" width="64" height="190" fill="#c9cde0"/><rect x="884" y="100" width="64" height="190" fill="#c9cde0"/>
<rect x="748" y="70" width="64" height="120" fill="#c9cde0"/>
<path d="M604 100 L644 30 L684 100Z M876 100 L916 30 L956 100Z M740 70 L780 6 L820 70Z" fill="#7b4fb0"/>
<path d="M746 290 V236 Q780 200 814 236 V290Z" fill="#8a5a2e"/>
<rect x="634" y="140" width="20" height="30" rx="10" fill="#4b4f6e"/><rect x="906" y="140" width="20" height="30" rx="10" fill="#4b4f6e"/><rect x="770" y="110" width="20" height="30" rx="10" fill="#4b4f6e"/>
</g>
<g><path d="M644 30 V6 L668 14 L644 22" fill="#e0443a" stroke="#8a8fa8" stroke-width="2"/><path d="M916 30 V6 L940 14 L916 22" fill="#e0443a" stroke="#8a8fa8" stroke-width="2"/><path d="M780 6 V-18 L804 -10 L780 -2" fill="#f6c343" stroke="#8a8fa8" stroke-width="2"/></g>
<g data-queen>
<path d="M300 170 L250 292 H410 L360 170Z" fill="#c23a4a"/>
<path d="M310 168 Q330 160 350 168 L392 290 H268Z" fill="#7b4fb0"/>
<path d="M280 262 H380" stroke="#f6c343" stroke-width="7"/><path d="M296 222 H364" stroke="#f6c343" stroke-width="5"/>
<g fill="#fff"><circle cx="296" cy="262" r="3"/><circle cx="330" cy="262" r="3"/><circle cx="364" cy="262" r="3"/></g>
<path d="M312 166 Q330 180 348 166" stroke="#fff" stroke-width="10" fill="none" stroke-linecap="round"/>
<path d="M306 176 L284 224" stroke="#7b4fb0" stroke-width="14" stroke-linecap="round"/><circle cx="282" cy="228" r="8" fill="#f3c9a2"/>
<path d="M282 228 L272 150" stroke="#f6c343" stroke-width="6" stroke-linecap="round"/><circle cx="271" cy="144" r="9" fill="#e0443a" stroke="#f6c343" stroke-width="3"/>
<g data-arm>
<path d="M354 176 L376 222" stroke="#7b4fb0" stroke-width="14" stroke-linecap="round"/><circle cx="378" cy="226" r="8.5" fill="#f3c9a2"/>
</g>
<circle cx="330" cy="132" r="30" fill="#f3c9a2" stroke="#c99870" stroke-width="2"/>
<path d="M300 130 Q298 98 330 100 Q362 98 360 130 Q350 112 330 114 Q310 112 300 130Z" fill="#8a5a2e"/>
<circle cx="300" cy="140" r="10" fill="#8a5a2e"/><circle cx="360" cy="140" r="10" fill="#8a5a2e"/>
<g data-eyes-open><circle cx="320" cy="134" r="3.4" fill="#2b2745"/><circle cx="340" cy="134" r="3.4" fill="#2b2745"/></g>
<path data-eyes-happy d="M315 135 Q320 129 325 135 M335 135 Q340 129 345 135" stroke="#2b2745" stroke-width="2.6" fill="none" stroke-linecap="round" opacity="0"/>
<circle cx="312" cy="146" r="5" fill="#f29a9a" opacity=".6"/><circle cx="348" cy="146" r="5" fill="#f29a9a" opacity=".6"/>
<path d="M322 150 Q330 157 338 150" stroke="#c23a4a" stroke-width="3" fill="none" stroke-linecap="round"/>
</g>
<g data-crown>
<path d="M-26 0 L-30 -30 L-14 -14 L0 -36 L14 -14 L30 -30 L26 0Z" fill="#f6c343" stroke="#c9961c" stroke-width="3" stroke-linejoin="round"/>
<circle cx="0" cy="-8" r="5" fill="#e0443a"/><circle cx="-16" cy="-6" r="3.5" fill="#3d6fb5"/><circle cx="16" cy="-6" r="3.5" fill="#4e9e48"/>
</g>
<g data-fx></g>`;

/** Where the crown sits on the queen's head, and where her waving arm turns. */
const CROWN = { x: 330, y: 106 };
const SHOULDER = { x: 354, y: 176 };
const ACTION_MS = 1900;
const FINALE_MS = 5600;
/** When each firework goes up in the finale, and where it bursts. */
const FIREWORKS: [number, number, number][] = [
  [700, 690, 80],
  [1200, 880, 60],
  [1700, 560, 100],
  [2200, 790, 50],
  [2700, 950, 110],
  [3200, 660, 60],
];

export const queenScene: SceneFactory = (root, ctx) => {
  root.innerHTML = MARKUP;
  const arm = q(root, '[data-arm]');
  const crown = q(root, '[data-crown]');
  const night = q(root, '[data-night]');
  const stars = q(root, '[data-stars]');
  const bursts = q(root, '[data-bursts]');
  const fx = q(root, '[data-fx]');
  const eyesOpen = q(root, '[data-eyes-open]');
  const eyesHappy = q(root, '[data-eyes-happy]');
  let sparks: Particle[] = [];
  let shells: { n: SVGElement; from: number; x: number; y: number; at: number }[] = [];

  const sparkle = () => {
    ctx.sound('sparkle');
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const n = el('path', { d: starPath(0, 0, 7 + Math.random() * 5), fill: i % 2 ? '#f6c343' : '#fff6b0', stroke: '#c9961c', 'stroke-width': 1 }, fx);
      sparks.push({ n, x: CROWN.x, y: CROWN.y - 16, vx: Math.cos(a) * 130, vy: Math.sin(a) * 130 - 30, g: 120, life: 0.9, age: 0, spin: 200 });
    }
  };

  const burst = (x: number, y: number, k: number) => {
    for (let i = 0; i < 30; i++) {
      const a = (i / 30) * Math.PI * 2;
      const sp = 110 + (i % 2) * 50;
      const n = el('circle', { r: 6, fill: RAINBOW[(k + (i % 3)) % RAINBOW.length]! }, bursts);
      sparks.push({ n, x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 60, life: 1.3, age: 0 });
    }
  };

  return queuedScene(
    ctx,
    ACTION_MS,
    FINALE_MS,
    (p, now, dt) => {
      let raise = 0;
      let hop = 0;
      let spin = 0;
      let dark = 0;
      if (p) {
        const t = p.t;
        const waving = p.final ? FINALE_MS - 400 : 1500;
        raise = easeOut(span(t, 0, 300)) * (1 - span(t, waving, waving + 300));
        hop = bump(t, 250, 850);
        spin = span(t, 250, 850) * 360;
        if (t >= 800 && p.once('sparkle')) sparkle();
        if (p.final) {
          dark = span(t, 300, 900) * (1 - span(t, FINALE_MS - 700, FINALE_MS));
          FIREWORKS.forEach(([at, x, y], k) => {
            if (t >= at && p.once(`fw${k}`)) {
              ctx.sound('firework');
              const n = el('circle', { r: 4, fill: '#fff6b0' }, bursts);
              shells.push({ n, from: now, x, y, at: k });
            }
          });
          if (t >= 3700 && p.once('tada')) ctx.sound('tada');
        }
      }
      // A shell climbs from the castle for 350 ms, as its sound rises, then bursts.
      shells = shells.filter((s) => {
        const k = (now - s.from) / 350;
        if (k >= 1) {
          s.n.remove();
          burst(s.x, s.y, s.at);
          return false;
        }
        s.n.setAttribute('cx', (780 + (s.x - 780) * k).toFixed(1));
        s.n.setAttribute('cy', (150 + (s.y - 150) * easeOut(k)).toFixed(1));
        return true;
      });
      const wave = raise * (-115 + 22 * Math.sin(now / 130));
      arm.setAttribute('transform', `rotate(${wave.toFixed(1)} ${SHOULDER.x} ${SHOULDER.y})`);
      crown.setAttribute('transform', `translate(${CROWN.x} ${(CROWN.y - 70 * hop).toFixed(1)}) rotate(${spin.toFixed(0)} 0 -14)`);
      night.setAttribute('opacity', (0.8 * dark).toFixed(2));
      stars.setAttribute('opacity', dark.toFixed(2));
      eyesOpen.setAttribute('opacity', raise > 0.5 ? '0' : '1');
      eyesHappy.setAttribute('opacity', raise > 0.5 ? '1' : '0');
      sparks = stepParticles(sparks, dt);
    },
    () => {
      for (const s of [...sparks, ...shells]) s.n.remove();
      sparks = [];
      shells = [];
    },
  );
};
