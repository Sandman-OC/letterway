// n is for nest: a bird flies in with a twig and drops it on the nest, which
// grows a little with each one. The finale: three chicks peep out.
import { bump, queuedScene, span } from './actions.ts';
import { easeIn, easeOut, FONT, q, type SceneFactory } from './scene.ts';

const MARKUP = `
<rect x="-1500" y="-1000" width="4000" height="1300" fill="#cdeefc"/>
<rect x="-1500" y="292" width="4000" height="1000" fill="#8fd17c"/>
<g fill="#fff"><ellipse cx="760" cy="60" rx="50" ry="16"/><ellipse cx="790" cy="48" rx="30" ry="16"/><ellipse cx="120" cy="40" rx="38" ry="13"/></g>
<path d="M300 300 C310 230 300 160 316 60 L362 60 C352 160 360 230 374 300Z" fill="#8a5a2e"/>
<path d="M350 214 C460 196 600 212 790 200 L790 214 C600 226 470 214 356 232Z" fill="#8a5a2e"/>
<path d="M760 204 L812 180 M720 206 L760 226" stroke="#8a5a2e" stroke-width="7" stroke-linecap="round"/>
<g fill="#5fae4e"><circle cx="338" cy="40" r="74"/><circle cx="262" cy="80" r="50"/><circle cx="416" cy="78" r="52"/><circle cx="812" cy="176" r="20"/><circle cx="772" cy="228" r="16"/></g>
<g fill="#4e9e48"><circle cx="300" cy="20" r="30"/><circle cx="380" cy="104" r="28"/></g>
<g data-nest transform="translate(560 200) scale(1.35)">
<ellipse cx="0" cy="-6" rx="78" ry="16" fill="#5b3a1f"/>
<g data-chicks></g>
<path d="M-84 -8 Q-80 34 0 36 Q80 34 84 -8 Q40 6 0 6 Q-40 6 -84 -8Z" fill="#b98546" stroke="#7a4a22" stroke-width="3" stroke-linejoin="round"/>
<path d="M-74 4 Q-20 20 40 12 M-60 18 Q0 30 66 6 M-40 -2 L30 24 M10 0 L-40 28" stroke="#7a4a22" stroke-width="3" fill="none" stroke-linecap="round"/>
<g data-twigs></g>
</g>
<g data-twig-fly opacity="0"><path d="M-26 0 L26 0 M8 0 L18 -8" stroke="#7a4a22" stroke-width="5" stroke-linecap="round"/></g>
<g data-bird>
<path d="M18 -2 L40 -12 L40 6Z" fill="#2f5a94"/>
<ellipse cx="0" cy="0" rx="26" ry="18" fill="#3d6fb5"/>
<ellipse cx="-4" cy="6" rx="16" ry="10" fill="#f6a04d"/>
<circle cx="-20" cy="-14" r="14" fill="#3d6fb5"/>
<path d="M-32 -16 L-44 -12 L-32 -9Z" fill="#f6c343"/>
<circle cx="-24" cy="-17" r="3.2" fill="#2b2745"/>
<g data-wing><path d="M6 -6 Q-10 -34 -26 -36 Q-6 -14 -6 -2Z" fill="#2f5a94"/></g>
<g data-beak-twig><path d="M-70 -14 L-24 -12" stroke="#7a4a22" stroke-width="5" stroke-linecap="round"/></g>
</g>
<text data-peep x="560" y="104" text-anchor="middle" font-size="30" font-weight="800" fill="#f08a24" stroke="#fff" stroke-width="5" paint-order="stroke" opacity="0" font-family="${FONT}">Peep! Peep!</text>`;

/** Where the bird perches between twigs, fetches them from, and lets go over the nest. */
const PERCH = { x: 742, y: 180 };
const AWAY = { x: 1090, y: 30 };
const DROP = { x: 630, y: 112 };
const ACTION_MS = 2400;
const FINALE_MS = 5000;
/** The twig lands on the nest this long into an action. */
const LANDS_MS = 1450;
/** Twigs shown on the nest; more are added but not drawn. */
const TWIGS = 14;

const lerp = (a: { x: number; y: number }, b: { x: number; y: number }, k: number) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });

const CHICK = (x: number) => `
<g data-chick transform="translate(${x} 0)">
<circle cx="0" cy="0" r="17" fill="#ffd45c"/>
<path d="M-6 -16 q4 -8 8 -2 q4 -6 6 2" stroke="#f6c343" stroke-width="3" fill="none"/>
<circle cx="-6" cy="-3" r="2.6" fill="#2b2745"/><circle cx="6" cy="-3" r="2.6" fill="#2b2745"/>
<path data-upper d="M-6 4 L0 -1 L6 4Z" fill="#f08a24"/>
<path data-lower d="M-5 5 L0 12 L5 5Z" fill="#e0643a"/>
</g>`;

export const nestScene: SceneFactory = (root, ctx) => {
  root.innerHTML = MARKUP;
  const bird = q(root, '[data-bird]');
  const wing = q(root, '[data-wing]');
  const beakTwig = q(root, '[data-beak-twig]');
  const flyTwig = q(root, '[data-twig-fly]');
  const twigs = q(root, '[data-twigs]');
  const chicks = q(root, '[data-chicks]');
  const peep = q(root, '[data-peep]');
  const nest = q(root, '[data-nest]');
  chicks.innerHTML = CHICK(-36) + CHICK(0) + CHICK(36);
  const chickList = [...chicks.querySelectorAll<SVGElement>('[data-chick]')];
  let placed = 0;

  const placeTwig = () => {
    if (placed >= TWIGS) return;
    const x = ((placed * 37) % 120) - 60;
    const a = ((placed * 53) % 50) - 25;
    const t = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    t.setAttribute('d', 'M-22 0 L22 0');
    t.setAttribute('stroke', placed % 2 ? '#7a4a22' : '#9a6a3c');
    t.setAttribute('stroke-width', '5');
    t.setAttribute('stroke-linecap', 'round');
    t.setAttribute('transform', `translate(${x} ${-8 - (placed % 3) * 2}) rotate(${a})`);
    twigs.appendChild(t);
    placed++;
  };

  return queuedScene(
    ctx,
    ACTION_MS,
    FINALE_MS,
    (p, now) => {
      let at = PERCH;
      let carrying = false;
      let flap = -0.6;
      if (p) {
        const t = p.t;
        flap = Math.sin(now / 45);
        if (t < 500) at = lerp(PERCH, AWAY, easeIn(t / 500));
        else if (t < 1100) {
          at = lerp(AWAY, DROP, easeOut(span(t, 500, 1100)));
          carrying = true;
        } else if (t < LANDS_MS) at = { x: DROP.x, y: DROP.y + Math.sin(t / 90) * 3 };
        else if (t < 2150) at = lerp(DROP, PERCH, easeOut(span(t, LANDS_MS, 2150)));
        else flap = -0.6;
        if (t >= 500 && p.once('tweet')) ctx.sound('tweet');
        if (t >= 1100 && t < LANDS_MS) {
          const k = easeIn(span(t, 1100, LANDS_MS));
          flyTwig.setAttribute('opacity', '1');
          flyTwig.setAttribute('transform', `translate(${(DROP.x - 61 + (560 - DROP.x + 61) * k).toFixed(1)} ${(DROP.y - 16 + (186 - DROP.y + 16) * k).toFixed(1)}) rotate(${(k * 200).toFixed(0)})`);
        } else flyTwig.setAttribute('opacity', '0');
        if (t >= LANDS_MS && p.once('land')) placeTwig();
        // The nest gives a little as the twig lands.
        const squash = bump(t, LANDS_MS, LANDS_MS + 200) * 0.05;
        nest.setAttribute('transform', `translate(560 200) scale(${(1.35 * (1 + squash)).toFixed(3)} ${(1.35 * (1 - squash)).toFixed(3)})`);
        const up = p.final ? easeOut(span(t, 2200, 2600)) : 0;
        if (p.final) {
          if (t >= 2400 && p.once('tada')) ctx.sound('tada');
          for (const when of [2600, 3400, 4200]) if (t >= when && p.once(`peep${when}`)) ctx.sound('peep');
        }
        peep.setAttribute('opacity', p.final && t >= 2600 && t < FINALE_MS - 200 ? '1' : '0');
        chickList.forEach((c, i) => {
          const open = Math.max(0, Math.sin((t - 2600) / 110 + i * 1.7));
          c.setAttribute('opacity', up > 0 ? '1' : '0');
          c.setAttribute('transform', `translate(${(i - 1) * 36} ${(20 - 50 * up + Math.sin(t / 150 + i) * 2 * up).toFixed(1)})`);
          q(c, '[data-lower]').setAttribute('transform', `translate(0 ${(open * 4 * up).toFixed(1)})`);
        });
      } else {
        flyTwig.setAttribute('opacity', '0');
        peep.setAttribute('opacity', '0');
        for (const c of chickList) c.setAttribute('opacity', '0');
      }
      // The bird faces the way it flies: right while it goes for a twig.
      const away = p !== null && p.t < 500;
      bird.setAttribute('transform', `translate(${at.x.toFixed(1)} ${at.y.toFixed(1)}) scale(${away ? -1.3 : 1.3} 1.3)`);
      wing.setAttribute('transform', `translate(0 -6) scale(1 ${flap.toFixed(2)}) translate(0 6)`);
      beakTwig.setAttribute('opacity', carrying ? '1' : '0');
    },
    () => {
      placed = 0;
      twigs.innerHTML = '';
      nest.setAttribute('transform', 'translate(560 200) scale(1.35)');
    },
  );
};
