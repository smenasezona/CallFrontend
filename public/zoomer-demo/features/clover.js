// Клевер-космонавт: тот же синий клевер mymeet.ai (components/MascotFigure.tsx), но в скафандре —
// стеклянный шлем, антенна с огоньком, ранец. Рисуется SVG-строкой в квадрате 100×100 (viewBox
// с запасом под шлем и аксессуары), позу задают углы рук и ног. Нужен маскоту и стикерам.

const BLUE = '#3246FE';
const BLUE_LIGHT = '#6E7EFF';
const BLUE_DEEP = '#2236E8';
const OUTLINE = '#0138C7';
const WHITE = '#FFFFFF';
const MOUTH = '#0B1466';
const BLUSH = '#FF8DB3';
const SUIT = '#E9EEF8';
const SUIT_LINE = '#9AA7C2';
const VISOR = 'rgba(160,200,255,.18)';
const LIGHT = '#FF5C5C';

export const FEET = 97;
export const SHOULDERS = { L: [19, 55], R: [81, 55] };
export const HIPS = { L: [42, 78], R: [58, 78] };
const LOBES = [[50, 29.5], [32.5, 47], [67.5, 47], [50, 64.5]];
const LOBE_R = 18.5;
const EYE_Y = 45;
const EYE_X = [42.5, 57.5];
const SHOULDER_L = SHOULDERS.L;
const SHOULDER_R = SHOULDERS.R;
const HIP_L = HIPS.L;
const HIP_R = HIPS.R;

export const POSE = {
  armL: 12, armR: 12, legL: 0, legR: 0, tilt: 0, lookX: 0, lookY: 0,
  eyes: 'open', mouth: 'none', blush: false, outfit: 'none', helmet: true,
};

let uid = 0;

export function eyes(kind, lookX = 0, lookY = 0) {
  const t = `translate(${lookX * 3.2} ${lookY * 2.6})`;
  if (kind === 'dizzy') {
    return `<g fill="none" stroke="${WHITE}" stroke-width="2" stroke-linecap="round">${EYE_X.map((x) => `<g class="cl-spin" style="transform-origin:${x}px ${EYE_Y}px"><path d="M${x - 4.5} ${EYE_Y} a4.5 4.5 0 1 1 9 0 a3.2 3.2 0 1 1 -6.4 0 a1.8 1.8 0 1 1 3.6 0"/></g>`).join('')}</g>`;
  }
  if (kind === 'happy' || kind === 'closed') {
    const d = (x) => kind === 'happy'
      ? `M${x - 4.4} ${EYE_Y + 2} Q${x} ${EYE_Y - 5} ${x + 4.4} ${EYE_Y + 2}`
      : `M${x - 4.4} ${EYE_Y} Q${x} ${EYE_Y + 4.5} ${x + 4.4} ${EYE_Y}`;
    return `<g transform="${t}" fill="none" stroke="${WHITE}" stroke-width="3.2" stroke-linecap="round">${EYE_X.map((x) => `<path d="${d(x)}"/>`).join('')}</g>`;
  }
  const [rx, ry] = kind === 'wide' ? [5.4, 8.2] : [4.6, 7.4];
  return `<g transform="${t}" fill="${WHITE}">${EYE_X.map((x) => `<ellipse cx="${x}" cy="${EYE_Y}" rx="${rx}" ry="${ry}"/>`).join('')}</g>`;
}

export function mouth(kind) {
  if (kind === 'smile') return `<path d="M45.5 57 Q50 61.5 54.5 57" fill="none" stroke="${MOUTH}" stroke-width="2.4" stroke-linecap="round"/>`;
  if (kind === 'o') return `<ellipse cx="50" cy="59" rx="2.6" ry="3.2" fill="${MOUTH}"/>`;
  if (kind === 'yawn') return `<ellipse cx="50" cy="59.5" rx="4.2" ry="5.6" fill="${MOUTH}"/>`;
  return '';
}

// Рука и нога в перчатке и ботинке скафандра.
export const armShape = ([x, y]) => `<path d="M${x} ${y} v11" stroke="${SUIT}" stroke-width="7.5" stroke-linecap="round"/>
  <circle cx="${x}" cy="${y + 15}" r="5" fill="${SUIT}" stroke="${SUIT_LINE}" stroke-width="1"/>`;
export const legShape = ([x, y]) => `<path d="M${x} ${y} v12" stroke="${SUIT}" stroke-width="8" stroke-linecap="round"/>
  <ellipse cx="${x + 2.5}" cy="${y + 15.5}" rx="6.5" ry="4" fill="${SUIT_LINE}"/>`;
const arm = ([x, y], angle) => `<g transform="rotate(${angle} ${x} ${y})">${armShape([x, y])}</g>`;
const leg = ([x, y], angle) => `<g transform="rotate(${angle} ${x} ${y})">${legShape([x, y])}</g>`;

/** Аксессуары вайба поверх шлема (спека 6.1.1, космическая версия). */
export function outfit(kind) {
  switch (kind) {
    case 'office': // очки и бабочка
      return `<g fill="none" stroke="#141416" stroke-width="2"><circle cx="42.5" cy="45" r="7"/><circle cx="57.5" cy="45" r="7"/><path d="M49.5 45h1"/></g>
        <path d="M43 76 l7 3.5 l7 -3.5 v7 l-7 -3.5 l-7 3.5 Z" fill="#FF4D3D" stroke="#141416" stroke-width="1"/>`;
    case 'chill': // наушники поверх шлема
      return `<path d="M8 48 Q8 2 50 2 Q92 2 92 48" fill="none" stroke="#6CB4FF" stroke-width="4.5" stroke-linecap="round"/>
        <rect x="1" y="40" width="11" height="20" rx="5" fill="#6CB4FF"/><rect x="88" y="40" width="11" height="20" rx="5" fill="#6CB4FF"/>`;
    case 'chaos': // тёмные очки и праздничный колпак
      return `<path d="M33 41 h14 l-2 8 h-10 Z M53 41 h14 l-2 8 h-10 Z" fill="#141416"/><path d="M47 43 h6" stroke="#141416" stroke-width="2"/>
        <path d="M50 -22 L62 4 H38 Z" fill="#FF3DCB" stroke="#141416" stroke-width="1.2"/>
        <path d="M44 -9 h12 M41 -2 h18" stroke="#C6FF3D" stroke-width="2.2"/><circle cx="50" cy="-23" r="3.4" fill="#C6FF3D"/>`;
    default:
      return '';
  }
}

/** Тело-клевер с бликом и румянцем; градиент — по id. */
export function bodyShape(gradId, blush = false) {
  const lobes = LOBES.map(([cx, cy]) => `<circle cx="${cx}" cy="${cy}" r="${LOBE_R}"/>`).join('');
  return `<g fill="${OUTLINE}" stroke="${OUTLINE}" stroke-width="5">${lobes}</g>
    <g fill="url(#${gradId})">${lobes}</g>
    <ellipse cx="40" cy="20" rx="6.5" ry="3.4" transform="rotate(-30 40 20)" fill="${WHITE}" opacity=".45"/>
    ${blush ? `<g fill="${BLUSH}" opacity=".6"><ellipse cx="35" cy="54.5" rx="4.4" ry="2.4"/><ellipse cx="65" cy="54.5" rx="4.4" ry="2.4"/></g>` : ''}`;
}
export const gradient = (id) => `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="38" cy="26" r="66">
  <stop offset="0" stop-color="${BLUE_LIGHT}"/><stop offset=".5" stop-color="${BLUE}"/><stop offset="1" stop-color="${BLUE_DEEP}"/></radialGradient>`;
export const PACK = `<rect x="30" y="58" width="40" height="22" rx="7" fill="${SUIT_LINE}"/>`;
export const BELT = `<rect x="36" y="74" width="28" height="7" rx="3.5" fill="${SUIT}" stroke="${SUIT_LINE}" stroke-width="1"/>`;
export const HELMET = `<circle cx="50" cy="47" r="45" fill="${VISOR}" stroke="${WHITE}" stroke-opacity=".7" stroke-width="2.2"/>
  <path d="M20 26 Q30 10 50 6" fill="none" stroke="${WHITE}" stroke-opacity=".55" stroke-width="3" stroke-linecap="round"/>
  <path d="M50 2 v-9" stroke="${SUIT_LINE}" stroke-width="2"/><circle cx="50" cy="-9" r="3" fill="${LIGHT}" class="cl-blink"/>`;

/** SVG-строка клевера-космонавта. extra.back/front — рисунок позади и поверх фигуры. */
export function cloverSVG(pose = {}, extra = {}) {
  const p = { ...POSE, ...pose };
  const g = `cl${++uid}`;
  return `<svg viewBox="${pose.viewBox || '-2 -14 104 116'}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="overflow:visible;width:100%;height:100%">
  <defs>${gradient(g)}</defs>
  ${extra.back || ''}
  <g transform="rotate(${p.tilt} 50 83)">
    ${p.helmet ? PACK : ''}
    ${leg(HIP_L, -p.legL)}${leg(HIP_R, p.legR)}
    ${bodyShape(g, p.blush)}
    ${eyes(p.eyes, p.lookX, p.lookY)}${mouth(p.mouth)}
    ${p.helmet ? BELT : ''}
    ${arm(SHOULDER_L, p.armL)}${arm(SHOULDER_R, -p.armR)}
    ${p.helmet ? HELMET : ''}
    ${outfit(p.outfit)}
  </g>
  ${extra.front || ''}
</svg>`;
}
