// j is for jelly: a mouse taps the jelly with a big spoon and the jelly
// wobbles and giggles. The finale: the jelly jumps off its plate, bounces
// along the table and back, while the mouse waves its spoon.
import { beatScene, Bits, callout, place, say, span } from './beats.ts';
import { q, type SceneFactory } from './scene.ts';

const MARKUP = `
<rect x="-1500" y="-1000" width="4000" height="1300" fill="#e9f3e0"/>
<g fill="#d7e9c8"><rect x="-1500" y="0" width="4000" height="40"/></g>
<g stroke="#cfe2bd" stroke-width="18"><path d="M-1500 80 H2500 M-1500 150 H2500"/></g>
<rect x="-1500" y="250" width="4000" height="1000" fill="#f08aa6"/>
<rect x="-1500" y="250" width="4000" height="6" fill="#fff" opacity=".6"/>
<g fill="#fff" opacity=".45"><rect x="40" y="256" width="40" height="80"/><rect x="160" y="256" width="40" height="80"/><rect x="280" y="256" width="40" height="80"/><rect x="400" y="256" width="40" height="80"/><rect x="520" y="256" width="40" height="80"/><rect x="640" y="256" width="40" height="80"/><rect x="760" y="256" width="40" height="80"/><rect x="880" y="256" width="40" height="80"/></g>
<ellipse cx="560" cy="256" rx="130" ry="18" fill="#fff" stroke="#c9c4d6" stroke-width="3"/>
<ellipse cx="560" cy="252" rx="100" ry="11" fill="#f5f2fa"/>
<g data-mouse>
<path d="M190 250 Q140 256 130 226 Q126 206 110 210" stroke="#c9b3a6" stroke-width="5" fill="none" stroke-linecap="round"/>
<ellipse cx="240" cy="214" rx="50" ry="40" fill="#b8a6a0" stroke="#7d6a64" stroke-width="3"/>
<ellipse cx="226" cy="250" rx="14" ry="6" fill="#f2b6c1"/><ellipse cx="262" cy="250" rx="14" ry="6" fill="#f2b6c1"/>
<ellipse cx="246" cy="222" rx="28" ry="24" fill="#e6dbd6"/>
<circle cx="250" cy="150" r="32" fill="#b8a6a0" stroke="#7d6a64" stroke-width="3"/>
<circle cx="222" cy="120" r="20" fill="#b8a6a0" stroke="#7d6a64" stroke-width="3"/><circle cx="222" cy="120" r="11" fill="#f2b6c1"/>
<circle cx="268" cy="116" r="20" fill="#b8a6a0" stroke="#7d6a64" stroke-width="3"/><circle cx="268" cy="116" r="11" fill="#f2b6c1"/>
<circle cx="284" cy="156" r="6" fill="#e0607a"/>
<g data-mouse-eyes><circle cx="258" cy="144" r="4.5" fill="#2b2745"/></g>
<path data-mouse-happy d="M252 146 Q258 139 264 146" stroke="#2b2745" stroke-width="3" fill="none" stroke-linecap="round" opacity="0"/>
<path d="M266 168 Q272 174 278 168" stroke="#2b2745" stroke-width="2.5" fill="none" stroke-linecap="round"/>
<path d="M278 160 l26 -6 M278 164 l26 4" stroke="#7d6a64" stroke-width="1.5"/>
<g data-spoon>
<path d="M0 0 L190 0" stroke="#b9c4d0" stroke-width="9" stroke-linecap="round"/>
<ellipse cx="208" cy="0" rx="22" ry="13" fill="#dfe6ee" stroke="#9aa7bd" stroke-width="3"/>
<circle cx="0" cy="0" r="10" fill="#b8a6a0" stroke="#7d6a64" stroke-width="2.5"/>
</g>
</g>
<g data-jelly>
<g data-jelly-shape>
<path d="M-86 0 Q-90 -30 -74 -56 Q-74 -76 -60 -84 L-56 -118 Q-40 -128 -22 -120 Q0 -134 22 -120 Q40 -128 56 -118 L60 -84 Q74 -76 74 -56 Q90 -30 86 0 Q0 10 -86 0Z" fill="#e0443a" opacity=".92" stroke="#9b2a22" stroke-width="3" stroke-linejoin="round"/>
<path d="M-60 -84 Q0 -74 60 -84 M-74 -56 Q0 -44 74 -56" stroke="#9b2a22" stroke-width="3" fill="none" opacity=".6"/>
<path d="M-62 -40 Q-56 -70 -44 -76" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round" opacity=".6"/>
<g data-jelly-eyes><circle cx="-22" cy="-46" r="7" fill="#2b2745"/><circle cx="22" cy="-46" r="7" fill="#2b2745"/></g>
<g data-jelly-giggle opacity="0" stroke="#2b2745" stroke-width="4" fill="none" stroke-linecap="round"><path d="M-30 -44 Q-22 -54 -14 -44"/><path d="M14 -44 Q22 -54 30 -44"/></g>
<path d="M-12 -28 Q0 -16 12 -28" stroke="#2b2745" stroke-width="4" fill="none" stroke-linecap="round"/>
<path d="M0 -138 Q2 -152 12 -156" stroke="#5fae4e" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="0" cy="-134" r="10" fill="#c92a3a" stroke="#8e1f2b" stroke-width="2"/><circle cx="-3" cy="-137" r="3" fill="#fff" opacity=".7"/>
</g>
</g>
<g data-fx></g>`;

/** The jelly's foot on the plate. */
const PLATE = { x: 560, y: 254 };
/** The spoon's angle held up, ready; at 0 its bowl meets the jelly's side. */
const REST = -22;
/** Where the mouse's paw holds the spoon. */
const PAW = { x: 286, y: 196 };
const ACTION_MS = 1700;
const FINALE_MS = 5200;

export const jellyScene: SceneFactory = (root, ctx) => {
  root.innerHTML = MARKUP;
  const spoon = q(root, '[data-spoon]');
  const jelly = q(root, '[data-jelly]');
  const shape = q(root, '[data-jelly-shape]');
  const eyes = q(root, '[data-jelly-eyes]');
  const giggle = q(root, '[data-jelly-giggle]');
  const mouse = q(root, '[data-mouse]');
  const mouseEyes = q(root, '[data-mouse-eyes]');
  const mouseHappy = q(root, '[data-mouse-happy]');
  const fx = q(root, '[data-fx]');
  const bits = new Bits(fx);
  const tee = callout(fx, 700, 100, 'tee hee!', '#e0443a', 28);
  const boing = callout(fx, 560, 70, 'Boing boing!', '#9b7be8', 36);

  return beatScene(ctx, { actionMs: ACTION_MS, finaleMs: FINALE_MS }, {
    reset: () => bits.clear(),
    draw(beat, dt) {
      let spoonTurn = REST;
      let wobble = 0;
      let x = PLATE.x;
      let lift = 0;
      let squash = 1;
      let giggling = false;
      let mouseHop = 0;
      if (beat) {
        const t = beat.t;
        // The spoon lifts, then taps the jelly's top.
        if (t < 250) spoonTurn = REST - 15 * span(t, 0, 250);
        else if (t < 350) spoonTurn = REST - 15 + (15 - REST) * span(t, 250, 100);
        else if (t < 700) spoonTurn = REST * span(t, 350, 350);
        if (t >= 350 && beat.once('tap')) {
          ctx.sound('ting');
          ctx.sound('wobble');
        }
        if (t >= 350) wobble = Math.sin((t - 350) / 45) * Math.exp(-(t - 350) / 450);
        giggling = t >= 400 && t < 1500;
        say(tee, t - 500, 700);
        if (beat.final && t >= ACTION_MS) {
          const f = t - ACTION_MS;
          giggling = true;
          // Three hops off to the right, and three back onto the plate.
          const hops = [PLATE.x, 670, 770, 850, 760, 660, PLATE.x];
          const hop = Math.min(5, Math.floor(f / 450));
          if (f < 2700) {
            const k = span(f, hop * 450, 450);
            x = hops[hop]! + (hops[hop + 1]! - hops[hop]!) * k;
            lift = 90 * Math.sin(k * Math.PI);
            squash = k < 0.15 ? 1 - 0.3 * Math.sin((k / 0.15) * Math.PI) : 1;
            if (beat.once(`hop${hop}`)) ctx.sound('boing');
            wobble = 0.5 * Math.sin(f / 60);
          } else {
            wobble = Math.sin((f - 2700) / 45) * Math.exp(-(f - 2700) / 400);
            if (beat.once('home')) {
              ctx.sound('tada');
              bits.sparkle(PLATE.x, 80, 14, 300);
            }
          }
          mouseHop = 16 * Math.abs(Math.sin(f / 220));
          spoonTurn = -30 + 15 * Math.sin(f / 140);
          say(boing, f - 200, 2400);
        }
      }
      spoon.setAttribute('transform', place(PAW.x, PAW.y, spoonTurn));
      // A wobble leans the jelly side to side and squashes it in time.
      const lean = wobble * 12;
      const sy = squash * (1 - Math.abs(wobble) * 0.08);
      jelly.setAttribute('transform', place(x, PLATE.y - lift));
      shape.setAttribute('transform', `skewX(${lean.toFixed(2)}) scale(${(1 / sy).toFixed(3)} ${sy.toFixed(3)})`);
      eyes.setAttribute('opacity', giggling ? '0' : '1');
      giggle.setAttribute('opacity', giggling ? '1' : '0');
      mouse.setAttribute('transform', place(0, -mouseHop));
      mouseEyes.setAttribute('opacity', beat ? '0' : '1');
      mouseHappy.setAttribute('opacity', beat ? '1' : '0');
      bits.step(dt);
    },
  });
};
