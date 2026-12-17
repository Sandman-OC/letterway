// The stand-in for letters whose own scene is not drawn yet: the letter
// tosses the child's picture for it, and the owl catches it and adds it to
// its pile. The finale: the owl hops and throws the whole pile up, with
// sparkles and "Hooray!".
import { mascotSvg } from '../../art/mascot.ts';
import { easeOut, el, FONT, q, starPath, stepParticles, type Particle, type SceneFactory } from './scene.ts';

const OWL = { x: 610, y: 96, size: 200 };
/** Where the owl catches, against its chest. */
const CATCH = { x: 710, y: 222 };
const FROM = { x: 220, y: 150 };
const PICTURE = 64;
const ACTION_MS = 1500;
const FINALE_MS = 3800;
/** The pile beside the owl holds this many; more are caught but not shown. */
const PILE = 10;

function pileSpot(i: number): { x: number; y: number } {
  const row = Math.floor(i / 4);
  const col = i % 4;
  return { x: 850 + col * 40 - row * 20 + (row % 2) * 10, y: 280 - row * 34 };
}

export const standInScene: SceneFactory = (root, ctx) => {
  const letterMark = (root.ownerSVGElement ?? root).getAttribute('data-letter') ?? '';
  root.innerHTML = `
<defs><clipPath id="lsPicClip" clipPathUnits="objectBoundingBox"><circle cx=".5" cy=".5" r=".5"/></clipPath></defs>
<rect x="-1500" y="-1000" width="4000" height="1290" fill="#fff6e0"/>
<rect x="-1500" y="290" width="4000" height="1000" fill="#f3dfb5"/><rect x="-1500" y="286" width="4000" height="5" fill="#e6c99a"/>
<g fill="#ffe7a8"><circle cx="90" cy="60" r="10"/><circle cx="420" cy="40" r="7"/><circle cx="940" cy="70" r="9"/><circle cx="520" cy="250" r="6"/></g>
<g data-card>
<circle cx="${FROM.x}" cy="${FROM.y}" r="96" fill="#fff" stroke="#d9d6e6" stroke-width="6"/>
<text x="${FROM.x}" y="${FROM.y + 44}" text-anchor="middle" font-size="140" font-weight="700" fill="#2fa84f" font-family="${FONT}" data-mark></text>
</g>
<g data-pile></g>
<g data-owl-hop>
<g data-owl-wave>${mascotSvg('wave', `x="${OWL.x}" y="${OWL.y}" width="${OWL.size}" height="${OWL.size}"`)}</g>
<g data-owl-cheer opacity="0">${mascotSvg('cheer', `x="${OWL.x}" y="${OWL.y}" width="${OWL.size}" height="${OWL.size}"`)}</g>
</g>
<g data-fly opacity="0"></g>
<g data-fx></g>
<text data-hooray x="700" y="66" text-anchor="middle" font-size="34" font-weight="800" fill="#d9466f" stroke="#fff" stroke-width="5" paint-order="stroke" opacity="0" font-family="${FONT}">Hooray!</text>`;
  q(root, '[data-mark]').textContent = letterMark;
  const card = q(root, '[data-card]');
  const fly = q(root, '[data-fly]');
  const pile = q(root, '[data-pile]');
  const fx = q(root, '[data-fx]');
  const hop = q(root, '[data-owl-hop]');
  const wave = q(root, '[data-owl-wave]');
  const cheer = q(root, '[data-owl-cheer]');
  const hooray = q(root, '[data-hooray]');

  /** The child's picture, or a gold star where they have none, centred on the origin. */
  const picture = (parent: Element, size: number) => {
    if (ctx.picture) {
      el('circle', { r: size / 2 + 3, fill: '#fff' }, parent);
      el('image', { href: ctx.picture, x: -size / 2, y: -size / 2, width: size, height: size, preserveAspectRatio: 'xMidYMid slice', 'clip-path': 'url(#lsPicClip)' }, parent);
    } else {
      el('path', { d: starPath(0, 0, size / 2), fill: '#f6c343', stroke: '#c9961c', 'stroke-width': 3, 'stroke-linejoin': 'round' }, parent);
    }
  };
  picture(fly, PICTURE);

  let queue: boolean[] = [];
  // thrown: 0 before the toss, 1 in the air, 2 once on the pile.
  let playing: { t0: number; final: boolean; caught: boolean; cheered: boolean; thrown: number; sparkles: number } | null = null;
  let caught = 0;
  let bits: Particle[] = [];

  const addToPile = () => {
    if (caught >= PILE) return;
    const spot = pileSpot(caught);
    const g = el('g', { transform: `translate(${spot.x} ${spot.y})` }, pile);
    picture(g, 36);
  };

  return {
    act(final) {
      queue.push(final);
    },
    reset() {
      queue = [];
      playing = null;
      caught = 0;
      pile.innerHTML = '';
      for (const b of bits) b.n.remove();
      bits = [];
    },
    idle() {
      return playing === null && queue.length === 0;
    },
    frame(now, dt) {
      if (!playing && queue.length > 0) {
        const final = queue.shift()!;
        playing = { t0: now, final, caught: false, cheered: false, thrown: 0, sparkles: 0 };
        ctx.started(final);
      }
      const t = playing ? now - playing.t0 : -1;
      let pulse = 1;
      let happy = false;
      let lift = 0;
      if (playing && t >= 0) {
        if (t < 300) pulse = 1 + 0.12 * Math.sin((t / 300) * Math.PI);
        if (t >= 200 && t < 900) {
          // An arc from the letter to the owl's wing.
          const k = easeOut((t - 200) / 700);
          const x = FROM.x + (CATCH.x - FROM.x) * k;
          const y = FROM.y + (CATCH.y - FROM.y) * k - 260 * k * (1 - k);
          fly.setAttribute('opacity', '1');
          fly.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(k * 360).toFixed(0)})`);
          if (!playing.thrown) {
            playing.thrown = 1;
            ctx.sound('whoosh');
          }
        } else if (t >= 900 && t < 1300) {
          fly.setAttribute('opacity', '1');
          fly.setAttribute('transform', `translate(${CATCH.x} ${CATCH.y})`);
        } else fly.setAttribute('opacity', '0');
        if (t >= 900 && !playing.caught) {
          playing.caught = true;
          ctx.sound('catch');
        }
        if (t >= 900 && t < ACTION_MS) {
          happy = true;
          lift = -10 * Math.sin(((t - 900) / 600) * Math.PI);
        }
        if (t >= 1300 && playing.caught && playing.thrown === 1) {
          playing.thrown = 2;
          addToPile();
          caught++;
        }
        if (playing.final && t >= ACTION_MS && t < FINALE_MS) {
          const f = t - ACTION_MS;
          happy = true;
          lift = -26 * Math.abs(Math.sin((f / 420) * Math.PI));
          if (!playing.cheered) {
            playing.cheered = true;
            ctx.sound('tada');
            // The pile goes up in a fountain of pictures.
            pile.innerHTML = '';
            for (let i = 0; i < Math.max(6, Math.min(caught, PILE)); i++) {
              const g = el('g', {}, fx);
              picture(g, 36);
              bits.push({ n: g, x: 880, y: 270, vx: -260 + Math.random() * 360, vy: -420 - Math.random() * 160, g: 520, life: 1.8, age: 0, spin: 200 });
            }
          }
          hooray.setAttribute('opacity', f < 1800 ? '1' : Math.max(0, 1 - (f - 1800) / 400).toFixed(2));
          if (f > playing.sparkles * 160 && playing.sparkles < 12) {
            playing.sparkles++;
            const n = el('path', { d: starPath(0, 0, 7 + Math.random() * 6), fill: ['#f6c343', '#f08aa6', '#8ff3ff', '#2fa84f'][Math.floor(Math.random() * 4)]! }, fx);
            bits.push({ n, x: 560 + Math.random() * 300, y: 30 + Math.random() * 60, vx: 0, vy: 40, g: 0, life: 1.2, age: 0, spin: 180 });
          }
        } else hooray.setAttribute('opacity', '0');
        if (t >= (playing.final ? FINALE_MS : ACTION_MS)) playing = null;
      } else fly.setAttribute('opacity', '0');
      card.setAttribute('transform', `translate(${FROM.x} ${FROM.y}) scale(${pulse.toFixed(3)}) translate(${-FROM.x} ${-FROM.y})`);
      hop.setAttribute('transform', `translate(0 ${lift.toFixed(1)})`);
      wave.setAttribute('opacity', happy ? '0' : '1');
      cheer.setAttribute('opacity', happy ? '1' : '0');
      bits = stepParticles(bits, dt);
    },
  };
};
