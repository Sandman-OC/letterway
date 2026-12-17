// a is for apple: a child throws an apple and the horse eats it in one bite,
// its belly a little rounder each time. The finale: the horse rears and
// neighs, with hearts.
import { easeIn, easeOut, el, FONT, heartPath, q, stepParticles, type Particle, type SceneFactory } from './scene.ts';

const MARKUP = `
<defs><linearGradient id="lsSky" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="330"><stop offset="0" stop-color="#bfe7fb"/><stop offset="1" stop-color="#eaf8ff"/></linearGradient></defs>
<rect x="-1500" y="-1000" width="4000" height="1000" fill="#bfe7fb"/>
<rect x="-1500" width="4000" height="330" fill="url(#lsSky)"/>
<rect x="-1500" y="238" width="1500" height="1000" fill="#b5e09c"/><rect x="1000" y="212" width="1500" height="1000" fill="#b5e09c"/>
<circle cx="905" cy="60" r="32" fill="#ffd45c"/>
<g fill="#fff"><ellipse cx="170" cy="56" rx="46" ry="17"/><ellipse cx="204" cy="44" rx="30" ry="19"/><ellipse cx="560" cy="44" rx="40" ry="14"/><ellipse cx="590" cy="35" rx="25" ry="14"/></g>
<path d="M0 238 Q260 190 520 226 T1000 212 V330 H0Z" fill="#b5e09c"/>
<path d="M0 280 Q500 262 1000 280 V330 H0Z" fill="#7cc66a"/>
<rect x="-1500" y="280" width="4000" height="1000" fill="#7cc66a"/>
<rect x="58" y="150" width="22" height="135" rx="6" fill="#9a6a3c"/>
<circle cx="69" cy="128" r="56" fill="#5fae4e"/><circle cx="34" cy="150" r="30" fill="#5fae4e"/><circle cx="106" cy="148" r="30" fill="#5fae4e"/>
<g fill="#e0443a"><circle cx="48" cy="116" r="8"/><circle cx="92" cy="104" r="8"/><circle cx="80" cy="150" r="8"/><circle cx="30" cy="150" r="7"/></g>
<g fill="#d09a62" stroke="#8a5a2e" stroke-width="2">
<rect x="540" y="226" width="460" height="10" rx="3"/><rect x="540" y="252" width="460" height="10" rx="3"/>
<rect x="552" y="210" width="12" height="74" rx="3"/><rect x="652" y="210" width="12" height="74" rx="3"/><rect x="752" y="210" width="12" height="74" rx="3"/><rect x="852" y="210" width="12" height="74" rx="3"/><rect x="952" y="210" width="12" height="74" rx="3"/>
</g>
<g>
<path d="M168 278 H226 L218 302 H176Z" fill="#c48a52" stroke="#8a5a2e" stroke-width="2"/>
<g fill="#e0443a"><circle cx="182" cy="274" r="9"/><circle cx="197" cy="270" r="9"/><circle cx="212" cy="274" r="9"/></g>
<path d="M168 278 H226" stroke="#8a5a2e" stroke-width="3"/>
</g>
<g data-kid>
<rect x="236" y="246" width="12" height="50" rx="6" fill="#3b4a8f"/><rect x="254" y="246" width="12" height="50" rx="6" fill="#3b4a8f"/>
<ellipse cx="240" cy="298" rx="11" ry="6" fill="#2b2745"/><ellipse cx="264" cy="298" rx="11" ry="6" fill="#2b2745"/>
<path d="M228 214 L214 246" stroke="#f3c9a2" stroke-width="11" stroke-linecap="round"/>
<path d="M224 198 Q251 186 278 198 L282 254 L220 254 Z" fill="#f08a24" stroke="#b8621a" stroke-width="2" stroke-linejoin="round"/>
<circle cx="251" cy="166" r="27" fill="#f3c9a2" stroke="#c99870" stroke-width="2"/>
<path d="M224 164 Q222 134 252 135 Q280 136 279 162 Q266 148 250 150 Q236 151 224 164Z" fill="#6b3f1f"/>
<circle cx="264" cy="166" r="3.2" fill="#2b2745"/>
<circle cx="270" cy="176" r="5" fill="#f29a9a" opacity=".55"/>
<path d="M258 180 Q265 185 272 178" stroke="#2b2745" stroke-width="2.5" fill="none" stroke-linecap="round"/>
<g data-arm>
<path d="M272 202 L272 240" stroke="#f3c9a2" stroke-width="11" stroke-linecap="round"/>
<path d="M272 202 L272 213" stroke="#f08a24" stroke-width="14" stroke-linecap="round"/>
</g>
</g>
<g data-horse>
<path d="M898 200 Q948 210 940 274 Q926 250 902 232Z" fill="#5b3a1f"/>
<g fill="#a8642f"><rect x="722" y="236" width="16" height="60" rx="6"/><rect x="748" y="236" width="16" height="60" rx="6"/><rect x="850" y="236" width="16" height="60" rx="6"/><rect x="876" y="236" width="16" height="60" rx="6"/></g>
<g fill="#4a2e1a"><rect x="721" y="290" width="18" height="9" rx="2"/><rect x="747" y="290" width="18" height="9" rx="2"/><rect x="849" y="290" width="18" height="9" rx="2"/><rect x="875" y="290" width="18" height="9" rx="2"/></g>
<g stroke="#7a4a22" stroke-width="6" fill="#7a4a22" stroke-linejoin="round"><ellipse data-belly cx="808" cy="220" rx="104" ry="44"/><path d="M708 232 C694 190 686 150 694 118 L746 96 C760 130 790 166 826 182 L800 236 Z"/></g>
<g fill="#b9773f"><ellipse data-belly cx="808" cy="220" rx="104" ry="44"/><path d="M708 232 C694 190 686 150 694 118 L746 96 C760 130 790 166 826 182 L800 236 Z"/></g>
<path d="M750 90 C772 126 802 158 838 178 L826 192 C794 174 764 142 738 104 Z" fill="#5b3a1f"/>
<g data-head>
<path d="M664 160 L618 168 Q608 176 614 184 L664 170Z" fill="#6a2b2b"/>
<g data-jaw><path d="M668 156 Q640 172 618 172 Q606 174 610 184 Q632 190 670 172Z" fill="#b9773f" stroke="#7a4a22" stroke-width="3" stroke-linejoin="round"/></g>
<path d="M740 98 Q724 80 702 86 L640 118 Q612 132 606 150 Q603 166 618 170 L652 168 Q694 150 724 130Z" fill="#b9773f" stroke="#7a4a22" stroke-width="3" stroke-linejoin="round"/>
<path d="M692 96 Q662 118 630 140 L638 146 Q668 126 698 104Z" fill="#fff" opacity=".85"/>
<path d="M724 92 L734 62 L744 96Z" fill="#b9773f" stroke="#7a4a22" stroke-width="3" stroke-linejoin="round"/>
<path d="M744 94 Q732 76 714 84 Q724 92 730 100Z" fill="#5b3a1f"/>
<ellipse cx="616" cy="152" rx="3.5" ry="2.5" fill="#5a3a22"/>
<g data-eye-open><circle cx="686" cy="108" r="6.5" fill="#fff"/><circle cx="684" cy="108" r="4" fill="#2b2745"/></g>
<path data-eye-happy d="M679 110 Q686 102 693 110" stroke="#2b2745" stroke-width="3" fill="none" stroke-linecap="round" opacity="0"/>
</g>
</g>
<g data-fly opacity="0">
<circle r="11" fill="#e0443a"/><path d="M0 -10 q2 -6 5 -8" stroke="#6b3f1f" stroke-width="2.5" fill="none"/>
<ellipse cx="7" cy="-15" rx="5" ry="2.5" fill="#5fae4e" transform="rotate(-25 7 -15)"/><circle cx="-4" cy="-4" r="3" fill="#fff" opacity=".6"/>
</g>
<g data-fx></g>
<text data-chomp x="520" y="122" text-anchor="middle" font-size="34" font-weight="800" fill="#e0443a" stroke="#fff" stroke-width="5" paint-order="stroke" opacity="0" font-family="${FONT}">CHOMP!</text>
<text data-neigh x="640" y="58" text-anchor="middle" font-size="28" font-weight="800" fill="#7a4a22" stroke="#fff" stroke-width="5" paint-order="stroke" opacity="0" font-family="${FONT}">Neigh!</text>`;

/** Where the child's arm turns, and how long it is. */
const SHOULDER = { x: 272, y: 202 };
const ARM = 38;
/** The horse's mouth, where the apple lands. */
const MOUTH = { x: 618, y: 172 };
/** One apple, from wind-up to the end of chewing, in ms. */
const ACTION_MS = 1820;
/** The finale runs on after the last chew to here. */
const FINALE_MS = 3700;

function hand(angle: number): { x: number; y: number } {
  const r = (angle * Math.PI) / 180;
  return { x: SHOULDER.x - ARM * Math.sin(r), y: SHOULDER.y + ARM * Math.cos(r) };
}

export const appleScene: SceneFactory = (root, ctx) => {
  root.innerHTML = MARKUP;
  const arm = q(root, '[data-arm]');
  const fly = q(root, '[data-fly]');
  const head = q(root, '[data-head]');
  const jaw = q(root, '[data-jaw]');
  const bellies = [...root.querySelectorAll<SVGElement>('[data-belly]')];
  const chomp = q(root, '[data-chomp]');
  const neighText = q(root, '[data-neigh]');
  const fx = q(root, '[data-fx]');
  const eyeOpen = q(root, '[data-eye-open]');
  const eyeHappy = q(root, '[data-eye-happy]');
  const horse = q(root, '[data-horse]');
  const kid = q(root, '[data-kid]');
  const release = hand(-70);

  let queue: boolean[] = [];
  let playing: { t0: number; final: boolean; thrown: boolean; chomped: boolean; neighed: boolean; hearts: number } | null = null;
  let eaten = 0;
  /** The belly's roundness, easing towards the apples eaten (up to 10). */
  let belly = 0;
  let bits: Particle[] = [];

  return {
    act(final) {
      queue.push(final);
    },
    reset() {
      queue = [];
      playing = null;
      eaten = 0;
      belly = 0;
      for (const b of bits) b.n.remove();
      bits = [];
    },
    idle() {
      return playing === null && queue.length === 0;
    },
    frame(now, dt) {
      if (!playing && queue.length > 0) {
        const final = queue.shift()!;
        playing = { t0: now, final, thrown: false, chomped: false, neighed: false, hearts: 0 };
        ctx.started(final);
      }
      const t = playing ? now - playing.t0 : -1;
      let armAngle = 0;
      let jawAngle = 0;
      let headAngle = 0;
      let happy = false;
      let rear = 0;
      let hop = 0;
      if (playing && t >= 0) {
        // Wind up, swing and follow through.
        if (t < 300) armAngle = 45 * easeOut(t / 300);
        else if (t < 420) armAngle = 45 - 140 * easeIn((t - 300) / 120);
        else if (t < 900) armAngle = -95 + 95 * easeOut((t - 420) / 480);
        if (t >= 300 && !playing.thrown) {
          playing.thrown = true;
          ctx.sound('whoosh');
        }
        if (t < 400) {
          const h = hand(armAngle);
          fly.setAttribute('opacity', '1');
          fly.setAttribute('transform', `translate(${h.x.toFixed(1)} ${h.y.toFixed(1)})`);
        } else if (t < 1000) {
          // A spinning arc from the hand to the mouth.
          const k = (t - 400) / 600;
          const x = release.x + (MOUTH.x - release.x) * k;
          const y = release.y + (MOUTH.y - release.y) * k - 680 * k * (1 - k);
          fly.setAttribute('opacity', '1');
          fly.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(k * 540).toFixed(0)})`);
        } else fly.setAttribute('opacity', '0');
        if (t >= 700 && t < 1060) headAngle = -7 * easeOut((t - 700) / 250);
        if (t >= 760 && t < 1000) jawAngle = -30 * easeOut((t - 760) / 200);
        else if (t >= 1000 && t < 1060) jawAngle = -30 * (1 - (t - 1000) / 60);
        else if (t >= 1060 && t < ACTION_MS) {
          // Chewing, eyes shut happily.
          const chew = Math.sin(((t - 1060) / 190) * Math.PI);
          jawAngle = -10 * Math.abs(chew);
          happy = true;
          headAngle = 3 * chew;
        }
        if (t >= 1000 && !playing.chomped) {
          playing.chomped = true;
          eaten++;
          ctx.sound('crunch');
          for (let i = 0; i < 8; i++) {
            const n = el('circle', { r: 2.5 + Math.random() * 3, fill: i % 3 ? '#fff4d6' : '#e0443a' }, fx);
            bits.push({ n, x: MOUTH.x - 4, y: MOUTH.y + 4, vx: -60 - Math.random() * 140, vy: -120 - Math.random() * 160, g: 600, life: 0.9, age: 0 });
          }
        }
        const since = t - 1000;
        if (since >= 0 && since < 700) {
          const k = since / 700;
          const s = 0.6 + 0.5 * easeOut(since / 160);
          chomp.setAttribute('opacity', (1 - k * k).toFixed(2));
          chomp.setAttribute('transform', `translate(520 122) scale(${s.toFixed(2)}) translate(-520 -122)`);
        } else chomp.setAttribute('opacity', '0');
        if (playing.final && t >= ACTION_MS && t < FINALE_MS) {
          const f = t - ACTION_MS;
          rear = -9 * Math.abs(Math.sin((f / 900) * Math.PI));
          hop = -22 * Math.abs(Math.sin((f / 450) * Math.PI));
          happy = true;
          if (!playing.neighed) {
            playing.neighed = true;
            ctx.sound('neigh');
            setTimeout(() => ctx.sound('tada'), 500);
          }
          neighText.setAttribute('opacity', f < 1500 ? '1' : Math.max(0, 1 - (f - 1500) / 380).toFixed(2));
          if (f > playing.hearts * 260 && playing.hearts < 6) {
            playing.hearts++;
            const n = el('path', { d: heartPath(0, 0, 9), fill: playing.hearts % 2 ? '#f08aa6' : '#e0443a' }, fx);
            bits.push({ n, x: 660 + Math.random() * 80, y: 110, vx: (Math.random() - 0.5) * 30, vy: -70, g: 0, life: 1.6, age: 0 });
          }
        } else neighText.setAttribute('opacity', '0');
        if (t >= (playing.final ? FINALE_MS : ACTION_MS)) playing = null;
      } else fly.setAttribute('opacity', '0');
      arm.setAttribute('transform', `rotate(${armAngle.toFixed(1)} ${SHOULDER.x} ${SHOULDER.y})`);
      jaw.setAttribute('transform', `rotate(${jawAngle.toFixed(1)} 668 160)`);
      head.setAttribute('transform', `rotate(${headAngle.toFixed(1)} 722 118)`);
      horse.setAttribute('transform', `rotate(${rear.toFixed(1)} 884 296)`);
      kid.setAttribute('transform', `translate(0 ${hop.toFixed(1)})`);
      eyeOpen.setAttribute('opacity', happy ? '0' : '1');
      eyeHappy.setAttribute('opacity', happy ? '1' : '0');
      belly += (Math.min(eaten, 10) - belly) * Math.min(1, dt * 6);
      for (const b of bellies) {
        b.setAttribute('ry', (44 + belly * 2.6).toFixed(1));
        b.setAttribute('cy', (220 + belly * 1.2).toFixed(1));
      }
      bits = stepParticles(bits, dt);
    },
  };
};
