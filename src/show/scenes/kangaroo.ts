// k is for kangaroo: a kangaroo in sunglasses hops over the log, one way and
// then back the other. The finale: a joey peeks out of the pouch and waves.
import { beatScene, Bits, callout, place, say, span } from './beats.ts';
import { heartPath, q, type SceneFactory } from './scene.ts';

const MARKUP = `
<rect x="-1500" y="-1000" width="4000" height="1300" fill="#ffe3b3"/>
<circle cx="840" cy="80" r="44" fill="#ffb347"/>
<path d="M-1500 240 Q200 200 400 232 T900 220 L2500 230 V330 H-1500Z" fill="#e08a4f"/>
<rect x="-1500" y="262" width="4000" height="1000" fill="#d9773c"/>
<g fill="#b85e2c"><ellipse cx="120" cy="300" rx="20" ry="5"/><ellipse cx="860" cy="292" rx="16" ry="4"/><ellipse cx="640" cy="310" rx="12" ry="3"/></g>
<g><rect x="80" y="170" width="12" height="96" fill="#8a5a2e"/><circle cx="86" cy="160" r="40" fill="#6c9a3e"/><circle cx="56" cy="176" r="24" fill="#6c9a3e"/><circle cx="116" cy="176" r="24" fill="#6c9a3e"/></g>
<g>
<rect x="430" y="236" width="140" height="40" rx="20" fill="#8a5a2e" stroke="#5b3a1f" stroke-width="3"/>
<ellipse cx="570" cy="256" rx="12" ry="20" fill="#c48a52" stroke="#5b3a1f" stroke-width="3"/>
<ellipse cx="570" cy="256" rx="5" ry="9" fill="none" stroke="#8a5a2e" stroke-width="2"/>
<path d="M450 248 H530 M470 262 H550" stroke="#5b3a1f" stroke-width="2.5" stroke-linecap="round"/>
</g>
<g data-roo>
<path d="M-28 -36 Q-80 -30 -130 -4" stroke="#b9773f" stroke-width="16" fill="none" stroke-linecap="round"/>
<ellipse cx="14" cy="-5" rx="40" ry="8" fill="#a8642f"/>
<ellipse cx="-12" cy="-44" rx="40" ry="34" fill="#b9773f" stroke="#7a4a22" stroke-width="3"/>
<ellipse cx="6" cy="-104" rx="32" ry="58" fill="#b9773f" stroke="#7a4a22" stroke-width="3" transform="rotate(14 6 -104)"/>
<ellipse cx="18" cy="-96" rx="18" ry="38" fill="#e3b583" transform="rotate(14 18 -96)"/>
<g data-joey>
<path d="M30 -96 L24 -114 L36 -104Z M46 -96 L52 -114 L40 -104Z" fill="#b9773f" stroke="#7a4a22" stroke-width="2"/>
<circle cx="38" cy="-92" r="15" fill="#c98d4f" stroke="#7a4a22" stroke-width="2"/>
<circle cx="33" cy="-95" r="3" fill="#2b2745"/><circle cx="43" cy="-95" r="3" fill="#2b2745"/>
<ellipse cx="38" cy="-87" rx="3" ry="2" fill="#2b2745"/>
<g data-joey-paw><path d="M48 -86 L58 -98" stroke="#b9773f" stroke-width="5" stroke-linecap="round"/></g>
</g>
<path d="M8 -82 Q36 -90 48 -80 Q46 -60 24 -58 Q10 -62 8 -82Z" fill="#c98d4f" stroke="#7a4a22" stroke-width="2.5"/>
<path d="M34 -142 L58 -128 M28 -136 L54 -120" stroke="#b9773f" stroke-width="8" stroke-linecap="round"/>
<g>
<path d="M16 -190 Q4 -230 14 -236 Q26 -226 26 -186Z M30 -190 Q26 -232 38 -236 Q46 -224 38 -186Z" fill="#b9773f" stroke="#7a4a22" stroke-width="2.5"/>
<ellipse cx="34" cy="-170" rx="26" ry="21" fill="#b9773f" stroke="#7a4a22" stroke-width="3"/>
<path d="M48 -176 Q70 -170 70 -160 Q64 -152 46 -156Z" fill="#b9773f" stroke="#7a4a22" stroke-width="2.5" stroke-linejoin="round"/>
<ellipse cx="68" cy="-163" rx="5" ry="4" fill="#2b2745"/>
<path d="M52 -152 Q58 -148 64 -152" stroke="#2b2745" stroke-width="2.5" fill="none" stroke-linecap="round"/>
<path d="M22 -178 H60" stroke="#2b2745" stroke-width="3"/>
<rect x="24" y="-182" width="16" height="11" rx="4" fill="#2b2745"/><rect x="44" y="-182" width="16" height="11" rx="4" fill="#2b2745"/>
<path d="M27 -180 l5 4" stroke="#fff" stroke-width="2" stroke-linecap="round"/>
</g>
</g>
<g data-fx></g>`;

/** The kangaroo's size on screen, against its drawing, so a hop clears the log and stays in view. */
const SIZE = 0.78;
/** Where the kangaroo stands either side of the log. */
const SIDES = [270, 730];
const GROUND = 264;
const ACTION_MS = 1700;
const FINALE_MS = 4800;

export const kangarooScene: SceneFactory = (root, ctx) => {
  root.innerHTML = MARKUP;
  const roo = q(root, '[data-roo]');
  const joey = q(root, '[data-joey]');
  const paw = q(root, '[data-joey-paw]');
  const fx = q(root, '[data-fx]');
  const bits = new Bits(fx);
  const boing = callout(fx, 860, 180, 'Boing!', '#b85e2c', 34);
  const peek = callout(fx, 500, 60, 'Peekaboo!', '#d9466f', 38);
  /** Which side of the log it stands on, 0 left or 1 right. */
  let side = 0;

  return beatScene(ctx, { actionMs: ACTION_MS, finaleMs: FINALE_MS }, {
    reset() {
      bits.clear();
      side = 0;
    },
    ended() {
      side = 1 - side;
    },
    draw(beat, dt) {
      const from = SIDES[side]!;
      const to = SIDES[1 - side]!;
      let x = from;
      let lift = 0;
      let squash = 1;
      let lean = 0;
      let peeking = 0;
      let facing = side === 0 ? 1 : -1;
      if (beat) {
        const t = beat.t;
        if (t < 260) squash = 1 - 0.16 * Math.sin((t / 260) * Math.PI);
        if (t >= 200 && t < 1000) {
          const k = span(t, 200, 800);
          x = from + (to - from) * k;
          lift = 110 * Math.sin(k * Math.PI);
          lean = 18 * Math.cos(k * Math.PI);
        } else if (t >= 1000) x = to;
        if (t >= 1000 && t < 1250) squash = 1 - 0.2 * Math.sin(span(t, 1000, 250) * Math.PI);
        if (t >= 200 && beat.once('hop')) ctx.sound('boing');
        if (t >= 1000 && beat.once('land')) ctx.sound('drum');
        say(boing, t - 300, 600);
        if (beat.final && t >= ACTION_MS) {
          const f = t - ACTION_MS;
          // Landed on the other side, it turns back to the log and the joey peeks out.
          facing = side === 0 ? -1 : 1;
          peeking = Math.min(1, span(f, 300, 400));
          if (f >= 300 && beat.once('peek')) {
            ctx.sound('peep');
            setTimeout(() => ctx.sound('tada'), 300);
          }
          if (f > 700 && f < 2600 && Math.floor(f / 260) !== Math.floor((f - dt * 1000) / 260)) {
            bits.add('path', { d: heartPath(0, 0, 9), fill: '#f08aa6' }, { x: x + facing * 40 + (Math.random() - 0.5) * 40, y: GROUND - 100, vx: 0, vy: -60, g: 0, life: 1.4 });
          }
          say(peek, f - 500, 2000);
          if (f < 300) squash = 1;
        }
      }
      roo.setAttribute('transform', `${place(x, GROUND - lift, 0, (SIZE * facing) / squash, SIZE * squash)} rotate(${(-lean).toFixed(1)} 0 -60)`);
      joey.setAttribute('transform', `translate(0 ${(22 - 30 * peeking).toFixed(1)})`);
      joey.setAttribute('opacity', peeking > 0 ? '1' : '0');
      paw.setAttribute('transform', peeking >= 1 ? `rotate(${(25 * Math.sin(performance.now() / 140)).toFixed(1)} 48 -86)` : '');
      bits.step(dt);
    },
  });
};
