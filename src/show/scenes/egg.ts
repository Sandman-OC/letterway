// e is for egg: the hen knocks on her egg, knock knock, and it wobbles and
// cracks a little more each time. The finale: a chick hatches, wearing the
// top of the shell as a hat, and the hen flaps for joy.
import { beatScene, Bits, callout, place, say, span } from './beats.ts';
import { el, heartPath, q, type SceneFactory } from './scene.ts';

const MARKUP = `
<defs><clipPath id="lsEggCup"><rect x="440" y="205" width="240" height="100"/></clipPath></defs>
<rect x="-1500" y="-1000" width="4000" height="1300" fill="#fff1d6"/>
<rect x="-1500" y="270" width="4000" height="1000" fill="#e8c27a"/><rect x="-1500" y="266" width="4000" height="6" fill="#d0a55a"/>
<g stroke="#e3b866" stroke-width="5" stroke-linecap="round"><path d="M60 290 l30 -8 M200 300 l24 6 M820 292 l30 -6 M930 304 l20 4"/></g>
<rect x="760" y="40" width="160" height="110" rx="8" fill="#bfe7fb" stroke="#c48a52" stroke-width="8"/><path d="M840 40 V150 M760 95 H920" stroke="#c48a52" stroke-width="6"/>
<g data-hen>
<g data-hen-body>
<path d="M210 230 Q170 200 186 150 Q200 120 236 132" fill="#fff" stroke="#c9c4d6" stroke-width="3"/>
<ellipse cx="270" cy="200" rx="80" ry="60" fill="#fff" stroke="#c9c4d6" stroke-width="3"/>
<path data-wing d="M240 186 Q270 168 300 196 Q280 230 240 214Z" fill="#f2eee8" stroke="#c9c4d6" stroke-width="3"/>
<g fill="#f08a24"><rect x="244" y="252" width="8" height="34" rx="3"/><rect x="282" y="252" width="8" height="34" rx="3"/><path d="M236 286 h24 l-6 6 h-14Z M274 286 h24 l-6 6 h-14Z"/></g>
</g>
<g data-hen-head>
<path d="M318 104 q6 -18 16 -4 q8 -16 16 2 q10 -10 10 8Z" fill="#e0443a"/>
<circle cx="338" cy="130" r="30" fill="#fff" stroke="#c9c4d6" stroke-width="3"/>
<path d="M364 126 L388 134 L364 142Z" fill="#f6c343" stroke="#c9961c" stroke-width="2" stroke-linejoin="round"/>
<path d="M360 146 q6 14 -2 18 q-8 -4 -4 -16Z" fill="#e0443a"/>
<circle data-hen-eye cx="346" cy="122" r="4.5" fill="#2b2745"/>
<path data-hen-happy d="M340 124 Q346 117 352 124" stroke="#2b2745" stroke-width="3" fill="none" stroke-linecap="round" opacity="0"/>
</g>
</g>
<g>
<ellipse cx="560" cy="272" rx="120" ry="26" fill="#a8642f"/>
<path d="M444 268 Q470 248 500 262 M520 274 Q560 250 600 270 M620 262 Q650 252 676 268" stroke="#7a4a22" stroke-width="5" fill="none" stroke-linecap="round"/>
</g>
<g data-chick opacity="0">
<ellipse cx="0" cy="-40" rx="44" ry="42" fill="#ffd45c" stroke="#e0a91c" stroke-width="3"/>
<circle cx="-14" cy="-52" r="5" fill="#2b2745"/><circle cx="14" cy="-52" r="5" fill="#2b2745"/>
<path d="M-8 -40 L0 -30 L8 -40Z" fill="#f08a24"/>
<path data-chick-wing d="M-42 -30 q-20 -6 -22 8 q14 6 22 0Z M42 -30 q20 -6 22 8 q-14 6 -22 0Z" fill="#f6c343" stroke="#e0a91c" stroke-width="2"/>
</g>
<g data-egg>
<path data-shell d="M560 268 C500 268 492 210 510 172 C526 136 594 136 610 172 C628 210 620 268 560 268Z" fill="#fffaf0" stroke="#d6c8a8" stroke-width="3"/>
<g fill="#e8dcc0"><circle cx="540" cy="200" r="6"/><circle cx="584" cy="226" r="5"/><circle cx="572" cy="176" r="4"/></g>
<g data-cracks stroke="#7a6a50" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"></g>
</g>
<g data-cap opacity="0">
<path d="M-50 0 C-40 -36 40 -36 50 0 L36 -8 L22 4 L8 -8 L-6 4 L-20 -8 L-34 4Z" fill="#fffaf0" stroke="#d6c8a8" stroke-width="3" stroke-linejoin="round"/>
</g>
<g data-fx></g>`;

/** The crack across the egg, drawn a piece more each time, left to right. */
const CRACK = [
  'M506 198 L520 190 L528 204',
  'M528 204 L542 186 L552 202',
  'M552 202 L566 184 L576 204',
  'M576 204 L590 188 L600 202',
  'M600 202 L612 194',
];
/** The egg's foot, where it rocks. */
const BASE = { x: 560, y: 268 };
/** The hen stands this far right of where she is drawn, close enough to knock on the egg. */
const HEN_X = 80;
const ACTION_MS = 1700;
const FINALE_MS = 4600;

export const eggScene: SceneFactory = (root, ctx) => {
  root.innerHTML = MARKUP;
  const egg = q(root, '[data-egg]');
  const cracks = q(root, '[data-cracks]');
  const headGroup = q(root, '[data-hen-head]');
  const hen = q(root, '[data-hen]');
  const wing = q(root, '[data-wing]');
  const eye = q(root, '[data-hen-eye]');
  const happyEye = q(root, '[data-hen-happy]');
  const chick = q(root, '[data-chick]');
  const chickWings = q(root, '[data-chick-wing]');
  const cap = q(root, '[data-cap]');
  const fx = q(root, '[data-fx]');
  const bits = new Bits(fx);
  const knock = callout(fx, 470, 120, 'knock knock', '#8a5a2e', 24);
  const peep = callout(fx, 680, 90, 'Peep!', '#e0a91c', 36);
  let cracked = 0;
  let hatched = false;

  const drawCracks = () => {
    cracks.innerHTML = '';
    for (const d of CRACK.slice(0, Math.min(cracked, CRACK.length))) el('path', { d }, cracks);
  };

  return beatScene(ctx, { actionMs: ACTION_MS, finaleMs: FINALE_MS }, {
    reset() {
      bits.clear();
      cracked = 0;
      hatched = false;
      drawCracks();
    },
    draw(beat, dt) {
      let peck = 0;
      let rock = 0;
      let happy = false;
      let flap = 0;
      let hop = 0;
      let chickRise = 0;
      if (beat) {
        const t = beat.t;
        // Two knocks with the beak, then the egg rocks and a crack grows.
        for (const [at, key] of [[200, 'k1'], [520, 'k2']] as const) {
          if (t >= at - 160 && t < at + 160) peck = Math.max(peck, Math.sin(span(t, at - 160, 320) * Math.PI));
          if (t >= at && beat.once(key)) ctx.sound('click');
        }
        say(knock, t - 200, 700);
        if (t >= 640 && t < 1500) rock = 9 * Math.sin(((t - 640) / 140) * Math.PI) * (1 - span(t, 640, 860));
        if (t >= 900 && beat.once('crack')) {
          ctx.sound('crack');
          cracked++;
          drawCracks();
          for (let i = 0; i < 4; i++) bits.add('path', { d: 'M0 0 l6 -4 l2 7Z', fill: '#fffaf0', stroke: '#d6c8a8' }, { x: 520 + Math.random() * 80, y: 196, vx: (Math.random() - 0.5) * 120, vy: -120, g: 500, life: 0.7, spin: 300 });
        }
        happy = t >= 900;
        if (beat.final && t >= ACTION_MS) {
          const f = t - ACTION_MS;
          // A big wobble, then the top pops off and the chick pops up.
          if (f < 800) rock = 14 * Math.sin((f / 90) * Math.PI);
          if (f >= 800 && beat.once('hatch')) {
            hatched = true;
            cracked = CRACK.length;
            drawCracks();
            ctx.sound('crack');
            ctx.sound('peep');
            setTimeout(() => ctx.sound('tada'), 350);
            bits.sparkle(560, 120, 14, 300);
          }
          if (f >= 800) {
            chickRise = Math.min(1, span(f, 800, 300) * 1.15);
            flap = Math.sin((f - 800) / 70);
            hop = 18 * Math.abs(Math.sin(((f - 800) / 360) * Math.PI));
            happy = true;
            if (f > 1400 && f < 2600 && Math.floor(f / 300) !== Math.floor((f - dt * 1000) / 300)) {
              bits.add('path', { d: heartPath(0, 0, 9), fill: '#f08aa6' }, { x: 470 + Math.random() * 200, y: 120, vx: 0, vy: -60, g: 0, life: 1.4 });
            }
          }
          say(peep, f - 800, 1500);
        }
      }
      headGroup.setAttribute('transform', `rotate(${(peck * 22).toFixed(1)} 300 160) translate(${(peck * 26).toFixed(1)} 0)`);
      hen.setAttribute('transform', place(HEN_X, -hop));
      wing.setAttribute('transform', flap ? `rotate(${(-30 * Math.abs(flap)).toFixed(1)} 244 196)` : '');
      eye.setAttribute('opacity', happy ? '0' : '1');
      happyEye.setAttribute('opacity', happy ? '1' : '0');
      egg.setAttribute('transform', `rotate(${rock.toFixed(1)} ${BASE.x} ${BASE.y})`);
      // Hatched: the shell's top half is the chick's hat; the bottom half stays as a cup.
      if (hatched) egg.setAttribute('clip-path', 'url(#lsEggCup)');
      else egg.removeAttribute('clip-path');
      chick.setAttribute('opacity', hatched ? '1' : '0');
      const rise = 70 * chickRise;
      chick.setAttribute('transform', place(560, 300 - rise));
      chickWings.setAttribute('transform', flap ? `translate(0 ${(-4 * flap).toFixed(1)})` : '');
      cap.setAttribute('opacity', hatched ? '1' : '0');
      cap.setAttribute('transform', place(566, 300 - rise - 78, -12));
      bits.step(dt);
    },
  });
};
