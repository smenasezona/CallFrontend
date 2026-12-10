// Паки стикеров (спека 6.3, космическая версия). Всё нарисовано в коде, чужих картинок нет.
// «Котики из ТГ» — мок импорта из Telegram, тоже свои.

import { cloverSVG } from './clover.js';

const INK = '#141416';
const WHITE = '#FFFFFF';
const TEAR = '#7FD3FF';
const HEART = '#FF5C8A';
const FLAME = '#FF8A00';
const FLAME_CORE = '#FFD23F';
const ROCK = '#4A403A';
const ROCK_DARK = '#1E1916';

const heart = (x, y, s = 1) =>
  `<path transform="translate(${x} ${y}) scale(${s})" d="M0 3 C-6 -3 -3 -8 0 -4 C3 -8 6 -3 0 3 Z" fill="${HEART}" stroke="${WHITE}" stroke-width=".8"/>`;
const label = (x, y, text, size = 15) =>
  `<text x="${x}" y="${y}" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-weight="800" font-size="${size}" fill="${WHITE}" stroke="${INK}" stroke-width="4" paint-order="stroke" stroke-linejoin="round">${text}</text>`;

let meteorSeq = 0;
/** Метеорит в полёте: хвост и свечение не крутятся, крутится только камень (--spin). Хвост рисуется назад от носа. */
export function meteorSVG(burning = false) {
  const id = `mt${++meteorSeq}`;
  const trail = burning
    ? [['#FFF8E1', 1], ['#FFE08A', 0.95, 0.06], ['#FF9A1F', 0.9, 0.22], ['#E8401C', 0.7, 0.5], ['#7A1408', 0.35, 0.78], ['#3A0A04', 0, 1]]
    : [['#FFF1D0', 0.95], ['#FFC56B', 0.8, 0.08], ['#E86A1E', 0.55, 0.3], ['#8A2A10', 0.25, 0.65], ['#2A0E06', 0, 1]];
  const stops = trail.map(([c, o, at = 0]) => `<stop offset="${at}" stop-color="${c}" stop-opacity="${o}"/>`).join('');
  return `<span class="sh-meteor${burning ? ' burning' : ''}" aria-hidden="true">
    <svg class="m-trail" viewBox="0 0 400 100" preserveAspectRatio="none">
      <defs>
        <linearGradient id="${id}f" x1="1" x2="0" y1="0" y2="0">${stops}</linearGradient>
        <linearGradient id="${id}s" x1="1" x2="0" y1="0" y2="0"><stop offset="0" stop-color="#9A8F88" stop-opacity=".55"/><stop offset="1" stop-color="#4A4542" stop-opacity="0"/></linearGradient>
        <filter id="${id}b" x="-10%" y="-60%" width="120%" height="220%"><feGaussianBlur stdDeviation="${burning ? 4 : 3}"/></filter>
      </defs>
      <path d="M400 4 C300 14 160 34 0 48 C160 62 300 86 400 96 Z" fill="url(#${id}s)" filter="url(#${id}b)"/>
      <path d="M400 14 C310 22 180 38 30 49 C180 60 310 78 400 86 Z" fill="url(#${id}f)" filter="url(#${id}b)"/>
      <path d="M400 30 C330 36 240 44 120 50 C240 56 330 64 400 70 Z" fill="#FFF6DD" opacity=".9" filter="url(#${id}b)"/>
    </svg>
    <span class="m-glow"></span>
    <svg class="m-rock" viewBox="0 0 100 100">
      <defs>
        <radialGradient id="${id}r" cx=".36" cy=".32" r=".8"><stop offset="0" stop-color="#7A6C62"/><stop offset=".5" stop-color="#40362F"/><stop offset="1" stop-color="#161210"/></radialGradient>
      </defs>
      <path d="M48 5 L63 8 L72 15 L86 20 L93 35 L95 51 L89 63 L84 78 L70 88 L56 95 L41 93 L27 88 L16 76 L7 62 L5 46 L11 31 L20 19 L33 10 Z" fill="url(#${id}r)" stroke="#0E0B09" stroke-width="2" stroke-linejoin="round"/>
      <path d="M7 58 L16 60 L19 68 M84 22 L80 31" fill="none" stroke="#0E0B09" stroke-width="1.6" stroke-linecap="round" opacity=".8"/>
      <ellipse cx="33" cy="64" rx="8" ry="6.5" fill="#211A16"/><path d="M25.5 62 A8 6.5 0 0 1 40 60" fill="none" stroke="#8C7D72" stroke-width="1.3" opacity=".55"/>
      <ellipse cx="66" cy="30" rx="4.5" ry="4" fill="#211A16"/>
      <path d="M50 20 L58 24 L54 30 Z M70 70 L78 72 L73 78 Z" fill="#2A221D"/>
    </svg>
    <svg class="m-heat" viewBox="0 0 100 100">
      <defs>
        <radialGradient id="${id}h" cx="1.02" cy=".5" r=".58"><stop offset="0" stop-color="#FFEFC2" stop-opacity=".95"/><stop offset=".3" stop-color="#FF8A1F" stop-opacity=".6"/><stop offset=".7" stop-color="#FF4A00" stop-opacity="0"/></radialGradient>
      </defs>
      <circle cx="50" cy="50" r="42" fill="url(#${id}h)"/>
    </svg>
  </span>`;
}

/** Метеорит-значок: для лотка и стикеров, без хвоста-полёта. */
export function meteorGlyph(burning = false) {
  const tail = burning
    ? `<path d="M28 34 Q74 16 120 0 Q100 20 112 22 Q86 40 68 68 Z" fill="${FLAME}" opacity=".92"/><path d="M40 40 Q76 24 106 12 Q84 34 62 58 Z" fill="${FLAME_CORE}"/>`
    : `<path d="M54 46 L104 10 M58 54 L110 30 M48 40 L90 0" stroke="${WHITE}" stroke-opacity=".35" stroke-width="3" stroke-linecap="round"/>`;
  return `<svg viewBox="0 0 120 100" aria-hidden="true" style="overflow:visible;width:100%;height:100%">${tail}
    <path d="M18 54 Q14 34 32 26 Q46 16 60 30 Q76 38 70 58 Q66 76 46 78 Q24 78 18 54 Z" fill="${ROCK}" stroke="${ROCK_DARK}" stroke-width="3"/>
    <circle cx="36" cy="42" r="7" fill="${ROCK_DARK}" opacity=".7"/><circle cx="54" cy="60" r="5" fill="${ROCK_DARK}" opacity=".7"/>
    <circle cx="56" cy="38" r="3.5" fill="${ROCK_DARK}" opacity=".7"/></svg>`;
}

const CLOVER = {
  lol: ['ору', '😂', 'boing', { eyes: 'happy', mouth: 'yawn', armL: 160, armR: 160, tilt: -6 },
    { front: `<g fill="${TEAR}"><circle cx="28" cy="40" r="3.5"/><circle cx="72" cy="40" r="3.5"/><circle cx="20" cy="30" r="2.5"/><circle cx="80" cy="30" r="2.5"/></g>` }],
  cry: ['плачу', '😭', 'tick', { eyes: 'closed', mouth: 'o', armL: -25, armR: -25 },
    { front: `<g fill="${TEAR}">${[[36, 58, 4], [64, 58, 4], [28, 70, 3], [72, 72, 3], [40, 80, 2.5]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>` }],
  meteor: ['держи метеорит', '☄️', 'whoosh_rise', { mouth: 'smile', armR: 130, lookX: 0.6 },
    { front: `<g transform="translate(84 -18) scale(.42)">${meteorGlyph().replace(/<\/?svg[^>]*>/g, '')}</g>` }],
  love: ['сердечки', '🥰', 'chime', { eyes: 'happy', mouth: 'smile', blush: true, armL: 60, armR: 60 },
    { back: heart(4, 4, 1.6) + heart(96, 0, 1.9) + heart(104, 40, 1.2) }],
  la: ['ля', '😮', 'pop', { eyes: 'wide', mouth: 'o', armL: 95, armR: 95 },
    { back: `<path d="M70 -14 h34 a6 6 0 0 1 6 6 v14 a6 6 0 0 1 -6 6 h-20 l-8 7 l1 -7 h-7 a6 6 0 0 1 -6 -6 v-14 a6 6 0 0 1 6 -6 Z" fill="${WHITE}" stroke="${INK}" stroke-width="2"/>
      <text x="87" y="5" text-anchor="middle" font-family="Inter, system-ui" font-weight="800" font-size="13" fill="${INK}">ля</text>` }],
  think: ['думаю', '🤔', 'tick', { lookX: 0.6, lookY: -1, armR: -100, tilt: 4 }, { back: label(104, 0, '?', 26) }],
  sleep: ['сплю', '😴', 'tick', { eyes: 'closed', mouth: 'o', armL: 6, armR: 6, tilt: 10 },
    { back: label(96, 6, 'z', 14) + label(108, -8, 'z', 18) }],
  clap: ['аплодирую', '👏', 'pop', { eyes: 'happy', mouth: 'smile', armL: -55, armR: -55 },
    { front: `<g stroke="#C6FF3D" stroke-width="2.6" stroke-linecap="round"><path d="M50 98 v7 M41 96 l-3 6 M59 96 l3 6"/></g>` }],
  shock: ['шок', '😱', 'boing', { eyes: 'wide', mouth: 'yawn', armL: 150, armR: 150 },
    { back: label(-8, 10, '!', 24) + label(108, 10, '!', 24) }],
  facepalm: ['фейспалм', '🤦', 'tick', { eyes: 'closed', armR: -115, tilt: 6 }, {}],
  rocket: ['на взлёт', '🚀', 'whoosh_rise', { eyes: 'happy', mouth: 'smile', armL: 165, armR: 165, legL: 20, legR: 20 },
    { back: `<path d="M34 96 Q50 150 66 96 Z" fill="${FLAME}"/><path d="M41 96 Q50 128 59 96 Z" fill="${FLAME_CORE}"/>` }],
  ok: ['ок', '👌', 'coin', { eyes: 'happy', mouth: 'smile', armR: 150 },
    { front: `<rect x="76" y="-16" width="36" height="20" rx="10" fill="#C6FF3D" stroke="${INK}" stroke-width="2"/>
      <text x="94" y="-1" text-anchor="middle" font-family="Inter, system-ui" font-weight="800" font-size="11" fill="${INK}">ОК</text>` }],
};

const WORDS = ['база', 'душно', 'ору', 'жиза', 'кринж', 'имба', 'го', '+', 'нормас', 'ля'];
const WORD_EMOJI = ['💯', '🥵', '😂', '🫠', '😬', '💪', '🚀', '👍', '👌', '😮'];
const WORD_COLORS = ['#C6FF3D', WHITE, '#FF5C5C', '#FFB38A', '#B79CFF', '#32C1FE', '#C6FF3D', WHITE, '#FFD23F', '#FF3DCB'];
const EMOJI = ['🔥', '💀', '😭', '🤡', '👍', '🫡', '🚀', '🪐', '☄️', '👽', '🛸', '🌌'];
const CAT_FUR = { happy: '#F4A950', sad: '#A7B3C4', angry: '#E07A4F', love: '#F6C28B', sleepy: '#C9B79C', shock: '#F4A950', cool: '#8C8C96', ok: '#F6C28B' };
const CAT_LABEL = { happy: ['котик рад', '😺'], sad: ['котик грустит', '😿'], angry: ['котик злится', '😾'], love: ['котик влюблён', '😻'], sleepy: ['котик спит', '😴'], shock: ['котик в шоке', '🙀'], cool: ['котик в очках', '😎'], ok: ['котик одобряет', '👍'] };

export const STICKERS = [
  ...Object.entries(CLOVER).map(([k, [lbl, emoji, sound]]) => ({ id: `clover-${k}`, pack: 'clover', label: lbl, emoji, sound, shape: 'circle' })),
  ...WORDS.map((w, i) => ({ id: `word-${i}`, pack: 'words', label: w, emoji: WORD_EMOJI[i], sound: 'pop', shape: 'wide' })),
  ...EMOJI.map((e, i) => ({ id: `emoji-${i}`, pack: 'emoji', label: e, emoji: e, sound: 'boing', shape: 'circle' })),
  ...Object.entries(CAT_LABEL).map(([k, [lbl, emoji]]) => ({ id: `cat-${k}`, pack: 'cats', label: lbl, emoji, sound: 'meow', shape: 'circle' })),
];
const BY_ID = new Map(STICKERS.map((s) => [s.id, s]));
export const sticker = (id) => BY_ID.get(id);
export const packStickers = (pack) => STICKERS.filter((s) => s.pack === pack);
export const PACKS = { clover: 'Клевер', words: 'Слова', emoji: 'Эмодзи', cats: 'Котики из ТГ' };
export const isTelegramPackLink = (text) =>
  /^(https?:\/\/)?(t\.me|telegram\.me)\/addstickers\/[A-Za-z0-9_]{3,64}\/?$/.test(text.trim());

function catSVG(kind) {
  const fur = CAT_FUR[kind];
  const eyes = {
    happy: `<g stroke="${INK}" stroke-width="3" fill="none" stroke-linecap="round"><path d="M34 50 q6 -7 12 0"/><path d="M54 50 q6 -7 12 0"/></g>`,
    sad: `<g fill="${INK}"><circle cx="40" cy="50" r="4"/><circle cx="60" cy="50" r="4"/></g><path d="M38 56 q-2 8 0 12" stroke="${TEAR}" stroke-width="3" fill="none" stroke-linecap="round"/>`,
    angry: `<path d="M32 42 l14 6 M68 42 l-14 6" stroke="${INK}" stroke-width="3" stroke-linecap="round"/><g fill="${INK}"><circle cx="40" cy="52" r="3.5"/><circle cx="60" cy="52" r="3.5"/></g>`,
    love: heart(40, 51, 1.2) + heart(60, 51, 1.2),
    sleepy: `<g stroke="${INK}" stroke-width="3" fill="none" stroke-linecap="round"><path d="M34 50 q6 5 12 0"/><path d="M54 50 q6 5 12 0"/></g>`,
    shock: `<g fill="${WHITE}" stroke="${INK}" stroke-width="2"><circle cx="40" cy="49" r="7"/><circle cx="60" cy="49" r="7"/></g><g fill="${INK}"><circle cx="40" cy="49" r="2.5"/><circle cx="60" cy="49" r="2.5"/></g>`,
    cool: `<g fill="${INK}"><rect x="30" y="43" width="18" height="11" rx="4"/><rect x="52" y="43" width="18" height="11" rx="4"/><rect x="46" y="46" width="8" height="3"/></g>`,
  };
  return `<svg viewBox="0 0 100 100" aria-hidden="true" style="overflow:visible;width:100%;height:100%">
    <path d="M18 40 L22 8 L44 26 Z M82 40 L78 8 L56 26 Z" fill="${fur}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
    <ellipse cx="50" cy="56" rx="36" ry="32" fill="${fur}" stroke="${INK}" stroke-width="3"/>
    <ellipse cx="50" cy="70" rx="16" ry="10" fill="${WHITE}" opacity=".7"/>
    ${eyes[kind] || eyes.happy}<path d="M47 62 h6 l-3 3 Z" fill="${HEART}"/>
    <path d="${kind === 'sad' || kind === 'angry' ? 'M44 72 q6 -5 12 0' : 'M44 68 q3 4 6 0 q3 4 6 0'}" stroke="${INK}" stroke-width="2" fill="none" stroke-linecap="round"/>
    <path d="M30 64 h-16 M30 68 l-14 4 M70 64 h16 M70 68 l14 4" stroke="${INK}" stroke-width="1.4" stroke-linecap="round"/>
    <circle cx="50" cy="52" r="48" fill="rgba(160,200,255,.14)" stroke="${WHITE}" stroke-opacity=".6" stroke-width="2"/>
    ${kind === 'sleepy' ? label(90, 14, 'z', 16) : ''}</svg>`;
}

function wordSVG(i) {
  const word = WORDS[i];
  const size = word.length > 4 ? 26 : 34;
  return `<svg viewBox="0 0 140 64" aria-hidden="true" style="overflow:visible;width:100%;height:100%">
    <text x="70" y="44" transform="rotate(${i % 2 ? 5 : -6} 70 32)" text-anchor="middle" font-family="Inter, system-ui, sans-serif"
      font-weight="900" font-size="${size}" fill="${WORD_COLORS[i]}" stroke="${INK}" stroke-width="9" stroke-linejoin="round" paint-order="stroke">${word}</text></svg>`;
}

const cache = new Map();
/** Картинка стикера по id — SVG-строка на всю ширину родителя. */
export function stickerSVG(id) {
  if (cache.has(id)) return cache.get(id);
  const s = sticker(id);
  const key = id.split('-').slice(1).join('-');
  let svg = '';
  if (s.pack === 'clover') svg = cloverSVG(CLOVER[key][3], CLOVER[key][4]);
  if (s.pack === 'words') svg = wordSVG(Number(key));
  if (s.pack === 'emoji') svg = `<svg viewBox="0 0 100 100" aria-hidden="true" style="width:100%;height:100%"><text x="50" y="56" text-anchor="middle" dominant-baseline="middle" font-size="78">${s.emoji}</text></svg>`;
  if (s.pack === 'cats') svg = catSVG(key);
  // Клевер — один SVG на всех, id градиента не должен повторяться: копии строим заново.
  if (s.pack !== 'clover') cache.set(id, svg);
  return svg;
}
