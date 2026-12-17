// h is for helicopter: the rotor whirs, the helicopter lifts off with the
// pilot waving, and it lands again. The finale: it lifts off and flies a
// loop-the-loop, leaving a trail of stars.
import { beatScene, Bits, callout, place, say, span } from './beats.ts';
import { easeOut, q, starPath, type SceneFactory } from './scene.ts';

const MARKUP = `
<rect x="-1500" y="-1000" width="4000" height="1300" fill="#bfe3fb"/>
<g fill="#fff"><ellipse cx="160" cy="70" rx="50" ry="17"/><ellipse cx="196" cy="58" rx="30" ry="18"/><ellipse cx="820" cy="60" rx="46" ry="15"/><ellipse cx="850" cy="50" rx="26" ry="14"/></g>
<g fill="#9fb4c8"><rect x="40" y="150" width="70" height="140"/><rect x="120" y="190" width="54" height="100"/><rect x="850" y="170" width="60" height="120"/><rect x="920" y="130" width="60" height="160"/></g>
<g fill="#dfe9f2"><rect x="52" y="166" width="14" height="14"/><rect x="82" y="166" width="14" height="14"/><rect x="52" y="200" width="14" height="14"/><rect x="82" y="230" width="14" height="14"/><rect x="934" y="150" width="14" height="14"/><rect x="958" y="184" width="14" height="14"/><rect x="866" y="190" width="14" height="14"/></g>
<rect x="-1500" y="284" width="4000" height="1000" fill="#8ec97a"/>
<ellipse cx="500" cy="286" rx="170" ry="22" fill="#6b7787"/>
<ellipse cx="500" cy="284" rx="150" ry="18" fill="#7f8b9b" stroke="#f6c343" stroke-width="4"/>
<text x="500" y="294" text-anchor="middle" font-size="26" font-weight="900" fill="#f6c343" font-family="system-ui,sans-serif" transform="translate(500 286) scale(1 .5) translate(-500 -286)">H</text>
<ellipse data-shadow cx="500" cy="286" rx="90" ry="10" fill="#2b2745" opacity=".2"/>
<g data-heli>
<path d="M-60 -10 H60 M-40 -10 V-26 M40 -10 V-26" stroke="#46525f" stroke-width="6" stroke-linecap="round"/>
<path d="M30 -70 L150 -78 L150 -64 L40 -48Z" fill="#e0443a" stroke="#9b2a22" stroke-width="3" stroke-linejoin="round"/>
<g data-tail-rotor><ellipse cx="152" cy="-72" rx="6" ry="26" fill="#46525f" opacity=".5"/></g>
<path d="M-72 -60 Q-72 -112 -6 -112 Q60 -112 64 -60 Q64 -24 0 -24 Q-72 -24 -72 -60Z" fill="#e0443a" stroke="#9b2a22" stroke-width="3"/>
<path d="M-62 -62 Q-62 -100 -12 -100 L-12 -60Z" fill="#bfe7fb" stroke="#9b2a22" stroke-width="3" stroke-linejoin="round"/>
<g data-pilot>
<circle cx="-34" cy="-76" r="16" fill="#f3c9a2"/>
<path d="M-50 -80 Q-50 -98 -34 -98 Q-18 -98 -18 -82Z" fill="#7a4a22"/>
<g><circle cx="-42" cy="-82" r="6" fill="#bfe7fb" stroke="#46525f" stroke-width="2.5"/><circle cx="-28" cy="-82" r="6" fill="#bfe7fb" stroke="#46525f" stroke-width="2.5"/></g>
<path d="M-40 -68 Q-34 -64 -28 -68" stroke="#2b2745" stroke-width="2" fill="none" stroke-linecap="round"/>
<path data-scarf d="M-22 -66 Q-8 -66 4 -74" stroke="#f6c343" stroke-width="6" fill="none" stroke-linecap="round"/>
<g data-wave><path d="M-48 -66 L-58 -94" stroke="#f3c9a2" stroke-width="7" stroke-linecap="round"/></g>
</g>
<circle cx="20" cy="-82" r="6" fill="#fff" opacity=".7"/>
<rect x="-6" y="-124" width="12" height="14" fill="#46525f"/>
<g data-rotor>
<rect x="-130" y="-130" width="260" height="8" rx="4" fill="#46525f"/>
</g>
<circle cy="-126" r="7" fill="#2b2745"/>
</g>
<g data-fx></g>`;

const PAD = { x: 500, y: 282 };
const HOVER = 120;
/** The loop's middle, above the pad, and its size. */
const LOOP = { x: 500, y: 130, r: 70 };
/** The middle of the helicopter's body, above its skids: what the loop turns it about. */
const BODY = 70;
const ACTION_MS = 2400;
const FINALE_MS = 6000;

/** How high the helicopter is `t` ms into a lift off and landing. */
function flight(t: number): number {
  if (t < 400) return 0;
  if (t < 1100) return HOVER * easeOut(span(t, 400, 700));
  if (t < 1450) return HOVER + 6 * Math.sin(((t - 1100) / 350) * Math.PI * 2);
  return HOVER * (1 - span(t, 1450, 700) ** 1.5);
}

export const helicopterScene: SceneFactory = (root, ctx) => {
  root.innerHTML = MARKUP;
  const heli = q(root, '[data-heli]');
  const rotor = q(root, '[data-rotor]');
  const tailRotor = q(root, '[data-tail-rotor]');
  const wave = q(root, '[data-wave]');
  const scarf = q(root, '[data-scarf]');
  const shadow = q(root, '[data-shadow]');
  const fx = q(root, '[data-fx]');
  const bits = new Bits(fx);
  const loopWord = callout(fx, 780, 110, 'Loop-the-loop!', '#e0443a', 34);
  /** The rotor's angle, carried between frames so it spins down smoothly. */
  let turn = 0;

  return beatScene(ctx, { actionMs: ACTION_MS, finaleMs: FINALE_MS }, {
    reset: () => bits.clear(),
    draw(beat, dt) {
      let x = PAD.x;
      let lift = 0;
      let tilt = 0;
      let speed = 0;
      let waving = false;
      if (beat) {
        const t = beat.t;
        lift = flight(t);
        speed = t < 2200 ? Math.min(1, t / 400) : 1 - span(t, 2200, 200);
        tilt = lift > 0 && lift < HOVER ? 4 * Math.sin(t / 160) : 0;
        waving = t > 900 && t < 1700;
        if (beat.once('whirr')) ctx.sound('chopper');
        if (beat.final && t >= ACTION_MS) {
          const f = t - ACTION_MS;
          speed = f < 3300 ? 1 : 1 - span(f, 3300, 200);
          if (beat.once('whirr2')) ctx.sound('chopper');
          // Up to the bottom of the loop, round once, and back down.
          const bottom = PAD.y - BODY - (LOOP.y + LOOP.r);
          if (f < 600) lift = bottom * easeOut(f / 600);
          else if (f < 2200) {
            const a = span(f, 600, 1600) * Math.PI * 2;
            // Nose first (it faces left): along the bottom, up the left side, over the top and down.
            x = LOOP.x - LOOP.r * Math.sin(a);
            lift = PAD.y - BODY - (LOOP.y + LOOP.r * Math.cos(a));
            tilt = (a * 180) / Math.PI;
            if (beat.once('loop')) ctx.sound('whoosh');
            if (Math.floor(f / 90) !== Math.floor((f - dt * 1000) / 90)) {
              bits.add('path', { d: starPath(0, 0, 8), fill: ['#f6c343', '#f08aa6', '#8ff3ff'][Math.floor(f / 90) % 3]! }, { x: x + 40, y: PAD.y - lift - 60, vx: 0, vy: 10, g: 0, life: 1.4, spin: 120 });
            }
          } else if (f < 3200) lift = bottom * (1 - span(f, 2200, 1000) ** 1.5);
          if (f >= 2200 && beat.once('tada')) ctx.sound('tada');
          waving = f >= 2200;
          say(loopWord, f - 1200, 1800);
        }
      }
      turn += speed * dt * 2400;
      // The blade seen side on: its length swings as it turns.
      rotor.setAttribute('transform', `scale(${Math.cos((turn * Math.PI) / 180).toFixed(3)} 1)`);
      tailRotor.setAttribute('transform', `rotate(${(turn * 1.5).toFixed(0)} 152 -72)`);
      heli.setAttribute('transform', `${place(x, PAD.y - lift - BODY, tilt)} translate(0 ${BODY})`);
      wave.setAttribute('transform', waving ? `rotate(${(20 * Math.sin(performance.now() / 120)).toFixed(1)} -48 -66)` : '');
      scarf.setAttribute('transform', speed > 0 ? `rotate(${(-10 * speed + 6 * Math.sin(performance.now() / 60)).toFixed(1)} -22 -66)` : '');
      shadow.setAttribute('rx', (90 - Math.min(lift, 200) * 0.3).toFixed(1));
      shadow.setAttribute('cx', x.toFixed(1));
      bits.step(dt);
    },
  });
};
