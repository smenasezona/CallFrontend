// Броски и «Отбей!» (спека 6.4) в космосе: метеорит вместо помидора, звезда вместо розы, салют,
// кристалл-донат. Метеорит летит 3 с — это проверка «ты тут?»: отбей кликом или Space. Не отбил —
// на тебе кратер и значок луны «похоже, отошёл», пока сам не протрёшь. Перекличка шлёт снаряд
// в каждого: зонд в Офисе, метеорит в Чилле, горящий метеорит в Хаосе.

import { $, $$, S, SEED, addXP, calmer, emit, esc, h, icon, me, on, people, person, pick, play, reducedMotion, rng, short, spendXP, toast, wrap } from './core.js';
import { say } from './announce.js';
import { meteorGlyph, meteorSVG } from './sticker-art.js';
import { center, gridView, holdGlobe, launchPad, spotOf, stage } from './stage.js';

const SLOW_MS = 3000;
const FAST_MS = 800;
const PARRY_FROM = 2500;
const COOLDOWN_MS = 120_000;
const STORM_WINDOW_MS = 10_000;
const FREE_METEORS = 3;
const METEOR_PRICE = 10;
const FIELD_PRICE = 20;
const RUB_PX = 360;
const IDLE_CHECK_MS = 90_000;

const probeSVG = () => `<svg viewBox="0 0 100 100" aria-hidden="true" style="width:100%;height:100%;overflow:visible">
  <rect x="4" y="38" width="26" height="24" rx="2" fill="#4C8DFF" stroke="#E9EEF8" stroke-width="2"/><path d="M4 50h26M17 38v24" stroke="#E9EEF8" stroke-width="1.5"/>
  <rect x="70" y="38" width="26" height="24" rx="2" fill="#4C8DFF" stroke="#E9EEF8" stroke-width="2"/><path d="M70 50h26M83 38v24" stroke="#E9EEF8" stroke-width="1.5"/>
  <path d="M30 50h10M60 50h10" stroke="#9AA7C2" stroke-width="3"/><circle cx="50" cy="50" r="13" fill="#E9EEF8" stroke="#9AA7C2" stroke-width="2"/>
  <path d="M50 37 V24" stroke="#9AA7C2" stroke-width="2"/><circle cx="50" cy="22" r="3.5" fill="#FF5C5C"/></svg>`;
const starSVG = () => `<svg viewBox="-12 -12 24 24" aria-hidden="true" style="width:100%;height:100%;overflow:visible">
  <path d="M0 -10 L2.9 -3.1 L10 -3.1 L4.3 1.4 L6.4 8.6 L0 4.4 L-6.4 8.6 L-4.3 1.4 L-10 -3.1 L-2.9 -3.1 Z" fill="#FFD23F" stroke="#FFF3B0" stroke-width="1" stroke-linejoin="round"/></svg>`;
const saluteSVG = () => `<svg viewBox="-10 -10 20 20" aria-hidden="true" style="width:100%;height:100%"><circle r="6" fill="#FF3DCB"/><circle r="3" fill="#C6FF3D"/></svg>`;
const crystalSVG = () => `<svg viewBox="-10 -12 20 24" aria-hidden="true" style="width:100%;height:100%;overflow:visible">
  <path d="M0 -11 L8 -3 L0 11 L-8 -3 Z" fill="#B79CFF" stroke="#E5DBFF" stroke-width="1"/><path d="M-8 -3 H8 M0 -11 L-3 -3 L0 11 L3 -3 Z" fill="none" stroke="#E5DBFF" stroke-width=".8"/></svg>`;

const KINDS = {
  meteor: { name: 'Метеорит', hint: '«душно», «не согласен»', ms: SLOW_MS, slow: true, art: () => meteorSVG(false), tray: () => meteorGlyph(false), size: 46, meteor: true },
  burning: { name: 'Горящий метеорит', ms: SLOW_MS, slow: true, art: () => meteorSVG(true), tray: () => meteorGlyph(true), size: 52, meteor: true },
  probe: { name: 'Зонд', ms: SLOW_MS, slow: true, art: probeSVG, size: 46 },
  star: { name: 'Звезда', hint: 'уважение, +2 XP', ms: FAST_MS, art: starSVG, size: 30 },
  salute: { name: 'Салют', hint: 'праздник', ms: FAST_MS, art: saluteSVG, size: 22 },
  crystal: { name: 'Кристалл', hint: '10 XP в подарок', ms: FAST_MS, art: crystalSVG, size: 28, chaosOnly: true },
};
const TRAY = ['meteor', 'star', 'salute', 'crystal'];
const ROLLCALL = { office: 'probe', chill: 'meteor', chaos: 'burning' };

const r = rng(`${SEED}-throws`);
const flights = new Set();
const cooldown = new Map();
const recent = [];
let layer;
let frame = 0;
let meteorsLeft = FREE_METEORS;
let field = false;
let tray = null;
let aiming = null;
let lastInput = Date.now();
let swallowClick = false;

/* ---------- политика ботов: как каждый отбивает ---------- */
const SKILL = {};
function botResult(id, rollcall) {
  if (id === 'timur' && rollcall) return { at: Infinity };
  SKILL[id] ??= id === 'timur' ? 0.35 : 0.78 + rng(`${SEED}-skill-${id}`)() * 0.2;
  if (r() > SKILL[id]) return { at: Infinity };
  return { at: 700 + r() * 2250 };
}

/* ---------- полёт ---------- */
function targetPos(to) {
  const spot = spotOf(to);
  return spot ? center(spot) : null;
}

const shielded = (to) => (to === me().id && field) || (S.people[to] && calmer(S.people[to].vibe, S.vibe));

/** Бросок: снаряд kind летит от by в to. */
export function throwAt(kind, by, to, { rollcall = false } = {}) {
  const k = KINDS[kind];
  const from = launchPad(by);
  const el = h(`<div class="sh-proj ${k.slow ? 'slow' : ''} ${k.meteor ? 'meteor' : ''}" style="width:${k.size}px;height:${k.size}px">${k.art()}</div>`);
  layer.appendChild(el);
  const f = { kind, by, to, rollcall, el, t0: performance.now(), dur: k.ms, from, last: targetPos(to) ?? { x: from.x, y: 80 }, phase: 'fly' };
  const isMe = to === me().id;
  if (k.slow) {
    if (shielded(to)) f.shieldAt = k.ms * 0.85;
    else if (!isMe) f.bot = botResult(to, rollcall);
  }
  if (k.slow && isMe && !f.shieldAt) {
    bringIntoView(to);
    el.classList.add('hot');
    el.setAttribute('role', 'button');
    el.setAttribute('aria-label', 'Отбить метеорит');
    el.onpointerdown = (e) => { e.stopPropagation(); deflect(f); };
    f.reticle = h('<div class="sh-reticle" aria-hidden="true"><i></i><b>Отбей! <kbd>Space</kbd></b></div>');
    layer.appendChild(f.reticle);
    say(rollcall ? 'Перекличка! Отбей, если ты тут' : `${short(person(by))} проверяет, тут ли ты`);
  }
  if (k.slow) play('whoosh_rise', 'reaction');
  flights.add(f);
  emit('throw', { by, to, kind, rollcall });
  if (!frame) frame = requestAnimationFrame(tick);
  return f;
}

function bringIntoView(id) {
  if (gridView() || spotOf(id) || typeof globe === 'undefined') return;
  const p = person(id);
  globe.pointOfView({ lat: p.lat, lng: p.lng, altitude: globe.pointOfView().altitude }, 700);
}

function place(f, x, y, spin, grow = 1) {
  if (KINDS[f.kind].meteor) {
    // Хвост всегда за камнем: поворачиваем по скорости, а крутится только сам камень.
    const prev = f.pos ?? f.from;
    if (Math.hypot(x - prev.x, y - prev.y) > 0.5) f.heading = Math.atan2(y - prev.y, x - prev.x) * (180 / Math.PI);
    f.el.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%) rotate(${f.heading ?? 0}deg) scale(${grow})`;
    f.el.style.setProperty('--spin', `${spin}deg`);
    if (f.phase === 'fly') sparks(f, x, y);
  } else {
    f.el.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%) rotate(${spin}deg)`;
  }
  f.pos = { x, y };
}

const SPARK_COLORS = ['#FFF1C2', '#FFD23F', '#FF9A1F', '#FF5A1A'];
/** Искры отрываются от камня и гаснут позади. На перекличке снарядов много — искр от каждого меньше. */
function sparks(f, x, y) {
  if (reducedMotion()) return;
  const now = performance.now();
  const every = (f.kind === 'burning' ? 28 : 55) * Math.max(1, flights.size / 3);
  if (now - (f.sparkAt ?? 0) < every) return;
  f.sparkAt = now;
  const back = ((f.heading ?? 0) + 180 + (r() - 0.5) * 50) * (Math.PI / 180);
  const d = 30 + r() * 50;
  const s = h(`<i class="sh-spark" style="left:${x + (r() - 0.5) * 10}px;top:${y + (r() - 0.5) * 10}px;--dx:${Math.cos(back) * d}px;--dy:${Math.sin(back) * d + 14}px;--c:${pick(r, SPARK_COLORS)}"></i>`);
  layer.appendChild(s);
  setTimeout(() => s.remove(), 700);
}

function tick(now) {
  frame = 0;
  for (const f of flights) {
    const t = Math.min(1, (now - f.t0) / f.dur);
    const elapsed = now - f.t0;
    if (f.phase === 'fly') {
      f.last = targetPos(f.to) ?? f.last;
      const dist = Math.hypot(f.last.x - f.from.x, f.last.y - f.from.y);
      const arc = Math.min(160, dist * 0.35) * 4 * t * (1 - t);
      // Медленный снаряд разгоняется к концу: свист нарастает, а в начале есть время понять, куда он летит.
      const e = KINDS[f.kind].slow ? t * t * (0.6 + 0.4 * t) + 0.4 * t * (1 - t) : t;
      const x = f.from.x + (f.last.x - f.from.x) * e;
      const y = f.from.y + (f.last.y - f.from.y) * e - arc;
      // Метеорит растёт к концу полёта: кажется, что летит прямо в тебя.
      f.grow = KINDS[f.kind].meteor && !reducedMotion() ? 0.7 + 0.6 * e : 1;
      place(f, x, y, reducedMotion() ? 0 : elapsed * 0.25, f.grow);
      if (f.reticle) {
        f.reticle.style.transform = `translate3d(${f.last.x}px, ${f.last.y}px, 0)`;
        f.reticle.style.setProperty('--p', String(t));
        f.reticle.classList.toggle('late', elapsed >= PARRY_FROM);
      }
      if (f.shieldAt !== undefined && elapsed >= f.shieldAt) { bounce(f, 'shield'); continue; }
      if (f.bot && elapsed >= f.bot.at) { deflect(f); continue; }
      if (t >= 1) land(f);
    } else {
      const e = 1 - (1 - t) ** 2;
      const to = f.chase ? targetPos(f.chase) ?? f.dest : f.dest;
      place(f, f.start.x + (to.x - f.start.x) * e, f.start.y + (to.y - f.start.y) * e - 60 * 4 * t * (1 - t), elapsed * 0.6, f.grow ?? 1);
      if (t >= 1) {
        if (f.phase === 'parry') burst('dust', to, 14);
        finish(f);
      }
    }
  }
  if (flights.size) frame = requestAnimationFrame(tick);
}

function finish(f) {
  f.el.remove();
  f.reticle?.remove();
  flights.delete(f);
  if (f.rollcall) rollcallResult(f);
}

/** Отбили: в первые 2.5 с — улетает за край, в последние 0.5 с — рикошет в бросившего. */
function deflect(f) {
  if (f.phase !== 'fly') return;
  const elapsed = performance.now() - f.t0;
  f.ms = elapsed;
  const parry = elapsed >= PARRY_FROM && !f.rollcall;
  const at = f.pos ?? f.last;
  f.outcome = parry ? 'parry' : 'deflect';
  f.reticle?.remove();
  f.el.classList.remove('hot');
  f.el.onpointerdown = null;
  bounce(f, f.outcome);
  play(parry ? 'parry' : 'swat', 'reaction');
  if (f.to === me().id) {
    if (parry) addXP(15, 'Парирование', at); else addXP(5, 'Метеорит отбит', at);
  }
}

function bounce(f, outcome) {
  f.outcome ??= outcome;
  const from = f.pos ?? f.last;
  if (outcome === 'shield') burst('shield', f.last, 1);
  f.phase = outcome === 'parry' ? 'parry' : 'away';
  f.start = from;
  f.t0 = performance.now();
  f.dur = outcome === 'parry' ? 800 : 700;
  if (outcome === 'parry') {
    f.chase = f.by;
    f.dest = launchPad(f.by);
  } else {
    const w = stage().clientWidth;
    const side = from.x < w / 2 ? -1 : 1;
    f.dest = { x: side < 0 ? -120 : w + 120, y: from.y - 160 - r() * 120 };
  }
  emit('throw.result', { by: f.by, to: f.to, kind: f.kind, result: f.outcome, ms: f.ms });
}

/** Долетел. */
function land(f) {
  const at = f.last;
  const k = f.kind;
  f.outcome = 'hit';
  if (KINDS[k].meteor) {
    impact(at, k === 'burning', f.to === me().id);
    setAfk(f.to, true);
  } else if (KINDS[k].slow) {
    play('splat', 'reaction');
    burst('dust', at, 16);
    setAfk(f.to, true);
  } else if (k === 'star') {
    play('chime', 'reaction');
    burst('star', at, 12);
    if (f.to === me().id) addXP(2, `Звезда от ${person(f.by).name}`, at);
  } else if (k === 'salute') {
    play('pop', 'reaction');
    burst('confetti', at, 22);
  } else if (k === 'crystal') {
    play('coin', 'reaction');
    burst('crystal', at, 12);
    say(`${short(person(f.by))} дарит ${f.to === me().id ? 'тебе' : person(f.to).name} кристалл на 10 XP!`);
    if (f.to === me().id) addXP(10, `Кристалл от ${person(f.by).name}`, at);
  }
  emit('throw.result', { by: f.by, to: f.to, kind: k, result: 'hit' });
  finish(f);
}

/* ---------- эффекты ---------- */
/** Удар метеорита: вспышка, ударная волна, обломки с искрами; если попали в тебя — сцену трясёт. */
function impact(at, big, mine) {
  play('impact', 'reaction');
  burst('dust', at, big ? 26 : 18);
  burst('ember', at, big ? 18 : 10);
  if (reducedMotion()) return;
  const fx = h(`<div class="sh-impact${big ? ' big' : ''}" style="left:${at.x}px;top:${at.y}px"><i class="flash"></i><i class="wave"></i></div>`);
  layer.appendChild(fx);
  setTimeout(() => fx.remove(), 700);
  if (mine || big) {
    const st = stage();
    st.classList.remove('sh-shake', 'sh-shake-big');
    void st.offsetWidth;
    st.classList.add(mine ? 'sh-shake-big' : 'sh-shake');
    setTimeout(() => st.classList.remove('sh-shake', 'sh-shake-big'), 450);
  }
}

const BURST_COLORS = { ember: ['#FFF1C2', '#FFD23F', '#FF9A1F', '#FF5A1A'], confetti: ['#C6FF3D', '#FF3DCB', '#32C1FE', '#FFD23F', '#B79CFF'], star: ['#FFD23F', '#FFF3B0'], dust: ['#8A6E5C', '#B49A86', '#5E4A3E'], crystal: ['#B79CFF', '#E5DBFF'] };
export function burst(kind, at, n) {
  if (kind === 'shield') {
    const ring = h(`<div class="sh-fx-shield" style="left:${at.x}px;top:${at.y}px">${icon('shield-check')}</div>`);
    layer.appendChild(ring);
    setTimeout(() => ring.remove(), 700);
    return;
  }
  if (reducedMotion()) return;
  const colors = BURST_COLORS[kind];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + r() * 0.5;
    const d = 26 + r() * 34;
    const bit = h(`<i class="sh-bit ${kind}" style="left:${at.x}px;top:${at.y}px;--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d}px;--c:${pick(r, colors)};--turn:${Math.round(r() * 540)}deg"></i>`);
    layer.appendChild(bit);
    setTimeout(() => bit.remove(), 900);
  }
}

/* ---------- кратеры и «похоже, отошёл» ---------- */
const CRATER = `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 8 C66 10 70 22 82 24 C96 30 92 46 96 58 C98 74 84 80 74 90 C60 100 44 94 30 92 C14 88 6 74 6 60 C4 44 10 30 22 22 C32 12 38 8 50 8 Z" fill="#6B5446" opacity=".88"/>
  <circle cx="38" cy="40" r="11" fill="#4E3D33"/><circle cx="64" cy="62" r="8" fill="#4E3D33"/><circle cx="62" cy="32" r="5" fill="#4E3D33"/><circle cx="34" cy="70" r="4" fill="#4E3D33"/></svg>`;

function setAfk(id, on) {
  if (on === S.afk.has(id)) return;
  if (on) S.afk.add(id); else S.afk.delete(id);
  paintCraters();
  emit(on ? 'afk' : 'back', { id });
  if (id === me().id) {
    renderMyCrater();
    if (on) say('Кажется, тебя нет у экрана. Вернёшься — протри кратер');
    else { say('С возвращением! Показать, что было без тебя?'); emit('catchup.open', { reason: 'back' }); }
    return;
  }
  if (on) {
    say(`Кажется, ${short(person(id))} нет у экрана`);
    // Бот возвращается сам и протирает кратер; Тимур — нет, до конца встречи.
    if (id !== 'timur') setTimeout(() => setAfk(id, false), 20_000 + r() * 30_000);
  } else say(`С возвращением, ${short(person(id))}!`);
}

function paintCraters() {
  $$('.sh-crater').forEach((c) => { if (!S.afk.has(c.dataset.for)) c.remove(); });
  for (const id of S.afk) {
    for (const host of [$(`.marker[data-id="${id}"] .bubble`), $(`.tile[data-id="${id}"]`)]) {
      if (host && !host.querySelector('.sh-crater')) host.appendChild(crater(id));
    }
  }
}

function crater(id) {
  const c = h(`<div class="sh-crater" data-for="${id}" title="Похоже, не у экрана">${CRATER}</div>`);
  if (id === me().id) {
    c.classList.add('mine');
    c.title = 'Зажми и повози, чтобы протереть';
    let rub = null;
    c.onpointerdown = (e) => { e.stopPropagation(); e.preventDefault(); rub = { x: e.clientX, y: e.clientY, d: 0 }; c.setPointerCapture(e.pointerId); };
    c.onpointermove = (e) => {
      if (!rub) return;
      rub.d += Math.hypot(e.clientX - rub.x, e.clientY - rub.y);
      rub.x = e.clientX; rub.y = e.clientY;
      c.style.opacity = String(Math.max(0.2, 1 - rub.d / RUB_PX));
      if (rub.d >= RUB_PX) { rub = null; setAfk(id, false); }
    };
    c.onpointerup = () => { rub = null; if (S.afk.has(id)) c.style.opacity = ''; };
    c.onclick = (e) => e.stopPropagation();
  }
  return c;
}

function renderMyCrater() {
  $('.sh-afkbar')?.remove();
  if (!S.afk.has(me().id)) return;
  const bar = h(`<div class="sh-afkbar" role="status"><span class="sh-il">${icon('moon')}На тебе кратер — похоже, тебя не было у экрана</span><button class="btn">Протереть</button></div>`);
  bar.querySelector('button').onclick = () => setAfk(me().id, false);
  stage().appendChild(bar);
}

/* ---------- лоток ---------- */
function canThrow(kind, to) {
  if (KINDS[kind].chaosOnly && S.vibe !== 'chaos') { toast('Кристаллы — только в Хаосе'); return false; }
  if (to === me().id) { toast('В себя кидать нельзя'); return false; }
  if (kind === 'crystal') {
    if (!spendXP(10, `Кристалл для ${person(to).name}`)) return false;
  }
  if (kind === 'meteor') {
    const key = `${me().id}>${to}`;
    const left = ((cooldown.get(key) ?? -Infinity) + COOLDOWN_MS - Date.now()) / 1000;
    if (left > 0) { toast(`В ${person(to).name} уже летел твой метеорит. Следующий — через ${Math.ceil(left)} с`); return false; }
    if (meteorsLeft <= 0) {
      if (S.xp < METEOR_PRICE) { toast(`Метеориты кончились. Ещё — ${METEOR_PRICE} XP`); return false; }
      spendXP(METEOR_PRICE, 'Метеорит сверх лимита');
    } else meteorsLeft--;
    cooldown.set(key, Date.now());
  }
  return true;
}

function myThrow(kind, to) {
  if (!to || !canThrow(kind, to)) return;
  throwAt(kind, me().id, to);
  if (kind === 'meteor') noteStorm(me().id, to);
  if (tray) renderTray();
}

const targetAt = (x, y) => {
  const el = document.elementFromPoint(x, y);
  return el?.closest('.marker[data-id], .tile[data-id], .person[data-id]')?.dataset.id;
};

function renderTray() {
  const items = TRAY.map((k) => {
    const kk = KINDS[k];
    const off = kk.chaosOnly && S.vibe !== 'chaos';
    const count = k === 'meteor' ? `<span class="n">${meteorsLeft > 0 ? `${meteorsLeft} шт.` : `${METEOR_PRICE} XP`}</span>` : '';
    return `<button class="sh-titem" data-k="${k}" ${off ? 'aria-disabled="true"' : ''} title="${kk.name}: ${kk.hint}${off ? ' (только в Хаосе)' : ''}">
      <span class="art">${(kk.tray ?? kk.art)()}</span><b>${kk.name}</b><small>${off ? 'только в Хаосе' : kk.hint}</small>${count}</button>`;
  }).join('');
  tray.innerHTML = `<div class="sh-tgrid">${items}</div>
    <div class="sh-phint">Перетащи на человека — или нажми и выбери цель. Метеорит летит 3 секунды: успеет отбить, если тут.</div>
    <div class="sh-trow">
      <button class="btn" data-rollcall>${icon('radar')}Перекличка</button>
      <label class="sh-switch"><input type="checkbox" data-field ${field ? 'checked' : ''}/> Силовое поле <span class="muted">· ${FIELD_PRICE} XP</span></label>
    </div>`;
  $$('[data-k]', tray).forEach((b) => {
    b.onpointerdown = (e) => startDrag(e, b.dataset.k);
    b.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); startAim(b.dataset.k); } };
  });
  $('[data-rollcall]', tray).onclick = () => { closeTray(); rollCall(); };
  $('[data-field]', tray).onchange = (e) => {
    if (e.target.checked && !spendXP(FIELD_PRICE, 'Силовое поле')) { e.target.checked = false; return; }
    field = e.target.checked;
    toast(field ? 'Силовое поле включено: метеориты отскакивают от тебя' : 'Силовое поле выключено');
  };
}

function startDrag(e, kind) {
  if (e.button !== 0) return;
  if (KINDS[kind].chaosOnly && S.vibe !== 'chaos') { toast('Кристаллы — только в Хаосе'); return; }
  const press = { x: e.clientX, y: e.clientY, dragging: false, ghost: null };
  holdGlobe(true);
  const move = (ev) => {
    if (!press.dragging && Math.hypot(ev.clientX - press.x, ev.clientY - press.y) > 8) {
      press.dragging = true;
      press.ghost = h(`<div class="sh-ghost">${KINDS[kind].art()}</div>`);
      document.body.appendChild(press.ghost);
    }
    if (press.dragging) Object.assign(press.ghost.style, { left: `${ev.clientX}px`, top: `${ev.clientY}px` });
  };
  const up = (ev) => {
    removeEventListener('pointermove', move);
    removeEventListener('pointerup', up);
    press.ghost?.remove();
    holdGlobe(false);
    const to = press.dragging && targetAt(ev.clientX, ev.clientY);
    if (to) { closeTray(); myThrow(kind, to); } else startAim(kind);
  };
  addEventListener('pointermove', move);
  addEventListener('pointerup', up);
}

function startAim(kind) {
  closeTray();
  if (!aiming) holdGlobe(true);
  aiming = kind;
  document.body.classList.add('sh-aiming');
  toast(`${KINDS[kind].name}: выбери, в кого. Esc — отмена`);
}
function stopAim() {
  if (aiming) holdGlobe(false);
  aiming = null;
  document.body.classList.remove('sh-aiming');
}

function openTray() {
  tray = h('<div class="sh-picker sh-tray" role="dialog" aria-label="Броски"></div>');
  document.body.appendChild(tray);
  const rect = $('#sh-throw').getBoundingClientRect();
  tray.style.left = `${Math.max(8, Math.min(innerWidth - 384, rect.left + rect.width / 2 - 188))}px`;
  tray.style.bottom = `${innerHeight - rect.top + 12}px`;
  renderTray();
  $('#sh-throw').classList.add('on');
  setTimeout(() => addEventListener('pointerdown', outside), 0);
}
function closeTray() {
  tray?.remove();
  tray = null;
  $('#sh-throw')?.classList.remove('on');
  removeEventListener('pointerdown', outside);
}
const outside = (e) => { if (!tray?.contains(e.target) && !e.target.closest('#sh-throw')) closeTray(); };

/* ---------- перекличка ---------- */
let call = null;
export function rollCall() {
  const kind = ROLLCALL[S.vibe];
  call = { total: people().length, landed: 0, absent: [] };
  toast(`${icon('radar')}Перекличка: ${KINDS[kind].name.toLowerCase()} летит в каждого`, { tone: 'accent' });
  for (const p of people()) throwAt(kind, me().id, p.id, { rollcall: true });
}
function rollcallResult(f) {
  if (!call) return;
  call.landed++;
  if (f.outcome === 'hit') call.absent.push(f.to);
  if (call.landed < call.total) return;
  const present = call.total - call.absent.length;
  const names = call.absent.map((id) => (id === me().id ? 'ты' : short(person(id)))).join(', ');
  toast(`${icon('radar')}На месте ${present} из ${call.total}${names ? ` · ${icon('moon')}${esc(names)}` : ''}`, { tone: 'accent', ms: 6000 });
  emit('rollcall', { present, total: call.total, absent: call.absent });
  call = null;
}

/* ---------- метеоритный дождь (Хаос) ---------- */
function noteStorm(by, to) {
  const now = Date.now();
  recent.push({ by, to, at: now });
  while (recent.length && now - recent[0].at > STORM_WINDOW_MS) recent.shift();
  const throwers = new Set(recent.filter((x) => x.to === to).map((x) => x.by));
  if (S.vibe === 'chaos' && throwers.size >= Math.max(3, Math.ceil(people().length / 2))) {
    recent.length = 0;
    setTimeout(() => storm(), SLOW_MS);
  }
}

function storm() {
  emit('storm', {});
  const veil = h(`<div class="sh-storm" aria-hidden="true">${Array.from({ length: 18 }, () => `<i style="left:${r() * 100}%;top:${r() * 100}%;--s:${0.6 + r()}">${CRATER}</i>`).join('')}</div>`);
  stage().appendChild(veil);
  setTimeout(() => veil.classList.add('out'), 4500);
  setTimeout(() => veil.remove(), 5400);
  say('Кажется, пора сменить тему?');
}

/** Пульт: боты дружно кидают метеориты в говорящего — набирается дождь. */
export function stormDemo() {
  if (S.vibe !== 'chaos') { toast('Метеоритный дождь бывает только в Хаосе'); return; }
  const target = (typeof speakingId !== 'undefined' && speakingId) || pick(r, people().filter((p) => !p.me)).id;
  const throwers = people().filter((p) => p.id !== target).slice(0, Math.max(3, Math.ceil(people().length / 2)));
  throwers.forEach((p, i) => setTimeout(() => { throwAt('meteor', p.id, target); noteStorm(p.id, target); }, i * 300));
}

/** Пульт: случайный бот проверяет, тут ли ты. */
export function checkMe() {
  const bot = pick(r, people().filter((p) => !p.me));
  throwAt('meteor', bot.id, me().id);
}

/* ---------- подключение ---------- */
export function enterThrows() {
  layer = h('<div class="sh-throws"></div>');
  stage().appendChild(layer);
  const btn = h(`<button class="ctl" id="sh-throw" aria-label="Броски">${icon('crosshair')}<span class="tip">Броски</span></button>`);
  $('#cHand').before(btn);
  btn.onclick = () => (tray ? closeTray() : openTray());

  addEventListener('keydown', (e) => {
    lastInput = Date.now();
    if (e.code === 'Space' && !e.target.closest?.('input, textarea, [contenteditable]')) {
      const mine = [...flights].find((f) => f.phase === 'fly' && f.to === me().id && f.reticle);
      if (mine) { e.preventDefault(); deflect(mine); }
    }
    if (e.key === 'Escape' && aiming) stopAim();
  });
  addEventListener('pointerdown', (e) => {
    lastInput = Date.now();
    if (!aiming) return;
    const to = targetAt(e.clientX, e.clientY);
    if (!to) return;
    e.preventDefault();
    e.stopPropagation();
    swallowClick = true;
    const kind = aiming;
    stopAim();
    myThrow(kind, to);
  }, true);
  addEventListener('click', (e) => {
    if (swallowClick || aiming || e.target.closest?.('.sh-crater')) { e.stopPropagation(); e.preventDefault(); }
    swallowClick = false;
  }, true);
  addEventListener('pointermove', () => (lastInput = Date.now()), { passive: true });

  // «Ты тут?»: если долго ничего не трогаешь, в Чилле и Хаосе кто-нибудь проверит метеоритом.
  setInterval(() => {
    if (S.vibe === 'office' || S.afk.has(me().id) || Date.now() - lastInput < IDLE_CHECK_MS) return;
    lastInput = Date.now();
    checkMe();
  }, 15_000);
}

export function installThrows() {
  wrap('markerEl', () => setTimeout(paintCraters, 0));
  wrap('renderGrid', () => paintCraters());
  on('vibe.set', () => tray && renderTray());
}
