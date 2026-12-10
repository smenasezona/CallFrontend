// Реакции-стикеры (спека 6.3): палитра с паками и моком импорта из Telegram, физика в невесомости,
// звук по вайбу, кулдаун, комбо, боты. Заменяет простую панель эмодзи из демки.

import { $, $$, SEED, emit, esc, h, me, people, pick, play, reducedMotion, rng, sound, toast } from './core.js';
import { StickerWorld, aim, loadMatter, STEP_MS } from './physics.js';
import { PACKS, isTelegramPackLink, packStickers, sticker, stickerSVG } from './sticker-art.js';

const CIRCLE = 56;
const WIDE = 96;
const FADE_MS = 700;
const BURST = 5;
const REFILL_MS = 300;
const PACKS_KEY = 'shmyak-packs';

let world = null;
let layer;
const nodes = new Map();
let frame = 0;
let last = 0;
let geoAt = 0;
const queue = [];

/* ---------- геометрия сцены ---------- */
const stage = () => $('#stage');
const gridView = () => !$('#grid').classList.contains('hidden');

function rel(el) {
  const s = stage().getBoundingClientRect();
  const r = el.getBoundingClientRect();
  if (!r.width || r.bottom < s.top || r.top > s.bottom) return null;
  return { x: r.left - s.left, y: r.top - s.top, width: r.width, height: r.height };
}
const center = (r) => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 });

/** Где на экране участник: его маркер на глобусе или плитка в сетке. */
function spotOf(id) {
  const el = gridView() ? $(`.tile[data-id="${id}"]`) : $(`.marker[data-id="${id}"] .bubble`);
  return el && el.offsetParent !== null ? rel(el) : null;
}

/** Откуда вылетает стикер: снизу сцены, под человеком, — не из глобуса. */
function launchPad(id) {
  const spot = spotOf(id);
  const w = stage().clientWidth;
  const x = spot ? center(spot).x : w / 2;
  return { x: Math.max(40, Math.min(w - 40, x)), y: stage().clientHeight - 36 };
}

/** Круг планеты на экране: проекция шара радиуса 100 из камеры globe.gl. */
function planetCircle() {
  const el = stage();
  const w = el.clientWidth;
  const hgt = el.clientHeight;
  if (typeof globe === 'undefined' || !globe) return { x: w / 2, y: hgt / 2, r: Math.min(w, hgt) * 0.3 };
  const alt = globe.pointOfView().altitude;
  const fov = (globe.camera().fov * Math.PI) / 180;
  const d = 100 * (1 + alt);
  const r = (hgt / 2) * (100 / Math.sqrt(d * d - 100 * 100)) / Math.tan(fov / 2);
  return { x: w / 2, y: hgt / 2, r };
}

function refreshGeometry(now) {
  geoAt = now;
  if (!world) return;
  world.resize(stage().clientWidth, stage().clientHeight);
  if (gridView()) world.setTiles($$('.tile[data-id]').map(rel).filter(Boolean));
  else world.setPlanet(planetCircle());
}

/* ---------- запуск ---------- */
function launch({ id, by, to }) {
  const s = sticker(id);
  if (!s) return;
  if (!world) { queue.push({ id, by, to }); return; }
  const now = performance.now();
  refreshGeometry(now);
  const r = rng(`${SEED}-${by}-${id}-${now | 0}`);
  const from = launchPad(by);
  const target = to && to !== by ? spotOf(to) : null;

  if (reducedMotion()) {
    const at = target ? center(target) : { x: from.x, y: from.y - 60 };
    const still = h(`<div class="sh-still" style="left:${at.x}px;top:${at.y}px">${stickerSVG(id)}</div>`);
    layer.appendChild(still);
    setTimeout(() => still.remove(), 2400);
    return;
  }

  const size = s.shape === 'wide' ? WIDE : CIRCLE;
  const start = from;
  let v;
  const steps = 34 + Math.floor(r() * 10);
  if (target) {
    v = aim(start, center(target), steps, world.gravityPerStep);
  } else {
    v = { vx: (r() - 0.5) * 8, vy: -(8 + r() * 6) };
  }
  world.overflow().forEach(drop);
  const body = world.spawn({
    sticker: id, shape: s.shape, size, x: start.x, y: start.y, vx: v.vx, vy: v.vy,
    spin: (r() - 0.5) * 0.2, now, lifeMs: 8000 + r() * 2000, ghost: true,
    arriveMs: target ? steps * STEP_MS : undefined,
  });
  draw(body);
  if (!frame) { last = now; frame = requestAnimationFrame(tick); }
}

function draw(body) {
  const node = h(`<div class="sh-body ${body.merged ? 'merged' : ''}" style="width:${body.size}px;height:${body.shape === 'wide' ? body.size * 0.46 : body.size}px"><div>${stickerSVG(body.sticker)}</div></div>`);
  node.style.transform = `translate3d(${body.x}px, ${body.y}px, 0) translate(-50%, -50%)`;
  nodes.set(body.key, node);
  layer.appendChild(node);
}
function drop(key) {
  world.remove(key);
  nodes.get(key)?.remove();
  nodes.delete(key);
}

function tick(now) {
  frame = 0;
  if (now - geoAt > 400) refreshGeometry(now);
  const { removed, merged, hits } = world.step(now - last, now);
  last = now;
  removed.forEach((k) => { nodes.get(k)?.remove(); nodes.delete(k); });
  merged.forEach((b) => { draw(b); play('pop', 'reaction'); emit('sticker.combo', { sticker: b.sticker }); });
  if (hits.length) play('splat', 'reaction');
  world.forEach((key, x, y, angle, dies) => {
    const n = nodes.get(key);
    if (!n) return;
    n.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%) rotate(${angle}rad)`;
    n.style.opacity = String(Math.min(1, Math.max(0, (dies - now) / FADE_MS)));
  });
  if (world.size > 0) frame = requestAnimationFrame(tick);
}

/* ---------- отправка с кулдауном ---------- */
let bucket = { tokens: BURST, at: 0 };
let warned = 0;
export function send(id, to) {
  const now = Date.now();
  const tokens = Math.min(BURST, bucket.tokens + (now - bucket.at) / REFILL_MS);
  if (tokens < 1) {
    bucket = { tokens, at: now };
    if (now - warned > 3000) { warned = now; toast('Полегче, стикеры не успевают долететь'); }
    return;
  }
  bucket = { tokens: tokens - 1, at: now };
  react(me().id, id, to);
}

/** Реакция любого участника: в журнал и в физику. */
export function react(by, id, to) {
  emit('reaction', { by, sticker: id, to });
  launch({ id, by, to });
  play(sticker(id).sound, 'reaction');
}

/* ---------- палитра ---------- */
let picker = null;
let tab = 'clover';
let ghost = null;

const ownedPacks = () => ['clover', 'words', 'emoji', ...(JSON.parse(localStorage.getItem(PACKS_KEY) || '[]').includes('cats') ? ['cats'] : [])];

function targetAt(x, y) {
  const el = document.elementFromPoint(x, y)?.closest('.marker[data-id], .tile[data-id], .person[data-id]');
  return el?.dataset.id;
}

function renderPicker() {
  const tabs = [...ownedPacks(), 'import'];
  picker.innerHTML = `
    <div class="sh-ptabs" role="tablist" aria-label="Паки стикеров">${tabs.map((t) => `
      <button role="tab" data-t="${t}" aria-selected="${t === tab}" ${t === 'import' ? 'title="Добавить пак из Telegram" aria-label="Добавить пак из Telegram"' : ''}>${t === 'import' ? '+' : PACKS[t]}</button>`).join('')}</div>
    ${tab === 'import' ? importHTML() : `
      ${tab === 'cats' ? '<div class="sh-demo-note">Демо: в продукте подтянется настоящий пак</div>' : ''}
      <div class="sh-pgrid" role="tabpanel">${packStickers(tab).map((s) => `
        <button class="sh-sticker" data-s="${s.id}" title="Кинуть «${esc(s.label)}»" aria-label="Кинуть «${esc(s.label)}»">${stickerSVG(s.id)}</button>`).join('')}</div>
      <div class="sh-phint">Клик — стикер вылетит от тебя. Перетащи на человека — полетит в него.</div>`}`;
  $$('[data-t]', picker).forEach((b) => (b.onclick = () => { tab = b.dataset.t; renderPicker(); }));
  $$('[data-s]', picker).forEach((b) => {
    b.onpointerdown = (e) => startPress(e, b.dataset.s);
    b.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); send(b.dataset.s); } };
  });
  if (tab === 'import') wireImport();
}

function startPress(e, id) {
  if (e.button !== 0) return;
  const press = { x: e.clientX, y: e.clientY, dragging: false };
  const move = (ev) => {
    if (!press.dragging && Math.hypot(ev.clientX - press.x, ev.clientY - press.y) > 8) {
      press.dragging = true;
      ghost = h(`<div class="sh-ghost">${stickerSVG(id)}</div>`);
      document.body.appendChild(ghost);
    }
    if (press.dragging) Object.assign(ghost.style, { left: `${ev.clientX}px`, top: `${ev.clientY}px` });
  };
  const up = (ev) => {
    removeEventListener('pointermove', move);
    removeEventListener('pointerup', up);
    ghost?.remove();
    ghost = null;
    if (press.dragging) { send(id, targetAt(ev.clientX, ev.clientY)); closePicker(); } else send(id);
  };
  addEventListener('pointermove', move);
  addEventListener('pointerup', up);
}

const importHTML = () => `<form class="sh-import" id="sh-import">
  <label class="label" for="sh-tg">Ссылка на стикерпак</label>
  <input class="inp" id="sh-tg" autocomplete="off" placeholder="https://t.me/addstickers/…" />
  <div class="hint" id="sh-tg-msg">Вставь ссылку вида t.me/addstickers/… — подтянем пак.</div>
  <button class="btn primary block" type="submit">Импортировать</button></form>`;

function wireImport() {
  $('#sh-import').onsubmit = (e) => {
    e.preventDefault();
    const msg = $('#sh-tg-msg');
    if (!isTelegramPackLink($('#sh-tg').value)) { msg.textContent = 'Это не похоже на ссылку на стикерпак'; msg.style.color = 'var(--red)'; return; }
    const form = $('#sh-import');
    let done = 0;
    form.innerHTML = '<div class="label" id="sh-tg-p"></div><div class="meter"><i id="sh-tg-m" style="width:0"></i></div>';
    const step = setInterval(() => {
      done++;
      $('#sh-tg-p').textContent = `Скачиваю 24 стикера… ${done}/24`;
      $('#sh-tg-m').style.width = `${(done / 24) * 100}%`;
      if (done >= 24) {
        clearInterval(step);
        localStorage.setItem(PACKS_KEY, JSON.stringify(['cats']));
        $('#sh-tg-p').textContent = 'Готово: «Котики из ТГ (демо)»';
        play('coin');
        setTimeout(() => { tab = 'cats'; picker && renderPicker(); }, 500);
      }
    }, 90);
  };
}

function openPicker() {
  picker = h('<div class="sh-picker" role="dialog" aria-label="Стикеры"></div>');
  document.body.appendChild(picker);
  const r = $('#cReact').getBoundingClientRect();
  picker.style.left = `${Math.max(8, Math.min(innerWidth - 384, r.left + r.width / 2 - 188))}px`;
  picker.style.bottom = `${innerHeight - r.top + 12}px`;
  renderPicker();
  $('#cReact').classList.add('on');
  setTimeout(() => addEventListener('pointerdown', outside), 0);
}
function closePicker() {
  picker?.remove();
  picker = null;
  $('#cReact').classList.remove('on');
  removeEventListener('pointerdown', outside);
}
const outside = (e) => { if (!picker?.contains(e.target) && !e.target.closest('#cReact')) closePicker(); };

/* ---------- спам из пульта: 5 ботов × 30 с с замером fps ---------- */
export function spam(onFps) {
  const r = rng(`${SEED}-spam`);
  const all = packStickers('clover').concat(packStickers('words'), packStickers('emoji'));
  const bots = people().filter((p) => !p.me).slice(0, 5);
  const tickTimer = setInterval(() => react(pick(r, bots).id, pick(r, all).id), REFILL_MS / bots.length);
  let frames = 0;
  let since = performance.now();
  let raf = requestAnimationFrame(function count(t) {
    frames++;
    if (t - since >= 1000) { onFps(Math.round((frames * 1000) / (t - since))); frames = 0; since = t; }
    raf = requestAnimationFrame(count);
  });
  setTimeout(() => { clearInterval(tickTimer); cancelAnimationFrame(raf); onFps(null); }, 30000);
}
export function combo() {
  [0, 1, 2].forEach((i) => setTimeout(() => react(me().id, 'clover-rocket'), i * 140));
}

/* ---------- подключение ---------- */
export function installStickers() {
  sound.speakingDuck = () => typeof speakingId !== 'undefined' && speakingId !== null;
  window.addEventListener('resize', () => refreshGeometry(performance.now()));
}

export async function enterStickers() {
  layer = h('<div class="sh-layer" aria-hidden="true"></div>');
  stage().appendChild(layer);
  $('#reactBar').remove();
  $('#cReact').onclick = () => (picker ? closePicker() : openPicker());
  const M = await loadMatter();
  world = new StickerWorld(M, stage().clientWidth, stage().clientHeight);
  refreshGeometry(performance.now());
  queue.splice(0).forEach(launch);
}
