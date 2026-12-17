// d is for drum: a bear bangs the drum, boom boom. The finale: a drum roll
// and a crash on the cymbal.
import { beatScene, Bits, callout, place, say, span } from './beats.ts';
import { easeOut, q, type SceneFactory } from './scene.ts';

const MARKUP = `
<rect x="-1500" y="-1000" width="4000" height="1300" fill="#fbe9c8"/>
<path d="M-1500 0 H2500" stroke="#e8cf9f" stroke-width="2"/>
<g fill="#e3c38d"><rect x="80" y="40" width="10" height="250"/><rect x="910" y="40" width="10" height="250"/></g>
<path d="M60 30 Q300 90 500 40 Q700 90 940 30 V0 H60Z" fill="#d9466f"/>
<rect x="-1500" y="290" width="4000" height="1000" fill="#b37c48"/><rect x="-1500" y="286" width="4000" height="6" fill="#8a5a2e"/>
<g data-cymbal-stand>
<path d="M610 290 L540 104" stroke="#6b7787" stroke-width="6" fill="none"/>
<g data-cymbal><ellipse cx="540" cy="100" rx="48" ry="9" fill="#f6c343" stroke="#c9961c" stroke-width="3"/><circle cx="540" cy="94" r="6" fill="#c9961c"/></g>
</g>
<g data-bear>
<g fill="#8a5a2e" stroke="#5b3a1f" stroke-width="3">
<ellipse cx="350" cy="200" rx="66" ry="78"/>
<circle cx="350" cy="94" r="50"/>
<circle cx="310" cy="54" r="17"/><circle cx="390" cy="54" r="17"/>
</g>
<g fill="#d8b483"><circle cx="310" cy="54" r="8"/><circle cx="390" cy="54" r="8"/><ellipse cx="350" cy="214" rx="40" ry="50"/><ellipse cx="350" cy="110" rx="24" ry="18"/></g>
<ellipse cx="350" cy="100" rx="9" ry="6" fill="#2b2745"/>
<path data-bear-mouth d="M340 116 Q350 124 360 116" stroke="#2b2745" stroke-width="3" fill="none" stroke-linecap="round"/>
<g data-bear-eyes><circle cx="332" cy="82" r="5" fill="#2b2745"/><circle cx="368" cy="82" r="5" fill="#2b2745"/></g>
<g data-bear-happy opacity="0" stroke="#2b2745" stroke-width="3" fill="none" stroke-linecap="round"><path d="M326 84 Q332 77 338 84"/><path d="M362 84 Q368 77 374 84"/></g>
<g fill="#8a5a2e" stroke="#5b3a1f" stroke-width="3"><ellipse cx="318" cy="282" rx="26" ry="12"/><ellipse cx="382" cy="282" rx="26" ry="12"/></g>
</g>
<g data-drum>
<path d="M440 216 V284 Q530 306 620 284 V216Z" fill="#e0443a" stroke="#9b2a22" stroke-width="3"/>
<path d="M440 220 L480 284 L520 222 L560 290 L600 222 L620 260" stroke="#f6c343" stroke-width="4" fill="none" stroke-linejoin="round"/>
<path d="M440 280 Q530 302 620 280" stroke="#f5efe2" stroke-width="8" fill="none"/>
<ellipse data-skin cx="530" cy="216" rx="90" ry="20" fill="#f5efe2" stroke="#9b2a22" stroke-width="4"/>
</g>
<g data-arm-l><path d="M300 160 Q330 190 394 196" stroke="#8a5a2e" stroke-width="22" fill="none" stroke-linecap="round"/><path d="M394 196 L470 150" stroke="#c48a52" stroke-width="6" stroke-linecap="round"/><circle cx="470" cy="150" r="8" fill="#f5efe2"/></g>
<g data-arm-r><path d="M400 160 Q420 186 450 190" stroke="#8a5a2e" stroke-width="22" fill="none" stroke-linecap="round"/><path d="M450 190 L540 150" stroke="#c48a52" stroke-width="6" stroke-linecap="round"/><circle cx="540" cy="150" r="8" fill="#f5efe2"/></g>
<g data-fx></g>`;

const ACTION_MS = 1300;
const FINALE_MS = 4600;
const NOTE = '#3d8fd6';

/** How far a stick turns down from resting to meet the drum's skin, in degrees. */
const DOWN = 27;

/** A stick's turn at `t`: up, then down onto the drum at `hit` ms, and back. */
function swing(t: number, hit: number): number {
  if (t < hit - 240 || t > hit + 220) return 0;
  if (t < hit - 120) return -20 * easeOut(span(t, hit - 240, 120));
  if (t < hit) return -20 + (DOWN + 20) * span(t, hit - 120, 120) ** 2;
  return DOWN * (1 - span(t, hit, 220));
}

export const drumScene: SceneFactory = (root, ctx) => {
  root.innerHTML = MARKUP;
  const armL = q(root, '[data-arm-l]');
  const armR = q(root, '[data-arm-r]');
  const skin = q(root, '[data-skin]');
  const cymbal = q(root, '[data-cymbal]');
  const bear = q(root, '[data-bear]');
  const eyes = q(root, '[data-bear-eyes]');
  const happyEyes = q(root, '[data-bear-happy]');
  const fx = q(root, '[data-fx]');
  const bits = new Bits(fx);
  const boom = callout(fx, 830, 230, 'BOOM!', '#e0443a', 34);
  const crash = callout(fx, 760, 100, 'CRASH!', '#c9961c', 40);
  const note = (x: number) =>
    bits.add('path', { d: 'M0 0 V-26 L14 -30 V-6 M0 0 a6 5 0 1 1 -1 0 M14 -6 a6 5 0 1 1 -1 0', stroke: NOTE, 'stroke-width': 3, fill: NOTE }, { x, y: 190, vx: (Math.random() - 0.5) * 60, vy: -90, g: 0, life: 1.2 });

  return beatScene(ctx, { actionMs: ACTION_MS, finaleMs: FINALE_MS }, {
    reset: () => bits.clear(),
    draw(beat, dt) {
      let left = 0;
      let right = 0;
      let shake = 0;
      let cymbalTilt = 0;
      let bounce = 0;
      let happy = false;
      if (beat) {
        const t = beat.t;
        // Boom with the right stick, boom with the left.
        right = swing(t, 320);
        left = swing(t, 700);
        for (const [hit, key] of [[320, 'boom1'], [700, 'boom2']] as const) {
          if (t >= hit && beat.once(key)) {
            ctx.sound('drum');
            note(620 + Math.random() * 80);
          }
          if (t >= hit && t < hit + 300) shake = Math.max(shake, 1 - (t - hit) / 300);
        }
        say(boom, t - 320, 600);
        happy = t > 320;
        if (beat.final && t >= ACTION_MS) {
          const f = t - ACTION_MS;
          // A drum roll: the sticks take turns fast, then a big swing to the cymbal.
          if (f < 1200) {
            const k = Math.sin((f / 70) * Math.PI);
            right = DOWN - 10 + 10 * k;
            left = DOWN - 10 - 10 * k;
            shake = 0.5;
            if (beat.once('roll')) ctx.sound('drumroll');
          } else if (f < 1450) right = -45 * easeOut(span(f, 1200, 250));
          else if (f < 1550) right = -45 + 20 * span(f, 1450, 100);
          else right = -25 * (1 - span(f, 1800, 400));
          if (f >= 1550 && beat.once('crash')) {
            ctx.sound('cymbal');
            ctx.sound('tada');
            bits.sparkle(560, 90, 16, 260);
          }
          if (f >= 1550) {
            const c = 1 - span(f, 1550, 1400);
            cymbalTilt = 12 * c * Math.sin((f - 1550) / 40);
            bounce = -14 * Math.abs(Math.sin((f - 1550) / 160)) * c;
          }
          say(crash, f - 1550, 1300);
        }
      }
      // Turning a stick up (negative) lifts it to the cymbal above the drum.
      armR.setAttribute('transform', `rotate(${right.toFixed(1)} 410 170)`);
      armL.setAttribute('transform', `rotate(${left.toFixed(1)} 310 170)`);
      skin.setAttribute('ry', (20 - shake * 4 * Math.sin(performance.now() / 20)).toFixed(1));
      cymbal.setAttribute('transform', `rotate(${cymbalTilt.toFixed(1)} 540 100)`);
      bear.setAttribute('transform', place(0, bounce));
      eyes.setAttribute('opacity', happy ? '0' : '1');
      happyEyes.setAttribute('opacity', happy ? '1' : '0');
      bits.step(dt);
    },
  });
};
