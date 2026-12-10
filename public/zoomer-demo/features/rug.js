// Ковёр в профиле: персидский, лежит горизонтально. Чёрная кайма, красный бордюр с розетками,
// красное поле с мелким орнаментом, медальон в центре, бахрома по коротким краям, фактура шерсти.
// Пыль и выбивание — из демки, здесь только рисунок под ними.

import { wrap } from './core.js';

const W = 400;
const H = 200;
const FRINGE = 16;
const C = {
  black: '#1A1D24', red: '#9E2F22', redDeep: '#7E2219', navy: '#1E2A3E', cream: '#E9DCBC', gold: '#C99A4A', rose: '#C8584A',
};
const f = (n) => n.toFixed(1);

/** Замкнутый контур в полярных координатах: r(θ) задаёт форму (лепестки, зубцы). */
function polar(cx, cy, r, steps = 240) {
  let d = '';
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const rr = r(a);
    d += `${i ? 'L' : 'M'}${f(cx + Math.cos(a) * rr)} ${f(cy + Math.sin(a) * rr)}`;
  }
  return `${d}Z`;
}
const scallop = (R, amp, n) => (a) => R + amp * Math.abs(Math.cos((n * a) / 2));
const spikes = (R, amp, n) => (a) => R + amp * Math.abs(Math.cos((n * a) / 2)) ** 8;

/** Маленькая розетка: тёмные лепестки с кремовой обводкой и цветной серединкой. */
const rosette = (x, y, s, fill = C.navy, mid = C.rose) =>
  `<g transform="translate(${f(x)} ${f(y)}) scale(${s})"><path d="${polar(0, 0, scallop(5, 3, 8), 64)}" fill="${fill}" stroke="${C.cream}" stroke-width=".9"/><circle r="2.3" fill="${mid}"/><circle r=".9" fill="${C.cream}"/></g>`;
/** Бута-капля для бордюра. */
const boteh = (x, y, s, flip) =>
  `<g transform="translate(${f(x)} ${f(y)}) scale(${flip ? -s : s} ${s})"><path d="M0 -7 C6 -7 7 1 2 5 C-1 7 -5 6 -5 2 C-5 -2 -1 -3 0 -7 Z" fill="${C.navy}" stroke="${C.cream}" stroke-width=".9"/><circle cx="-1" cy="1.5" r="1.6" fill="${C.gold}"/></g>`;

function borderMotifs(x0, y0, x1, y1, band) {
  const out = [];
  const step = 21;
  const midY = (k) => k + band / 2;
  for (let x = x0 + step / 2, i = 0; x < x1; x += step, i++) {
    out.push(i % 2 ? rosette(x, midY(y0), 0.95) : boteh(x, midY(y0), 1, false));
    out.push(i % 2 ? rosette(x, y1 - band / 2, 0.95) : boteh(x, y1 - band / 2, 1, true));
  }
  for (let y = y0 + band + step / 2, i = 0; y < y1 - band; y += step, i++) {
    out.push(i % 2 ? boteh(x0 + band / 2, y, 1, false) : rosette(x0 + band / 2, y, 0.95));
    out.push(i % 2 ? boteh(x1 - band / 2, y, 1, true) : rosette(x1 - band / 2, y, 0.95));
  }
  return out.join('');
}

/** Псевдослучайное число из координат: рисунок каждый раз один и тот же. */
const hash = (x, y) => {
  const v = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

/** Мелкий орнамент поля: цветки, листья и усики вразброс, не залезая на медальон и подвески. */
function fieldMotifs(x0, y0, x1, y1, cx, cy, keep, avoid) {
  const out = [];
  for (let y = y0 + 7, row = 0; y < y1 - 3; y += 11, row++) {
    for (let x = x0 + 7 + (row % 2) * 6; x < x1 - 3; x += 12) {
      const jx = x + (hash(x, y) - 0.5) * 5;
      const jy = y + (hash(y, x) - 0.5) * 4;
      if (Math.hypot((jx - cx) / 1.1, jy - cy) < keep) continue;
      if (avoid.some((p) => Math.hypot(jx - p.x, jy - p.y) < p.r)) continue;
      const v = Math.floor(hash(jx, jy) * 7);
      const turn = Math.round(hash(jy, jx) * 360);
      if (v === 0) out.push(rosette(jx, jy, 0.55, C.navy, C.gold));
      else if (v === 1) out.push(`<path transform="translate(${f(jx)} ${f(jy)}) rotate(${turn})" d="M0 -4 Q3 0 0 4 Q-3 0 0 -4 Z" fill="${C.gold}" opacity=".85"/>`);
      else if (v === 2) out.push(`<g transform="translate(${f(jx)} ${f(jy)}) rotate(${turn})"><path d="M-3.5 0 H3.5 M0 -3.5 V3.5" stroke="${C.cream}" stroke-width="1.1"/><circle r="1.3" fill="${C.navy}"/></g>`);
      else if (v === 3) out.push(rosette(jx, jy, 0.45, C.redDeep, C.cream));
      else if (v === 4) out.push(`<path transform="translate(${f(jx)} ${f(jy)}) rotate(${turn})" d="M-6 2 q3 -7 7 -3 t5 -2" fill="none" stroke="${C.cream}" stroke-width=".8" stroke-linecap="round" opacity=".75"/>`);
      else if (v === 5) out.push(`<path transform="translate(${f(jx)} ${f(jy)}) rotate(${turn})" d="M-5 1 q3 -6 6 -2 t5 -1" fill="none" stroke="${C.gold}" stroke-width=".8" stroke-linecap="round" opacity=".8"/>`);
      else out.push(`<circle cx="${f(jx)}" cy="${f(jy)}" r="1.3" fill="${C.navy}"/>`);
    }
  }
  return out.join('');
}

/** Медальон: золотые лучи, тёмно-синее зубчатое кольцо, кремовая розетка, красная середина. */
function medallion(cx, cy, R) {
  const petals = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * 360;
    return `<path transform="translate(${cx} ${cy}) rotate(${a})" d="M0 ${-R * 0.34} C${R * 0.12} ${-R * 0.46} ${R * 0.1} ${-R * 0.62} 0 ${-R * 0.66} C${-R * 0.1} ${-R * 0.62} ${-R * 0.12} ${-R * 0.46} 0 ${-R * 0.34} Z" fill="none" stroke="${C.redDeep}" stroke-width="1.1"/>`;
  }).join('');
  const studs = Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * Math.PI * 2 + Math.PI / 16;
    return rosette(cx + Math.cos(a) * R * 0.86, cy + Math.sin(a) * R * 0.86, 0.42, C.rose, C.cream);
  }).join('');
  const inner = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2;
    return rosette(cx + Math.cos(a) * R * 0.5, cy + Math.sin(a) * R * 0.5, 0.4, C.navy, C.rose);
  }).join('');
  return `<path d="${polar(cx, cy, spikes(R * 0.98, R * 0.13, 48), 480)}" fill="${C.gold}" opacity=".85"/>
    <path d="${polar(cx, cy, scallop(R * 0.9, R * 0.12, 16))}" fill="${C.navy}"/>
    ${studs}
    <path d="${polar(cx, cy, scallop(R * 0.62, R * 0.1, 12))}" fill="${C.cream}" stroke="${C.gold}" stroke-width="1.2"/>
    ${petals}${inner}
    <circle cx="${cx}" cy="${cy}" r="${f(R * 0.24)}" fill="${C.red}" stroke="${C.navy}" stroke-width="1.2"/>
    ${rosette(cx, cy, 1.1, C.navy, C.gold)}`;
}

/** Подвеска по длинной оси и угловые четверти. */
const pendant = (x, y, dir) =>
  `<g transform="translate(${x} ${y}) scale(${dir * 1.35} 1.35)"><path d="M0 0 L12 -9 L22 0 L12 9 Z" fill="${C.navy}" stroke="${C.cream}" stroke-width="1"/><path d="M5 0 L12 -4.5 L18 0 L12 4.5 Z" fill="${C.cream}"/><circle cx="12" r="1.8" fill="${C.rose}"/></g>`;
const corner = (x, y, sx, sy) =>
  `<g transform="translate(${x} ${y}) scale(${sx} ${sy})"><path d="M0 0 H26 A26 26 0 0 1 0 26 Z" fill="${C.navy}"/><path d="M0 0 H17 A17 17 0 0 1 0 17 Z" fill="${C.gold}" opacity=".85"/>${rosette(7, 7, 0.55, C.navy, C.rose)}</g>`;

/** Бахрома: нити разной длины, слегка вьются. Рисунок детерминированный. */
function fringe(x, dir) {
  let d = '';
  for (let y = 6; y < H - 4; y += 3.2) {
    const len = FRINGE - 3 + ((Math.sin(y * 1.7) + 1) * 2.2);
    const bend = Math.sin(y * 0.9) * 2.5;
    d += `M${f(x)} ${f(y)} q${f(dir * len * 0.5)} ${f(bend)} ${f(dir * len)} ${f(bend * 0.4)} `;
  }
  return `<path d="${d}" stroke="${C.cream}" stroke-width="1.6" stroke-linecap="round" fill="none" opacity=".95"/>`;
}

function rugSVG() {
  const x0 = FRINGE;
  const x1 = W - FRINGE;
  const edge = 9;
  const guard = 3;
  const band = 22;
  const bx0 = x0 + edge;
  const by0 = edge;
  const bx1 = x1 - edge;
  const by1 = H - edge;
  const fx0 = bx0 + guard + band + guard;
  const fy0 = by0 + guard + band + guard;
  const fx1 = bx1 - guard - band - guard;
  const fy1 = by1 - guard - band - guard;
  const cx = W / 2;
  const cy = H / 2;
  const R = (fy1 - fy0) * 0.5;
  return `<svg class="sh-rug" viewBox="0 0 ${W} ${H}" aria-hidden="true">
    <defs>
      <filter id="sh-wool" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="1.1 .55" numOctaves="3" seed="7"/>
        <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.6 1.1"/>
      </filter>
      <radialGradient id="sh-wear" cx=".5" cy=".5" r=".75"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></radialGradient>
    </defs>
    ${fringe(x0 + 1, -1)}${fringe(x1 - 1, 1)}
    <g>
      <rect x="${x0}" y="0" width="${x1 - x0}" height="${H}" fill="${C.black}"/>
      <rect x="${bx0}" y="${by0}" width="${bx1 - bx0}" height="${by1 - by0}" fill="${C.cream}"/>
      <rect x="${bx0 + guard}" y="${by0 + guard}" width="${bx1 - bx0 - guard * 2}" height="${by1 - by0 - guard * 2}" fill="${C.red}"/>
      ${borderMotifs(bx0 + guard, by0 + guard, bx1 - guard, by1 - guard, band)}
      <rect x="${fx0 - guard}" y="${fy0 - guard}" width="${fx1 - fx0 + guard * 2}" height="${fy1 - fy0 + guard * 2}" fill="${C.cream}"/>
      <rect x="${fx0 - 1.2}" y="${fy0 - 1.2}" width="${fx1 - fx0 + 2.4}" height="${fy1 - fy0 + 2.4}" fill="${C.navy}"/>
      <rect x="${fx0}" y="${fy0}" width="${fx1 - fx0}" height="${fy1 - fy0}" fill="${C.red}"/>
      <rect x="${fx0 - guard / 2}" y="${fy0 - guard / 2}" width="${fx1 - fx0 + guard}" height="${fy1 - fy0 + guard}" fill="none" stroke="${C.redDeep}" stroke-width="1.4" stroke-dasharray="1.4 2.6"/>
      ${fieldMotifs(fx0, fy0, fx1, fy1, cx, cy, R * 1.06, [
        { x: cx - R * 1.12 - 14, y: cy, r: 18 }, { x: cx + R * 1.12 + 14, y: cy, r: 18 },
        { x: fx0, y: fy0, r: 30 }, { x: fx1, y: fy0, r: 30 }, { x: fx0, y: fy1, r: 30 }, { x: fx1, y: fy1, r: 30 },
      ])}
      ${corner(fx0, fy0, 1, 1)}${corner(fx1, fy0, -1, 1)}${corner(fx0, fy1, 1, -1)}${corner(fx1, fy1, -1, -1)}
      ${pendant(cx - R * 1.12 - 30, cy, 1)}${pendant(cx + R * 1.12 + 30, cy, -1)}
      ${medallion(cx, cy, R)}
      <rect x="${x0}" y="0" width="${x1 - x0}" height="${H}" filter="url(#sh-wool)" opacity=".22"/>
      <rect x="${x0}" y="0" width="${x1 - x0}" height="${H}" fill="url(#sh-wear)"/>
    </g>
  </svg>`;
}

let art = '';
export function installRug() {
  wrap('drawCarpet', () => {
    const c = document.getElementById('carpet');
    if (!c || c.querySelector('.sh-rug')) return;
    art ||= rugSVG();
    c.insertAdjacentHTML('afterbegin', art);
  });
}
