// f is for frog: the frog leaps off its lily pad, snaps up the buzzing fly
// with its tongue and lands with a ribbit. The finale: a big belly flop into
// the pond, and it pops up again.
import { beatScene, Bits, callout, place, say, span } from './beats.ts';
import { easeIn, el, q, type SceneFactory } from './scene.ts';

const MARKUP = `
<rect x="-1500" y="-1000" width="4000" height="1300" fill="#d8f2e4"/>
<g fill="#9fd8a8"><ellipse cx="80" cy="200" rx="140" ry="60"/><ellipse cx="930" cy="190" rx="150" ry="70"/></g>
<g stroke="#5fae4e" stroke-width="6" stroke-linecap="round"><path d="M70 220 V120 M100 220 V140 M900 220 V110 M930 220 V130"/></g>
<g fill="#8a5a2e"><ellipse cx="70" cy="114" rx="8" ry="20"/><ellipse cx="900" cy="104" rx="8" ry="20"/></g>
<rect x="-1500" y="222" width="4000" height="1000" fill="#6cc3d5"/>
<path d="M-1500 222 H2500" stroke="#a9e4ef" stroke-width="5"/>
<g stroke="#a9e4ef" stroke-width="4" stroke-linecap="round" opacity=".8"><path d="M150 262 h40 M330 300 h50 M760 286 h44 M880 312 h30"/></g>
<g>
<path d="M410 236 A92 22 0 1 0 592 236 L500 236Z" fill="#5fae4e" stroke="#3f8a35" stroke-width="3"/>
<g fill="#f08aa6"><ellipse cx="640" cy="232" rx="16" ry="8"/></g><circle cx="640" cy="226" r="7" fill="#f6c343"/>
</g>
<g data-frog>
<g data-frog-turn>
<g fill="#5fae4e" stroke="#2f7a2f" stroke-width="3" stroke-linejoin="round">
<path d="M-58 -6 Q-80 -4 -74 10 L-34 10Z"/><path d="M58 -6 Q80 -4 74 10 L34 10Z"/>
<ellipse cx="0" cy="-34" rx="58" ry="42"/>
<circle cx="-30" cy="-76" r="20"/><circle cx="30" cy="-76" r="20"/>
</g>
<ellipse cx="0" cy="-22" rx="36" ry="24" fill="#d9f2b4"/>
<circle cx="-30" cy="-78" r="11" fill="#fff"/><circle cx="30" cy="-78" r="11" fill="#fff"/>
<g data-frog-eyes><circle cx="-27" cy="-78" r="6" fill="#2b2745"/><circle cx="33" cy="-78" r="6" fill="#2b2745"/></g>
<path d="M-30 -50 Q0 -30 30 -50" stroke="#2f7a2f" stroke-width="3.5" fill="none" stroke-linecap="round"/>
<ellipse data-frog-cheek cx="0" cy="-40" rx="0" ry="0" fill="#c8eba0"/>
<g fill="#f29a9a" opacity=".6"><circle cx="-42" cy="-50" r="7"/><circle cx="42" cy="-50" r="7"/></g>
</g>
</g>
<path data-tongue stroke="#e0607a" stroke-width="8" stroke-linecap="round" fill="none" opacity="0"/>
<g data-fly>
<g fill="#e8f6ff" stroke="#9aa7bd" stroke-width="1.5" opacity=".9"><ellipse data-wing-a cx="-6" cy="-8" rx="9" ry="5"/><ellipse data-wing-b cx="6" cy="-8" rx="9" ry="5"/></g>
<circle r="7" fill="#2b2745"/><circle cx="4" cy="-2" r="2" fill="#fff"/>
</g>
<rect x="-1500" y="264" width="4000" height="1000" fill="#6cc3d5"/>
<g data-fx></g>`;

/** The frog's feet on the lily pad. */
const PAD = { x: 500, y: 232 };
/** Its mouth, from its feet. */
const MOUTH_Y = -44;
const LEAP = 120;
/** Where the finale's belly flop lands. */
const FLOP = { x: 720, y: 268 };
const ACTION_MS = 1900;
const FINALE_MS = 5200;

/** The fly's loop in the air, at `ms`. */
function flyAt(ms: number): { x: number; y: number } {
  const w = ms / 900;
  return { x: 540 + 150 * Math.sin(w), y: 80 + 28 * Math.sin(2 * w) };
}

export const frogScene: SceneFactory = (root, ctx) => {
  root.innerHTML = MARKUP;
  const frog = q(root, '[data-frog]');
  const turn = q(root, '[data-frog-turn]');
  const eyes = q(root, '[data-frog-eyes]');
  const cheek = q(root, '[data-frog-cheek]');
  const tongue = q(root, '[data-tongue]');
  const fly = q(root, '[data-fly]');
  const wingA = q(root, '[data-wing-a]');
  const wingB = q(root, '[data-wing-b]');
  const fx = q(root, '[data-fx]');
  const bits = new Bits(fx);
  const ribbit = callout(fx, 380, 130, 'Ribbit!', '#2f7a2f');
  const splash = callout(fx, 720, 110, 'SPLASH!', '#3d8fd6', 40);
  /** The clock the fly keeps, so it carries on its loop between actions. */
  let clock = 0;
  const ripples: SVGElement[] = [];
  /** Where the tongue met the fly, which it pulls back from. */
  let caughtAt = flyAt(0);

  return beatScene(ctx, { actionMs: ACTION_MS, finaleMs: FINALE_MS }, {
    reset() {
      bits.clear();
      for (const r of ripples.splice(0)) r.remove();
    },
    draw(beat, dt) {
      clock += dt * 1000;
      let x = PAD.x;
      let lift = 0;
      let squash = 1;
      let spin = 0;
      let hidden = false;
      let flyShown = true;
      let flyFade = 1;
      let tongueTo: { x: number; y: number } | null = null;
      let gulp = 0;
      if (beat) {
        const t = beat.t;
        if (t < 200) squash = 1 - 0.2 * Math.sin((t / 200) * Math.PI);
        if (t >= 150 && t < 950) lift = LEAP * Math.sin(span(t, 150, 800) * Math.PI);
        if (t >= 150 && beat.once('leap')) ctx.sound('boing');
        // The tongue flicks out to the fly at the top of the leap and pulls it in.
        const f = flyAt(clock);
        if (t >= 450 && t < 560) tongueTo = f;
        else if (t >= 560 && t < 660) {
          const k = span(t, 560, 100);
          const from = caughtAt;
          tongueTo = { x: from.x + (x - from.x) * k, y: from.y + (PAD.y - lift + MOUTH_Y - from.y) * k };
        }
        if (t >= 450 && t < 560) caughtAt = f;
        if (t >= 560 && beat.once('caught')) ctx.sound('catch');
        if (t >= 560 && t < 1400) flyShown = false;
        if (t >= 1400) flyFade = span(t, 1400, 400);
        if (t >= 950 && t < 1100) squash = 1 - 0.2 * Math.sin(span(t, 950, 150) * Math.PI);
        if (t >= 1050 && t < 1600) gulp = Math.sin(span(t, 1050, 550) * Math.PI);
        if (t >= 1050 && beat.once('ribbit')) ctx.sound('ribbit');
        say(ribbit, t - 1050, 600);
        if (beat.final && t >= ACTION_MS) {
          const g = t - ACTION_MS;
          // Up high, a turn to lie flat, and down belly first.
          if (g < 200) squash = 1 - 0.25 * Math.sin((g / 200) * Math.PI);
          if (g >= 150 && g < 1150) {
            const k = span(g, 150, 1000);
            x = PAD.x + (FLOP.x - PAD.x) * k;
            const top = 130;
            lift = k < 0.5 ? top * Math.sin(k * Math.PI) : top * Math.sin(k * Math.PI) - (FLOP.y - PAD.y) * easeIn((k - 0.5) * 2);
            spin = 90 * span(g, 450, 400);
            if (beat.once('leap2')) ctx.sound('boing');
          }
          if (g >= 1150 && g < 2100) {
            hidden = true;
            x = FLOP.x;
          }
          if (g >= 1150 && beat.once('splash')) {
            ctx.sound('splash');
            for (let i = 0; i < 18; i++) {
              bits.add('circle', { r: 4 + Math.random() * 5, fill: '#a9e4ef' }, { x: FLOP.x + (Math.random() - 0.5) * 60, y: FLOP.y - 10, vx: (Math.random() - 0.5) * 360, vy: -260 - Math.random() * 220, g: 900, life: 1 });
            }
            for (let i = 0; i < 3; i++) ripples.push(el('ellipse', { cx: FLOP.x, cy: 268, rx: 10, ry: 3, fill: 'none', stroke: '#fff', 'stroke-width': 3 }, fx));
          }
          ripples.forEach((r, i) => {
            const k = span(g, 1150 + i * 220, 1100);
            r.setAttribute('rx', (10 + 110 * k).toFixed(1));
            r.setAttribute('ry', (3 + 16 * k).toFixed(1));
            r.setAttribute('opacity', (1 - k).toFixed(2));
          });
          say(splash, g - 1150, 1200);
          // Up it pops, and hops back to its pad.
          if (g >= 2100 && g < 2700) {
            x = FLOP.x;
            lift = -36 + 36 * span(g, 2100, 300);
          }
          if (g >= 2700 && g < 3300) {
            const k = span(g, 2700, 600);
            x = FLOP.x + (PAD.x - FLOP.x) * k;
            lift = 90 * Math.sin(k * Math.PI);
          }
          if (g >= 3300 && beat.once('home')) {
            ctx.sound('ribbit');
            ctx.sound('tada');
            bits.sparkle(PAD.x, 120, 14, 260);
          }
        }
      }
      frog.setAttribute('transform', place(x, PAD.y - lift, 0, 1 / squash, squash));
      frog.setAttribute('opacity', hidden ? '0' : '1');
      turn.setAttribute('transform', spin ? `rotate(${spin.toFixed(1)} 0 -34)` : '');
      cheek.setAttribute('rx', (gulp * 24).toFixed(1));
      cheek.setAttribute('ry', (gulp * 14).toFixed(1));
      eyes.setAttribute('transform', gulp ? `translate(0 ${(gulp * 3).toFixed(1)})` : '');
      if (tongueTo) {
        const m = { x, y: PAD.y - lift + MOUTH_Y };
        tongue.setAttribute('d', `M${m.x.toFixed(1)} ${m.y.toFixed(1)} L${tongueTo.x.toFixed(1)} ${tongueTo.y.toFixed(1)}`);
        tongue.setAttribute('opacity', '1');
      } else tongue.setAttribute('opacity', '0');
      const f = flyAt(clock);
      const buzz = Math.sin(clock / 18);
      fly.setAttribute('transform', place(f.x, f.y + buzz * 1.5));
      fly.setAttribute('opacity', flyShown ? flyFade.toFixed(2) : '0');
      wingA.setAttribute('ry', (5 * Math.abs(buzz)).toFixed(1));
      wingB.setAttribute('ry', (5 * Math.abs(buzz)).toFixed(1));
      bits.step(dt);
    },
  });
};
