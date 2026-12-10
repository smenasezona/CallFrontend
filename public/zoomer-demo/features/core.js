// Общее для фич Шмяка в демке: сидированный RNG, шина событий, состояние, тосты, звук.
// Демка (index.html) — обычный скрипт с глобальными функциями и константами (PEOPLE, myNick,
// enterRoom…); модули фич читают их по имени и оборачивают, не правя сам index.html.

import { ZZFX } from '../assets/vendor/zzfx.js';

export const SEED = 'zoomer-sync';

/* ---------- RNG: никакого Math.random в фичах, всё воспроизводимо ---------- */
function hash(text) {
  let h = 1779033703 ^ text.length;
  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return h >>> 0;
}

export function rng(seed) {
  let a = typeof seed === 'number' ? seed >>> 0 : hash(String(seed));
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const pick = (r, items) => items[Math.floor(r() * items.length)];

/* ---------- шина событий ---------- */
const listeners = new Map();
export function on(type, fn) {
  if (!listeners.has(type)) listeners.set(type, new Set());
  listeners.get(type).add(fn);
  return () => listeners.get(type).delete(fn);
}
export function emit(type, payload = {}) {
  const event = { type, t: Date.now(), ...payload };
  log.push(event);
  (listeners.get(type) || []).forEach((fn) => fn(event));
  (listeners.get('*') || []).forEach((fn) => fn(event));
  return event;
}
/** Журнал всех событий встречи: итоги, ачивки, пересказ. */
export const log = [];

/* ---------- состояние встречи ---------- */
export const S = {
  vibe: 'chill',
  /** id → { vibe, battery } */
  people: {},
  inRoom: false,
  /** Баланс тратится; earned только растёт и определяет уровень. */
  xp: 0,
  earned: 0,
  /** Кто «похоже, отошёл»: на нём кратер от метеорита. */
  afk: new Set(),
  achievements: new Set(),
  /** Ачивки, проваленные на этой встрече. */
  failed: new Set(),
};

/* ---------- XP и ачивки: баланс и ачивки живут между прогонами в localStorage ---------- */
const STORE = 'shmyak-demo-v1';
try {
  const saved = JSON.parse(localStorage.getItem(STORE) ?? 'null');
  if (saved) {
    S.xp = saved.xp ?? 0;
    S.earned = saved.earned ?? S.xp;
    S.achievements = new Set(saved.achievements ?? []);
  }
} catch { /* приватный режим или битые данные — начинаем с нуля */ }
const save = () => {
  try { localStorage.setItem(STORE, JSON.stringify({ xp: S.xp, earned: S.earned, achievements: [...S.achievements] })); } catch { /* без сохранения */ }
};

export const ACH = {
  parry: { title: 'Парирование', hint: 'Отбить в последние 0.5 с', icon: 'shield-check' },
  cat_reflex: { title: 'Кошачья реакция', hint: 'Отбить за 0.5 с после появления прицела', icon: 'zap' },
  sniper: { title: 'Снайпер', hint: '3 попадания метеоритами за встречу', icon: 'crosshair' },
  questman: { title: 'Квестоман', hint: 'Принять 2 квеста', icon: 'scroll' },
  hypeman: { title: 'Хайпмен', hint: 'Отправить 5 звёзд', icon: 'star' },
  clean_audio: { title: 'Чистый звук', hint: 'Встреча без «вы меня слышите?»', icon: 'mic-off' },
};

const LEVELS = [0, 50, 150, 300, 500, 800, 1200, 1700];
export function level(earned = S.earned) {
  let i = LEVELS.findLastIndex((x) => earned >= x);
  const from = LEVELS[i];
  const to = LEVELS[i + 1] ?? from + 600;
  return { n: i + 1, from, to, pct: Math.min(100, ((earned - from) / (to - from)) * 100) };
}

/** at — точка на сцене, где всплывёт «+5 XP»; без неё всплывает у HUD. */
export function addXP(n, why, at) {
  S.xp = Math.max(0, S.xp + n);
  if (n > 0) S.earned += n;
  save();
  emit('xp', { n, why, total: S.xp, at });
}
/** Трата: баланс не уходит в минус. */
export function spendXP(n, why, at) {
  if (S.xp < n) { toast(`Не хватает XP: нужно ${n}, на балансе ${S.xp}`); return false; }
  addXP(-n, why, at);
  return true;
}
export function achieve(id) {
  if (S.achievements.has(id) || S.failed.has(id)) return;
  S.achievements.add(id);
  save();
  emit('achievement', { id, ...ACH[id] });
}
export function resetDemo() {
  S.xp = 0;
  S.earned = 0;
  S.achievements.clear();
  S.failed.clear();
  try { localStorage.removeItem(STORE); } catch { /* нечего удалять */ }
  emit('xp.reset', {});
}

/* ---------- данные демки ---------- */
export const people = () => PEOPLE; // eslint-disable-line no-undef
export const me = () => PEOPLE.find((p) => p.me); // eslint-disable-line no-undef
export const person = (id) => PEOPLE.find((p) => p.id === id); // eslint-disable-line no-undef
export const bots = () => PEOPLE.filter((p) => !p.me); // eslint-disable-line no-undef
export const short = (p) => (p.me ? 'Ты' : p.name.split(' ')[0]);

/* ---------- DOM ---------- */
export const $ = (s, root = document) => root.querySelector(s);
export const $$ = (s, root = document) => [...root.querySelectorAll(s)];
export function h(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}
export const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Оборачивает глобальную функцию демки: after получает её результат и аргументы. */
export function wrap(name, after) {
  const original = window[name];
  window[name] = function (...args) {
    const result = original.apply(this, args);
    after(result, ...args);
    return result;
  };
}

/* ---------- иконки lucide (ISC), как в демке ---------- */
const ICONS = {
  briefcase: '<path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/><rect width="20" height="14" x="2" y="6" rx="2"/>',
  coffee: '<path d="M10 2v2"/><path d="M14 2v2"/><path d="M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1"/><path d="M6 2v2"/>',
  flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
  'battery-low': '<rect width="16" height="10" x="2" y="7" rx="2"/><path d="M22 11v2M6 11v2"/>',
  'battery-medium': '<rect width="16" height="10" x="2" y="7" rx="2"/><path d="M22 11v2M6 11v2M10 11v2"/>',
  'battery-full': '<rect width="16" height="10" x="2" y="7" rx="2"/><path d="M22 11v2M6 11v2M10 11v2M14 11v2"/>',
  shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
  ghost: '<path d="M9 10h.01M15 10h.01"/><path d="M12 2a8 8 0 0 0-8 8v12l3-3 2.5 2.5L12 19l2.5 2.5L17 19l3 3V10a8 8 0 0 0-8-8z"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
  crosshair: '<circle cx="12" cy="12" r="10"/><path d="M22 12h-4M6 12H2M12 6V2M12 22v-4"/>',
  'shield-check': '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
  radar: '<path d="M19.07 4.93A10 10 0 0 0 6.99 3.34"/><path d="M4 6h.01"/><path d="M2.29 9.62A10 10 0 1 0 21.31 8.35"/><path d="M16.24 7.76A6 6 0 1 0 8.23 16.67"/><path d="M12 18h.01"/><path d="M17.99 11.66A6 6 0 0 1 15.77 16.67"/><circle cx="12" cy="12" r="2"/><path d="m13.41 10.59 5.66-5.65"/>',
  'eye-off': '<path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.53 13.53 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="m2 2 20 20"/>',
  eraser: '<path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21"/><path d="M22 21H7"/><path d="m5 11 9 9"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  'arrow-right': '<path d="M5 12h14M12 5l7 7-7 7"/>',
  gauge: '<path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>',
  scroll: '<path d="M19 17V5a2 2 0 0 0-2-2H4"/><path d="M8 21h12a2 2 0 0 0 2-2v-1a1 1 0 0 0-1-1H11a1 1 0 0 0-1 1v1a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v2a1 1 0 0 0 1 1h3"/>',
  'circle-check': '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
  circle: '<circle cx="12" cy="12" r="10"/>',
  hourglass: '<path d="M5 22h14M5 2h14"/><path d="M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22"/><path d="M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2"/>',
  skull: '<path d="m12.5 17-.5-1-.5 1h1z"/><path d="M15 22a1 1 0 0 0 1-1v-1a2 2 0 0 0 1.56-3.25 8 8 0 1 0-11.12 0A2 2 0 0 0 8 20v1a1 1 0 0 0 1 1z"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="12" r="1"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  lock: '<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  'rotate-ccw': '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  zap: '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
  star: '<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"/>',
  'thumbs-up': '<path d="M7 10v12"/><path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z"/>',
  'thumbs-down': '<path d="M17 14V2"/><path d="M9 18.12 10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.79 1.11L12 22a3.13 3.13 0 0 1-3-3.88Z"/>',
  activity: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  gamepad: '<path d="M6 12h4M8 10v4M15 13h.01M18 11h.01"/><rect width="20" height="12" x="2" y="6" rx="2"/>',
  grid: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
  pause: '<rect x="14" y="4" width="4" height="16" rx="1"/><rect x="6" y="4" width="4" height="16" rx="1"/>',
  play: '<path d="M6 3l14 9-14 9V3z"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  meh: '<circle cx="12" cy="12" r="10"/><path d="M8 15h8M9 9h.01M15 9h.01"/>',
  'mic-off': '<path d="M12 19v3"/><path d="M15 9.34V5a3 3 0 0 0-5.68-1.33"/><path d="M16.95 16.95A7 7 0 0 1 5 12v-2"/><path d="M18.89 13.23A7 7 0 0 0 19 12v-2"/><path d="m2 2 20 20"/><path d="M9 9v3a3 3 0 0 0 5.12 2.12"/>',
};
export const icon = (name, cls = '', color = '') =>
  `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true"${color ? ` style="color:${color}"` : ''}>${ICONS[name]}</svg>`;

/* ---------- тосты ---------- */
let toastRoot;
export function toast(text, { ms = 3200, tone } = {}) {
  if (!toastRoot) {
    toastRoot = h('<div class="sh-toasts" role="status" aria-live="polite"></div>');
    document.body.appendChild(toastRoot);
  }
  const node = h(`<div class="sh-toast ${tone ? 'sh-toast-' + tone : ''}">${text}</div>`);
  toastRoot.appendChild(node);
  setTimeout(() => node.classList.add('out'), ms);
  setTimeout(() => node.remove(), ms + 300);
}
/** Заглушка честно говорит, что это концепт (правило спеки: ни одной мёртвой кнопки). */
export const stub = (what) => toast(`${what}: в концепте это заглушка`);

/* ---------- звук (ZzFX, без файлов) ---------- */
// Параметры по порядку ZzFX: volume, randomness, frequency, attack, sustain, release, shape,
// shapeCurve, slide, deltaSlide, pitchJump, pitchJumpTime, repeatTime, noise, modulation,
// bitCrush, delay, sustainVolume, decay, tremolo. randomness везде 0 — звук повторяемый.
const PRESETS = {
  splat: [1.2, 0, 140, 0.01, 0.04, 0.22, 4, 1.4, -6, 0, 0, 0, 0, 1.4, 0, 0, 0, 0.6, 0.06],
  whoosh_rise: [0.5, 0, 180, 0.3, 0.3, 0.2, 3, 0, 1.4, 0, 0, 0, 0, 0.2],
  impact: [1.6, 0.05, 55, 0.005, 0.08, 0.7, 4, 2.2, -1, 0, 0, 0, 0, 1.6, 0, 0.1, 0, 0.7, 0.12],
  swat: [0.9, 0, 520, 0, 0.02, 0.12, 4, 1, -24, 0, 0, 0, 0, 2],
  parry: [1, 0, 1180, 0, 0.03, 0.35, 0, 1, 0, 0, 590, 0.05, 0, 0, 0, 0, 0, 0.6],
  chime: [0.8, 0, 880, 0, 0.04, 0.3, 0, 1, 0, 0, 440, 0.08, 0, 0, 0, 0, 0, 0.5],
  pop: [0.9, 0, 320, 0, 0.01, 0.07, 1, 1, 22, 0, 0, 0, 0, 0, 0, 0, 0, 0.5],
  coin: [0.8, 0, 1675, 0, 0.06, 0.24, 1, 1.82, 0, 0, 837, 0.06],
  quest_accepted: [0.8, 0, 520, 0, 0.08, 0.28, 1, 1, 0, 0, 260, 0.08, 0.1],
  fanfare: [0.8, 0, 392, 0.02, 0.3, 0.5, 1, 1, 0, 0, 196, 0.1, 0.15, 0, 0, 0, 0, 0.7],
  crickets: [0.4, 0, 4100, 0, 0.6, 0.1, 0, 1, 0, 0, 0, 0, 0.07, 0, 28, 0, 0, 0.5],
  tick: [0.5, 0, 1500, 0, 0, 0.03, 1],
  whisper_in: [0.35, 0, 700, 0.05, 0.12, 0.18, 4, 1, 6, 0, 0, 0, 0, 0.6],
  whisper_out: [0.35, 0, 1000, 0.05, 0.12, 0.18, 4, 1, -6, 0, 0, 0, 0, 0.6],
  vibe_reveal: [0.8, 0, 300, 0.02, 0.35, 0.5, 1, 1, 2, 0, 150, 0.15, 0.15, 0, 0, 0, 0, 0.7],
  boing: [0.8, 0, 220, 0, 0.05, 0.2, 0, 1, 9, 0, 0, 0, 0, 0, 6],
  meow: [0.7, 0, 620, 0.02, 0.1, 0.18, 0, 1, -4, 0, 120, 0.05, 0, 0, 3],
};
const samples = new Map();

/** Громкость по вайбу (спека 8.4): Офис — только интерфейс на 0.3, Чилл — 0.6, Хаос — 1. */
export const VOLUME = {
  office: { reaction: 0, ui: 0.3 },
  chill: { reaction: 0.6, ui: 0.6 },
  chaos: { reaction: 1, ui: 1 },
};
// Звуки пока выключены: включить — muted: false.
export const sound = { muted: true, speakingDuck: () => false };

export function play(name, kind = 'ui') {
  if (sound.muted) return;
  const vibe = kind === 'reaction' ? personalCeiling() : S.vibe;
  let volume = VOLUME[vibe][kind];
  if (kind === 'reaction' && sound.speakingDuck()) volume *= 0.3;
  if (volume <= 0) return;
  if (ZZFX.audioContext.state === 'suspended') ZZFX.audioContext.resume();
  if (!samples.has(name)) samples.set(name, ZZFX.buildSamples(...PRESETS[name]));
  ZZFX.playSamples([samples.get(name)], volume);
}

/* ---------- вайбы ---------- */
export const VIBES = ['office', 'chill', 'chaos'];
export const VIBE = {
  office: { name: 'Офис', icon: 'briefcase', color: '#4C8DFF' },
  chill: { name: 'Чилл', icon: 'coffee', color: '#6CB4FF' },
  chaos: { name: 'Хаос', icon: 'flame', color: '#C6FF3D' },
};
/** Иконка вайба его цветом (эмодзи в интерфейсе нет — только в реакциях). */
export const vibeIcon = (v, cls = '') => icon(VIBE[v].icon, cls, VIBE[v].color);
export const calmer = (a, b) => VIBES.indexOf(a) < VIBES.indexOf(b);
/** Личный вайб — потолок: если он спокойнее комнаты, у тебя всё по нему. */
export function personalCeiling(id) {
  const mine = S.people[id || (me() && me().id)];
  return mine && calmer(mine.vibe, S.vibe) ? mine.vibe : S.vibe;
}
