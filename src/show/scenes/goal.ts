// g is for goal: the striker kicks, the cat in goal dives the wrong way, and
// the ball flies into the net. The finale: the crowd jumps up and cheers.
import { beatScene, Bits, callout, place, say, span } from './beats.ts';
import { el, q, type SceneFactory } from './scene.ts';

const SHIRTS = ['#e0443a', '#3d8fd6', '#f6c343', '#9b7be8', '#5fae4e', '#f08a24'];
const SKINS = ['#f3c9a2', '#c98d64', '#8a5a3c', '#e8b48a'];

const MARKUP = `
<rect x="-1500" y="-1000" width="4000" height="1300" fill="#cdeefc"/>
<rect x="-1500" y="30" width="4000" height="110" fill="#8a97a8"/>
<g data-crowd></g>
<rect x="-1500" y="132" width="4000" height="14" fill="#5b6b7d"/>
<rect x="-1500" y="146" width="4000" height="1000" fill="#6fbf5a"/>
<g fill="#62b04e"><rect x="-1500" y="180" width="4000" height="22"/><rect x="-1500" y="236" width="4000" height="22"/></g>
<path d="M-1500 290 H2500" stroke="#fff" stroke-width="4"/>
<g data-net stroke="#fff" stroke-width="2" opacity=".85" fill="none">
<path data-net-back d="M780 150 L960 168 L960 280 L780 280"/>
<g data-net-grid></g>
</g>
<g data-keeper>
<g>
<path d="M-18 -10 L-22 22 M18 -10 L22 22" stroke="#2b2745" stroke-width="10" stroke-linecap="round"/>
<path d="M-30 -60 Q0 -72 30 -60 L26 -6 L-26 -6Z" fill="#2fa84f" stroke="#1f7a37" stroke-width="2"/>
<path d="M-30 -54 L-52 -82 M30 -54 L52 -82" stroke="#2fa84f" stroke-width="12" stroke-linecap="round"/>
<g fill="#f5efe2" stroke="#9aa7bd" stroke-width="2"><circle cx="-54" cy="-86" r="10"/><circle cx="54" cy="-86" r="10"/></g>
<path d="M-26 -112 L-20 -140 L-6 -118Z M26 -112 L20 -140 L6 -118Z" fill="#f08a24" stroke="#b8621a" stroke-width="2" stroke-linejoin="round"/>
<circle cy="-100" r="28" fill="#f08a24" stroke="#b8621a" stroke-width="2"/>
<path d="M-12 -128 L-8 -112 M0 -129 V-114 M12 -128 L8 -112" stroke="#b8621a" stroke-width="3" stroke-linecap="round"/>
<g data-keeper-eyes><ellipse cx="-10" cy="-104" rx="4" ry="5" fill="#2b2745"/><ellipse cx="10" cy="-104" rx="4" ry="5" fill="#2b2745"/></g>
<g data-keeper-dizzy opacity="0" stroke="#2b2745" stroke-width="2.5" stroke-linecap="round"><path d="M-14 -108 l8 8 m0 -8 l-8 8 M6 -108 l8 8 m0 -8 l-8 8"/></g>
<path d="M-4 -92 L0 -88 L4 -92Z" fill="#f08aa6"/>
<path d="M0 -88 Q-6 -82 -12 -86 M0 -88 Q6 -82 12 -86" stroke="#2b2745" stroke-width="2" fill="none" stroke-linecap="round"/>
<path d="M-14 -94 L-38 -98 M-14 -90 L-38 -86 M14 -94 L38 -98 M14 -90 L38 -86" stroke="#2b2745" stroke-width="1.5"/>
</g>
</g>
<g stroke="#fff" stroke-width="10" stroke-linecap="square" fill="none"><path d="M780 284 V150 H960 V284" stroke="#d9d6e6" stroke-width="12"/><path d="M780 284 V150 H960 V284"/></g>
<g data-striker>
<path d="M180 214 L176 268" stroke="#c98d64" stroke-width="11" stroke-linecap="round"/>
<ellipse cx="172" cy="272" rx="13" ry="6" fill="#2b2745"/>
<g data-kick-leg><path d="M196 214 L198 268" stroke="#c98d64" stroke-width="11" stroke-linecap="round"/><ellipse cx="206" cy="272" rx="13" ry="6" fill="#2b2745"/></g>
<rect x="170" y="204" width="38" height="22" rx="4" fill="#fff"/>
<path d="M166 150 Q189 140 212 150 L214 210 L164 210Z" fill="#e0443a" stroke="#9b2a22" stroke-width="2"/>
<text x="189" y="190" text-anchor="middle" font-size="22" font-weight="800" fill="#fff" font-family="system-ui,sans-serif">9</text>
<g data-arms><path d="M168 158 L152 196 M210 158 L226 196" stroke="#c98d64" stroke-width="10" stroke-linecap="round"/></g>
<g data-arms-up opacity="0"><path d="M168 156 L148 112 M210 156 L230 112" stroke="#c98d64" stroke-width="10" stroke-linecap="round"/></g>
<circle cx="190" cy="120" r="26" fill="#c98d64" stroke="#9a6542" stroke-width="2"/>
<path d="M164 118 Q164 90 192 92 Q218 94 216 116 Q204 104 190 106 Q174 106 164 118Z" fill="#2b2745"/>
<circle cx="202" cy="120" r="3.2" fill="#2b2745"/>
<path d="M196 132 Q204 138 212 130" stroke="#2b2745" stroke-width="2.5" fill="none" stroke-linecap="round"/>
</g>
<g data-ball>
<circle r="15" fill="#fff" stroke="#2b2745" stroke-width="2"/>
<path d="M0 -6 L6 -2 L4 5 L-4 5 L-6 -2Z" fill="#2b2745"/>
<path d="M0 -6 V-15 M6 -2 L14 -5 M4 5 L9 12 M-4 5 L-9 12 M-6 -2 L-14 -5" stroke="#2b2745" stroke-width="1.5"/>
</g>
<g data-fx></g>`;

/** The ball at the striker's foot, and where it hits the net, in the top corner. */
const SPOT = { x: 232, y: 262 };
const NET = { x: 920, y: 182 };
const KEEPER = { x: 870, y: 278 };
const ACTION_MS = 1900;
const FINALE_MS = 4600;

export const goalScene: SceneFactory = (root, ctx) => {
  root.innerHTML = MARKUP;
  const crowdLayer = q(root, '[data-crowd]');
  const fans = Array.from({ length: 22 }, (_, i) => {
        const x = -40 + i * 50 + (i % 2) * 8;
        const y = i % 2 ? 108 : 96;
        const g = el('g', {}, crowdLayer);
        const shirt = SHIRTS[i % SHIRTS.length]!;
        const skin = SKINS[(i * 3) % SKINS.length]!;
        const arms = el('path', { d: 'M-12 -6 L-22 -34 M12 -6 L22 -34', stroke: skin, 'stroke-width': 7, 'stroke-linecap': 'round', opacity: 0 }, g);
        el('path', { d: 'M-18 30 Q-18 -6 0 -8 Q18 -6 18 30Z', fill: shirt }, g);
        el('circle', { cy: -20, r: 14, fill: skin }, g);
        g.setAttribute('transform', place(x, y));
        return { g, arms, x, y, phase: Math.random() * Math.PI * 2 };
      });
  const grid = q(root, '[data-net-grid]');
  const gridLines: SVGElement[] = [];
  for (let i = 1; i < 6; i++) gridLines.push(el('path', {}, grid));
  for (let i = 1; i < 5; i++) gridLines.push(el('path', {}, grid));
  const kickLeg = q(root, '[data-kick-leg]');
  const striker = q(root, '[data-striker]');
  const arms = q(root, '[data-arms]');
  const armsUp = q(root, '[data-arms-up]');
  const keeper = q(root, '[data-keeper]');
  const keeperEyes = q(root, '[data-keeper-eyes]');
  const dizzy = q(root, '[data-keeper-dizzy]');
  const ball = q(root, '[data-ball]');
  const fx = q(root, '[data-fx]');
  const bits = new Bits(fx);
  const goalWord = callout(fx, 560, 110, 'GOAL!', '#e0443a', 44);

  /** Draws the net, its back pushed out by `bulge` where the ball hits. */
  const drawNet = (bulge: number) => {
    const b = bulge * 30;
    gridLines.forEach((line, i) => {
      if (i < 5) {
        const k = (i + 1) / 6;
        const x = 780 + 180 * k;
        line.setAttribute('d', `M${x} ${150 + 18 * k} Q${x + b * 0.6} 230 ${x} 280`);
      } else {
        const k = (i - 4) / 5;
        const y = 150 + 130 * k;
        line.setAttribute('d', `M780 ${y} Q870 ${y + b * 0.5} 960 ${y + 18 * (1 - k)}`);
      }
    });
    q(root, '[data-net-back]').setAttribute('d', `M780 150 L960 168 Q${960 + b} 224 960 280 L780 280`);
  };

  return beatScene(ctx, { actionMs: ACTION_MS, finaleMs: FINALE_MS }, {
    reset: () => bits.clear(),
    draw(beat, dt) {
      let leg = 0;
      let ballAt = SPOT;
      let spin = 0;
      let bulge = 0;
      let dive = 0;
      let cheering = false;
      let jump = 0;
      if (beat) {
        const t = beat.t;
        // A swing back, and the kick.
        if (t < 260) leg = 40 * span(t, 0, 260);
        else if (t < 360) leg = 40 - 95 * span(t, 260, 100);
        else if (t < 700) leg = -55 * (1 - span(t, 360, 340));
        if (t >= 360 && beat.once('kick')) ctx.sound('kick');
        if (t >= 360 && t < 860) {
          const k = span(t, 360, 500);
          ballAt = { x: SPOT.x + (NET.x - SPOT.x) * k, y: SPOT.y + (NET.y - SPOT.y) * k - 120 * k * (1 - k) };
          spin = k * 720;
        } else if (t >= 860) {
          // Into the net, then it drops to the grass inside the goal.
          const k = span(t, 860, 400);
          ballAt = { x: NET.x + 10 * k, y: NET.y + (268 - NET.y) * k * k };
          bulge = Math.sin(span(t, 860, 600) * Math.PI);
        }
        if (t >= 860 && beat.once('net')) ctx.sound('whoosh');
        // The keeper dives the wrong way, then gets up a bit dizzy.
        if (t >= 420 && t < 1300) dive = Math.sin(span(t, 420, 880) * Math.PI);
        say(goalWord, t - 860, 700);
        if (beat.final && t >= ACTION_MS) {
          const f = t - ACTION_MS;
          cheering = true;
          jump = 30 * Math.abs(Math.sin((f / 380) * Math.PI));
          ballAt = { x: NET.x + 10, y: 268 };
          if (beat.once('cheer')) {
            ctx.sound('cheer');
            setTimeout(() => ctx.sound('tada'), 300);
          }
          if (Math.floor(f / 120) !== Math.floor((f - dt * 1000) / 120) && f < 2000) {
            bits.add('rect', { x: -5, y: -3, width: 10, height: 6, fill: SHIRTS[Math.floor(Math.random() * SHIRTS.length)]! }, { x: Math.random() * 1000, y: -10, vx: (Math.random() - 0.5) * 60, vy: 80 + Math.random() * 60, g: 40, life: 2.4, spin: 300 });
          }
          say(goalWord, f, 2000);
        }
      }
      kickLeg.setAttribute('transform', `rotate(${leg.toFixed(1)} 196 214)`);
      ball.setAttribute('transform', place(ballAt.x, ballAt.y, spin));
      drawNet(bulge);
      keeper.setAttribute('transform', place(KEEPER.x - 50 * dive, KEEPER.y - 10 * dive, -70 * dive));
      const giddy = !!beat && beat.t > 900 && beat.t < 1700;
      keeperEyes.setAttribute('opacity', giddy ? '0' : '1');
      dizzy.setAttribute('opacity', giddy ? '1' : '0');
      striker.setAttribute('transform', place(0, -jump));
      arms.setAttribute('opacity', cheering ? '0' : '1');
      armsUp.setAttribute('opacity', cheering ? '1' : '0');
      const now = performance.now();
      for (const fan of fans) {
        const hop = cheering ? 14 * Math.abs(Math.sin(now / 200 + fan.phase)) : 0;
        fan.g.setAttribute('transform', place(fan.x, fan.y - hop));
        fan.arms.setAttribute('opacity', cheering ? '1' : '0');
      }
      bits.step(dt);
    },
  });
};
