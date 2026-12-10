// Кнопка «А?» (спека 6.6): приватная карточка «что я пропустил» за окно 15 с … 5 мин. Никто не видит,
// что ты её нажал. Особые окна — «пока тебя не было» (от кратера до протирания) и «пока ты шептался».
// Если к тебе обратились по имени за последние 20 с, кнопка мягко пульсирует.

import { $, $$, emit, esc, h, icon, me, on, person, toast, wrap } from './core.js';
import { STRIKE_MS, clock, smartFrom, transcript, window_ } from './meeting.js';

const WINDOWS = [15, 30, 60, 120, 300];
const DEFAULT = 30;
const LONG_PRESS_MS = 500;
const CALLED_MS = 20_000;
const TYPE_MS = 600;

let card = null;
let tab = 'brief';
let span = DEFAULT;
let special = null;
let afkFrom = 0;
let whisperFrom = 0;
let lastWhisper = null;
let lastAway = null;

const label = (s) => (s < 60 ? `${s} с` : `${s / 60} мин`);
const nameOf = (id) => (id === me().id ? 'Ты' : person(id)?.name ?? id);

function range() {
  if (special) return special;
  const to = Date.now();
  return { from: smartFrom(span, to), to, title: `за ${label(span)}` };
}

function brief(lines) {
  const parts = [];
  let topic = null;
  for (const l of lines) {
    if (l.gap) { parts.push(`<li class="gap">${icon('eye-off')}тут было не для протокола</li>`); continue; }
    if (l.topic !== topic) { topic = l.topic; parts.push(`<li class="topic">${esc(topic)}</li>`); }
    const li = `<li>${esc(l.gist)}</li>`;
    if (!parts.includes(li)) parts.push(li);
  }
  return parts.length ? `<ul class="sh-brief">${parts.join('')}</ul>` : '<p class="muted">В этом окне никто ничего не сказал.</p>';
}

function verbatim(lines) {
  if (!lines.length) return '<p class="muted">Пока тихо.</p>';
  return `<div class="sh-verb">${lines.map((l) => (l.gap
    ? `<div class="gap">${icon('eye-off')}${Math.max(1, Math.round((l.until - l.t) / 1000) + 3)} с не для протокола</div>`
    : `<div class="${l.retro ? 'struck' : ''}"><span class="t">${clock(l.t)}</span><b>${esc(nameOf(l.by))}</b> ${esc(l.text)}</div>`)).join('')}</div>`;
}

function asked(lines) {
  const qs = lines.filter((l) => !l.gap && l.to === 'me');
  if (!qs.length) return '<p class="muted">В этом окне тебя никто не спрашивал.</p>';
  return qs.map((q, i) => `<div class="sh-ask">
    <div class="q"><span class="t">${clock(q.t)}</span>${esc(q.gist)}</div>
    <div class="draft">${esc(q.draft)}</div>
    <button class="btn primary" data-answer="${i}">Ответить этим</button></div>`).join('');
}

function render(typed = true) {
  if (!card) return;
  const { title } = range();
  const specials = [lastAway && ['away', 'Пока тебя не было'], lastWhisper && ['whisper', 'Пока был шёпот']].filter(Boolean);
  card.innerHTML = `
    <div class="sh-huh-head"><b>А? <span class="muted">· ${title}</span></b><button class="x" aria-label="Закрыть">${icon('x')}</button></div>
    <div class="sh-huh-win" role="radiogroup" aria-label="Окно">
      ${WINDOWS.map((s) => `<button role="radio" aria-checked="${!special && s === span}" data-s="${s}">${label(s)}</button>`).join('')}
      ${specials.map(([k, t]) => `<button role="radio" aria-checked="${special?.kind === k}" data-sp="${k}">${t}</button>`).join('')}
    </div>
    <div class="sh-ptabs" role="tablist">
      <button role="tab" data-t="brief" aria-selected="${tab === 'brief'}">Кратко</button>
      <button role="tab" data-t="verb" aria-selected="${tab === 'verb'}">Дословно</button>
      <button role="tab" data-t="asked" aria-selected="${tab === 'asked'}"></button>
    </div>
    <div class="sh-huh-body"></div>
    <div class="sh-huh-foot">${icon('eye-off')}Видишь только ты. Шёпот сюда не попадает.</div>`;
  card.querySelector('.x').onclick = close;
  $$('[data-s]', card).forEach((b) => (b.onclick = () => { special = null; span = Number(b.dataset.s); render(); }));
  $$('[data-sp]', card).forEach((b) => (b.onclick = () => { special = b.dataset.sp === 'away' ? lastAway : lastWhisper; render(); }));
  $$('[data-t]', card).forEach((b) => (b.onclick = () => { tab = b.dataset.t; render(); }));
  fill(typed);
}

/** Новые реплики перерисовывают только тело: кнопки окна и вкладок не пересоздаются под курсором. */
function fill(typed) {
  const { from, to } = range();
  const lines = window_(from, to);
  const body = card.querySelector('.sh-huh-body');
  body.classList.toggle('typing', typed);
  body.innerHTML = tab === 'brief' ? brief(lines) : tab === 'verb' ? verbatim(lines) : asked(lines);
  const n = lines.filter((l) => !l.gap && l.to === 'me').length;
  card.querySelector('[data-t="asked"]').innerHTML = `Меня спросили?${n ? ` <i class="dot">${n}</i>` : ''}`;
  $$('[data-answer]', body).forEach((b) => (b.onclick = () => {
    const q = lines.filter((l) => !l.gap && l.to === 'me')[Number(b.dataset.answer)];
    addMsg(me().name, q.draft); // eslint-disable-line no-undef
    q.answered = true;
    toast('Ответ ушёл в чат');
    pulse();
    emit('huh.answer', { t: q.t });
  }));
  if (typed) setTimeout(() => body.classList.remove('typing'), TYPE_MS);
}

export function open(opts = {}) {
  emit('huh.open', {});
  if (!card) {
    card = h('<div class="sh-huh" role="dialog" aria-label="Что прошло мимо"></div>');
    document.body.appendChild(card);
    const rect = $('#sh-huh').getBoundingClientRect();
    card.style.left = `${Math.max(8, Math.min(innerWidth - 428, rect.left + rect.width / 2 - 210))}px`;
    card.style.bottom = `${innerHeight - rect.top + 12}px`;
    setTimeout(() => addEventListener('pointerdown', outside), 0);
  }
  if (opts.span) { span = opts.span; special = null; }
  if (opts.special) special = opts.special;
  if (opts.tab) tab = opts.tab;
  $('#sh-huh').classList.add('on');
  // Мок: само нажатие в журнал не пишется — его не видит никто, кроме тебя.
  render();
}

function close() {
  card?.remove();
  card = null;
  special = null;
  $('#sh-huh')?.classList.remove('on');
  removeEventListener('pointerdown', outside);
}
const outside = (e) => { if (!card?.contains(e.target) && !e.target.closest('#sh-huh')) close(); };

/** Открыть «Дословно» вокруг момента t — для «Перемотать туда» из анонимки. */
export function rewindTo(t) {
  open({ special: { from: t - 20_000, to: t + 15_000, title: `около ${clock(t)}`, kind: 'rewind' }, tab: 'verb' });
}

function pulse() {
  const called = transcript.some((l) => l.to === 'me' && !l.answered && Date.now() - l.t < CALLED_MS);
  $('#sh-huh')?.classList.toggle('called', called);
}

export function enterHuh() {
  const btn = h(`<button class="ctl sh-huh-btn" id="sh-huh" aria-label="А? Что прошло мимо"><span class="sh-huh-a">А?</span><i class="sh-huh-bang" aria-hidden="true">!</i><span class="tip">Что прошло мимо · A</span></button>`);
  $('#cReact').before(btn);
  let long = 0;
  btn.onpointerdown = () => { long = setTimeout(() => { long = -1; open({ span: 120 }); }, LONG_PRESS_MS); };
  btn.onpointerup = () => { if (long !== -1) { clearTimeout(long); card ? close() : open(); } long = 0; };
  btn.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); card ? close() : open(); } };
  addEventListener('keydown', (e) => {
    if (e.target.closest?.('input, textarea, [contenteditable]') || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'a' || e.key === 'A' || e.key === 'ф' || e.key === 'Ф') { card ? close() : open(); }
    if (e.key === 'Escape' && card) close();
  });
  setInterval(pulse, 1000);
  on('line', () => { pulse(); if (card && !special) fill(false); });
  on('afk', ({ id }) => { if (id === me().id) afkFrom = Date.now(); });
  on('catchup.open', () => {
    lastAway = { from: afkFrom || Date.now() - 30_000, to: Date.now(), title: 'пока тебя не было', kind: 'away' };
    open({ special: lastAway, tab: 'brief' });
  });
  on('offrecord.retro', () => { if (!card) return; fill(false); setTimeout(() => card && fill(false), STRIKE_MS); });
}

export function installHuh() {
  wrap('startWhisper', () => { whisperFrom = Date.now(); });
  wrap('stopWhisper', () => {
    if (whisperFrom) lastWhisper = { from: whisperFrom, to: Date.now(), title: 'пока был шёпот', kind: 'whisper' };
    whisperFrom = 0;
  });
}

