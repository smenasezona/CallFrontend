// Маскот-клевер в скафандре: тот же, что в Next.js-версии (ходит по низу сцены, читает, пьёт,
// конспектирует, спит, его можно ткнуть, погладить курсором, взять и бросить, меню — правой
// кнопкой), только в шлеме и потише. В невесомости слегка покачивается на месте.

import { $, S, SEED, h, on, reducedMotion, rng } from './core.js';
import { BELT, FEET, HELMET, HIPS, PACK, SHOULDERS, armShape, bodyShape, eyes, gradient, legShape, mouth, outfit } from './clover.js';
import * as M from './mascot-model.js';

const SIZE = 60;
const BALL = 16;
const MARGIN = 12;
const BUBBLE_MS = 2600;
const DRAG_PX = 4;
const LONG_PRESS_MS = 500;
const RIG_RATE = 16;
const LOOK_RATE = 9;
const LOOK_RANGE = 220;
const VELOCITY_MS = 80;
const HEART_EVERY_MS = 350;
const PHRASE_CHANCE = 0.25;
const HIDDEN_KEY = 'shmyak-mascot-hidden';
const SMOOTH = ['lift', 'sx', 'sy', 'tilt', 'armL', 'armR', 'legL', 'legR', 'sit'];
const BODY_BOTTOM = 83;
const FLOAT_SPEED = 14;
const FLOAT_HOLD = [20_000, 40_000];
const FLOAT_MAX = 0.5;
const GROUNDED = ['drag', 'air', 'jump', 'dizzy', 'hidden', 'leave', 'run', 'chase', 'kick'];
const SIT_DROP = 11;

const PHRASES = {
  poke: ['Щекотно!', 'Ещё разок?', 'Хороший будет созвон', 'Я тут посторожу'],
  angry: 'Всё, я обиделся',
  wake: 'Я не спал!',
  bye: 'Пока! Позови, если что',
  back: 'Я вернулся!',
  landed: 'Уф! Невесомость, называется',
  whee: 'Уиии!',
  dizzy: 'Голова кружится…',
  pet: 'Мрр…',
  read: 'Почитаю немного',
  notes: 'Запишу пару мыслей',
  coffee: 'Сок из тюбика!',
  dance: 'Танцуем!',
  look: 'Хм…',
  sleep: 'Пора вздремнуть',
  hello: 'Привет! Я тут, внизу',
};
const MENU = [
  ['coffee', 'Перекус из тюбика'],
  ['notes', 'Конспектировать'],
  ['read', 'Почитать'],
  ['dance', 'Потанцевать'],
  ['sleep', 'Вздремнуть'],
  ['hide', 'Спрятать маскота'],
];

const r = rng(`${SEED}-mascot`);
let root;
let parts;
let bubble;
let menu = null;
let state;
let smooth = null;
let look = [0, 0];
let press = null;
let rubbing = null;
let viewKey = '';
let bubbleTimer = 0;
let lastHeart = 0;
let alt = 0;
let altTarget = 0;
let altNextAt = 0;

const area = () => ({ width: Math.max(SIZE, $('#stage').clientWidth - MARGIN * 2), size: SIZE, ball: BALL });
const ground = () => $('#stage').clientHeight - 6;
const ctx = () => ({ calm: reducedMotion(), call: true, recording: false, hour: new Date().getHours() });
const mix = (a, b, k) => a + (b - a) * k;

/** Невесомость: раз в полминуты выбирает новую высоту и медленно туда дрейфует. */
function drift(s, now, sec) {
  if (reducedMotion() || GROUNDED.includes(s.mode)) {
    if (s.mode === 'drag' || s.mode === 'hidden') { alt = 0; altTarget = 0; altNextAt = now + 10_000; }
    return;
  }
  if (now >= altNextAt) {
    altTarget = r() < 0.3 ? 0 : (0.15 + r() * (FLOAT_MAX - 0.15)) * ground();
    altNextAt = now + FLOAT_HOLD[0] + r() * (FLOAT_HOLD[1] - FLOAT_HOLD[0]);
  }
  const d = altTarget - alt;
  const step = (FLOAT_SPEED * Math.min(1, Math.abs(d) / 60) + 1) * sec;
  alt += Math.sign(d) * Math.min(Math.abs(d), step);
}

/* ---------- рисунок ---------- */
function figure() {
  const id = 'mascot-suit';
  return `<svg viewBox="-16 -30 132 146" aria-hidden="true">
    <defs>${gradient(id)}</defs>
    <g data-p="flip">
      <g data-p="legs">${PACK}<g data-p="legL">${legShape(HIPS.L)}</g><g data-p="legR">${legShape(HIPS.R)}</g></g>
      <g data-p="body">
        <g data-p="skin">${bodyShape(id)}</g>
        <g data-p="eyes"></g><g data-p="mouth"></g><g data-p="prop"></g>
        ${BELT}
        <g data-p="armL">${armShape(SHOULDERS.L)}</g>
        <g data-p="armR">${armShape(SHOULDERS.R)}<g data-p="mug"></g></g>
        ${HELMET}<g data-p="outfit"></g>
      </g>
    </g>
    <g data-p="fx"></g>
  </svg>`;
}

const MUG = `<g transform="translate(76 66)"><rect width="10" height="14" rx="3" fill="#C6FF3D" stroke="#86C13A"/><path d="M5 0 v-6 h4" stroke="#E9EEF8" stroke-width="1.6" fill="none"/></g>`;
const BOOK = `<path d="M50 66 Q40 62.5 31 64 L31 78 Q40 76.5 50 79 Q60 76.5 69 78 L69 64 Q60 62.5 50 66 Z" fill="#B1EC52" stroke="#86C13A" stroke-width=".8"/>
  <path d="M50 66 V79" stroke="#86C13A" stroke-width="1"/>`;
const notes = (lines) => `<rect x="34" y="62" width="30" height="20" rx="2" fill="#fff" stroke="#DDDEDF"/>
  ${Array.from({ length: lines }, (_, i) => `<path d="M37 ${66 + i * 3.4} h${16 + ((i * 7) % 8)}" stroke="#818AA3" stroke-width="1.2"/>`).join('')}`;

function set(name, transform) {
  parts[name].setAttribute('transform', transform);
}

function applyRig(rg, facing) {
  const drop = rg.sit * SIT_DROP - rg.lift;
  set('flip', facing < 0 ? 'translate(100 0) scale(-1 1)' : '');
  set('body', `translate(0 ${drop}) rotate(${rg.tilt} 50 ${BODY_BOTTOM}) translate(50 ${BODY_BOTTOM}) scale(${rg.sx} ${rg.sy}) translate(-50 ${-BODY_BOTTOM})`);
  set('legs', `translate(0 ${drop})`);
  set('legL', `rotate(${-rg.legL} ${HIPS.L[0]} ${HIPS.L[1]})`);
  set('legR', `rotate(${-rg.legR} ${HIPS.R[0]} ${HIPS.R[1]})`);
  set('armL', `rotate(${rg.armL} ${SHOULDERS.L[0]} ${SHOULDERS.L[1]})`);
  set('armR', `rotate(${-rg.armR} ${SHOULDERS.R[0]} ${SHOULDERS.R[1]})`);
  set('eyes', `translate(${rg.lookX * 3.2} ${rg.lookY * 2.6 + 45}) scale(1 ${rg.open}) translate(0 -45)`);
}

/** То, что не двигается каждый кадр: глаза, рот, предмет, наряд вайба, знак над головой. */
function applyView(rg, s) {
  const key = [rg.eyes, rg.mouth, rg.prop, Math.floor(rg.act * 5), S.vibe, s.mode, s.mark].join('|');
  if (key === viewKey) return;
  viewKey = key;
  parts.eyes.innerHTML = eyes(rg.eyes);
  parts.mouth.innerHTML = mouth(rg.mouth);
  parts.prop.innerHTML = rg.prop === 'book' ? BOOK : rg.prop === 'notes' ? notes(Math.floor(rg.act * 5)) : '';
  parts.mug.innerHTML = rg.prop === 'mug' ? MUG : '';
  parts.outfit.innerHTML = outfit(S.vibe);
  parts.skin.innerHTML = bodyShape('mascot-suit', rg.blush);
  const mark = s.mark ? `<text x="${50 + 26 * s.facing}" y="-14" class="m-mark">${s.mark}</text>` : '';
  const zzz = s.mode === 'sleep' ? [0, 900, 1800].map((d) => `<text x="${50 + 24 * s.facing}" y="-6" class="m-z" style="animation-delay:${d}ms">z</text>`).join('') : '';
  parts.fx.innerHTML = mark + zzz;
}

/** Центр маскота в координатах сцены: в него тоже можно кинуть. */
export function mascotCenter() {
  const st = $('#stage').getBoundingClientRect();
  const rc = root.getBoundingClientRect();
  return { x: rc.left - st.left + rc.width / 2, y: rc.top - st.top + rc.height / 2 };
}

/* ---------- реплики и сердечки ---------- */
export function say(text, ms = BUBBLE_MS) {
  bubble.textContent = text;
  bubble.hidden = false;
  bubble.classList.toggle('long', text.length > 40);
  clearTimeout(bubbleTimer);
  bubbleTimer = setTimeout(() => (bubble.hidden = true), ms);
}

/** Настроение поверх поведения: offrecord — закрыл глаза и уши, peek — подглядывает. */
let mood = null;
export function setMood(m) { mood = m; }

function moodRig(rg) {
  if (mood === 'offrecord') return { ...rg, eyes: 'closed', mouth: 'none', armL: 150, armR: 150, prop: 'none', sit: 1, legL: 80, legR: 80 };
  if (mood === 'peek') return { ...rg, eyes: 'open', open: 0.35, armL: 150, armR: 40, prop: 'none' };
  return rg;
}

function heart() {
  const el = h(`<svg class="m-heart" viewBox="-7 -7 14 14" style="left:${20 + r() * 20}px"><path d="M0 4 C-6 0 -6 -5 -2.6 -5.6 C-1.2 -5.8 -0.3 -5 0 -4 C0.3 -5 1.2 -5.8 2.6 -5.6 C6 -5 6 0 0 4 Z" fill="#FF5C8A"/></svg>`);
  root.appendChild(el);
  setTimeout(() => el.remove(), 1000);
}

/* ---------- кадр ---------- */
let last = 0;
function frame(now) {
  const sec = Math.min(now - last, 100) / 1000;
  const a = area();
  const prev = state;
  state = M.step(prev, now - last, now, a, r, ctx());
  last = now;
  const ceiling = ground() - SIZE - 8;
  if (state.y > ceiling && state.mode !== 'drag') state = { ...state, y: ceiling, vy: -Math.abs(state.vy) * 0.4 };
  const s = state;

  if (prev.mode === 'air' && s.mode === 'dizzy') say(PHRASES.dizzy);
  else if (prev.mode === 'air' && s.mode !== 'air') say(PHRASES.landed);
  else if (s.mode !== prev.mode && PHRASES[s.mode] && r() < PHRASE_CHANCE) say(PHRASES[s.mode]);
  if (s.mode === 'pet' && now - lastHeart > HEART_EVERY_MS) { lastHeart = now; heart(); }

  drift(s, now, sec);
  const hidden = s.mode === 'hidden';
  const facing = hidden ? -1 : s.facing;
  const x = MARGIN + (hidden ? a.width - SIZE : s.x);
  const floating = !hidden && !['air', 'drag', 'jump'].includes(s.mode) && !reducedMotion();
  const bob = floating ? Math.sin(now / 900) * 3 : 0;
  const top = ground() - (SIZE * FEET) / 100 - Math.min(s.y + alt, ground() - SIZE - 8) + bob + (hidden ? SIZE * 0.55 : 0);
  const roll = floating && alt > 20 ? Math.sin(now / 2300) * 4 : 0;
  root.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(top)}px, 0) rotate(${roll.toFixed(2)}deg)`;
  root.classList.toggle('hidden-peek', hidden);
  root.dataset.align = x < 120 ? 'left' : x > a.width - 120 ? 'right' : 'center';

  const target = moodRig(M.rig(s, now, [look[0] * facing, look[1]]));
  const cur = smooth ?? target;
  const k = 1 - Math.exp(-RIG_RATE * sec);
  const kl = 1 - Math.exp(-LOOK_RATE * sec);
  smooth = { ...target, lookX: mix(cur.lookX, target.lookX, kl), lookY: mix(cur.lookY, target.lookY, kl) };
  for (const n of SMOOTH) smooth[n] = mix(cur[n], target[n], k);
  applyRig(smooth, facing);
  applyView(target, s);
  requestAnimationFrame(frame);
}

/* ---------- руки пользователя ---------- */
function poke() {
  const { state: next, reaction } = M.poke(state, performance.now(), area(), reducedMotion());
  state = next;
  if (reaction === 'hop') { heart(); if (r() < 0.4) say(PHRASES.poke[Math.floor(r() * PHRASES.poke.length)]); }
  if (reaction === 'wake') say(PHRASES.wake);
  if (reaction === 'angry') say(PHRASES.angry);
  if (reaction === 'appear') { localStorage.removeItem(HIDDEN_KEY); say(PHRASES.back); }
}

function velocity(samples) {
  const now = samples[samples.length - 1];
  const from = samples.find((p) => now.t - p.t <= VELOCITY_MS) ?? samples[0];
  const dt = (now.t - from.t) / 1000;
  return dt > 0 ? [(now.x - from.x) / dt, -(now.y - from.y) / dt] : [0, 0];
}

const fromMenu = (e) => !!e.target.closest?.('.m-menu');

function onDown(e) {
  if (e.button !== 0 || fromMenu(e)) return;
  root.setPointerCapture(e.pointerId);
  const rect = root.getBoundingClientRect();
  press = { sx: e.clientX, sy: e.clientY, ox: e.clientX - rect.left, oy: e.clientY - rect.top, dragging: false, samples: [{ t: performance.now(), x: e.clientX, y: e.clientY }] };
  if (e.pointerType === 'touch') press.long = setTimeout(() => { if (press && !press.dragging) { press = null; openMenu(); } }, LONG_PRESS_MS);
}

function onMove(e) {
  if (fromMenu(e)) return;
  const now = performance.now();
  if (!press) {
    const res = M.rub(rubbing, e.clientX, now);
    rubbing = res.rub;
    if (res.petting) {
      const petted = M.pet(state, now);
      if (petted.mode === 'pet' && state.mode !== 'pet') say(PHRASES.pet);
      state = petted;
    }
    return;
  }
  press.samples = [...press.samples.slice(-8), { t: now, x: e.clientX, y: e.clientY }];
  if (!press.dragging) {
    if (Math.hypot(e.clientX - press.sx, e.clientY - press.sy) < DRAG_PX || state.mode === 'hidden' || state.mode === 'leave') return;
    press.dragging = true;
    clearTimeout(press.long);
    state = M.grab(state, now);
    closeMenu();
  }
  const st = $('#stage').getBoundingClientRect();
  const x = e.clientX - press.ox - st.left - MARGIN;
  const y = ground() - (e.clientY - press.oy - st.top) - (SIZE * FEET) / 100;
  state = M.dragTo(state, x, y, area(), velocity(press.samples)[0]);
}

function onUp() {
  const p = press;
  press = null;
  if (!p) return;
  clearTimeout(p.long);
  if (!p.dragging) { poke(); return; }
  const [vx, vy] = velocity(p.samples);
  state = M.drop(state, performance.now(), r, vx, vy);
  if (Math.hypot(vx, vy) > 900) say(PHRASES.whee);
}

function onCancel() {
  if (press?.dragging) state = M.drop(state, performance.now(), r);
  clearTimeout(press?.long);
  press = null;
}

/* ---------- меню ---------- */
function openMenu() {
  closeMenu();
  menu = h(`<div class="m-menu" role="menu" aria-label="Чем заняться маскоту">${MENU.map(([id, label]) => `<button role="menuitem" data-a="${id}">${label}</button>`).join('')}</div>`);
  root.appendChild(menu);
  menu.querySelectorAll('button').forEach((b) => (b.onclick = (e) => { e.stopPropagation(); choose(b.dataset.a); }));
  menu.querySelector('button').focus();
  menu.onkeydown = (e) => {
    const items = [...menu.querySelectorAll('button')];
    const i = items.indexOf(document.activeElement);
    if (e.key === 'Escape') { closeMenu(); root.focus(); }
    if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length].focus(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
  };
  setTimeout(() => addEventListener('pointerdown', outside), 0);
}
function closeMenu() {
  menu?.remove();
  menu = null;
  removeEventListener('pointerdown', outside);
}
const outside = (e) => { if (!menu?.contains(e.target)) closeMenu(); };

function choose(id) {
  closeMenu();
  const now = performance.now();
  if (id === 'hide') {
    state = M.leave(state, area());
    localStorage.setItem(HIDDEN_KEY, '1');
    say(PHRASES.bye);
    return;
  }
  state = M.startActivity(M.release(state, now), id, now, area(), r);
  if (PHRASES[id]) say(PHRASES[id]);
}

/* ---------- подключение ---------- */
export function enterMascot() {
  root = h(`<div class="m-root" role="button" tabindex="0" aria-label="Маскот-клевер: нажми, чтобы поиграть, перетащи или погладь курсором; меню — правой кнопкой">
    <div class="m-bubble" role="status" hidden></div>${figure()}</div>`);
  $('#stage').appendChild(root);
  bubble = root.querySelector('.m-bubble');
  parts = {};
  root.querySelectorAll('[data-p]').forEach((el) => (parts[el.dataset.p] = el));

  const now = performance.now();
  state = M.initialState(now, area(), r);
  altNextAt = now + 8000;
  if (localStorage.getItem(HIDDEN_KEY)) state = { ...state, mode: 'hidden' };
  else setTimeout(() => say(PHRASES.hello), 2600);

  root.addEventListener('pointerdown', onDown);
  root.addEventListener('pointermove', onMove);
  root.addEventListener('pointerup', onUp);
  root.addEventListener('pointercancel', onCancel);
  root.addEventListener('pointerleave', () => (rubbing = null));
  root.addEventListener('contextmenu', (e) => { e.preventDefault(); if (!fromMenu(e)) openMenu(); });
  root.addEventListener('keydown', (e) => {
    if (e.target !== root) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); poke(); }
    if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) { e.preventDefault(); openMenu(); }
  });
  addEventListener('pointermove', (e) => {
    const rect = root.getBoundingClientRect();
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    look = [Math.max(-1, Math.min(1, dx / LOOK_RANGE)), Math.max(-1, Math.min(1, dy / LOOK_RANGE))];
  });

  on('mascot.say', ({ text }) => say(text));
  on('mascot.wave', () => { state = M.react(state, { type: 'join' }, performance.now(), true); });
  on('mascot.celebrate', () => { state = M.react(state, { type: 'created' }, performance.now(), reducedMotion()); });
  on('reaction', ({ by }) => { if (by === 'me') state = M.react(state, { type: 'reaction', emoji: '' }, performance.now(), true); });

  last = performance.now();
  requestAnimationFrame(frame);
}
