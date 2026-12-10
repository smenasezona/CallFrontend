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
  xp: 0,
  /** Кто «похоже, отошёл»: на нём кратер от метеорита. */
  afk: new Set(),
  achievements: new Set(),
};

/* ---------- XP и ачивки ---------- */
export function addXP(n, why) {
  S.xp += n;
  emit('xp', { n, why, total: S.xp });
  toast(`${n > 0 ? '+' : ''}${n} XP · ${why}`, { tone: n > 0 ? 'xp' : undefined });
}
export function achieve(id, title) {
  if (S.achievements.has(id)) return;
  S.achievements.add(id);
  emit('achievement', { id, title });
  toast(`${icon('trophy')}Ачивка: ${title}`, { tone: 'win', ms: 4200 });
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
  chill: { name: 'Чилл', icon: 'coffee', color: '#B79CFF' },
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
