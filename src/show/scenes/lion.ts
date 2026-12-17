// l is for lion: the lion takes a breath and ROARS, its mane puffs out, and
// the little bird on its head is blown off and flutters back. The finale:
// the lion roars a rainbow across the sky.
import { beatScene, Bits, callout, place, RAINBOW, say, span } from './beats.ts';
import { el, q, type SceneFactory } from './scene.ts';

/** The mane: a ring of rounded tufts around the face. */
function manePath(r: number): string {
  let d = '';
  const n = 16;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const b = ((i + 0.5) / n) * Math.PI * 2;
    const c = ((i + 1) / n) * Math.PI * 2;
    const p = (ang: number, rr: number) => `${(Math.cos(ang) * rr).toFixed(1)} ${(Math.sin(ang) * rr).toFixed(1)}`;
    d += `${i ? '' : `M${p(a, r * 0.8)}`} Q${p(b, r * 1.25)} ${p(c, r * 0.8)}`;
  }
  return `${d}Z`;
}

const MARKUP = `
<rect x="-1500" y="-1000" width="4000" height="1300" fill="#fff0c2"/>
<circle cx="120" cy="70" r="40" fill="#ffd45c"/>
<rect x="-1500" y="236" width="4000" height="1000" fill="#e6c36a"/>
<path d="M-1500 236 Q0 222 500 236 T2500 236" stroke="#d1aa4f" stroke-width="5" fill="none"/>
<g stroke="#c99a3c" stroke-width="4" stroke-linecap="round"><path d="M80 260 l-6 -20 M88 262 l4 -22 M860 280 l-6 -22 M868 282 l4 -24 M620 300 l-4 -16"/></g>
<g><rect x="878" y="110" width="14" height="130" fill="#8a5a2e"/><path d="M800 118 Q885 70 970 118 Q885 104 800 118Z" fill="#6c9a3e"/></g>
<g data-rainbow fill="none" stroke-linecap="round" opacity="0"></g>
<g data-lion>
<path data-tail d="M300 236 Q240 230 236 190" stroke="#e0a03c" stroke-width="10" fill="none" stroke-linecap="round"/>
<circle cx="236" cy="186" r="12" fill="#a8642f"/>
<ellipse cx="380" cy="210" rx="96" ry="48" fill="#e8b04c" stroke="#a8742a" stroke-width="3"/>
<g fill="#e8b04c" stroke="#a8742a" stroke-width="3"><rect x="306" y="220" width="26" height="52" rx="12"/><rect x="340" y="222" width="26" height="50" rx="12"/><rect x="414" y="222" width="26" height="50" rx="12"/><rect x="448" y="220" width="26" height="52" rx="12"/></g>
<g data-head>
<path data-mane d="${manePath(78)}" fill="#a8642f" stroke="#7a4a22" stroke-width="3" transform="translate(480 150)"/>
<circle cx="452" cy="98" r="15" fill="#e8b04c" stroke="#a8742a" stroke-width="3"/><circle cx="508" cy="98" r="15" fill="#e8b04c" stroke="#a8742a" stroke-width="3"/>
<circle cx="480" cy="152" r="54" fill="#e8b04c" stroke="#a8742a" stroke-width="3"/>
<ellipse cx="480" cy="176" rx="32" ry="22" fill="#f6dba0"/>
<path d="M470 160 L490 160 L480 172Z" fill="#5b3a1f" stroke="#5b3a1f" stroke-width="3" stroke-linejoin="round"/>
<g data-eyes><circle cx="462" cy="138" r="6" fill="#2b2745"/><circle cx="498" cy="138" r="6" fill="#2b2745"/></g>
<g data-eyes-shut opacity="0" stroke="#2b2745" stroke-width="3.5" fill="none" stroke-linecap="round"><path d="M454 140 Q462 133 470 140"/><path d="M490 140 Q498 133 506 140"/></g>
<path data-smile d="M468 180 Q480 190 492 180" stroke="#5b3a1f" stroke-width="3" fill="none" stroke-linecap="round"/>
<g data-roar-mouth opacity="0"><ellipse cx="480" cy="190" rx="22" ry="20" fill="#7a2a2a" stroke="#5b3a1f" stroke-width="3"/><ellipse cx="480" cy="200" rx="12" ry="7" fill="#e0607a"/><path d="M466 176 l4 8 l4 -8 M486 176 l4 8 l4 -8" fill="#fff"/></g>
</g>
</g>
<g data-bird>
<ellipse cx="0" cy="-10" rx="16" ry="13" fill="#3d8fd6" stroke="#2b5e95" stroke-width="2"/>
<circle cx="10" cy="-22" r="9" fill="#3d8fd6" stroke="#2b5e95" stroke-width="2"/>
<path d="M18 -23 L28 -20 L18 -17Z" fill="#f6c343"/><circle cx="12" cy="-24" r="2" fill="#2b2745"/>
<path d="M-14 -12 L-26 -18 L-24 -6Z" fill="#2b5e95"/>
<g data-bird-wing><path d="M-6 -12 Q-2 -28 10 -18 Q4 -8 -6 -12Z" fill="#8fd1ef" stroke="#2b5e95" stroke-width="1.5"/></g>
<path d="M-2 2 V8 M4 2 V8" stroke="#f08a24" stroke-width="2"/>
</g>
<g data-fx></g>`;

/** The bird's perch on top of the mane, and the lion's mouth. */
const PERCH = { x: 476, y: 74 };
const MOUTH = { x: 560, y: 186 };
const ACTION_MS = 1800;
const FINALE_MS = 5200;

export const lionScene: SceneFactory = (root, ctx) => {
  root.innerHTML = MARKUP;
  const head = q(root, '[data-head]');
  const mane = q(root, '[data-mane]');
  const eyes = q(root, '[data-eyes]');
  const shut = q(root, '[data-eyes-shut]');
  const smile = q(root, '[data-smile]');
  const mouth = q(root, '[data-roar-mouth]');
  const bird = q(root, '[data-bird]');
  const wing = q(root, '[data-bird-wing]');
  const tail = q(root, '[data-tail]');
  const rainbow = q(root, '[data-rainbow]');
  const fx = q(root, '[data-fx]');
  const bits = new Bits(fx);
  const roar = callout(fx, 680, 120, 'ROAR!', '#a8642f', 44);
  const bigRoar = callout(fx, 320, 56, 'ROOOAR!', '#a8642f', 44);
  const bands = RAINBOW.map((stroke, i) => el('path', { d: `M${MOUTH.x} ${MOUTH.y + i * 7 - 18} Q${790} ${-60 + i * 14} ${1020} ${236 - i * 2}`, stroke, 'stroke-width': 8, pathLength: 1, 'stroke-dasharray': '1 1' }, rainbow));

  /** One roar, `t` ms from its breath in: how open the mouth is and how puffed the mane. */
  const roaring = (t: number) => (t >= 300 && t < 1200 ? Math.min(1, span(t, 300, 120)) * (1 - span(t, 1050, 150)) : 0);

  return beatScene(ctx, { actionMs: ACTION_MS, finaleMs: FINALE_MS }, {
    reset() {
      bits.clear();
      rainbow.setAttribute('opacity', '0');
    },
    draw(beat, dt) {
      let open = 0;
      let breath = 0;
      let blown = 0;
      let reveal = 0;
      let fade = 1;
      if (beat) {
        const t = beat.t;
        breath = t < 300 ? Math.sin((t / 300) * Math.PI * 0.5) : 0;
        open = roaring(t);
        if (t >= 300 && beat.once('roar')) ctx.sound('roar');
        say(roar, t - 300, 900);
        // The bird is blown back in the roar and flutters home.
        if (t >= 320 && t < 1700) blown = t < 700 ? span(t, 320, 380) : 1 - span(t, 1000, 700);
        if (beat.final && t >= ACTION_MS) {
          const f = t - ACTION_MS;
          breath = f < 300 ? Math.sin((f / 300) * Math.PI * 0.5) : 0;
          open = f >= 300 && f < 2600 ? Math.min(1, span(f, 300, 120)) * (1 - span(f, 2450, 150)) : 0;
          if (f >= 300 && beat.once('roar2')) {
            ctx.sound('roar');
            setTimeout(() => ctx.sound('tada'), 700);
          }
          reveal = span(f, 350, 900);
          fade = 1 - span(f, 2700, 600);
          if (f >= 1250 && beat.once('stars')) bits.sparkle(800, 60, 18, 400);
          if (f >= 300 && f < 2600) blown = Math.min(1, span(f, 320, 380));
          else if (f >= 2600) blown = 1 - span(f, 2600, 700);
          say(roar, -1);
          say(bigRoar, f - 300, 1800);
        }
      }
      head.setAttribute('transform', `rotate(${(-8 * breath + 3 * open * Math.sin(performance.now() / 40)).toFixed(1)} 470 210)`);
      const puff = 1 - 0.05 * breath + 0.28 * open;
      mane.setAttribute('transform', `translate(480 150) scale(${puff.toFixed(3)}) rotate(${(open * 6 * Math.sin(performance.now() / 50)).toFixed(1)})`);
      eyes.setAttribute('opacity', open > 0 ? '0' : '1');
      shut.setAttribute('opacity', open > 0 ? '1' : '0');
      smile.setAttribute('opacity', open > 0 ? '0' : '1');
      mouth.setAttribute('opacity', open > 0 ? '1' : '0');
      mouth.setAttribute('transform', `translate(480 186) scale(${(0.5 + 0.6 * open).toFixed(2)}) translate(-480 -186)`);
      const bx = PERCH.x - 150 * blown;
      const by = PERCH.y - 40 * Math.sin(blown * Math.PI) + 20 * blown;
      bird.setAttribute('transform', place(bx, by, -30 * blown));
      wing.setAttribute('transform', blown > 0 ? `rotate(${(40 * Math.sin(performance.now() / 50)).toFixed(1)} -2 -14)` : '');
      tail.setAttribute('transform', `rotate(${(8 * Math.sin(performance.now() / 500)).toFixed(1)} 300 236)`);
      rainbow.setAttribute('opacity', reveal > 0 ? fade.toFixed(2) : '0');
      for (const b of bands) b.setAttribute('stroke-dashoffset', (1 - reveal).toFixed(3));
      bits.step(dt);
    },
  });
};
