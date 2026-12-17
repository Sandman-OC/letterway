// m is for monkey: the monkey swings from vine to vine, ooh ooh. The finale:
// it picks a banana, swings with it twice more and eats it.
import { beatScene, Bits, callout, place, say, span } from './beats.ts';
import { easeOut, heartPath, q, type SceneFactory } from './scene.ts';

const VINES = [200, 500, 800];
const TOP = -20;
const LENGTH = 120;

const MARKUP = `
<rect x="-1500" y="-1000" width="4000" height="1300" fill="#d4f0c4"/>
<g fill="#a6d98c"><ellipse cx="60" cy="230" rx="120" ry="90"/><ellipse cx="350" cy="250" rx="140" ry="70"/><ellipse cx="660" cy="240" rx="130" ry="80"/><ellipse cx="950" cy="230" rx="130" ry="90"/></g>
<rect x="-1500" y="288" width="4000" height="1000" fill="#7cc66a"/>
<g fill="#5fae4e"><ellipse cx="120" cy="290" rx="60" ry="14"/><ellipse cx="560" cy="294" rx="70" ry="14"/><ellipse cx="900" cy="290" rx="60" ry="12"/></g>
<rect x="-1500" y="-1000" width="4000" height="1010" fill="#4e9e48"/>
<g fill="#4e9e48"><ellipse cx="100" cy="10" rx="120" ry="34"/><ellipse cx="350" cy="16" rx="110" ry="30"/><ellipse cx="620" cy="12" rx="130" ry="34"/><ellipse cx="880" cy="16" rx="120" ry="30"/></g>
<g data-vines></g>
<g data-monkey>
<g data-monkey-face>
<path d="M-6 120 Q-50 150 -30 180 Q-20 190 -12 178" stroke="#7a4a22" stroke-width="7" fill="none" stroke-linecap="round"/>
<path d="M-12 120 L-20 168 M6 120 L18 166" stroke="#8a5a2e" stroke-width="11" stroke-linecap="round"/>
<ellipse cx="-22" cy="170" rx="10" ry="6" fill="#d8b483"/><ellipse cx="20" cy="168" rx="10" ry="6" fill="#d8b483"/>
<path d="M0 0 L-4 46" stroke="#8a5a2e" stroke-width="11" stroke-linecap="round"/>
<ellipse cx="0" cy="-2" rx="8" ry="7" fill="#d8b483"/>
<ellipse cx="-2" cy="96" rx="25" ry="32" fill="#8a5a2e" stroke="#5b3a1f" stroke-width="2.5"/>
<ellipse cx="0" cy="100" rx="15" ry="20" fill="#d8b483"/>
<g data-free-arm><path d="M12 80 Q30 96 30 116" stroke="#8a5a2e" stroke-width="11" fill="none" stroke-linecap="round"/><ellipse cx="30" cy="120" rx="8" ry="7" fill="#d8b483"/>
<g data-banana opacity="0"><path d="M24 118 Q30 146 58 150 Q46 140 40 116Z" fill="#f6c343" stroke="#c9961c" stroke-width="2.5" stroke-linejoin="round"/><path d="M38 114 l4 -6" stroke="#7a4a22" stroke-width="3" stroke-linecap="round"/></g>
</g>
<circle cx="-24" cy="50" r="10" fill="#8a5a2e"/><circle cx="-24" cy="50" r="5" fill="#d8b483"/>
<circle cx="20" cy="50" r="10" fill="#8a5a2e"/><circle cx="20" cy="50" r="5" fill="#d8b483"/>
<circle cx="-2" cy="54" r="24" fill="#8a5a2e" stroke="#5b3a1f" stroke-width="2.5"/>
<path d="M-18 56 Q-18 38 -6 42 Q-2 46 2 42 Q14 38 14 56 Q14 72 -2 72 Q-18 72 -18 56Z" fill="#d8b483"/>
<g data-monkey-eyes><circle cx="-8" cy="50" r="3.5" fill="#2b2745"/><circle cx="6" cy="50" r="3.5" fill="#2b2745"/></g>
<g data-monkey-happy opacity="0" stroke="#2b2745" stroke-width="2.5" fill="none" stroke-linecap="round"><path d="M-12 51 Q-8 46 -4 51"/><path d="M2 51 Q6 46 10 51"/></g>
<path data-monkey-smile d="M-8 62 Q-2 68 4 62" stroke="#2b2745" stroke-width="2.5" fill="none" stroke-linecap="round"/>
<ellipse data-monkey-ooh cx="-2" cy="64" rx="4" ry="5" fill="#2b2745" opacity="0"/>
</g>
</g>
<g data-fx></g>`;

/** Where a vine's end is, swung `deg` degrees (positive to the right). */
function vineEnd(i: number, deg: number): { x: number; y: number } {
  const r = (deg * Math.PI) / 180;
  return { x: VINES[i]! + LENGTH * Math.sin(r), y: TOP + LENGTH * Math.cos(r) };
}

/** The vine after `cur` going `dir` (1 right, -1 left), turning round at either end. */
function next(cur: number, dir: number): { to: number; dir: number } {
  const d = cur + dir < 0 || cur + dir >= VINES.length ? -dir : dir;
  return { to: cur + d, dir: d };
}

/** One swing, `k` (0 to 1) of the way through: the vine held, its angle, and the hand when flying. */
interface Pose {
  hand: { x: number; y: number };
  /** The monkey's lean, in degrees. */
  lean: number;
  angles: number[];
}

function swing(k: number, from: number, to: number): Pose {
  const s = to > from ? 1 : -1;
  const angles = VINES.map(() => 0);
  const RELEASE = 45;
  if (k < 0.14) {
    angles[from] = -s * 20 * easeOut(k / 0.14);
  } else if (k < 0.33) {
    const j = (k - 0.14) / 0.19;
    angles[from] = -s * 20 + s * (RELEASE + 20) * (1 - Math.cos(j * Math.PI)) * 0.5;
  } else if (k < 0.47) {
    // Let go at the top of the swing and fly across to the next vine's end.
    const j = (k - 0.33) / 0.14;
    const a = vineEnd(from, s * RELEASE);
    const b = vineEnd(to, -s * RELEASE);
    angles[from] = s * RELEASE * (1 - j);
    angles[to] = -s * RELEASE;
    return { hand: { x: a.x + (b.x - a.x) * j, y: a.y + (b.y - a.y) * j - 50 * Math.sin(j * Math.PI) }, lean: s * 20, angles };
  } else {
    const j = (k - 0.47) / 0.53;
    angles[from] = 0;
    angles[to] = -s * RELEASE * Math.cos(j * Math.PI * 1.5) * (1 - j);
  }
  const held = k < 0.33 ? from : to;
  return { hand: vineEnd(held, angles[held]!), lean: -angles[held]!, angles };
}

const ACTION_MS = 1800;
const SWING2_MS = 1000;
const FINALE_MS = ACTION_MS + 400 + 2 * SWING2_MS + 1400;

export const monkeyScene: SceneFactory = (root, ctx) => {
  root.innerHTML = MARKUP;
  const vineLayer = q(root, '[data-vines]');
  vineLayer.innerHTML = VINES.map(() => '<g><path stroke="#3f8a35" stroke-width="7" fill="none" stroke-linecap="round"/><path fill="#5fae4e" d="M0 0"/></g>').join('');
  const vines = [...vineLayer.children].map((g) => ({ line: g.children[0] as SVGElement, leaves: g.children[1] as SVGElement }));
  const monkey = q(root, '[data-monkey]');
  const face = q(root, '[data-monkey-face]');
  const banana = q(root, '[data-banana]');
  const freeArm = q(root, '[data-free-arm]');
  const eyes = q(root, '[data-monkey-eyes]');
  const happy = q(root, '[data-monkey-happy]');
  const smile = q(root, '[data-monkey-smile]');
  const ooh = q(root, '[data-monkey-ooh]');
  const fx = q(root, '[data-fx]');
  const bits = new Bits(fx);
  const oohWord = callout(fx, 500, 80, 'Ooh ooh!', '#7a4a22');
  const yum = callout(fx, 500, 80, 'Yum yum!', '#c9961c', 38);
  let cur = 0;
  let dir = 1;

  return beatScene(ctx, { actionMs: ACTION_MS, finaleMs: FINALE_MS }, {
    reset() {
      bits.clear();
      cur = 0;
      dir = 1;
    },
    ended(final) {
      for (let i = 0; i < (final ? 3 : 1); i++) ({ to: cur, dir } = next(cur, dir));
    },
    draw(beat, dt) {
      let pose: Pose = { hand: vineEnd(cur, 0), lean: 0, angles: VINES.map(() => 0) };
      let facing = dir;
      let holding = false;
      let cheering = false;
      let eaten = 0;
      if (beat) {
        const t = beat.t;
        const first = next(cur, dir);
        facing = first.dir;
        pose = swing(Math.min(1, t / ACTION_MS), cur, first.to);
        if (t >= 150 && beat.once('ooh')) ctx.sound('hoot');
        if (t >= 600 && beat.once('let-go')) ctx.sound('whoosh');
        say(oohWord, t - 200, 800);
        if (beat.final && t >= ACTION_MS) {
          const f = t - ACTION_MS;
          // A banana pops into the free hand, two more swings, then it is eaten.
          holding = true;
          if (beat.once('banana')) {
            ctx.sound('pop');
            bits.sparkle(pose.hand.x + 40 * facing, pose.hand.y + 120, 6, 40);
          }
          const second = next(first.to, first.dir);
          const third = next(second.to, second.dir);
          if (f >= 400 && f < 400 + SWING2_MS) {
            facing = second.dir;
            pose = swing(span(f, 400, SWING2_MS), first.to, second.to);
            if (beat.once('swing2')) ctx.sound('whoosh');
          } else if (f >= 400 + SWING2_MS) {
            facing = third.dir;
            pose = swing(span(f, 400 + SWING2_MS, SWING2_MS), second.to, third.to);
            if (beat.once('swing3')) ctx.sound('whoosh');
          }
          const eat = 400 + 2 * SWING2_MS;
          if (f >= eat) {
            eaten = span(f, eat, 900);
            cheering = true;
            if (beat.once('yum')) {
              ctx.sound('hoot');
              setTimeout(() => ctx.sound('tada'), 600);
            }
            if (f < eat + 1200 && Math.floor(f / 240) !== Math.floor((f - dt * 1000) / 240)) {
              bits.add('path', { d: heartPath(0, 0, 9), fill: '#f08aa6' }, { x: pose.hand.x + (Math.random() - 0.5) * 80, y: pose.hand.y + 30, vx: 0, vy: -60, g: 0, life: 1.3 });
            }
          }
          say(yum, f - eat, 1100);
        }
      }
      vines.forEach((v, i) => {
        const end = vineEnd(i, pose.angles[i]!);
        const x0 = VINES[i]!;
        // A slight bow in the vine, away from the way it swings.
        const mx = (x0 + end.x) / 2 - (end.x - x0) * 0.08;
        const my = (TOP + end.y) / 2;
        v.line.setAttribute('d', `M${x0} ${TOP} Q${mx.toFixed(1)} ${my.toFixed(1)} ${end.x.toFixed(1)} ${end.y.toFixed(1)}`);
        v.leaves.setAttribute('d', `M${mx.toFixed(1)} ${my.toFixed(1)} q14 -6 18 6 q-12 6 -18 -6Z M${end.x.toFixed(1)} ${(end.y - 20).toFixed(1)} q-14 -6 -18 6 q12 6 18 -6Z`);
      });
      monkey.setAttribute('transform', place(pose.hand.x, pose.hand.y, pose.lean));
      face.setAttribute('transform', `scale(${facing} 1)`);
      banana.setAttribute('opacity', holding && eaten < 1 ? '1' : '0');
      banana.setAttribute('transform', eaten ? `translate(30 120) scale(${(1 - eaten).toFixed(2)}) translate(-30 -120)` : '');
      freeArm.setAttribute('transform', cheering ? 'rotate(-150 12 80)' : '');
      const glad = !!beat;
      eyes.setAttribute('opacity', glad ? '0' : '1');
      happy.setAttribute('opacity', glad ? '1' : '0');
      const hooting = !!beat && (beat.t < 900 || cheering);
      smile.setAttribute('opacity', hooting ? '0' : '1');
      ooh.setAttribute('opacity', hooting ? '1' : '0');
      bits.step(dt);
    },
  });
};
