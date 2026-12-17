// c is for cake: a candle pops onto the cake and lights. The finale: the
// children either side blow all the candles out.
import { beatScene, Bits, callout, place, say, span } from './beats.ts';
import { easeIn, el, q, type SceneFactory } from './scene.ts';

function child(x: number, facing: 1 | -1, shirt: string, hair: string): string {
  return `<g transform="translate(${x} 0) scale(${facing} 1)">
<path d="M-26 300 Q-28 230 0 222 Q28 230 26 300Z" fill="${shirt}"/>
<circle cy="186" r="34" fill="#f3c9a2" stroke="#c99870" stroke-width="2"/>
<path d="M-34 182 Q-36 146 0 148 Q34 148 34 178 Q18 162 0 164 Q-20 164 -34 182Z" fill="${hair}"/>
<circle cx="14" cy="184" r="3.5" fill="#2b2745"/>
<circle data-cheek cx="22" cy="198" r="7" fill="#f29a9a" opacity=".55"/>
<path data-smile d="M10 204 Q18 210 26 202" stroke="#2b2745" stroke-width="2.5" fill="none" stroke-linecap="round"/>
<circle data-puff cx="30" cy="202" r="6" fill="#2b2745" opacity="0"/>
<path data-wind d="M46 192 h26 M50 204 h40 M46 216 h22" stroke="#8fd1ef" stroke-width="5" stroke-linecap="round" opacity="0"/>
</g>`;
}

const MARKUP = `
<rect x="-1500" y="-1000" width="4000" height="1300" fill="#fdeff4"/>
<g fill="#f6c343" opacity=".7"><path d="M80 0 L110 60 L140 0Z"/><path d="M240 0 L270 60 L300 0Z" fill="#8fd1ef"/><path d="M700 0 L730 60 L760 0Z" fill="#f08aa6"/><path d="M860 0 L890 60 L920 0Z" fill="#5fae4e"/></g>
<path d="M60 0 Q500 70 940 0" stroke="#d98aa6" stroke-width="3" fill="none"/>
${child(180, 1, '#3d8fd6', '#6b3f1f')}
${child(820, -1, '#9b7be8', '#2b2745')}
<rect x="-1500" y="282" width="4000" height="1000" fill="#d09a62"/><rect x="-1500" y="278" width="4000" height="8" fill="#b37c48"/>
<ellipse cx="500" cy="278" rx="190" ry="14" fill="#fff" stroke="#d9d6e6" stroke-width="3"/>
<path d="M350 186 V262 Q500 290 650 262 V186Z" fill="#f08aa6" stroke="#c95f80" stroke-width="3"/>
<path d="M350 222 Q500 248 650 222" stroke="#fff" stroke-width="8" fill="none"/>
<ellipse cx="500" cy="186" rx="150" ry="24" fill="#fff4f8" stroke="#c95f80" stroke-width="3"/>
<path d="M352 190 Q362 214 372 196 Q384 220 396 200 Q410 222 424 202 Q440 224 456 204 Q474 226 492 206 Q510 226 528 206 Q546 224 562 204 Q578 222 592 202 Q606 220 618 200 Q630 216 640 196 Q646 208 650 192" stroke="#fff4f8" stroke-width="6" fill="none" stroke-linecap="round"/>
<g fill="#e0443a"><circle cx="420" cy="182" r="6"/><circle cx="580" cy="184" r="6"/><circle cx="500" cy="196" r="6"/></g>
<g data-candles></g>
<g data-fx></g>`;

/** Where candles stand on the cake's top, in the order they arrive. */
const SPOTS = [500, 440, 560, 390, 610, 470, 530, 415, 585].map((x, i) => ({ x, y: 182 + (i % 2 ? 6 : 0) - (i > 4 ? 10 : 0) }));
const COLOURS = ['#3d8fd6', '#f6c343', '#5fae4e', '#9b7be8', '#f08a24'];
const ACTION_MS = 1500;
const FINALE_MS = 4200;

export const cakeScene: SceneFactory = (root, ctx) => {
  root.innerHTML = MARKUP;
  const candleLayer = q(root, '[data-candles]');
  const fx = q(root, '[data-fx]');
  const bits = new Bits(fx);
  const winds = [...root.querySelectorAll<SVGElement>('[data-wind]')];
  const puffs = [...root.querySelectorAll<SVGElement>('[data-puff]')];
  const smiles = [...root.querySelectorAll<SVGElement>('[data-smile]')];
  const cheeks = [...root.querySelectorAll<SVGElement>('[data-cheek]')];
  const hooray = callout(fx, 500, 70, 'Hooray!', '#d9466f', 36);
  const candles: { g: SVGElement; flame: SVGElement; spot: { x: number; y: number }; lit: boolean }[] = [];
  /** The candle dropping now, when one is. */
  let dropping: (typeof candles)[number] | null = null;

  const addCandle = () => {
    const i = candles.length;
    const spot = SPOTS[Math.min(i, SPOTS.length - 1)]!;
    const g = el('g', { opacity: 0 }, candleLayer);
    el('rect', { x: -6, y: -46, width: 12, height: 46, rx: 3, fill: COLOURS[i % COLOURS.length]!, stroke: '#fff', 'stroke-width': 2 }, g);
    el('path', { d: 'M-6 -38 L6 -30 M-6 -24 L6 -16 M-6 -10 L6 -2', stroke: '#fff', 'stroke-width': 2.5 }, g);
    el('path', { d: 'M0 -46 V-54', stroke: '#2b2745', 'stroke-width': 2 }, g);
    const flame = el('path', { d: 'M0 -76 Q10 -62 0 -54 Q-10 -62 0 -76Z', fill: '#f6c343', stroke: '#f08a24', 'stroke-width': 2, opacity: 0 }, g);
    const c = { g, flame, spot, lit: false };
    // Past the last spot, a new candle takes the last one's place, so a round with no end keeps going.
    if (i >= SPOTS.length) candles.pop()!.g.remove();
    candles.push(c);
    return c;
  };

  return beatScene(ctx, { actionMs: ACTION_MS, finaleMs: FINALE_MS }, {
    reset() {
      bits.clear();
      candleLayer.innerHTML = '';
      candles.length = 0;
      dropping = null;
    },
    ended() {
      dropping = null;
    },
    draw(beat, dt) {
      let blowing = false;
      if (beat) {
        const t = beat.t;
        if (beat.once('candle')) dropping = addCandle();
        const c = dropping!;
        // It drops from above, squashes as it lands with a pop, then a spark lights it.
        const fall = easeIn(span(t, 0, 380));
        const squash = t > 380 && t < 560 ? 1 - 0.25 * Math.sin(span(t, 380, 180) * Math.PI) : 1;
        c.g.setAttribute('opacity', '1');
        c.g.setAttribute('transform', place(c.spot.x, c.spot.y - 260 * (1 - fall), 0, 1 / squash, squash));
        if (t >= 380 && beat.once('pop')) ctx.sound('pop');
        if (t >= 700 && beat.once('light')) {
          ctx.sound('ting');
          c.lit = true;
          bits.sparkle(c.spot.x, c.spot.y - 70, 5, 40);
        }
        if (beat.final && t >= ACTION_MS) {
          const f = t - ACTION_MS;
          // Both children puff, the flames lean away and go out one by one.
          blowing = f >= 300 && f < 1500;
          if (f >= 300 && beat.once('blow')) ctx.sound('blow');
          const out = Math.floor(span(f, 500, 900) * (candles.length + 1));
          candles.forEach((k, i) => {
            if (i < out && k.lit) {
              k.lit = false;
              bits.add('circle', { r: 7, fill: '#c9c4d6' }, { x: k.spot.x, y: k.spot.y - 70, vx: (Math.random() - 0.5) * 30, vy: -50, g: -10, life: 1.4 });
            }
          });
          if (f >= 1500 && beat.once('cheer')) {
            ctx.sound('tada');
            for (let i = 0; i < 24; i++) {
              bits.add('rect', { x: -5, y: -3, width: 10, height: 6, fill: COLOURS[i % COLOURS.length]! }, { x: 500 + (Math.random() - 0.5) * 600, y: -10, vx: (Math.random() - 0.5) * 60, vy: 60 + Math.random() * 80, g: 60, life: 2.4, spin: 300 });
            }
          }
          say(hooray, f - 1500, 1600);
        }
      }
      const wobble = Math.sin(performance.now() / 90);
      for (const c of candles) {
        c.flame.setAttribute('opacity', c.lit ? '1' : '0');
        const lean = blowing ? 28 : wobble * 5;
        c.flame.setAttribute('transform', `rotate(${lean.toFixed(1)} 0 -54) translate(0 -54) scale(1 ${(1 + wobble * 0.08).toFixed(2)}) translate(0 54)`);
      }
      for (const p of puffs) p.setAttribute('opacity', blowing ? '1' : '0');
      for (const w of winds) w.setAttribute('opacity', blowing ? '1' : '0');
      for (const s of smiles) s.setAttribute('opacity', blowing ? '0' : '1');
      for (const k of cheeks) k.setAttribute('r', blowing ? '11' : '7');
      bits.step(dt);
    },
  });
};
