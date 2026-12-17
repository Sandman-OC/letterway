// y is for yo-yo: the child spins the yo-yo down and back up, and the cat
// beside them follows it with its eyes and swipes at it. The finale: around
// the world, twice, while the cat's head goes round with it.
import { queuedScene, span } from './actions.ts';
import { easeIn, easeOut, FONT, q, type SceneFactory } from './scene.ts';

const MARKUP = `
<rect x="-1500" y="-1000" width="4000" height="1300" fill="#fbe7f0"/>
<rect x="-1500" y="286" width="4000" height="1000" fill="#d9b48a"/>
<path d="M-1500 286 H2500" stroke="#b98c5e" stroke-width="4"/>
<g fill="#fff" opacity=".7"><circle cx="100" cy="60" r="10"/><circle cx="880" cy="50" r="14"/><circle cx="640" cy="40" r="8"/></g>
<rect x="780" y="70" width="120" height="90" rx="6" fill="#bfe7fb" stroke="#fff" stroke-width="8"/>
<g data-kid>
<rect x="346" y="226" width="14" height="56" rx="6" fill="#3b4a8f"/><rect x="368" y="226" width="14" height="56" rx="6" fill="#3b4a8f"/>
<ellipse cx="350" cy="286" rx="13" ry="6" fill="#2b2745"/><ellipse cx="380" cy="286" rx="13" ry="6" fill="#2b2745"/>
<path d="M336 156 Q364 144 392 156 L398 234 L330 234 Z" fill="#4e9e48" stroke="#3a7e36" stroke-width="2" stroke-linejoin="round"/>
<path d="M340 164 L326 218" stroke="#4e9e48" stroke-width="12" stroke-linecap="round"/><circle cx="325" cy="222" r="6.5" fill="#c98d64"/>
<path data-arm d="M388 166 L430 170 L466 158" stroke="#4e9e48" stroke-width="12" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
<circle cx="470" cy="156" r="7" fill="#c98d64"/>
<circle cx="364" cy="118" r="27" fill="#c98d64" stroke="#9a6542" stroke-width="2"/>
<path d="M336 116 Q334 88 364 90 Q394 88 392 116 Q380 100 364 102 Q348 100 336 116Z" fill="#2b1d14"/>
<circle cx="340" cy="98" r="9" fill="#2b1d14"/><circle cx="388" cy="98" r="9" fill="#2b1d14"/>
<circle data-kideye cx="370" cy="120" r="3" fill="#2b2745"/><circle data-kideye cx="384" cy="120" r="3" fill="#2b2745"/>
<path data-kidmouth d="M370 132 Q378 138 386 132" stroke="#2b2745" stroke-width="2.5" fill="none" stroke-linecap="round"/>
</g>
<g data-cat transform="translate(610 286)">
<path data-cattail d="M40 -10 Q90 -20 80 -70" stroke="#f08a24" stroke-width="12" fill="none" stroke-linecap="round"/>
<ellipse cx="10" cy="-36" rx="42" ry="38" fill="#f6a04d"/>
<path d="M-6 -66 Q10 -58 26 -66 M-14 -40 Q10 -34 34 -40" stroke="#e07a2a" stroke-width="5" fill="none" stroke-linecap="round"/>
<g data-paw><ellipse cx="-24" cy="-6" rx="14" ry="9" fill="#f6a04d" stroke="#e07a2a" stroke-width="2"/></g>
<ellipse cx="22" cy="-4" rx="14" ry="8" fill="#f6a04d" stroke="#e07a2a" stroke-width="2"/>
<g data-cathead transform="translate(0 -84)">
<path d="M-30 -14 L-26 -46 L-6 -26Z M30 -14 L26 -46 L6 -26Z" fill="#f6a04d" stroke="#e07a2a" stroke-width="3" stroke-linejoin="round"/>
<circle r="32" fill="#f6a04d" stroke="#e07a2a" stroke-width="3"/>
<ellipse cx="-12" cy="-4" rx="9" ry="11" fill="#fff"/><ellipse cx="12" cy="-4" rx="9" ry="11" fill="#fff"/>
<circle data-catpupil cx="-12" cy="-4" r="5" fill="#2b2745"/><circle data-catpupil cx="12" cy="-4" r="5" fill="#2b2745"/>
<path d="M-4 8 L4 8 L0 13Z" fill="#e0643a"/><path d="M0 13 Q-6 19 -10 15 M0 13 Q6 19 10 15" stroke="#2b2745" stroke-width="2" fill="none"/>
<path d="M-18 10 H-40 M-18 14 L-38 20 M18 10 H40 M18 14 L38 20" stroke="#2b2745" stroke-width="1.5"/>
</g>
</g>
<path data-string stroke="#2b2745" stroke-width="2.5" fill="none"/>
<g data-yoyo>
<circle r="21" fill="#e0443a" stroke="#a8302a" stroke-width="3"/>
<g data-spin><path d="M0 -15 V15 M-15 0 H15" stroke="#fff" stroke-width="4" stroke-linecap="round"/></g>
<circle r="5" fill="#a8302a"/>
</g>
<text data-world x="740" y="44" text-anchor="middle" font-size="32" font-weight="800" fill="#d9466f" stroke="#fff" stroke-width="5" paint-order="stroke" opacity="0" font-family="${FONT}">Around the world!</text>`;

const HAND = { x: 470, y: 156 };
/** How far the yo-yo drops, and the circle it makes going round the world. */
const DROP = 116;
const ROUND = 92;
const ACTION_MS = 1600;
const FINALE_MS = 4800;
/** The finale's two circles, and the climb back up. */
const WORLD = [600, 3200];
const CAT = { x: 610, y: 202 };

export const yoyoScene: SceneFactory = (root, ctx) => {
  root.innerHTML = MARKUP;
  const yoyo = q(root, '[data-yoyo]');
  const spinG = q(root, '[data-spin]');
  const string = q(root, '[data-string]');
  const world = q(root, '[data-world]');
  const catHead = q(root, '[data-cathead]');
  const paw = q(root, '[data-paw]');
  const catTail = q(root, '[data-cattail]');
  const kidMouth = q(root, '[data-kidmouth]');
  const catPupils = [...root.querySelectorAll<SVGElement>('[data-catpupil]')];

  return queuedScene(
    ctx,
    ACTION_MS,
    FINALE_MS,
    (p, now) => {
      let x = HAND.x;
      let y = HAND.y + 22;
      let spin = 0;
      let swipe = 0;
      let catTurn = 0;
      if (p) {
        const t = p.t;
        if (p.once('zip')) ctx.sound('zip');
        if (!p.final || t < WORLD[0]!) {
          // Down, a moment spinning at the bottom, and back up the string.
          const down = easeIn(span(t, 0, 500));
          const up = easeOut(span(t, 750, 1250));
          y = HAND.y + 22 + (DROP - 22) * (p.final ? down : down * (1 - up));
          spin = t * 1.4;
          swipe = !p.final && t > 450 && t < 800 ? Math.sin(((t - 450) / 350) * Math.PI) : 0;
        } else if (t < WORLD[1]!) {
          // Twice round the hand, starting at the bottom and going up the far side.
          const a = ((t - WORLD[0]!) / (WORLD[1]! - WORLD[0]!)) * Math.PI * 4;
          const r = DROP - (DROP - ROUND) * Math.min(1, (t - WORLD[0]!) / 300);
          x = HAND.x + Math.sin(a) * r;
          y = HAND.y + Math.cos(a) * r;
          spin = t * 2;
          catTurn = (a * 180) / Math.PI;
          if (t >= WORLD[0]! + 300 && p.once('whoosh')) ctx.sound('whoosh');
          if (t >= WORLD[0]! + 1600 && p.once('whoosh2')) ctx.sound('whoosh');
        } else {
          const up = easeOut(span(t, WORLD[1]! + 200, WORLD[1]! + 800));
          y = HAND.y + DROP - (DROP - 22) * up;
          spin = t;
          if (t >= WORLD[1]! + 200 && p.once('zip2')) ctx.sound('zip');
          if (t >= WORLD[1]! + 700 && p.once('tada')) ctx.sound('tada');
          swipe = t > WORLD[1]! + 900 ? Math.abs(Math.sin((t - WORLD[1]!) / 160)) : 0;
        }
        world.setAttribute('opacity', p.final && t >= WORLD[0]! ? '1' : '0');
      } else world.setAttribute('opacity', '0');
      string.setAttribute('d', `M${HAND.x} ${HAND.y} L${x.toFixed(1)} ${y.toFixed(1)}`);
      yoyo.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
      spinG.setAttribute('transform', `rotate(${(spin % 360).toFixed(0)})`);
      // The cat watches the yo-yo, and in the finale its head goes round too, dizzily.
      const dx = x - CAT.x;
      const dy = y - CAT.y;
      const d = Math.hypot(dx, dy) || 1;
      for (const pu of catPupils) pu.setAttribute('transform', `translate(${((dx / d) * 4).toFixed(1)} ${((dy / d) * 5).toFixed(1)})`);
      catHead.setAttribute('transform', `translate(0 -84) rotate(${(catTurn % 360 ? Math.sin((catTurn * Math.PI) / 180) * 25 : 0).toFixed(1)})`);
      paw.setAttribute('transform', `rotate(${(swipe * 60).toFixed(1)} -10 -10) translate(${(-swipe * 56).toFixed(1)} ${(-swipe * 14).toFixed(1)})`);
      catTail.setAttribute('transform', `rotate(${(Math.sin(now / 300) * 8).toFixed(1)} 40 -10)`);
      kidMouth.setAttribute('d', p ? 'M368 130 Q378 142 388 130' : 'M370 132 Q378 138 386 132');
    },
    () => {},
  );
};
