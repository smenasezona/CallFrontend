// Паки стикеров (спека 6.3, космическая версия). Всё нарисовано в коде, чужих картинок нет.
// «Котики из ТГ» — мок импорта из Telegram, тоже свои.

const INK = '#141416';
const WHITE = '#FFFFFF';
const TEAR = '#7FD3FF';
const HEART = '#FF5C8A';
const FLAME = '#FF8A00';
const FLAME_CORE = '#FFD23F';
const ROCK = '#8A6E5C';
const ROCK_DARK = '#5E4A3E';

const heart = (x, y, s = 1) =>
  `<path transform="translate(${x} ${y}) scale(${s})" d="M0 3 C-6 -3 -3 -8 0 -4 C3 -8 6 -3 0 3 Z" fill="${HEART}" stroke="${WHITE}" stroke-width=".8"/>`;
const label = (x, y, text, size = 15) =>
  `<text x="${x}" y="${y}" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-weight="800" font-size="${size}" fill="${WHITE}" stroke="${INK}" stroke-width="4" paint-order="stroke" stroke-linejoin="round">${text}</text>`;

/** Метеорит: каменный, с кратерами; горящий — с хвостом пламени. */
export function meteorSVG(burning = false) {
  const tail = burning
    ? `<path d="M28 34 Q74 16 120 0 Q100 20 112 22 Q86 40 68 68 Z" fill="${FLAME}" opacity=".92"/><path d="M40 40 Q76 24 106 12 Q84 34 62 58 Z" fill="${FLAME_CORE}"/>`
    : `<path d="M54 46 L104 10 M58 54 L110 30 M48 40 L90 0" stroke="${WHITE}" stroke-opacity=".35" stroke-width="3" stroke-linecap="round"/>`;
  return `<svg viewBox="0 0 120 100" aria-hidden="true" style="overflow:visible;width:100%;height:100%">${tail}
    <path d="M18 54 Q14 34 32 26 Q46 16 60 30 Q76 38 70 58 Q66 76 46 78 Q24 78 18 54 Z" fill="${ROCK}" stroke="${ROCK_DARK}" stroke-width="3"/>
    <circle cx="36" cy="42" r="7" fill="${ROCK_DARK}" opacity=".7"/><circle cx="54" cy="60" r="5" fill="${ROCK_DARK}" opacity=".7"/>
    <circle cx="56" cy="38" r="3.5" fill="${ROCK_DARK}" opacity=".7"/></svg>`;
}


const WORDS = ['база', 'душно', 'ору', 'жиза', 'кринж', 'имба', 'го', '+', 'нормас', 'ля'];
const WORD_EMOJI = ['💯', '🥵', '😂', '🫠', '😬', '💪', '🚀', '👍', '👌', '😮'];
const WORD_COLORS = ['#C6FF3D', WHITE, '#FF5C5C', '#FFB38A', '#B79CFF', '#32C1FE', '#C6FF3D', WHITE, '#FFD23F', '#FF3DCB'];
const EMOJI = ['🔥', '💀', '😭', '🤡', '👍', '🫡', '🚀', '🪐', '☄️', '👽', '🛸', '🌌'];
const CAT_FUR = { happy: '#F4A950', sad: '#A7B3C4', angry: '#E07A4F', love: '#F6C28B', sleepy: '#C9B79C', shock: '#F4A950', cool: '#8C8C96', ok: '#F6C28B' };
const CAT_LABEL = { happy: ['котик рад', '😺'], sad: ['котик грустит', '😿'], angry: ['котик злится', '😾'], love: ['котик влюблён', '😻'], sleepy: ['котик спит', '😴'], shock: ['котик в шоке', '🙀'], cool: ['котик в очках', '😎'], ok: ['котик одобряет', '👍'] };

export const STICKERS = [
  ...WORDS.map((w, i) => ({ id: `word-${i}`, pack: 'words', label: w, emoji: WORD_EMOJI[i], sound: 'pop', shape: 'wide' })),
  ...EMOJI.map((e, i) => ({ id: `emoji-${i}`, pack: 'emoji', label: e, emoji: e, sound: 'boing', shape: 'circle' })),
  ...Object.entries(CAT_LABEL).map(([k, [lbl, emoji]]) => ({ id: `cat-${k}`, pack: 'cats', label: lbl, emoji, sound: 'meow', shape: 'circle' })),
];
const BY_ID = new Map(STICKERS.map((s) => [s.id, s]));
export const sticker = (id) => BY_ID.get(id);
export const packStickers = (pack) => STICKERS.filter((s) => s.pack === pack);
export const PACKS = { words: 'Слова', emoji: 'Эмодзи', cats: 'Котики из ТГ' };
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
  if (s.pack === 'words') svg = wordSVG(Number(key));
  if (s.pack === 'emoji') svg = `<svg viewBox="0 0 100 100" aria-hidden="true" style="width:100%;height:100%"><text x="50" y="56" text-anchor="middle" dominant-baseline="middle" font-size="78">${s.emoji}</text></svg>`;
  if (s.pack === 'cats') svg = catSVG(key);
  cache.set(id, svg);
  return svg;
}
