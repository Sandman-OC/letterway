// x is for x-ray: a person dances behind the x-ray screen, looking quite
// ordinary, until the doctor presses the button and the screen shows their
// skeleton dancing. The finale: a long dance with sparkles and "Wow!".
import { easeOut, el, FONT, q, starPath, stepParticles, type Particle, type SceneFactory } from './scene.ts';

const MARKUP = `
<defs>
<clipPath id="lsGlassClip"><rect x="440" y="36" width="260" height="218"/></clipPath>
<filter id="lsGlow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
</defs>
<rect x="-1500" y="-1000" width="4000" height="1300" fill="#eaf1f6"/>
<rect x="-1500" y="296" width="4000" height="1000" fill="#d5dde7"/><rect x="-1500" y="292" width="4000" height="5" fill="#c3ccd8"/>
<g>
<rect x="40" y="38" width="76" height="104" rx="4" fill="#fff" stroke="#c5cfdb" stroke-width="2"/>
<g fill="#2b2745" text-anchor="middle" font-family="${FONT}" font-weight="700"><text x="78" y="74" font-size="30">E</text><text x="78" y="100" font-size="17">F P</text></g>
<path d="M61 113 h8 m6 0 h8 m6 0 h8 M63 129 h5 m5 0 h5 m5 0 h5 m5 0 h5" stroke="#2b2745" stroke-width="6"/>
</g>
<g>
<rect x="800" y="44" width="120" height="96" rx="6" fill="#cfeaf7" stroke="#b5c3d1" stroke-width="5"/><path d="M860 44 V140 M800 92 H920" stroke="#b5c3d1" stroke-width="4"/>
<path d="M900 246 H948 L942 294 H906Z" fill="#e58b5a"/><path d="M924 246 Q900 206 884 196 M924 246 Q926 196 930 180 M924 246 Q950 210 966 204" stroke="#4e9e48" stroke-width="7" fill="none" stroke-linecap="round"/>
</g>
<g data-dancer-body></g>
<rect data-glass x="440" y="36" width="260" height="218" fill="#cfe8f2" opacity=".32"/>
<g clip-path="url(#lsGlassClip)">
<g data-skeleton opacity="0" filter="url(#lsGlow)"></g>
<rect data-scan x="440" y="36" width="260" height="14" fill="#8ff3ff" opacity="0"/>
<path d="M470 60 L520 40 M470 90 L560 52 M610 250 L690 210" stroke="#fff" stroke-width="5" opacity=".35"/>
</g>
<g>
<rect x="430" y="26" width="280" height="238" rx="14" fill="none" stroke="#5b6b7d" stroke-width="14"/>
<rect x="430" y="250" width="280" height="22" rx="6" fill="#5b6b7d"/>
<text x="570" y="266" text-anchor="middle" font-size="16" font-weight="800" fill="#fff" letter-spacing="2" font-family="${FONT}">X-RAY</text>
<rect x="448" y="270" width="12" height="24" fill="#5b6b7d"/><rect x="680" y="270" width="12" height="24" fill="#5b6b7d"/>
<rect x="436" y="290" width="36" height="8" rx="3" fill="#46525f"/><rect x="668" y="290" width="36" height="8" rx="3" fill="#46525f"/>
<circle data-lamp cx="570" cy="16" r="9" fill="#9aa7bd" stroke="#5b6b7d" stroke-width="3"/>
</g>
<path d="M318 196 Q390 300 436 268" stroke="#5b6b7d" stroke-width="5" fill="none"/>
<g>
<rect x="286" y="196" width="9" height="98" fill="#8a97a8"/><rect x="272" y="290" width="38" height="7" rx="3" fill="#6b7787"/>
<rect x="258" y="150" width="62" height="54" rx="9" fill="#dfe6ee" stroke="#5b6b7d" stroke-width="3"/>
<circle data-button cx="280" cy="178" r="11" fill="#e0443a" stroke="#8e2a22" stroke-width="3"/>
<circle data-mini cx="305" cy="166" r="5" fill="#9aa7bd"/>
<path d="M298 188 H314 M298 194 H310" stroke="#5b6b7d" stroke-width="3" stroke-linecap="round"/>
</g>
<g>
<rect x="190" y="236" width="12" height="58" rx="5" fill="#4a5568"/><rect x="208" y="236" width="12" height="58" rx="5" fill="#4a5568"/>
<ellipse cx="195" cy="296" rx="11" ry="5" fill="#2b2745"/><ellipse cx="216" cy="296" rx="11" ry="5" fill="#2b2745"/>
<path d="M180 144 Q205 132 230 144 L238 248 L172 248 Z" fill="#fff" stroke="#b9c4d0" stroke-width="3" stroke-linejoin="round"/>
<path d="M205 148 V248" stroke="#b9c4d0" stroke-width="2.5"/>
<path d="M197 136 L205 150 L213 136Z" fill="#3d6fb5"/>
<path d="M192 140 Q188 172 205 178 Q222 172 218 140" stroke="#3d6fb5" stroke-width="3" fill="none"/><circle cx="205" cy="180" r="5" fill="#9aa7bd" stroke="#5b6b7d" stroke-width="2"/>
<path d="M184 150 L176 194" stroke="#b9c4d0" stroke-width="15" stroke-linecap="round"/><path d="M184 150 L176 194" stroke="#fff" stroke-width="10" stroke-linecap="round"/>
<rect x="160" y="182" width="28" height="36" rx="3" fill="#d8b483" stroke="#8a5a2e" stroke-width="2"/><rect x="164" y="190" width="20" height="24" fill="#fff"/><path d="M167 196 H181 M167 202 H181 M167 208 H177" stroke="#9aa7bd" stroke-width="2"/>
<circle cx="178" cy="198" r="6" fill="#c98d64"/>
<g data-docarm>
<path d="M228 150 L228 196" stroke="#b9c4d0" stroke-width="15" stroke-linecap="round"/><path d="M228 150 L228 196" stroke="#fff" stroke-width="10" stroke-linecap="round"/>
<circle cx="228" cy="207" r="6.5" fill="#c98d64"/>
</g>
<circle cx="205" cy="110" r="24" fill="#c98d64" stroke="#9a6542" stroke-width="2"/>
<circle cx="188" cy="88" r="11" fill="#3a2a1f"/>
<path d="M181 106 Q182 84 206 85 Q228 86 229 104 Q218 94 205 95 Q192 96 181 106Z" fill="#3a2a1f"/>
<g data-brows><path d="M193 100 H203 M208 100 H218" stroke="#3a2a1f" stroke-width="2.5" stroke-linecap="round"/></g>
<circle cx="198" cy="110" r="7" fill="#fff" fill-opacity=".35" stroke="#2b2745" stroke-width="2"/><circle cx="213" cy="110" r="7" fill="#fff" fill-opacity=".35" stroke="#2b2745" stroke-width="2"/><path d="M205 110 H206" stroke="#2b2745" stroke-width="2"/>
<circle cx="198" cy="111" r="2" fill="#2b2745"/><circle cx="213" cy="111" r="2" fill="#2b2745"/>
<path data-smile d="M200 123 Q206 128 212 123" stroke="#2b2745" stroke-width="2.5" fill="none" stroke-linecap="round"/>
<ellipse data-wow cx="206" cy="124" rx="3.5" ry="4.5" fill="#2b2745" opacity="0"/>
</g>
<g data-xfx></g>
<text data-bzz x="610" y="14" font-size="16" font-weight="800" fill="#2fa84f" opacity="0" font-family="${FONT}">bzzz</text>
<text data-wowtext x="250" y="76" text-anchor="middle" font-size="28" font-weight="800" fill="#3d6fb5" stroke="#fff" stroke-width="5" paint-order="stroke" opacity="0" font-family="${FONT}">Wow!</text>`;

interface P {
  x: number;
  y: number;
}

const add = (a: P, d: P, k = 1): P => ({ x: a.x + d.x * k, y: a.y + d.y * k });
/** A unit-length direction `deg` degrees round from straight down, scaled to `len`. */
const dir = (deg: number, len: number): P => ({ x: Math.sin((deg * Math.PI) / 180) * len, y: Math.cos((deg * Math.PI) / 180) * len });
const f1 = (n: number) => n.toFixed(1);

/** The dancer's joints `t` seconds into the dance; the finale dances bigger, arms up. */
function pose(t: number, big: boolean) {
  const w = (2 * Math.PI) / 0.9;
  const sway = Math.sin(w * t);
  const bob = Math.abs(Math.cos(w * t));
  const k = big ? 1.5 : 1;
  const hip = { x: 570 + 14 * sway * k, y: 186 + 8 * bob };
  const lean = -0.1 * sway * k;
  const up = { x: Math.sin(lean), y: -Math.cos(lean) };
  const down = { x: -up.x, y: -up.y };
  const side = { x: -up.y, y: up.x };
  const neck = add(hip, up, 80);
  const head = add(neck, up, 30);
  const shL = add(add(neck, side, -24), down, 10);
  const shR = add(add(neck, side, 24), down, 10);
  const hpL = add(hip, side, -12);
  const hpR = add(hip, side, 12);
  // Arms swing in turn; in the finale both wave overhead.
  const half = 0.5 + 0.5 * Math.sin((w * t) / 2);
  const upR = big ? 150 + 18 * sway : 35 + 115 * half;
  const loR = big ? 172 : -45 + 210 * half;
  const upL = big ? -150 + 18 * sway : -(35 + 115 * (1 - half));
  const loL = big ? -172 : -(-45 + 210 * (1 - half));
  const elR = add(shR, dir(upR, 38));
  const haR = add(elR, dir(loR, 36));
  const elL = add(shL, dir(upL, 38));
  const haL = add(elL, dir(loL, 36));
  const kneeL = add(hpL, dir(-(8 + 14 * bob), 50));
  const ankL = add(kneeL, dir(4 + 14 * bob, 50));
  const kneeR = add(hpR, dir(8 + 14 * bob, 50));
  const ankR = add(kneeR, dir(-(4 + 14 * bob), 50));
  return { hip, neck, head, up, down, side, shL, shR, hpL, hpR, elL, elR, haL, haR, kneeL, kneeR, ankL, ankR };
}

type Pose = ReturnType<typeof pose>;

const line = (a: P, b: P, w: number, c: string) => `<line x1="${f1(a.x)}" y1="${f1(a.y)}" x2="${f1(b.x)}" y2="${f1(b.y)}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
const dot = (a: P, r: number, c: string) => `<circle cx="${f1(a.x)}" cy="${f1(a.y)}" r="${r}" fill="${c}"/>`;

const SKIN = '#9a6542';
const SHIRT = '#f6c343';
const JEANS = '#3b4a8f';
const SHOES = '#e0443a';
const HAIR = '#2b1d14';
const BONE = '#eafcff';
const DARK = '#0c2f3a';

/** The dancer as they look with the screen off. */
function body(p: Pose): string {
  let s = line(p.hpL, p.kneeL, 20, JEANS) + line(p.kneeL, p.ankL, 18, JEANS) + line(p.hpR, p.kneeR, 20, JEANS) + line(p.kneeR, p.ankR, 18, JEANS);
  s += `<ellipse cx="${f1(p.ankL.x - 6)}" cy="${f1(p.ankL.y + 7)}" rx="13" ry="7" fill="${SHOES}"/><ellipse cx="${f1(p.ankR.x + 6)}" cy="${f1(p.ankR.y + 7)}" rx="13" ry="7" fill="${SHOES}"/>`;
  const hr = add(p.hpR, p.side, 6);
  const hl = add(p.hpL, p.side, -6);
  s += `<path d="M${f1(p.shL.x)} ${f1(p.shL.y)} L${f1(p.shR.x)} ${f1(p.shR.y)} L${f1(hr.x)} ${f1(hr.y)} L${f1(hl.x)} ${f1(hl.y)}Z" fill="${SHIRT}" stroke="${SHIRT}" stroke-width="14" stroke-linejoin="round"/>`;
  const chest = add(p.neck, p.down, 42);
  s += `<path d="M${f1(chest.x)} ${f1(chest.y - 9)} l3 7 7 1 -5 5 1 7 -6 -3 -6 3 1 -7 -5 -5 7 -1Z" fill="#e0443a"/>`;
  s += line(p.shL, p.elL, 14, SHIRT) + line(p.elL, p.haL, 11, SKIN) + dot(p.haL, 7, SKIN) + line(p.shR, p.elR, 14, SHIRT) + line(p.elR, p.haR, 11, SKIN) + dot(p.haR, 7, SKIN);
  s += line(p.neck, add(p.neck, p.up, 12), 12, SKIN);
  const h = p.head;
  for (const [dx, dy] of [[-20, -8], [-14, -18], [-3, -23], [9, -21], [19, -12], [22, 0], [-22, 2]] as const) s += dot({ x: h.x + dx, y: h.y + dy }, 11, HAIR);
  s += dot(h, 21, SKIN);
  s += `<path d="M${f1(h.x - 17)} ${f1(h.y - 6)} Q${f1(h.x)} ${f1(h.y - 24)} ${f1(h.x + 17)} ${f1(h.y - 6)} Q${f1(h.x)} ${f1(h.y - 14)} ${f1(h.x - 17)} ${f1(h.y - 6)}Z" fill="${HAIR}"/>`;
  s += dot({ x: h.x - 7, y: h.y + 1 }, 2.8, '#2b2745') + dot({ x: h.x + 7, y: h.y + 1 }, 2.8, '#2b2745');
  s += `<path d="M${f1(h.x - 7)} ${f1(h.y + 9)} Q${f1(h.x)} ${f1(h.y + 15)} ${f1(h.x + 7)} ${f1(h.y + 9)}" stroke="#2b2745" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;
  return s;
}

const bone = (a: P, b: P) => line(a, b, 6, BONE) + dot(a, 4.5, BONE) + dot(b, 4.5, BONE);

/** The same dancer as the x-ray shows them; in the finale the jaw chatters. */
function skeleton(p: Pose, big: boolean, now: number): string {
  let s = line(p.neck, p.hip, 5, BONE);
  for (let i = 1; i < 7; i++) s += dot(add(p.neck, p.down, i * 11.5), 3.2, BONE);
  for (let i = 0; i < 4; i++) {
    const at = add(p.neck, p.down, 16 + i * 11);
    const w = 25 - i * 2;
    for (const sd of [-1, 1]) {
      const c = add(add(at, p.side, sd * w), p.up, 2);
      const e = add(add(at, p.side, sd * (w - 5)), p.down, 9);
      s += `<path d="M${f1(at.x)} ${f1(at.y)} Q${f1(c.x)} ${f1(c.y)} ${f1(e.x)} ${f1(e.y)}" stroke="${BONE}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
    }
  }
  s += line(p.shL, p.shR, 5, BONE);
  const pl = add(add(p.hpL, p.up, 8), p.side, -4);
  const pr = add(add(p.hpR, p.up, 8), p.side, 4);
  const pm = add(p.hip, p.down, 14);
  s += `<path d="M${f1(pl.x)} ${f1(pl.y)} Q${f1(pm.x)} ${f1(pm.y + 6)} ${f1(pr.x)} ${f1(pr.y)}" stroke="${BONE}" stroke-width="7" fill="none" stroke-linecap="round"/>`;
  s += bone(p.shL, p.elL) + bone(p.elL, p.haL) + bone(p.shR, p.elR) + bone(p.elR, p.haR);
  s += bone(p.hpL, p.kneeL) + bone(p.kneeL, p.ankL) + bone(p.hpR, p.kneeR) + bone(p.kneeR, p.ankR);
  const h = p.head;
  const jaw = big ? 3 * Math.abs(Math.sin(now / 70)) : 0;
  s += `<rect x="${f1(h.x - 11)}" y="${f1(h.y + 9 + jaw)}" width="22" height="11" rx="4" fill="${BONE}"/>`;
  s += dot(h, 20, BONE);
  s += `<ellipse cx="${f1(h.x - 8)}" cy="${f1(h.y - 1)}" rx="6" ry="7" fill="${DARK}"/><ellipse cx="${f1(h.x + 8)}" cy="${f1(h.y - 1)}" rx="6" ry="7" fill="${DARK}"/>`;
  s += `<path d="M${f1(h.x)} ${f1(h.y + 5)} l-3 5 h6z" fill="${DARK}"/>`;
  s += `<path d="M${f1(h.x - 9)} ${f1(h.y + 14 + jaw)} H${f1(h.x + 9)} M${f1(h.x - 4)} ${f1(h.y + 11 + jaw)} v7 M${f1(h.x + 1)} ${f1(h.y + 11 + jaw)} v7 M${f1(h.x + 6)} ${f1(h.y + 11 + jaw)} v7" stroke="${DARK}" stroke-width="1.5"/>`;
  return s;
}

/** How long the screen stays on for one tracing, and for the finale, in ms. */
const ON_MS = 2400;
const FINALE_ON_MS = 4200;
/** The doctor's press reaches the button this long after the tracing. */
const PRESS_MS = 250;
const FADE_OUT_MS = 300;
const NEVER = 1e15;

export const xrayScene: SceneFactory = (root, ctx) => {
  root.innerHTML = MARKUP;
  const dancer = q(root, '[data-dancer-body]');
  const bones = q(root, '[data-skeleton]');
  const glass = q(root, '[data-glass]');
  const scan = q(root, '[data-scan]');
  const lamp = q(root, '[data-lamp]');
  const button = q(root, '[data-button]');
  const mini = q(root, '[data-mini]');
  const docArm = q(root, '[data-docarm]');
  const brows = q(root, '[data-brows]');
  const smile = q(root, '[data-smile]');
  const wow = q(root, '[data-wow]');
  const bzz = q(root, '[data-bzz]');
  const wowText = q(root, '[data-wowtext]');
  const fx = q(root, '[data-xfx]');

  // Each tracing keeps the screen on for longer: a press while it is on
  // adds its time to the end, so tracings queue rather than cut each other off.
  let onFrom = NEVER;
  let onUntil = -1;
  let pressedAt = -NEVER;
  let finaleFrom = NEVER;
  let finaleUntil = -1;
  let sparkles: Particle[] = [];
  let lastSparkle = 0;
  let timers: number[] = [];

  return {
    act(final) {
      const now = performance.now();
      pressedAt = now;
      const on = now + PRESS_MS;
      if (onUntil < on) onFrom = on;
      onUntil = Math.max(onUntil, on) + (final ? FINALE_ON_MS : ON_MS);
      if (final) {
        finaleFrom = on;
        finaleUntil = onUntil;
      }
      ctx.started(final);
      timers.push(
        window.setTimeout(() => {
          ctx.sound('click');
          ctx.sound('buzz');
        }, PRESS_MS),
      );
      if (final) timers.push(window.setTimeout(() => ctx.sound('tada'), 700));
    },
    reset() {
      onFrom = NEVER;
      onUntil = -1;
      pressedAt = -NEVER;
      finaleFrom = NEVER;
      finaleUntil = -1;
      for (const t of timers) clearTimeout(t);
      timers = [];
      for (const s of sparkles) s.n.remove();
      sparkles = [];
    },
    idle(now) {
      return now >= onUntil + FADE_OUT_MS;
    },
    frame(now, dt) {
      const big = now >= finaleFrom && now < finaleUntil;
      const p = pose(now / 1000, big);
      dancer.innerHTML = body(p);
      let on = 0;
      if (now >= onFrom && now < onUntil) on = Math.min(1, (now - onFrom) / 150);
      else if (now >= onUntil && now < onUntil + FADE_OUT_MS) on = 1 - (now - onUntil) / FADE_OUT_MS;
      if (on > 0) bones.innerHTML = skeleton(p, big, now);
      else if (bones.innerHTML) bones.innerHTML = '';
      bones.setAttribute('opacity', on.toFixed(2));
      glass.setAttribute('fill', on > 0.5 ? DARK : '#cfe8f2');
      glass.setAttribute('opacity', (0.32 + 0.68 * on).toFixed(2));
      if (on > 0) {
        scan.setAttribute('y', f1(36 + (((now - onFrom) / 900) % 1) * 204));
        scan.setAttribute('opacity', (0.28 * on).toFixed(2));
      } else scan.setAttribute('opacity', '0');
      lamp.setAttribute('fill', on > 0.5 ? '#2fa84f' : '#9aa7bd');
      mini.setAttribute('fill', on > 0.5 ? '#2fa84f' : '#9aa7bd');
      const blink = Math.floor(now / 120) % 2 === 0;
      bzz.setAttribute('opacity', on > 0.5 && now - onFrom < 1200 ? (blink ? '1' : '0.5') : '0');
      // The doctor reaches over, holds the button down and lets go.
      const since = now - pressedAt;
      let reach = -12;
      if (since >= 0 && since < 250) reach = -12 - 51 * easeOut(since / 250);
      else if (since >= 250 && since < 450) reach = -63;
      else if (since >= 450 && since < 750) reach = -63 + 51 * easeOut((since - 450) / 300);
      docArm.setAttribute('transform', `rotate(${reach.toFixed(1)} 228 150)`);
      button.setAttribute('fill', since >= 200 && since < 500 ? '#a8302a' : '#e0443a');
      brows.setAttribute('transform', on > 0.5 ? 'translate(0 -4)' : '');
      smile.setAttribute('opacity', on > 0.5 ? '0' : '1');
      wow.setAttribute('opacity', on > 0.5 ? '1' : '0');
      wowText.setAttribute('opacity', big ? '1' : '0');
      if (big && now - lastSparkle > 160) {
        lastSparkle = now;
        const n = el('path', { d: starPath(0, 0, 8 + Math.random() * 6), fill: ['#f6c343', '#f08aa6', '#8ff3ff', '#2fa84f'][Math.floor(Math.random() * 4)]! }, fx);
        sparkles.push({ n, x: 420 + Math.random() * 300, y: 20 + Math.random() * 60, vx: 0, vy: 40, g: 0, life: 1.2, age: 0, spin: 180 });
      }
      sparkles = stepParticles(sparkles, dt);
    },
  };
};
