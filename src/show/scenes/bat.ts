// b is for bat: the pitching machine throws, the batter swings the bat and
// hits the ball, and the puppy in the outfield leaps and catches it. The
// finale: one more swing hits a home run over the fence, the puppy does a
// flip and the batter jumps for joy.
import { beatScene, Bits, callout, place, say, span } from './beats.ts';
import { easeOut, q, type SceneFactory } from './scene.ts';

const MARKUP = `
<rect x="-1500" y="-1000" width="4000" height="1300" fill="#cdeefc"/>
<circle cx="560" cy="60" r="30" fill="#ffd45c"/>
<g fill="#fff"><ellipse cx="300" cy="56" rx="44" ry="15"/><ellipse cx="330" cy="46" rx="26" ry="15"/><ellipse cx="760" cy="44" rx="40" ry="13"/></g>
<rect x="600" y="150" width="2000" height="100" fill="#3a7d4f"/>
<g stroke="#2e6540" stroke-width="3"><path d="M640 150 V250 M700 150 V250 M760 150 V250 M820 150 V250 M880 150 V250 M940 150 V250 M1000 150 V250"/></g>
<rect x="600" y="144" width="2000" height="10" fill="#f6c343"/>
<rect x="-1500" y="250" width="4000" height="1000" fill="#9ed67f"/>
<path d="M-1500 250 H2500" stroke="#86c56a" stroke-width="5"/>
<ellipse cx="300" cy="290" rx="300" ry="34" fill="#d9a46a"/>
<path d="M150 286 H190 L196 292 L170 300 L144 292Z" fill="#fff" stroke="#b37c48" stroke-width="2"/>
<g>
<rect x="500" y="236" width="12" height="54" fill="#6b7787"/><rect x="470" y="284" width="72" height="8" rx="3" fill="#46525f"/>
<rect x="482" y="190" width="64" height="50" rx="10" fill="#3d8fd6" stroke="#2b5e95" stroke-width="3"/>
<rect x="446" y="200" width="44" height="24" rx="6" fill="#6b7787" stroke="#46525f" stroke-width="3"/>
<circle cx="514" cy="215" r="12" fill="#fff" stroke="#2b5e95" stroke-width="3"/><path d="M514 215 L520 207" stroke="#2b5e95" stroke-width="3" stroke-linecap="round"/>
</g>
<g data-batter>
<rect x="150" y="226" width="14" height="58" rx="6" fill="#f5efe2" stroke="#b9c4d0" stroke-width="2"/><rect x="176" y="226" width="14" height="58" rx="6" fill="#f5efe2" stroke="#b9c4d0" stroke-width="2"/>
<ellipse cx="156" cy="288" rx="13" ry="6" fill="#2b2745"/><ellipse cx="184" cy="288" rx="13" ry="6" fill="#2b2745"/>
<path d="M144 172 Q170 160 196 172 L200 236 L140 236Z" fill="#f5efe2" stroke="#b9c4d0" stroke-width="2.5" stroke-linejoin="round"/>
<path d="M170 168 V236" stroke="#e0443a" stroke-width="3" stroke-dasharray="5 4"/>
<text x="160" y="212" font-size="22" font-weight="800" fill="#e0443a" font-family="system-ui,sans-serif">2</text>
<circle cx="172" cy="136" r="26" fill="#c98d64" stroke="#9a6542" stroke-width="2"/>
<path d="M144 136 Q142 104 172 106 Q202 106 200 132 L220 138 L200 140 Q186 124 172 124 Q156 124 144 136Z" fill="#e0443a" stroke="#9b2a22" stroke-width="2"/>
<circle cx="186" cy="140" r="3.2" fill="#2b2745"/>
<path data-batter-smile d="M180 152 Q188 158 196 150" stroke="#2b2745" stroke-width="2.5" fill="none" stroke-linecap="round"/>
<ellipse data-batter-wow cx="190" cy="154" rx="4" ry="5" fill="#2b2745" opacity="0"/>
<g data-swing>
<path d="M0 0 L26 12" stroke="#c98d64" stroke-width="11" stroke-linecap="round"/>
<path d="M0 0 L8 4" stroke="#f5efe2" stroke-width="14" stroke-linecap="round"/>
<path d="M22 8 L44 8 Q90 2 128 2 Q136 8 128 14 Q90 14 44 14 L22 14Z" fill="#c48a52" stroke="#8a5a2e" stroke-width="2.5" stroke-linejoin="round"/>
<circle cx="28" cy="12" r="7" fill="#c98d64"/>
</g>
</g>
<g data-pup>
<g data-pup-turn>
<path data-tail d="M-58 -22 Q-80 -50 -70 -66" stroke="#c98d4f" stroke-width="9" fill="none" stroke-linecap="round"/>
<g fill="#c98d4f" stroke="#8a5a2e" stroke-width="2.5">
<rect x="-52" y="-12" width="14" height="40" rx="7"/><rect x="-30" y="-12" width="14" height="40" rx="7"/>
<rect x="16" y="-12" width="14" height="40" rx="7"/><rect x="36" y="-12" width="14" height="40" rx="7"/>
<ellipse cx="-4" cy="-20" rx="62" ry="30"/>
</g>
<ellipse cx="-10" cy="-26" rx="22" ry="14" fill="#fff" opacity=".85"/>
<circle cx="56" cy="-58" r="30" fill="#c98d4f" stroke="#8a5a2e" stroke-width="2.5"/>
<ellipse cx="84" cy="-48" rx="20" ry="14" fill="#f1d3ad" stroke="#8a5a2e" stroke-width="2.5"/>
<ellipse cx="100" cy="-54" rx="7" ry="5.5" fill="#2b2745"/>
<path d="M36 -80 Q14 -72 22 -38 Q34 -48 44 -62Z" fill="#7a4a22"/>
<circle data-pup-eye cx="64" cy="-66" r="5" fill="#2b2745"/>
<path data-pup-happy d="M58 -66 Q64 -72 70 -66" stroke="#2b2745" stroke-width="3" fill="none" stroke-linecap="round" opacity="0"/>
<path d="M80 -38 Q90 -32 98 -38" stroke="#2b2745" stroke-width="2.5" fill="none" stroke-linecap="round"/>
<path d="M86 -36 Q88 -24 94 -26 Q96 -32 94 -36Z" fill="#f07c8a"/>
<path d="M32 -40 Q42 -26 60 -30" stroke="#e0443a" stroke-width="7" fill="none" stroke-linecap="round"/>
</g>
</g>
<g data-ball>
<circle r="11" fill="#fff" stroke="#b9c4d0" stroke-width="2"/>
<path d="M-6 -9 Q-2 0 -6 9 M6 -9 Q2 0 6 9" stroke="#e0443a" stroke-width="2" fill="none"/>
</g>
<g data-fx></g>`;

/** The batter's shoulder, where the arms and bat turn. */
const SHOULDER = { x: 192, y: 200 };
/** The bat's sweet spot, from the shoulder, when the bat is level. */
const SWEET = { x: 100, y: 8 };
/** Where the ball leaves the machine, and where the bat meets it. */
const PITCH = { x: 446, y: 212 };
const HIT = { x: SHOULDER.x + SWEET.x, y: SHOULDER.y + SWEET.y };
/** The puppy's paws, out in the field, facing the batter. */
const PUP = { x: 830, y: 262 };
const LEAP = 105;
/** The puppy's mouth, from its paws, as drawn facing right; the puppy is drawn turned to face left. */
const MOUTH = { x: 96, y: -40 };
const CATCH = { x: PUP.x - MOUTH.x, y: PUP.y - LEAP + MOUTH.y };
/** The bat's angle at rest over the shoulder, and after the follow-through. */
const READY = -155;
const THROUGH = 40;
const ACTION_MS = 2200;
const FINALE_MS = 5000;

/** One pitch and swing, `t` ms from the pitch: the ball's place before the hit, and the bat's angle. */
function pitchAndSwing(t: number): { ball: { x: number; y: number } | null; bat: number } {
  const ball = t < 400 ? { x: PITCH.x + (HIT.x - PITCH.x) * (t / 400), y: PITCH.y + (HIT.y - PITCH.y) * (t / 400) } : null;
  let bat = READY;
  if (t >= 260 && t < 400) bat = READY + (0 - READY) * span(t, 260, 140) ** 2;
  else if (t >= 400 && t < 560) bat = THROUGH * easeOut(span(t, 400, 160));
  else if (t >= 560) bat = THROUGH + (READY - THROUGH) * easeOut(span(t, 900, 500));
  return { ball, bat };
}

export const batScene: SceneFactory = (root, ctx) => {
  root.innerHTML = MARKUP;
  const swingArms = q(root, '[data-swing]');
  const batter = q(root, '[data-batter]');
  const smile = q(root, '[data-batter-smile]');
  const wow = q(root, '[data-batter-wow]');
  const pup = q(root, '[data-pup]');
  const turn = q(root, '[data-pup-turn]');
  const tail = q(root, '[data-tail]');
  const eye = q(root, '[data-pup-eye]');
  const happyEye = q(root, '[data-pup-happy]');
  const ball = q(root, '[data-ball]');
  const fx = q(root, '[data-fx]');
  const bits = new Bits(fx);
  const crack = callout(fx, 300, 150, 'Crack!', '#8a5a2e');
  const woof = callout(fx, 830, 90, 'Woof!', '#8a5a2e');
  const homeRun = callout(fx, 480, 110, 'Home run!', '#e0443a', 42);

  return beatScene(ctx, { actionMs: ACTION_MS, finaleMs: FINALE_MS }, {
    reset: () => bits.clear(),
    draw(beat, dt) {
      let lift = 0;
      let crouch = 1;
      let spin = 0;
      let happy = false;
      let jump = 0;
      let bat = READY;
      let cheering = false;
      let wag = Math.sin(performance.now() / 260) * 8;
      let ballAt: { x: number; y: number } | null = null;
      let held = false;
      if (beat) {
        const t = beat.t;
        const first = pitchAndSwing(t);
        bat = first.bat;
        ballAt = first.ball;
        if (beat.once('pitch')) ctx.sound('pop');
        if (t >= 400 && beat.once('hit')) ctx.sound('crack');
        say(crack, t - 400, 500);
        // The hit ball arcs out to the field, where the puppy leaps to meet it.
        if (t >= 400 && t < 1200) {
          const k = span(t, 400, 800);
          ballAt = { x: HIT.x + (CATCH.x - HIT.x) * k, y: HIT.y + (CATCH.y - HIT.y) * k - 300 * k * (1 - k) };
        }
        if (t >= 760 && t < 900) crouch = 1 - 0.18 * Math.sin(span(t, 760, 140) * Math.PI);
        if (t >= 850 && t < 1550) lift = LEAP * Math.sin(span(t, 850, 700) * Math.PI);
        if (t >= 1200) {
          held = true;
          happy = true;
          wag = Math.sin(t / 70) * 22;
        }
        if (t >= 1550 && beat.once('woof')) ctx.sound('woof');
        say(woof, t - 1550);
        if (beat.final && t >= ACTION_MS) {
          const f = t - ACTION_MS;
          // A second pitch, and this time the ball sails over the fence.
          const second = pitchAndSwing(f);
          bat = second.bat;
          ballAt = second.ball;
          held = false;
          if (beat.once('pitch2')) ctx.sound('pop');
          if (f >= 400 && f < 1500) {
            const k = span(f, 400, 1100);
            ballAt = { x: HIT.x + 900 * k, y: HIT.y - 520 * k + 380 * k * k };
          }
          if (f >= 400 && beat.once('homer')) {
            ctx.sound('crack');
            setTimeout(() => ctx.sound('tada'), 450);
          }
          say(homeRun, f - 700, 1600);
          // The puppy flips for joy as the ball goes over; the batter jumps with the bat up.
          if (f >= 700 && f < 1700) {
            const k = span(f, 700, 1000);
            lift = 150 * Math.sin(k * Math.PI);
            spin = -360 * easeOut(k * 1.1);
          }
          if (f >= 900) {
            cheering = true;
            jump = 26 * Math.abs(Math.sin(((f - 900) / 420) * Math.PI));
            if (beat.once('stars')) bits.sparkle(480, 90, 18, 420);
          }
          happy = true;
        }
      }
      if (cheering) bat = -95;
      batter.setAttribute('transform', place(0, -jump));
      swingArms.setAttribute('transform', `translate(${SHOULDER.x} ${SHOULDER.y}) rotate(${bat.toFixed(1)})`);
      smile.setAttribute('opacity', cheering ? '0' : '1');
      wow.setAttribute('opacity', cheering ? '1' : '0');
      // The puppy is drawn facing right and turned round, so it looks back at the batter.
      pup.setAttribute('transform', place(PUP.x, PUP.y - lift, 0, -1, crouch));
      turn.setAttribute('transform', spin ? `rotate(${spin.toFixed(1)} 0 -30)` : '');
      tail.setAttribute('transform', `rotate(${wag.toFixed(1)} -58 -22)`);
      eye.setAttribute('opacity', happy ? '0' : '1');
      happyEye.setAttribute('opacity', happy ? '1' : '0');
      if (held) ballAt = { x: PUP.x - MOUTH.x, y: PUP.y - lift + MOUTH.y };
      if (ballAt) ball.setAttribute('transform', place(ballAt.x, ballAt.y));
      ball.setAttribute('opacity', ballAt ? '1' : '0');
      bits.step(dt);
    },
  });
};
