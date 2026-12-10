// Кнопка «А?» (спека 6.6): приватная карточка «что я пропустил». Окно выбирается лентой перемотки, как обрезка клипа:
// тянешь ручки — режешь лишнее; быстрые окна 15 с … 5 мин остались чипами. Никто не видит, что ты её нажал. Особые окна —
// «пока тебя не было» (от кратера до протирания) и «пока ты шептался».
// Если к тебе обратились по имени за последние 20 с, кнопка мягко пульсирует.

import { $, $$, emit, esc, h, icon, me, on, person, toast, wrap } from './core.js';
import { STRIKE_MS, clock, smartFrom, startedAt, transcript, window_ } from './meeting.js';

const WINDOWS = [15, 30, 60, 120, 300];
const DEFAULT = 30;
const LONG_PRESS_MS = 500;
const CALLED_MS = 20_000;
const TYPE_MS = 600;
const TRACK_MS = 300_000;
const MIN_MS = 5_000;
const STEP_MS = 5_000;
const LIVE_EDGE_MS = 1_500;
const SPEECH_MS_PER_CHAR = 65;

let card = null;
let tab = 'brief';
let span = DEFAULT;
let special = null;
/** Кусок, обрезанный руками: { from, to } или { live, len } — если правый край у «сейчас». */
let custom = null;
let drag = null;
let ticker = 0;
let afkFrom = 0;
let whisperFrom = 0;
let lastWhisper = null;
let lastAway = null;

const label = (s) => (s < 60 ? `${s} с` : `${s / 60} мин`);
const nameOf = (id) => (id === me().id ? 'Ты' : person(id)?.name ?? id);

const dur = (ms) => {
  const s = Math.round(ms / 1000);
  return s < 60 ? `${s} с` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function range() {
  if (special) return special;
  const now = Date.now();
  if (custom?.live) return { from: now - custom.len, to: now, title: `за ${dur(custom.len)}` };
  if (custom) return { ...custom, title: `${clock(custom.from)}–${clock(custom.to)}` };
  return { from: smartFrom(span, now), to: now, title: `за ${label(span)}` };
}

/** Лента перемотки: последние 5 минут, но не раньше начала созвона и всегда с запасом слева от выбранного. */
function track(r, now = Date.now()) {
  if (drag) return { from: drag.from0, to: now };
  const from = Math.min(now - 30_000, Math.max(startedAt(), Math.min(now - TRACK_MS, r.from - 5_000)));
  return { from, to: now };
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
    <div class="sh-trim">
      <div class="sh-trim-track" aria-label="Перемотка. Потяни края, чтобы обрезать лишнее">
        <div class="bars"></div>
        <div class="shade l"></div><div class="shade r"></div>
        <div class="sel">
          <span class="h" data-h="from" role="slider" tabindex="0" aria-label="Начало куска"></span>
          <span class="h" data-h="to" role="slider" tabindex="0" aria-label="Конец куска"></span>
        </div>
        <div class="tip" hidden></div>
      </div>
      <div class="sh-trim-scale"><span data-a></span><b data-d></b><span>сейчас</span></div>
    </div>
    <div class="sh-huh-win" role="radiogroup" aria-label="Быстрое окно">
      ${WINDOWS.map((s) => `<button role="radio" data-s="${s}">${label(s)}</button>`).join('')}
      ${specials.map(([k, t]) => `<button role="radio" data-sp="${k}">${t}</button>`).join('')}
    </div>
    <div class="sh-ptabs" role="tablist">
      <button role="tab" data-t="brief" aria-selected="${tab === 'brief'}">Кратко</button>
      <button role="tab" data-t="verb" aria-selected="${tab === 'verb'}">Дословно</button>
      <button role="tab" data-t="asked" aria-selected="${tab === 'asked'}"></button>
    </div>
    <div class="sh-huh-body"></div>
    <div class="sh-huh-foot">${icon('eye-off')}Видишь только ты. Шёпот сюда не попадает.</div>`;
  card.querySelector('.x').onclick = close;
  $$('[data-s]', card).forEach((b) => (b.onclick = () => { special = null; custom = null; span = Number(b.dataset.s); render(); }));
  $$('[data-sp]', card).forEach((b) => (b.onclick = () => { custom = null; special = b.dataset.sp === 'away' ? lastAway : lastWhisper; render(); }));
  $$('[data-t]', card).forEach((b) => (b.onclick = () => { tab = b.dataset.t; render(); }));
  bindTrack();
  paint();
  fill(typed);
}

function chips() {
  $$('[data-s]', card).forEach((b) => b.setAttribute('aria-checked', String(!special && !custom && Number(b.dataset.s) === span)));
  $$('[data-sp]', card).forEach((b) => b.setAttribute('aria-checked', String(!custom && special?.kind === b.dataset.sp)));
}

/** Перерисовать ленту: реплики-штрихи, затемнение вне куска, ручки и подписи. Каркас не трогает. */
function paint() {
  const tr = card?.querySelector('.sh-trim-track');
  if (!tr) return;
  const now = Date.now();
  const r = range();
  const t = track(r, now);
  const at = (x) => clamp(((x - t.from) / (t.to - t.from)) * 100, 0, 100);
  const a = at(r.from);
  const b = at(r.to);
  let topic = null;
  const seen = transcript.filter((l) => l.t >= t.from && l.t <= t.to);
  tr.querySelector('.bars').innerHTML = seen.map((l, i) => {
    const x = at(l.t);
    const mark = l.topic !== topic && topic !== null ? `<i class="topic" style="left:${x.toFixed(2)}%" title="${esc(l.topic)}"></i>` : '';
    topic = l.topic;
    // Длина штриха — сколько примерно говорили: по длине реплики, но не дальше следующей.
    const said = Math.min((l.text?.length ?? 30) * SPEECH_MS_PER_CHAR, (seen[i + 1]?.t ?? now) - l.t - 400);
    const w = Math.max(0.6, at(l.t + Math.max(0, said)) - x);
    const cls = ['say', l.offrecord && 'off', l.to === 'me' && 'me', l.t >= r.from && l.t <= r.to && 'in'].filter(Boolean).join(' ');
    return `${mark}<i class="${cls}" style="left:${x.toFixed(2)}%;width:${w.toFixed(2)}%"></i>`;
  }).join('');
  Object.assign(tr.querySelector('.sel').style, { left: `${a}%`, width: `${b - a}%` });
  tr.querySelector('.shade.l').style.width = `${a}%`;
  tr.querySelector('.shade.r').style.width = `${100 - b}%`;
  const [hf, ht] = $$('.h', tr);
  hf.setAttribute('aria-valuetext', clock(r.from));
  ht.setAttribute('aria-valuetext', r.to >= now - LIVE_EDGE_MS ? 'сейчас' : clock(r.to));
  card.querySelector('[data-a]').textContent = clock(t.from);
  card.querySelector('[data-d]').textContent = `${clock(r.from)}–${r.to >= now - LIVE_EDGE_MS ? 'сейчас' : clock(r.to)} · ${dur(r.to - r.from)}`;
  card.querySelector('.sh-huh-head .muted').textContent = `· ${r.title}`;
  chips();
}

/** Обрезка как в клипах: тянешь ручки — меняешь края, тянешь сам кусок — двигаешь его, клик мимо — ближний край туда. */
function cut(from, to) {
  const now = Date.now();
  special = null;
  custom = to >= now - LIVE_EDGE_MS ? { live: true, len: Math.max(MIN_MS, now - from) } : { from, to };
  paint();
  fill(false);
}

function edge(which, at) {
  const r = range();
  const t = track(r);
  const now = Date.now();
  if (which === 'from') cut(clamp(at, t.from, r.to - MIN_MS), r.to);
  else cut(r.from, clamp(at, r.from + MIN_MS, now));
}

function bindTrack() {
  const tr = card.querySelector('.sh-trim-track');
  const timeAt = (x) => {
    const rc = tr.getBoundingClientRect();
    const t = track(range());
    return t.from + clamp((x - rc.left) / rc.width, 0, 1) * (t.to - t.from);
  };
  tr.onpointerdown = (e) => {
    const r = range();
    const t = track(r);
    const at = timeAt(e.clientX);
    const handle = e.target.closest('.h')?.dataset.h;
    const mode = handle ?? (at > r.from && at < r.to ? 'move' : Math.abs(at - r.from) < Math.abs(at - r.to) ? 'from' : 'to');
    drag = { mode, at, from: r.from, to: Math.min(r.to, Date.now()), from0: t.from };
    tr.setPointerCapture(e.pointerId);
    tr.classList.add('drag');
    tr.querySelector('.tip').hidden = true;
    if (!handle && mode !== 'move') edge(mode, at);
    e.preventDefault();
  };
  tr.onpointermove = (e) => {
    if (!drag) { hover(tr, timeAt(e.clientX), e.clientX); return; }
    const at = timeAt(e.clientX);
    if (drag.mode !== 'move') { edge(drag.mode, at); return; }
    const len = drag.to - drag.from;
    const from = clamp(drag.from + at - drag.at, drag.from0, Date.now() - len);
    cut(from, from + len);
  };
  tr.onpointerup = tr.onpointercancel = () => {
    if (!drag) return;
    drag = null;
    tr.classList.remove('drag');
    paint();
    fill(true);
  };
  tr.onpointerleave = () => { if (!drag) tr.querySelector('.tip').hidden = true; };
  $$('.h', tr).forEach((hd) => (hd.onkeydown = (e) => {
    const step = { ArrowLeft: -STEP_MS, ArrowRight: STEP_MS }[e.key];
    if (!step) return;
    e.preventDefault();
    const r = range();
    edge(hd.dataset.h, (hd.dataset.h === 'from' ? r.from : r.to) + step * (e.shiftKey ? 3 : 1));
  }));
}

/** Превью под курсором, как кадр при перемотке: время и ближайшая реплика. */
function hover(tr, at, x) {
  const tip = tr.querySelector('.tip');
  const near = transcript.filter((l) => Math.abs(l.t - at) < 6_000).sort((p, q) => Math.abs(p.t - at) - Math.abs(q.t - at))[0];
  const what = !near ? '<span class="muted">тишина</span>'
    : near.offrecord ? '<span class="muted">не для протокола</span>'
      : `<b>${esc(nameOf(near.by))}</b> ${esc(near.gist ?? near.text)}`;
  tip.innerHTML = `<span class="t">${clock(at)}</span>${what}`;
  tip.hidden = false;
  const rc = tr.getBoundingClientRect();
  const w = tip.offsetWidth;
  tip.style.left = `${clamp(x - rc.left - w / 2, -8, rc.width - w + 8)}px`;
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
    ticker = setInterval(() => { if (!drag) paint(); }, 1000);
  }
  if (opts.span) { span = opts.span; special = null; custom = null; }
  if (opts.special) { special = opts.special; custom = null; }
  if (opts.tab) tab = opts.tab;
  $('#sh-huh').classList.add('on');
  // Мок: само нажатие в журнал не пишется — его не видит никто, кроме тебя.
  render();
}

function close() {
  card?.remove();
  card = null;
  special = null;
  custom = null;
  drag = null;
  clearInterval(ticker);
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

