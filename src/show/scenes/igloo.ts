// i is for igloo: a seal in a bobble hat pops out of the igloo door, claps
// its flippers, says ork ork, and slides back in. The finale: three seals
// pop out one after another and clap together in the falling snow.
import { beatScene, Bits, callout, place, say, span } from './beats.ts';
import { easeOut, q, type SceneFactory } from './scene.ts';

function seal(hat: string): string {
  return `<g data-seal opacity="0"><g data-seal-body>
<path d="M-60 0 Q-74 -10 -84 -2 Q-80 8 -62 6Z" fill="#7d8ca3" stroke="#56627a" stroke-width="2"/>
<path d="M-62 4 Q-60 -40 -10 -62 Q14 -72 26 -70 Q40 -40 30 0Z" fill="#9aa9c0" stroke="#56627a" stroke-width="3" stroke-linejoin="round"/>
<circle cx="22" cy="-82" r="28" fill="#9aa9c0" stroke="#56627a" stroke-width="3"/>
<ellipse cx="44" cy="-74" rx="14" ry="10" fill="#c3cede"/>
<ellipse cx="54" cy="-80" rx="6" ry="4.5" fill="#2b2745"/>
<g data-seal-eyes><circle cx="26" cy="-92" r="4.5" fill="#2b2745"/></g>
<path data-seal-happy d="M20 -92 Q26 -99 32 -92" stroke="#2b2745" stroke-width="3" fill="none" stroke-linecap="round" opacity="0"/>
<path d="M44 -72 L66 -76 M44 -70 L66 -68" stroke="#56627a" stroke-width="1.5"/>
<path d="M-4 -104 Q20 -128 44 -104Z" fill="${hat}"/><rect x="-6" y="-108" width="52" height="8" rx="4" fill="#fff"/><circle cx="20" cy="-118" r="8" fill="#fff"/>
<g data-flipper><path d="M10 -36 Q34 -30 40 -14 Q24 -14 6 -26Z" fill="#7d8ca3" stroke="#56627a" stroke-width="2"/></g>
</g></g>`;
}

const MARKUP = `
<rect x="-1500" y="-1000" width="4000" height="1300" fill="#cfe4f6"/>
<g fill="#fff" opacity=".9"><path d="M-40 200 L120 90 L260 200Z"/><path d="M740 200 L880 80 L1040 200Z"/></g>
<g fill="#eaf3fb"><path d="M60 132 L120 90 L176 132 L150 124 L120 136 L92 124Z"/><path d="M828 124 L880 80 L936 124 L908 116 L880 128 L852 116Z"/></g>
<rect x="-1500" y="250" width="4000" height="1000" fill="#f4f9fe"/>
<path d="M-1500 252 Q-500 236 500 252 T2500 252" stroke="#dbe8f4" stroke-width="5" fill="none"/>
<g>
<path d="M260 272 A170 150 0 0 1 600 272Z" fill="#fff" stroke="#b9cde0" stroke-width="4"/>
<g stroke="#c7d8ea" stroke-width="3" fill="none">
<path d="M276 230 H584 M304 186 H556 M346 150 H514 M398 128 H462"/>
<path d="M330 272 V230 M410 272 V230 M490 272 V230 M370 230 V186 M450 230 V186 M530 230 V186 M410 186 V150 M490 186 V150 M430 150 V128"/>
</g>
<path d="M520 272 V214 Q560 180 600 214 V272Z" fill="#fff" stroke="#b9cde0" stroke-width="4"/>
<path data-door d="M534 272 V222 Q560 198 586 222 V272Z" fill="#2b3a55"/>
</g>
${seal('#e0443a')}${seal('#3d8fd6')}${seal('#2fa84f')}
<g data-fx></g>`;

/** The door, where seals come from, and where each one stands once out. */
const DOOR = { x: 560, y: 270 };
const SPOTS = [680, 790, 900];
const ACTION_MS = 2000;
const FINALE_MS = 5400;

/** A seal's way out and back: 0 in the door, 1 out on the snow. */
function out(t: number, start: number, back: number): number {
  if (t < start) return 0;
  if (t < start + 350) return easeOut(span(t, start, 350));
  if (t < back) return 1;
  return 1 - span(t, back, 350);
}

export const iglooScene: SceneFactory = (root, ctx) => {
  root.innerHTML = MARKUP;
  const seals = [...root.querySelectorAll<SVGElement>('[data-seal]')].map((g) => ({
    g,
    body: q(g, '[data-seal-body]'),
    flipper: q(g, '[data-flipper]'),
    eyes: q(g, '[data-seal-eyes]'),
    happy: q(g, '[data-seal-happy]'),
  }));
  const fx = q(root, '[data-fx]');
  const bits = new Bits(fx);
  const ork = callout(fx, 700, 70, 'Ork ork!', '#56627a');
  const hooray = callout(fx, 780, 60, 'Ork ork ork!', '#3d8fd6', 36);

  /** Places seal `i`, `k` of the way out to `spot`, clapping when `clap`. */
  const pose = (i: number, k: number, spot: number, clap: boolean, now: number) => {
    const s = seals[i]!;
    s.g.setAttribute('opacity', k > 0 ? '1' : '0');
    const x = DOOR.x + (spot - DOOR.x) * k;
    const hop = 30 * Math.sin(k * Math.PI);
    s.g.setAttribute('transform', place(x, DOOR.y - hop, 0, 0.35 + 0.65 * k));
    const c = clap ? Math.abs(Math.sin(now / 110)) : 0;
    s.flipper.setAttribute('transform', `rotate(${(-50 * c).toFixed(1)} 10 -30)`);
    s.eyes.setAttribute('opacity', clap ? '0' : '1');
    s.happy.setAttribute('opacity', clap ? '1' : '0');
    s.body.setAttribute('transform', clap ? `rotate(${(4 * Math.sin(now / 160 + i)).toFixed(1)} 0 0)` : '');
  };

  return beatScene(ctx, { actionMs: ACTION_MS, finaleMs: FINALE_MS }, {
    reset: () => bits.clear(),
    draw(beat, dt) {
      const now = performance.now();
      if (!beat) {
        for (let i = 0; i < seals.length; i++) pose(i, 0, SPOTS[i]!, false, now);
        bits.step(dt);
        return;
      }
      const t = beat.t;
      if (!beat.final) {
        pose(0, out(t, 0, 1550), SPOTS[0]!, t > 400 && t < 1400, now);
        for (let i = 1; i < seals.length; i++) pose(i, 0, SPOTS[i]!, false, now);
        if (t >= 120 && beat.once('pop')) ctx.sound('pop');
        if (t >= 500 && beat.once('ork')) ctx.sound('ork');
        say(ork, t - 500, 800);
      } else {
        // The finale's three seals stay out, each one a little after the last.
        for (let i = 0; i < seals.length; i++) {
          const start = i * 500;
          pose(i, out(t, start, FINALE_MS - 450), SPOTS[i]!, t > start + 400 && t < FINALE_MS - 500, now);
          if (t >= start + 120 && beat.once(`pop${i}`)) ctx.sound('pop');
        }
        if (t >= 1500 && beat.once('ork')) {
          ctx.sound('ork');
          ctx.sound('tada');
        }
        if (t > 1500 && t < 4400 && Math.floor(t / 110) !== Math.floor((t - dt * 1000) / 110)) {
          bits.add('circle', { r: 3 + Math.random() * 4, fill: '#fff', stroke: '#c7d8ea' }, { x: Math.random() * 1000, y: -10, vx: (Math.random() - 0.5) * 30, vy: 60 + Math.random() * 40, g: 0, life: 4 });
        }
        say(hooray, t - 1500, 2400);
      }
      bits.step(dt);
    },
  });
};
